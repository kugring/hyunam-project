import type { PrismaService } from '@/common/database';

import {
  ChurchContentConflictError,
  ChurchContentForbiddenError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
} from './church-content.errors';
import { ResourceFileService } from './resource-file.service';

const ACTOR_ID = 7n;
const OTHER_ID = 8n;
const RESOURCE_ID = 71n;
const FILE_ID = 51n;
const NOW = new Date('2026-08-04T09:10:11.012Z');

function storedResource(overrides: Record<string, unknown> = {}) {
  return {
    id: RESOURCE_ID,
    title: '2026 교육 자료',
    description: null,
    category: null,
    file_id: FILE_ID,
    created_by_user_id: ACTOR_ID,
    created_at: new Date('2026-06-01T09:00:00.000Z'),
    file: { original_name: 'guide.pdf', size: 1024n },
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
    resourceFile: {
      findFirst: jest.fn().mockResolvedValue(storedResource()),
      create: jest.fn().mockResolvedValue(storedResource()),
      update: jest.fn().mockResolvedValue(storedResource()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): ResourceFileService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new ResourceFileService(prisma);
}

describe('ResourceFileService.create', () => {
  it('설명과 분류 없이 만들 수 있다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      title: '2026 교육 자료',
      fileId: FILE_ID,
    });

    expect(transaction.resourceFile.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          title: '2026 교육 자료',
          description: null,
          category: null,
          file_id: FILE_ID,
          created_by_user_id: ACTOR_ID,
        },
      }),
    );
  });

  it('설명과 분류를 trim해서 저장한다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      title: '자료',
      fileId: FILE_ID,
      description: '  교육부 배포본  ',
      category: '  교육  ',
    });

    expect(transaction.resourceFile.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ description: '교육부 배포본', category: '교육' }),
      }),
    );
  });

  it('빈 문자열 분류는 거절한다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '자료',
        fileId: FILE_ID,
        category: '   ',
      }),
    ).rejects.toThrow(ChurchContentInputError);
  });

  it('분류는 100자를 넘을 수 없다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '자료',
        fileId: FILE_ID,
        category: '가'.repeat(101),
      }),
    ).rejects.toThrow(ChurchContentInputError);
  });

  it('레벨도 위임도 없으면 거절한다', async () => {
    const transaction = transactionHarness(50);

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '자료', fileId: FILE_ID }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('삭제된 FileObject는 연결하지 못한다', async () => {
    const transaction = transactionHarness(80);
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '자료', fileId: FILE_ID }),
    ).rejects.toThrow(ChurchContentInputError);
  });
});

describe('ResourceFileService.update', () => {
  it('설명을 null로 지울 수 있다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      resourceFileId: RESOURCE_ID,
      description: null,
    });

    expect(transaction.resourceFile.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { description: null } }),
    );
  });

  it('타인 자료는 레벨 90이 필요하다', async () => {
    const transaction = transactionHarness(80);
    transaction.resourceFile.findFirst.mockResolvedValue(
      storedResource({ created_by_user_id: OTHER_ID }),
    );

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        resourceFileId: RESOURCE_ID,
        title: '수정',
      }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('타인 자료도 MEDIA_EDIT_ANY 위임이 있으면 수정한다', async () => {
    const transaction = transactionHarness(50);
    transaction.resourceFile.findFirst.mockResolvedValue(
      storedResource({ created_by_user_id: OTHER_ID }),
    );
    transaction.userPermissionGrant.findFirst.mockResolvedValue({ id: 91n });

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        resourceFileId: RESOURCE_ID,
        title: '수정',
      }),
    ).resolves.toBeDefined();
  });

  it('바꿀 필드가 없으면 거절한다', async () => {
    const transaction = transactionHarness(90);

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, resourceFileId: RESOURCE_ID }),
    ).rejects.toThrow(ChurchContentInputError);
  });

  it('활성 자료가 없으면 거절한다', async () => {
    const transaction = transactionHarness(90);
    transaction.resourceFile.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        resourceFileId: RESOURCE_ID,
        title: 'x',
      }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });
});

describe('ResourceFileService.archive와 restore', () => {
  it('레벨 90 이상이 보관하고 FileObject는 건드리지 않는다', async () => {
    const transaction = transactionHarness(90);

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, resourceFileId: RESOURCE_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.fileObject.findFirst).not.toHaveBeenCalled();
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness(90);
    transaction.resourceFile.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, resourceFileId: RESOURCE_ID }, NOW),
    ).rejects.toThrow(ChurchContentConflictError);
  });

  it('레벨 100만 복원한다', async () => {
    const transaction = transactionHarness(100);
    transaction.resourceFile.findFirst.mockResolvedValue(storedResource({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      resourceFileId: RESOURCE_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('레벨 90은 복원하지 못한다', async () => {
    const transaction = transactionHarness(90);
    transaction.resourceFile.findFirst.mockResolvedValue(storedResource({ deleted_at: NOW }));

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, resourceFileId: RESOURCE_ID }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });
});
