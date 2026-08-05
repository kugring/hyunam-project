import {
  PermissionScopeType,
  PracticeAnnotationType,
  PracticeRoomStatus,
  Prisma,
} from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { WorshipConflictError, WorshipForbiddenError, WorshipInputError } from '../shared';
import { PracticeAnnotationService } from './practice-annotation.service';
import { PracticeInvariantError } from './practice.errors';

const MEMBER_ID = 9n;
const OTHER_ID = 8n;
const ROOM_ID = 151n;
const ITEM_ID = 201n;
const VERSION_ID = 301n;
const ANNOTATION_ID = 501n;
const PRAISE_ID = 21n;
const NOW = new Date('2026-08-05T09:10:11.012Z');

const STROKE_SHAPE = {
  annotationType: PracticeAnnotationType.STROKE,
  path: [{ x: 1, y: 2 }] as Prisma.InputJsonValue,
} as const;

const NOTE_SHAPE = {
  annotationType: PracticeAnnotationType.NOTE,
  x: 12.34567,
  y: 45.6,
  text: '  여기서 리타르단도  ',
} as const;

function storedAnnotation(overrides: Record<string, unknown> = {}) {
  return {
    id: ANNOTATION_ID,
    practice_item_version_id: VERSION_ID,
    page_number: 1,
    annotation_type: PracticeAnnotationType.STROKE,
    author_user_id: MEMBER_ID,
    color: '#ff0000',
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness(options: { isMember?: boolean; hasGrant?: boolean } = {}) {
  const isMember = options.isMember ?? true;
  const hasGrant = options.hasGrant ?? false;
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: MEMBER_ID }) },
    userPermissionGrant: {
      findFirst: jest.fn().mockResolvedValue(hasGrant ? { id: 91n } : null),
    },
    praiseMember: { findFirst: jest.fn().mockResolvedValue(isMember ? { id: 61n } : null) },
    choirMember: { findFirst: jest.fn().mockResolvedValue(null) },
    practiceRoom: {
      findFirst: jest.fn().mockResolvedValue({
        id: ROOM_ID,
        team_id: 11n,
        status: PracticeRoomStatus.OPEN,
        praiseSetlist: { praise: { id: PRAISE_ID } },
        choirSetlist: null,
      }),
    },
    practiceItemVersion: {
      findFirst: jest.fn().mockResolvedValue({
        id: VERSION_ID,
        source_file_id: 51n,
        practiceRoomItem: {
          id: ITEM_ID,
          practice_room_id: ROOM_ID,
          current_version_id: VERSION_ID,
          deleted_at: null,
        },
      }),
    },
    practiceAnnotation: {
      findFirst: jest.fn().mockResolvedValue(storedAnnotation()),
      create: jest.fn().mockResolvedValue(storedAnnotation()),
      update: jest.fn().mockResolvedValue(storedAnnotation()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): PracticeAnnotationService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new PracticeAnnotationService(prisma);
}

function createInput(overrides: Record<string, unknown> = {}) {
  return {
    actorUserId: MEMBER_ID,
    practiceItemVersionId: VERSION_ID,
    pageNumber: 1,
    color: '#ff0000',
    shape: STROKE_SHAPE,
    ...overrides,
  };
}

describe('PracticeAnnotationService.create 타입별 필드', () => {
  it('STROKE는 path만 남기고 좌표와 글을 null로 만든다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create(createInput());

    expect(transaction.practiceAnnotation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          annotation_type: PracticeAnnotationType.STROKE,
          path: STROKE_SHAPE.path,
          x: null,
          y: null,
          text: null,
        }),
      }),
    );
  });

  it('NOTE는 좌표와 글만 남기고 path를 비운다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create(createInput({ shape: NOTE_SHAPE }));

    const data = (
      transaction.practiceAnnotation.create.mock.calls[0][0] as {
        data: Record<string, unknown>;
      }
    ).data;
    expect(data.annotation_type).toBe(PracticeAnnotationType.NOTE);
    expect(data.path).toBe(Prisma.DbNull);
    expect(data.text).toBe('여기서 리타르단도');
  });

  it('좌표를 소수점 넷째 자리로 자른다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create(createInput({ shape: NOTE_SHAPE }));

    const data = (
      transaction.practiceAnnotation.create.mock.calls[0][0] as {
        data: { x: Prisma.Decimal; y: Prisma.Decimal };
      }
    ).data;
    // DECIMAL(10,4)이므로 12.34567은 12.3457로 반올림된다.
    expect(data.x.toString()).toBe('12.3457');
    // Decimal은 후행 0을 정규화하므로 값으로 비교한다.
    expect(data.y.equals(new Prisma.Decimal('45.6'))).toBe(true);
  });

  it('NOTE의 빈 글과 유한하지 않은 좌표를 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create(createInput({ shape: { ...NOTE_SHAPE, text: '   ' } })),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).create(createInput({ shape: { ...NOTE_SHAPE, x: Number.NaN } })),
    ).rejects.toThrow(WorshipInputError);
  });

  it('알 수 없는 타입을 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create(createInput({ shape: { annotationType: 'HIGHLIGHT' } })),
    ).rejects.toThrow(PracticeInvariantError);
  });

  it('pageNumber와 color를 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(service(transaction).create(createInput({ pageNumber: 0 }))).rejects.toThrow(
      WorshipInputError,
    );
    await expect(service(transaction).create(createInput({ pageNumber: 1.5 }))).rejects.toThrow(
      WorshipInputError,
    );
    await expect(service(transaction).create(createInput({ color: '   ' }))).rejects.toThrow(
      WorshipInputError,
    );
    await expect(
      service(transaction).create(createInput({ color: 'a'.repeat(31) })),
    ).rejects.toThrow(WorshipInputError);
  });
});

describe('PracticeAnnotationService.create 참가 범위', () => {
  it('팀 구성원은 관리 권한 없이 주석을 남긴다', async () => {
    const transaction = transactionHarness({ isMember: true, hasGrant: false });

    await expect(service(transaction).create(createInput())).resolves.toBeDefined();
    expect(transaction.praiseMember.findFirst).toHaveBeenCalledWith({
      where: { praise_id: PRAISE_ID, user_id: MEMBER_ID, deleted_at: null },
      select: { id: true },
    });
  });

  it('구성원이 아니어도 관리 권한이 있으면 남긴다', async () => {
    const transaction = transactionHarness({ isMember: false, hasGrant: true });

    await expect(service(transaction).create(createInput())).resolves.toBeDefined();
  });

  it('구성원도 관리자도 아니면 거절한다', async () => {
    const transaction = transactionHarness({ isMember: false, hasGrant: false });

    await expect(service(transaction).create(createInput())).rejects.toThrow(
      WorshipForbiddenError,
    );
    expect(transaction.practiceAnnotation.create).not.toHaveBeenCalled();
  });

  it('삭제된 User는 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(service(transaction).create(createInput())).rejects.toThrow(
      WorshipForbiddenError,
    );
  });
});

describe('PracticeAnnotationService.create 대상 버전', () => {
  it('현재 버전이 아니면 충돌로 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.practiceItemVersion.findFirst.mockResolvedValue({
      id: VERSION_ID,
      source_file_id: 51n,
      practiceRoomItem: {
        id: ITEM_ID,
        practice_room_id: ROOM_ID,
        current_version_id: 302n,
        deleted_at: null,
      },
    });

    await expect(service(transaction).create(createInput())).rejects.toThrow(
      WorshipConflictError,
    );
  });

  it('악보가 없는 버전에는 남길 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.practiceItemVersion.findFirst.mockResolvedValue({
      id: VERSION_ID,
      source_file_id: null,
      practiceRoomItem: {
        id: ITEM_ID,
        practice_room_id: ROOM_ID,
        current_version_id: VERSION_ID,
        deleted_at: null,
      },
    });

    await expect(service(transaction).create(createInput())).rejects.toThrow(
      PracticeInvariantError,
    );
  });

  it('OPEN이 아닌 방에는 남길 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.practiceRoom.findFirst.mockResolvedValue({
      id: ROOM_ID,
      team_id: 11n,
      status: PracticeRoomStatus.CLOSED,
      praiseSetlist: { praise: { id: PRAISE_ID } },
      choirSetlist: null,
    });

    await expect(service(transaction).create(createInput())).rejects.toThrow(
      PracticeInvariantError,
    );
  });

  it('보관된 곡의 버전에는 남길 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.practiceItemVersion.findFirst.mockResolvedValue({
      id: VERSION_ID,
      source_file_id: 51n,
      practiceRoomItem: {
        id: ITEM_ID,
        practice_room_id: ROOM_ID,
        current_version_id: VERSION_ID,
        deleted_at: NOW,
      },
    });

    await expect(service(transaction).create(createInput())).rejects.toThrow(
      /활성 연습방 곡 버전/,
    );
  });
});

describe('PracticeAnnotationService.update', () => {
  const base = { actorUserId: MEMBER_ID, annotationId: ANNOTATION_ID };

  it('자기 주석은 관리 권한 없이 고친다', async () => {
    const transaction = transactionHarness({ isMember: true, hasGrant: false });

    await service(transaction).update({ ...base, color: '#0000ff' });

    expect(transaction.practiceAnnotation.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { color: '#0000ff' } }),
    );
  });

  it('남의 주석은 관리 권한이 있어야 고친다', async () => {
    const forbidden = transactionHarness({ isMember: true, hasGrant: false });
    forbidden.practiceAnnotation.findFirst.mockResolvedValue(
      storedAnnotation({ author_user_id: OTHER_ID }),
    );
    await expect(forbidden.practiceAnnotation.update).not.toHaveBeenCalled();
    await expect(service(forbidden).update({ ...base, color: '#0000ff' })).rejects.toThrow(
      WorshipForbiddenError,
    );

    const allowed = transactionHarness({ isMember: true, hasGrant: true });
    allowed.practiceAnnotation.findFirst.mockResolvedValue(
      storedAnnotation({ author_user_id: OTHER_ID }),
    );
    await expect(service(allowed).update({ ...base, color: '#0000ff' })).resolves.toBeDefined();
  });

  it('주석 타입은 바꿀 수 없다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ ...base, shape: NOTE_SHAPE }),
    ).rejects.toThrow(PracticeInvariantError);
    expect(transaction.practiceAnnotation.update).not.toHaveBeenCalled();
  });

  it('같은 타입 안에서는 모양을 바꾼다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      ...base,
      shape: { annotationType: PracticeAnnotationType.STROKE, path: [{ x: 9, y: 9 }] },
    });

    expect(transaction.practiceAnnotation.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ annotation_type: PracticeAnnotationType.STROKE }),
      }),
    );
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(service(transaction).update(base)).rejects.toThrow(WorshipInputError);
  });
});

describe('PracticeAnnotationService.remove', () => {
  const base = { actorUserId: MEMBER_ID, annotationId: ANNOTATION_ID };

  it('자기 주석을 지운다', async () => {
    const transaction = transactionHarness();

    const removed = await service(transaction).remove(base, NOW);

    expect(removed.deletedAt).toEqual(NOW);
    expect(transaction.practiceAnnotation.updateMany).toHaveBeenCalledWith({
      where: { id: ANNOTATION_ID, deleted_at: null },
      data: { deleted_at: NOW },
    });
  });

  it('남의 주석은 관리 권한이 있어야 지운다', async () => {
    const transaction = transactionHarness({ isMember: true, hasGrant: false });
    transaction.practiceAnnotation.findFirst.mockResolvedValue(
      storedAnnotation({ author_user_id: OTHER_ID }),
    );

    await expect(service(transaction).remove(base, NOW)).rejects.toThrow(WorshipForbiddenError);
    expect(transaction.practiceAnnotation.updateMany).not.toHaveBeenCalled();
  });

  it('경쟁 삭제는 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.practiceAnnotation.updateMany.mockResolvedValue({ count: 0 });

    await expect(service(transaction).remove(base, NOW)).rejects.toThrow(WorshipConflictError);
  });
});
