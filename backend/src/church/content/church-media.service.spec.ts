import { ChurchMediaSourceType, ChurchMediaType } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  ChurchContentConflictError,
  ChurchContentForbiddenError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
} from './church-content.errors';
import { ChurchMediaService } from './church-media.service';
import { ChurchMediaSourceError } from './church-media.errors';

const ACTOR_ID = 7n;
const OTHER_ID = 8n;
const MEDIA_ID = 81n;
const FILE_ID = 51n;
const YOUTUBE_URL = 'https://www.youtube.com/watch?v=abc123';
const SERVICE_DATE = new Date('2026-08-04T00:00:00.000Z');
const NOW = new Date('2026-08-04T09:10:11.012Z');

function storedMedia(overrides: Record<string, unknown> = {}) {
  return {
    id: MEDIA_ID,
    media_type: ChurchMediaType.SERMON,
    title: '8월 첫째 주 설교',
    description: null,
    service_date: SERVICE_DATE,
    source_type: ChurchMediaSourceType.YOUTUBE_LINK,
    external_url: YOUTUBE_URL,
    file_id: null,
    preacher_user_id: null,
    preacher_name: null,
    preacher: null,
    created_by_user_id: ACTOR_ID,
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness(authorityLevel = 100) {
  return {
    user: {
      findFirst: jest.fn().mockResolvedValue({
        churchPosition: { authority_level: authorityLevel, deleted_at: null },
      }),
    },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(null) },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: FILE_ID }) },
    churchMedia: {
      findFirst: jest.fn().mockResolvedValue(storedMedia()),
      create: jest.fn().mockResolvedValue(storedMedia()),
      update: jest.fn().mockResolvedValue(storedMedia()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): ChurchMediaService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new ChurchMediaService(prisma);
}

describe('ChurchMediaService.create', () => {
  it('YOUTUBE_LINK 영상을 만들고 file_id를 null로 저장한다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      mediaType: ChurchMediaType.SERMON,
      title: '  8월 첫째 주 설교  ',
      serviceDate: SERVICE_DATE,
      sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
      externalUrl: YOUTUBE_URL,
    });

    expect(transaction.churchMedia.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          media_type: ChurchMediaType.SERMON,
          title: '8월 첫째 주 설교',
          description: null,
          service_date: SERVICE_DATE,
          source_type: ChurchMediaSourceType.YOUTUBE_LINK,
          external_url: YOUTUBE_URL,
          file_id: null,
          preacher_user_id: null,
          preacher_name: null,
          created_by_user_id: ACTOR_ID,
        },
      }),
    );
    // YOUTUBE_LINK는 FileObject를 조회하지 않는다.
    expect(transaction.fileObject.findFirst).not.toHaveBeenCalled();
  });

  it('FILE 영상은 활성 FileObject를 요구한다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      mediaType: ChurchMediaType.SPECIAL_EVENT,
      title: '특별집회',
      serviceDate: SERVICE_DATE,
      sourceType: ChurchMediaSourceType.FILE,
      fileId: FILE_ID,
      preacherUserId: null,
      preacherName: null,
    });

    expect(transaction.fileObject.findFirst).toHaveBeenCalledWith({
      where: { id: FILE_ID, deleted_at: null },
      select: { id: true },
    });
    expect(transaction.churchMedia.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          source_type: ChurchMediaSourceType.FILE,
          external_url: null,
          file_id: FILE_ID,
          preacher_user_id: null,
          preacher_name: null,
        }),
      }),
    );
  });

  it('삭제된 FileObject는 연결하지 못한다', async () => {
    const transaction = transactionHarness(80);
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        mediaType: ChurchMediaType.SERMON,
        title: '설교',
        serviceDate: SERVICE_DATE,
        sourceType: ChurchMediaSourceType.FILE,
        fileId: FILE_ID,
        preacherUserId: null,
        preacherName: null,
      }),
    ).rejects.toThrow(ChurchContentInputError);
    expect(transaction.churchMedia.create).not.toHaveBeenCalled();
  });

  it('CHECK를 위반하는 조합은 DB에 닿기 전에 거절한다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        mediaType: ChurchMediaType.SERMON,
        title: '설교',
        serviceDate: SERVICE_DATE,
        sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
        externalUrl: YOUTUBE_URL,
        fileId: FILE_ID,
        preacherUserId: null,
        preacherName: null,
      }),
    ).rejects.toThrow(ChurchMediaSourceError);
    expect(transaction.churchMedia.create).not.toHaveBeenCalled();
  });

  it('레벨도 위임도 없으면 거절한다', async () => {
    const transaction = transactionHarness(50);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        mediaType: ChurchMediaType.SERMON,
        title: '설교',
        serviceDate: SERVICE_DATE,
        sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
        externalUrl: YOUTUBE_URL,
      }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });
});

describe('ChurchMediaService.update', () => {
  it('source 전환 시 세 컬럼을 한 묶음으로 쓴다', async () => {
    const transaction = transactionHarness(90);

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      churchMediaId: MEDIA_ID,
      sourceType: ChurchMediaSourceType.FILE,
      fileId: FILE_ID,
      preacherUserId: null,
      preacherName: null,
    });

    expect(transaction.churchMedia.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          source_type: ChurchMediaSourceType.FILE,
          external_url: null,
          file_id: FILE_ID,
          preacher_user_id: null,
          preacher_name: null,
        },
      }),
    );
  });

  it('source_type만 바꾸면 거절한다', async () => {
    const transaction = transactionHarness(90);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        churchMediaId: MEDIA_ID,
        sourceType: ChurchMediaSourceType.FILE,
      }),
    ).rejects.toThrow(ChurchMediaSourceError);
    expect(transaction.churchMedia.update).not.toHaveBeenCalled();
  });

  it('source를 건드리지 않는 수정은 source 컬럼을 쓰지 않는다', async () => {
    const transaction = transactionHarness(90);

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      churchMediaId: MEDIA_ID,
      title: '수정한 제목',
      mediaType: ChurchMediaType.SPECIAL_EVENT,
    });

    expect(transaction.churchMedia.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { media_type: ChurchMediaType.SPECIAL_EVENT, title: '수정한 제목' },
      }),
    );
  });

  it('FILE로 전환할 때도 활성 FileObject를 요구한다', async () => {
    const transaction = transactionHarness(90);
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        churchMediaId: MEDIA_ID,
        sourceType: ChurchMediaSourceType.FILE,
        fileId: FILE_ID,
        preacherUserId: null,
        preacherName: null,
      }),
    ).rejects.toThrow(ChurchContentInputError);
    expect(transaction.churchMedia.update).not.toHaveBeenCalled();
  });

  it('타인 영상은 레벨 90이 필요하다', async () => {
    const transaction = transactionHarness(80);
    transaction.churchMedia.findFirst.mockResolvedValue(
      storedMedia({ created_by_user_id: OTHER_ID }),
    );

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        churchMediaId: MEDIA_ID,
        title: '수정',
      }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness(90);

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, churchMediaId: MEDIA_ID }),
    ).rejects.toThrow(ChurchContentInputError);
  });

  it('활성 영상이 없으면 거절한다', async () => {
    const transaction = transactionHarness(90);
    transaction.churchMedia.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        churchMediaId: MEDIA_ID,
        title: '수정',
      }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });
});

describe('ChurchMediaService.archive와 restore', () => {
  it('레벨 90 이상이 보관하고 FileObject는 건드리지 않는다', async () => {
    const transaction = transactionHarness(90);

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, churchMediaId: MEDIA_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.fileObject.findFirst).not.toHaveBeenCalled();
  });

  it('레벨 80은 보관하지 못한다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, churchMediaId: MEDIA_ID }, NOW),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness(90);
    transaction.churchMedia.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, churchMediaId: MEDIA_ID }, NOW),
    ).rejects.toThrow(ChurchContentConflictError);
  });

  it('레벨 100만 복원한다', async () => {
    const transaction = transactionHarness(100);
    transaction.churchMedia.findFirst.mockResolvedValue(storedMedia({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      churchMediaId: MEDIA_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('레벨 90은 MEDIA_ARCHIVE가 있어도 복원하지 못한다', async () => {
    const transaction = transactionHarness(90);
    transaction.churchMedia.findFirst.mockResolvedValue(storedMedia({ deleted_at: NOW }));
    transaction.userPermissionGrant.findFirst.mockResolvedValue({ id: 91n });

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, churchMediaId: MEDIA_ID }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });
});
