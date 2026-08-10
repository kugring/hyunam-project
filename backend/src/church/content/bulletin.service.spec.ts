import type { PrismaService } from '@/common/database';

import { BulletinService } from './bulletin.service';
import {
  ChurchContentConflictError,
  ChurchContentForbiddenError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
} from './church-content.errors';

const ACTOR_ID = 7n;
const OTHER_ID = 8n;
const BULLETIN_ID = 61n;
const FILE_ID = 51n;
const SERVICE_DATE = new Date('2026-08-04T00:00:00.000Z');
const NOW = new Date('2026-08-04T09:10:11.012Z');

function storedBulletin(overrides: Record<string, unknown> = {}) {
  return {
    id: BULLETIN_ID,
    title: '8월 첫째 주 주보',
    service_date: SERVICE_DATE,
    file_id: FILE_ID,
    created_by_user_id: ACTOR_ID,
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness(authorityLevel = 100) {
  return {
    user: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ churchPosition: { authority_level: authorityLevel, deleted_at: null } }),
    },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(null) },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: FILE_ID }) },
    bulletin: {
      findFirst: jest.fn().mockResolvedValue(storedBulletin()),
      create: jest.fn().mockResolvedValue(storedBulletin()),
      update: jest.fn().mockResolvedValue(storedBulletin()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): BulletinService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new BulletinService(prisma);
}

describe('BulletinService.create', () => {
  it('레벨 80 이상이면 주보를 만들고 서울 날짜로 정규화한다', async () => {
    const transaction = transactionHarness(80);

    const created = await service(transaction).create({
      actorUserId: ACTOR_ID,
      title: '  8월 첫째 주 주보  ',
      serviceDate: new Date('2026-08-04T23:00:00.000Z'),
      fileId: FILE_ID,
    });

    expect(created.id).toBe(BULLETIN_ID);
    expect(transaction.bulletin.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          title: '8월 첫째 주 주보',
          service_date: new Date('2026-08-05T00:00:00.000Z'),
          file_id: FILE_ID,
          created_by_user_id: ACTOR_ID,
        },
      }),
    );
  });

  it('레벨이 모자라면 MEDIA_UPLOAD 위임으로도 만들 수 있다', async () => {
    const transaction = transactionHarness(50);
    transaction.userPermissionGrant.findFirst.mockResolvedValue({ id: 91n });

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '주보',
        serviceDate: SERVICE_DATE,
        fileId: FILE_ID,
      }),
    ).resolves.toBeDefined();
  });

  it('레벨도 위임도 없으면 거절한다', async () => {
    const transaction = transactionHarness(50);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '주보',
        serviceDate: SERVICE_DATE,
        fileId: FILE_ID,
      }),
    ).rejects.toThrow(ChurchContentForbiddenError);
    expect(transaction.bulletin.create).not.toHaveBeenCalled();
  });

  it('삭제된 FileObject는 연결하지 못한다', async () => {
    const transaction = transactionHarness(80);
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '주보',
        serviceDate: SERVICE_DATE,
        fileId: FILE_ID,
      }),
    ).rejects.toThrow(ChurchContentInputError);
    expect(transaction.bulletin.create).not.toHaveBeenCalled();
  });

  it('제목과 날짜를 검증한다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '  ',
        serviceDate: SERVICE_DATE,
        fileId: FILE_ID,
      }),
    ).rejects.toThrow(ChurchContentInputError);
    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '주보',
        serviceDate: new Date('nope'),
        fileId: FILE_ID,
      }),
    ).rejects.toThrow(ChurchContentInputError);
  });
});

describe('BulletinService.update', () => {
  it('본인 주보는 레벨 80으로 수정한다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      bulletinId: BULLETIN_ID,
      title: '수정한 제목',
    });

    expect(transaction.bulletin.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { title: '수정한 제목' } }),
    );
  });

  it('타인 주보는 레벨 80으로 수정하지 못한다', async () => {
    const transaction = transactionHarness(80);
    transaction.bulletin.findFirst.mockResolvedValue(
      storedBulletin({ created_by_user_id: OTHER_ID }),
    );

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        bulletinId: BULLETIN_ID,
        title: '수정',
      }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('타인 주보는 레벨 90이면 수정한다', async () => {
    const transaction = transactionHarness(90);
    transaction.bulletin.findFirst.mockResolvedValue(
      storedBulletin({ created_by_user_id: OTHER_ID }),
    );

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        bulletinId: BULLETIN_ID,
        title: '수정',
      }),
    ).resolves.toBeDefined();
  });

  it('파일을 바꿀 때도 활성 FileObject를 요구한다', async () => {
    const transaction = transactionHarness(90);
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        bulletinId: BULLETIN_ID,
        fileId: 52n,
      }),
    ).rejects.toThrow(ChurchContentInputError);
    expect(transaction.bulletin.update).not.toHaveBeenCalled();
  });

  it('활성 주보가 없으면 거절한다', async () => {
    const transaction = transactionHarness(90);
    transaction.bulletin.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, bulletinId: BULLETIN_ID, title: 'x' }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });

  it('바꿀 필드가 없으면 거절한다', async () => {
    const transaction = transactionHarness(90);

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, bulletinId: BULLETIN_ID }),
    ).rejects.toThrow(ChurchContentInputError);
  });
});

describe('BulletinService.archive', () => {
  it('레벨 90 이상이면 보관하고 FileObject는 건드리지 않는다', async () => {
    const transaction = transactionHarness(90);

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, bulletinId: BULLETIN_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.bulletin.updateMany).toHaveBeenCalledWith({
      where: { id: BULLETIN_ID, deleted_at: null },
      data: { deleted_at: NOW },
    });
    expect(transaction.fileObject.findFirst).not.toHaveBeenCalled();
  });

  it('레벨 80은 보관하지 못한다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, bulletinId: BULLETIN_ID }, NOW),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness(90);
    transaction.bulletin.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, bulletinId: BULLETIN_ID }, NOW),
    ).rejects.toThrow(ChurchContentConflictError);
  });
});

describe('BulletinService.restore', () => {
  it('레벨 100이면 보관된 주보를 복원한다', async () => {
    const transaction = transactionHarness(100);
    transaction.bulletin.findFirst.mockResolvedValue(storedBulletin({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      bulletinId: BULLETIN_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('레벨 90은 MEDIA_ARCHIVE가 있어도 복원하지 못한다', async () => {
    const transaction = transactionHarness(90);
    transaction.bulletin.findFirst.mockResolvedValue(storedBulletin({ deleted_at: NOW }));
    transaction.userPermissionGrant.findFirst.mockResolvedValue({ id: 91n });

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, bulletinId: BULLETIN_ID }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('보관되지 않은 주보는 복원 대상이 아니다', async () => {
    const transaction = transactionHarness(100);
    transaction.bulletin.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, bulletinId: BULLETIN_ID }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });
});
