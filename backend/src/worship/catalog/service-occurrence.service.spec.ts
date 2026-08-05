import type { PrismaService } from '@/common/database';

import { WorshipConflictError, WorshipForbiddenError, WorshipInputError } from '../shared';
import { ServiceOccurrenceService } from './service-occurrence.service';

const ACTOR_ID = 7n;
const OCCURRENCE_ID = 31n;
const STARTS_AT = new Date('2026-08-09T02:00:00.000Z');
const NOW = new Date('2026-08-06T09:10:11.012Z');

function storedOccurrence(overrides: Record<string, unknown> = {}) {
  return {
    id: OCCURRENCE_ID,
    title: '주일 1부 예배',
    service_type: '주일예배',
    starts_at: STARTS_AT,
    location: '본당',
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness(authorityLevel: number | null = 80) {
  return {
    user: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          authorityLevel === null
            ? null
            : { churchPosition: { authority_level: authorityLevel, deleted_at: null } },
        ),
    },
    serviceOccurrence: {
      findFirst: jest.fn().mockResolvedValue(storedOccurrence()),
      create: jest.fn().mockResolvedValue(storedOccurrence()),
      update: jest.fn().mockResolvedValue(storedOccurrence()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): ServiceOccurrenceService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new ServiceOccurrenceService(prisma);
}

describe('ServiceOccurrenceService.create 권한', () => {
  it('직책 레벨 80 이상이면 만든다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '주일 1부 예배',
        startsAt: STARTS_AT,
      }),
    ).resolves.toBeDefined();
  });

  it('레벨 70은 거절한다', async () => {
    const transaction = transactionHarness(70);

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '예배', startsAt: STARTS_AT }),
    ).rejects.toThrow(WorshipForbiddenError);
    expect(transaction.serviceOccurrence.create).not.toHaveBeenCalled();
  });

  it('직책이 삭제됐으면 레벨을 인정하지 않는다', async () => {
    const transaction = transactionHarness(100);
    transaction.user.findFirst.mockResolvedValue({
      churchPosition: { authority_level: 100, deleted_at: NOW },
    });

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '예배', startsAt: STARTS_AT }),
    ).rejects.toThrow(WorshipForbiddenError);
  });

  it('삭제된 User는 거절한다', async () => {
    const transaction = transactionHarness(null);

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '예배', startsAt: STARTS_AT }),
    ).rejects.toThrow(WorshipForbiddenError);
  });

  it('ORG_MANAGE grant로는 만들 수 없다', async () => {
    const transaction = transactionHarness(70);

    // 권한 테이블을 아예 조회하지 않는다. 직책 레벨만 본다.
    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '예배', startsAt: STARTS_AT }),
    ).rejects.toThrow(WorshipForbiddenError);
    expect(transaction).not.toHaveProperty('userPermissionGrant');
  });
});

describe('ServiceOccurrenceService.create 입력', () => {
  it('받은 시각을 정규화 없이 그대로 쓴다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      title: '  주일 1부 예배  ',
      startsAt: STARTS_AT,
      serviceType: '  주일예배  ',
      location: '  본당  ',
    });

    expect(transaction.serviceOccurrence.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          title: '주일 1부 예배',
          service_type: '주일예배',
          // DATE가 아니라 DATETIME(3)이라 서울 자정 정규화를 하지 않는다.
          starts_at: STARTS_AT,
          location: '본당',
        },
      }),
    );
  });

  it('제목과 시각을 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '  ', startsAt: STARTS_AT }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '예배',
        startsAt: new Date('nope'),
      }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '가'.repeat(151),
        startsAt: STARTS_AT,
      }),
    ).rejects.toThrow(WorshipInputError);
  });
});

describe('ServiceOccurrenceService.update', () => {
  const base = { actorUserId: ACTOR_ID, serviceOccurrenceId: OCCURRENCE_ID };

  it('선택 필드를 null로 지울 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({ ...base, location: null });

    expect(transaction.serviceOccurrence.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { location: null } }),
    );
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(service(transaction).update(base)).rejects.toThrow(WorshipInputError);
  });

  it('활성 예배 회차가 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.serviceOccurrence.findFirst.mockResolvedValue(null);

    await expect(service(transaction).update({ ...base, title: '수정' })).rejects.toThrow(
      /활성 예배 회차/,
    );
  });
});

describe('ServiceOccurrenceService.archive와 restore', () => {
  const base = { actorUserId: ACTOR_ID, serviceOccurrenceId: OCCURRENCE_ID };

  it('보관해도 연결된 콘티·편성은 건드리지 않는다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(base, NOW);

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction).not.toHaveProperty('praiseSetlist');
    expect(transaction).not.toHaveProperty('choirSetlist');
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.serviceOccurrence.updateMany.mockResolvedValue({ count: 0 });

    await expect(service(transaction).archive(base, NOW)).rejects.toThrow(WorshipConflictError);
  });

  it('보관된 예배 회차를 복원한다', async () => {
    const transaction = transactionHarness();
    transaction.serviceOccurrence.findFirst.mockResolvedValue(
      storedOccurrence({ deleted_at: NOW }),
    );

    const restored = await service(transaction).restore(base);

    expect(restored.deletedAt).toBeNull();
  });

  it('복원도 레벨 80 이상을 요구한다', async () => {
    const transaction = transactionHarness(70);
    transaction.serviceOccurrence.findFirst.mockResolvedValue(
      storedOccurrence({ deleted_at: NOW }),
    );

    await expect(service(transaction).restore(base)).rejects.toThrow(WorshipForbiddenError);
  });
});
