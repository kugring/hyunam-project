import { PartCode } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { RenditionService } from './rendition.service';
import { SongConflictError, SongInputError, SongNotFoundError } from './song.errors';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function transactionHarness() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 5n }) },
    song: { findFirst: jest.fn().mockResolvedValue({ id: 81n }) },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: 201n }) },
    rendition: {
      findFirst: jest.fn().mockResolvedValue({ id: 171n, song_id: 81n }),
      create: jest.fn().mockResolvedValue({ id: 171n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    renditionScore: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 181n }),
    },
    part: {
      create: jest.fn().mockResolvedValue({ id: 191n }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    trackStep: { findFirst: jest.fn().mockResolvedValue(null) },
  };
}

function prismaWith(transaction: ReturnType<typeof transactionHarness>) {
  return {
    $transaction: jest.fn().mockImplementation((fn: (tx: unknown) => unknown) => fn(transaction)),
  } as unknown as PrismaService;
}

describe('RenditionService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('출처본이 아티스트·원키·유튜브를 소유한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new RenditionService(prismaWith(transaction)).create({
        actorUserId: 11n,
        songId: 81n,
        artist: '마커스워십',
        originalKey: 'E',
        durationSeconds: 312,
        youtubeUrl: 'https://youtu.be/abc',
      }),
    ).resolves.toEqual({ renditionId: 171n });

    expect(transaction.rendition.create.mock.calls[0][0].data).toMatchObject({
      song_id: 81n,
      artist: '마커스워십',
      original_key: 'E',
      duration_seconds: 312,
      youtube_url: 'https://youtu.be/abc',
      is_primary: false,
    });
  });

  it('대표로 만들면 기존 대표를 내린다 — 한 곡에 대표는 최대 하나', async () => {
    const transaction = transactionHarness();

    await new RenditionService(prismaWith(transaction)).create({
      actorUserId: 11n,
      songId: 81n,
      isPrimary: true,
    });

    expect(transaction.rendition.updateMany).toHaveBeenCalledWith({
      where: { song_id: 81n, is_primary: true, deleted_at: null },
      data: { is_primary: false },
    });
  });

  it('setPrimary는 자기 자신을 내리지 않는다', async () => {
    const transaction = transactionHarness();

    await new RenditionService(prismaWith(transaction)).setPrimary({
      actorUserId: 11n,
      renditionId: 171n,
    });

    expect(transaction.rendition.updateMany.mock.calls[0][0].where).toEqual({
      song_id: 81n,
      is_primary: true,
      deleted_at: null,
      id: { not: 171n },
    });
  });

  it('악보마다 자기 코드 키를 가진다 — 출처본 원키와 별개다', async () => {
    const transaction = transactionHarness();

    await new RenditionService(prismaWith(transaction)).addScore({
      actorUserId: 11n,
      renditionId: 171n,
      fileId: 201n,
      key: 'C',
      pageCount: 3,
    });

    expect(transaction.renditionScore.create.mock.calls[0][0].data).toEqual({
      rendition_id: 171n,
      file_id: 201n,
      key: 'C',
      page_count: 3,
      sort_order: 1,
    });
  });

  it('없는 파일은 악보로 붙이지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.fileObject.findFirst.mockResolvedValueOnce(null);

    await expect(
      new RenditionService(prismaWith(transaction)).addScore({
        actorUserId: 11n,
        renditionId: 171n,
        fileId: 201n,
      }),
    ).rejects.toBeInstanceOf(SongNotFoundError);
  });

  it('곡 구조는 순서대로 통째 교체한다', async () => {
    const transaction = transactionHarness();

    const result = await new RenditionService(prismaWith(transaction)).replaceParts(
      {
        actorUserId: 11n,
        renditionId: 171n,
        parts: [
          { code: PartCode.INTRO },
          { code: PartCode.A },
          { code: PartCode.B },
          { code: PartCode.INTERLUDE, label: '간주' },
        ],
      },
      NOW,
    );

    expect(result).toEqual({ partCount: 4 });
    expect(transaction.part.updateMany).toHaveBeenCalledWith({
      where: { rendition_id: 171n, deleted_at: null },
      data: { deleted_at: NOW },
    });
    expect(transaction.part.create).toHaveBeenCalledTimes(4);
    expect(transaction.part.create.mock.calls[3][0].data).toMatchObject({
      code: PartCode.INTERLUDE,
      label: '간주',
      sort_order: 4,
    });
  });

  it('진행표가 이 곡 구조를 쓰고 있으면 통째 교체를 막는다', async () => {
    const transaction = transactionHarness();
    transaction.trackStep.findFirst.mockResolvedValueOnce({ id: 95n });

    await expect(
      new RenditionService(prismaWith(transaction)).replaceParts(
        { actorUserId: 11n, renditionId: 171n, parts: [{ code: PartCode.A }] },
        NOW,
      ),
    ).rejects.toBeInstanceOf(SongConflictError);
    expect(transaction.part.updateMany).not.toHaveBeenCalled();
  });

  it('https가 아닌 유튜브 주소를 거부한다', async () => {
    await expect(
      new RenditionService(prismaWith(transactionHarness())).create({
        actorUserId: 11n,
        songId: 81n,
        youtubeUrl: 'http://youtu.be/abc',
      }),
    ).rejects.toBeInstanceOf(SongInputError);
  });

  it('보관하면 대표 표시도 함께 내린다', async () => {
    const transaction = transactionHarness();

    await new RenditionService(prismaWith(transaction)).archive(
      { actorUserId: 11n, renditionId: 171n },
      NOW,
    );

    expect(transaction.rendition.updateMany).toHaveBeenCalledWith({
      where: { id: 171n, deleted_at: null },
      data: { deleted_at: NOW, is_primary: false },
    });
  });
});
