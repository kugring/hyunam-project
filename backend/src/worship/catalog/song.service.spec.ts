import { Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { WorshipConflictError, WorshipForbiddenError, WorshipInputError } from '../shared';
import { SongService } from './song.service';

const ACTOR_ID = 7n;
const SONG_ID = 41n;
const NOW = new Date('2026-08-06T09:10:11.012Z');

function storedSong(overrides: Record<string, unknown> = {}) {
  return {
    id: SONG_ID,
    title: '주 은혜임을',
    artist: '어노인팅',
    default_key: 'G',
    tags: ['경배', '느린곡'],
    note: null,
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness(hasGrant = true) {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(hasGrant ? { id: 91n } : null) },
    song: {
      findFirst: jest.fn().mockResolvedValue(storedSong()),
      create: jest.fn().mockResolvedValue(storedSong()),
      update: jest.fn().mockResolvedValue(storedSong()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): SongService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new SongService(prisma);
}

describe('SongService.create 권한', () => {
  it('scope를 묻지 않고 ORG_MANAGE만 확인한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create({ actorUserId: ACTOR_ID, title: '주 은혜임을' });

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith({
      where: {
        grantee_user_id: ACTOR_ID,
        permission_code: 'ORG_MANAGE',
        deleted_at: null,
      },
      select: { id: true },
    });
  });

  it('ORG_MANAGE가 없으면 거절한다', async () => {
    const transaction = transactionHarness(false);

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '곡' }),
    ).rejects.toThrow(WorshipForbiddenError);
    expect(transaction.song.create).not.toHaveBeenCalled();
  });

  it('삭제된 User는 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '곡' }),
    ).rejects.toThrow(WorshipForbiddenError);
  });
});

describe('SongService.create 태그 정규화', () => {
  it('공백을 정리하고 중복을 없앤다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      title: '곡',
      tags: ['  경배  ', '느린곡', '경배'],
    });

    expect(transaction.song.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tags: ['경배', '느린곡'] }),
      }),
    );
  });

  it('빈 배열과 null은 모두 DbNull로 저장한다', async () => {
    const emptyArray = transactionHarness();
    await service(emptyArray).create({ actorUserId: ACTOR_ID, title: '곡', tags: [] });
    expect(emptyArray.song.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tags: Prisma.DbNull }) }),
    );

    const noTags = transactionHarness();
    await service(noTags).create({ actorUserId: ACTOR_ID, title: '곡' });
    expect(noTags.song.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tags: Prisma.DbNull }) }),
    );
  });

  it('문자열이 아니거나 길이를 벗어난 태그를 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '곡',
        tags: [7 as unknown as string],
      }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '곡', tags: ['   '] }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '곡', tags: ['가'.repeat(51)] }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('배열이 아니면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '곡',
        tags: '경배' as unknown as string[],
      }),
    ).rejects.toThrow(WorshipInputError);
  });
});

describe('SongService.create 입력 검증', () => {
  it('제목과 선택 필드를 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '  ' }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '가'.repeat(201) }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '곡',
        defaultKey: '가'.repeat(21),
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('선택 필드를 주지 않으면 null로 저장한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create({ actorUserId: ACTOR_ID, title: '곡' });

    expect(transaction.song.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ artist: null, default_key: null, note: null }),
      }),
    );
  });
});

describe('SongService.update', () => {
  const base = { actorUserId: ACTOR_ID, songId: SONG_ID };

  it('선택 필드를 null로 지울 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({ ...base, artist: null, tags: null });

    expect(transaction.song.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { artist: null, tags: Prisma.DbNull },
      }),
    );
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(service(transaction).update(base)).rejects.toThrow(WorshipInputError);
  });

  it('활성 곡이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.song.findFirst.mockResolvedValue(null);

    await expect(service(transaction).update({ ...base, title: '수정' })).rejects.toThrow(
      /활성 곡/,
    );
  });
});

describe('SongService.archive와 restore', () => {
  const base = { actorUserId: ACTOR_ID, songId: SONG_ID };

  it('보관해도 콘티 항목은 건드리지 않는다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(base, NOW);

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.song.updateMany).toHaveBeenCalledWith({
      where: { id: SONG_ID, deleted_at: null },
      data: { deleted_at: NOW },
    });
    expect(transaction).not.toHaveProperty('praiseSetlistItem');
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.song.updateMany.mockResolvedValue({ count: 0 });

    await expect(service(transaction).archive(base, NOW)).rejects.toThrow(WorshipConflictError);
  });

  it('보관된 곡을 복원한다', async () => {
    const transaction = transactionHarness();
    transaction.song.findFirst.mockResolvedValue(storedSong({ deleted_at: NOW }));

    const restored = await service(transaction).restore(base);

    expect(restored.deletedAt).toBeNull();
  });

  it('tags가 배열이 아니면 null로 돌려준다', async () => {
    const transaction = transactionHarness();
    transaction.song.findFirst.mockResolvedValue(storedSong({ deleted_at: NOW, tags: null }));

    const restored = await service(transaction).restore(base);

    expect(restored.tags).toBeNull();
  });
});
