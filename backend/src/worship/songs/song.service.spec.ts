import { Prisma, TagKind } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  SongConflictError,
  SongForbiddenError,
  SongInputError,
  SongNotFoundError,
} from './song.errors';
import { SongService } from './song.service';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function transactionHarness() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 5n }) },
    song: {
      findFirst: jest.fn().mockResolvedValue({ primary_title: '약할 때 강함되시네' }),
      create: jest.fn().mockResolvedValue({ id: 81n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    songAlias: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 141n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    tag: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 151n }),
    },
    songTag: {
      create: jest.fn().mockResolvedValue({ id: 161n }),
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
  };
}

function prismaWith(transaction: ReturnType<typeof transactionHarness>) {
  return {
    $transaction: jest.fn().mockImplementation((fn: (tx: unknown) => unknown) => fn(transaction)),
  } as unknown as PrismaService;
}

describe('SongService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('곡을 만들며 별칭을 순서대로 붙인다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWith(transaction);

    await expect(
      new SongService(prisma).create({
        actorUserId: 11n,
        primaryTitle: '  약할 때 강함되시네  ',
        aliases: ['주 나의 모든 것'],
      }),
    ).resolves.toEqual({ songId: 81n });

    expect(transaction.song.create.mock.calls[0][0].data.primary_title).toBe(
      '약할 때 강함되시네',
    );
    expect(transaction.songAlias.create.mock.calls[0][0].data).toEqual({
      song_id: 81n,
      title: '주 나의 모든 것',
      sort_order: 1,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('Song에는 아티스트·키 필드가 없다 — Rendition이 소유한다', async () => {
    const transaction = transactionHarness();

    await new SongService(prismaWith(transaction)).create({
      actorUserId: 11n,
      primaryTitle: '약할 때 강함되시네',
    });

    const data = transaction.song.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('artist');
    expect(data).not.toHaveProperty('default_key');
    expect(data).not.toHaveProperty('tags');
  });

  it('대표 제목과 같은 별칭은 넣지 않는다', async () => {
    await expect(
      new SongService(prismaWith(transactionHarness())).create({
        actorUserId: 11n,
        primaryTitle: '약할 때 강함되시네',
        aliases: ['약할 때 강함되시네'],
      }),
    ).rejects.toBeInstanceOf(SongInputError);
  });

  it('중복 별칭을 거부한다', async () => {
    await expect(
      new SongService(prismaWith(transactionHarness())).create({
        actorUserId: 11n,
        primaryTitle: '약할 때 강함되시네',
        aliases: ['주 나의 모든 것', '주 나의 모든 것'],
      }),
    ).rejects.toBeInstanceOf(SongInputError);
  });

  it('대표 제목을 자기 별칭과 같게 바꾸지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.songAlias.findFirst.mockResolvedValueOnce({ id: 141n });

    await expect(
      new SongService(prismaWith(transaction)).update({
        actorUserId: 11n,
        songId: 81n,
        primaryTitle: '주 나의 모든 것',
      }),
    ).rejects.toBeInstanceOf(SongConflictError);
    expect(transaction.song.updateMany).not.toHaveBeenCalled();
  });

  it('ORG_MANAGE grant가 하나도 없으면 거부한다 — scope는 보지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValueOnce(null);

    await expect(
      new SongService(prismaWith(transaction)).create({
        actorUserId: 11n,
        primaryTitle: '약할 때 강함되시네',
      }),
    ).rejects.toBeInstanceOf(SongForbiddenError);
    // scope_id·scope_type 조건 없이 ORG_MANAGE 하나만 본다
    expect(transaction.userPermissionGrant.findFirst.mock.calls[0][0].where).toEqual({
      grantee_user_id: 11n,
      permission_code: 'ORG_MANAGE',
      deleted_at: null,
    });
  });

  it('태그는 통째 교체하고 전역 사전을 재사용한다', async () => {
    const transaction = transactionHarness();
    transaction.tag.findFirst
      .mockResolvedValueOnce({ id: 150n })
      .mockResolvedValueOnce(null);

    const result = await new SongService(prismaWith(transaction)).replaceTags(
      {
        actorUserId: 11n,
        songId: 81n,
        tags: [
          { name: '기도', kind: TagKind.USE },
          { name: '모던워십', kind: TagKind.GENRE },
        ],
      },
      NOW,
    );

    expect(result).toEqual({ tagCount: 2 });
    // 기존 연결을 먼저 접는다
    expect(transaction.songTag.updateMany).toHaveBeenCalledWith({
      where: { song_id: 81n, deleted_at: null },
      data: { deleted_at: NOW },
    });
    // 있는 태그는 재사용, 없는 태그만 만든다
    expect(transaction.tag.create).toHaveBeenCalledTimes(1);
    expect(transaction.songTag.create).toHaveBeenCalledTimes(2);
  });

  it('같은 종류·이름 태그 중복을 거부한다', async () => {
    await expect(
      new SongService(prismaWith(transactionHarness())).replaceTags(
        {
          actorUserId: 11n,
          songId: 81n,
          tags: [
            { name: '기도', kind: TagKind.USE },
            { name: '기도', kind: TagKind.USE },
          ],
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(SongInputError);
  });

  it('종류가 다르면 같은 이름을 허용한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new SongService(prismaWith(transaction)).replaceTags(
        {
          actorUserId: 11n,
          songId: 81n,
          tags: [
            { name: '경배', kind: TagKind.MOOD },
            { name: '경배', kind: TagKind.USE },
          ],
        },
        NOW,
      ),
    ).resolves.toEqual({ tagCount: 2 });
  });

  it('없는 별칭 삭제는 404다', async () => {
    const transaction = transactionHarness();
    transaction.songAlias.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      new SongService(prismaWith(transaction)).removeAlias(
        { actorUserId: 11n, songId: 81n, aliasId: 141n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(SongNotFoundError);
  });

  it('보관은 참조 중인 콘티를 건드리지 않는다', async () => {
    const transaction = transactionHarness();

    await new SongService(prismaWith(transaction)).archive(
      { actorUserId: 11n, songId: 81n },
      NOW,
    );

    expect(transaction.song.updateMany).toHaveBeenCalledWith({
      where: { id: 81n, deleted_at: null },
      data: { deleted_at: NOW },
    });
  });
});
