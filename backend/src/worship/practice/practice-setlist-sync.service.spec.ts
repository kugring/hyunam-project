import { PracticeRoomStatus, PracticeVersionSource } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { WorshipConflictError, WorshipForbiddenError } from '../shared';
import { computePracticeSourceFingerprint } from './practice-fingerprint';
import { PracticeSetlistSyncService } from './practice-setlist-sync.service';
import { PracticeInvariantError } from './practice.errors';

const ACTOR_ID = 7n;
const ROOM_ID = 151n;
const ITEM_ID = 201n;
const VERSION_ID = 301n;
const SOURCE_ID = 71n;

function sourceItem(overrides: Record<string, unknown> = {}) {
  return {
    id: SOURCE_ID,
    sort_order: 1,
    performance_key: 'G',
    tempo_note: null,
    repeat_note: null,
    song: { title: '주 은혜임을', artist: '어노인팅' },
    sourceScoreFile: { id: 51n, checksum: 'a'.repeat(64), deleted_at: null },
    ...overrides,
  };
}

/** 서비스가 계산하는 것과 같은 방식으로 기대 fingerprint를 만든다. */
function fingerprintOf(item: ReturnType<typeof sourceItem>) {
  return computePracticeSourceFingerprint({
    kind: 'PRAISE_SETLIST_ITEM',
    sourceId: item.id,
    title: item.song.title,
    artist: item.song.artist,
    sortOrder: item.sort_order,
    performanceKey: item.performance_key,
    tempoNote: item.tempo_note,
    repeatNote: item.repeat_note,
    itemNote: null,
    fileId: item.sourceScoreFile?.id ?? null,
    fileChecksum: item.sourceScoreFile?.checksum ?? null,
  });
}

function roomItem(overrides: Record<string, unknown> = {}) {
  return {
    id: ITEM_ID,
    praise_setlist_item_id: SOURCE_ID,
    choir_setlist_piece_id: null,
    deleted_at: null,
    currentVersion: {
      id: VERSION_ID,
      version_number: 1,
      source_fingerprint: fingerprintOf(sourceItem()),
    },
    ...overrides,
  };
}

function transactionHarness(
  items: unknown[] = [sourceItem()],
  roomItems: unknown[] = [roomItem()],
) {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 91n }) },
    practiceRoom: {
      findFirst: jest.fn().mockImplementation(({ select }: { select: Record<string, unknown> }) =>
        // 접근 helper와 loadBoth가 서로 다른 select로 같은 방을 읽는다.
        'praiseSetlist' in select
          ? Promise.resolve({
              id: ROOM_ID,
              team_id: 11n,
              status: PracticeRoomStatus.OPEN,
              praiseSetlist: { praise: { id: 21n } },
              choirSetlist: null,
            })
          : Promise.resolve({ praise_setlist_id: 61n, choir_setlist_id: null }),
      ),
    },
    praiseSetlist: {
      findFirst: jest.fn().mockResolvedValue({ praise: { id: 21n, team_id: 11n }, items }),
    },
    practiceRoomItem: {
      findMany: jest.fn().mockResolvedValue(roomItems),
      create: jest.fn().mockResolvedValue({ id: 202n }),
      update: jest.fn().mockResolvedValue({}),
    },
    practiceItemVersion: { create: jest.fn().mockResolvedValue({ id: 302n }) },
  };
}

function uniqueViolationError() {
  return Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
}

function service(transaction: object): PracticeSetlistSyncService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new PracticeSetlistSyncService(prisma);
}

describe('PracticeSetlistSyncService.preview', () => {
  it('원본과 같으면 변경이 없다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).preview({ actorUserId: ACTOR_ID, practiceRoomId: ROOM_ID }),
    ).resolves.toEqual([]);
  });

  it('fingerprint가 다르면 CHANGED다', async () => {
    const transaction = transactionHarness([sourceItem({ performance_key: 'A' })]);

    const changes = await service(transaction).preview({
      actorUserId: ACTOR_ID,
      practiceRoomId: ROOM_ID,
    });

    expect(changes).toEqual([
      expect.objectContaining({
        changeType: 'CHANGED',
        practiceRoomItemId: ITEM_ID,
        praiseSetlistItemId: SOURCE_ID,
      }),
    ]);
  });

  it('원본에만 있으면 ADDED다', async () => {
    const transaction = transactionHarness([sourceItem(), sourceItem({ id: 72n, sort_order: 2 })]);

    const changes = await service(transaction).preview({
      actorUserId: ACTOR_ID,
      practiceRoomId: ROOM_ID,
    });

    expect(changes).toEqual([
      expect.objectContaining({ changeType: 'ADDED', practiceRoomItemId: null }),
    ]);
  });

  it('방에만 있으면 REMOVED다', async () => {
    const transaction = transactionHarness([]);

    const changes = await service(transaction).preview({
      actorUserId: ACTOR_ID,
      practiceRoomId: ROOM_ID,
    });

    expect(changes).toEqual([
      expect.objectContaining({ changeType: 'REMOVED', practiceRoomItemId: ITEM_ID }),
    ]);
  });

  it('보관된 곡이 원본에 다시 있으면 RESTORED다', async () => {
    const transaction = transactionHarness(
      [sourceItem()],
      [roomItem({ deleted_at: new Date('2026-08-05T00:00:00.000Z') })],
    );

    const changes = await service(transaction).preview({
      actorUserId: ACTOR_ID,
      practiceRoomId: ROOM_ID,
    });

    expect(changes).toEqual([
      expect.objectContaining({ changeType: 'RESTORED', practiceRoomItemId: ITEM_ID }),
    ]);
  });

  it('읽기 전용이라 DB를 바꾸지 않는다', async () => {
    const transaction = transactionHarness([sourceItem({ performance_key: 'A' })]);

    await service(transaction).preview({ actorUserId: ACTOR_ID, practiceRoomId: ROOM_ID });

    expect(transaction.practiceRoomItem.create).not.toHaveBeenCalled();
    expect(transaction.practiceRoomItem.update).not.toHaveBeenCalled();
    expect(transaction.practiceItemVersion.create).not.toHaveBeenCalled();
  });

  it('권한이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).preview({ actorUserId: ACTOR_ID, practiceRoomId: ROOM_ID }),
    ).rejects.toThrow(WorshipForbiddenError);
  });
});

describe('PracticeSetlistSyncService.import', () => {
  const base = { actorUserId: ACTOR_ID, practiceRoomId: ROOM_ID };

  it('변경이 없으면 아무것도 하지 않는다', async () => {
    const transaction = transactionHarness();

    await expect(service(transaction).import({ ...base, expectedChangeCount: 0 })).resolves.toEqual(
      { added: 0, removed: 0, restored: 0, changed: 0 },
    );
    expect(transaction.practiceItemVersion.create).not.toHaveBeenCalled();
  });

  it('CHANGED는 SETLIST_SYNC 버전을 쌓고 번호를 올린다', async () => {
    const transaction = transactionHarness([sourceItem({ performance_key: 'A' })]);

    await expect(service(transaction).import({ ...base, expectedChangeCount: 1 })).resolves.toEqual(
      { added: 0, removed: 0, restored: 0, changed: 1 },
    );
    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          version_source: PracticeVersionSource.SETLIST_SYNC,
          version_number: 2,
          previous_version_id: VERSION_ID,
          performance_key: 'A',
        }),
      }),
    );
  });

  it('ADDED는 곡을 만들고 v1을 붙인다', async () => {
    const transaction = transactionHarness([sourceItem(), sourceItem({ id: 72n, sort_order: 2 })]);

    await expect(service(transaction).import({ ...base, expectedChangeCount: 1 })).resolves.toEqual(
      { added: 1, removed: 0, restored: 0, changed: 0 },
    );
    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ version_number: 1, previous_version_id: null }),
      }),
    );
  });

  it('REMOVED는 곡만 보관하고 버전을 만들지 않는다', async () => {
    const transaction = transactionHarness([]);

    await expect(service(transaction).import({ ...base, expectedChangeCount: 1 })).resolves.toEqual(
      { added: 0, removed: 1, restored: 0, changed: 0 },
    );
    expect(transaction.practiceItemVersion.create).not.toHaveBeenCalled();
    expect(transaction.practiceRoomItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ITEM_ID },
        data: expect.objectContaining({ deleted_at: expect.any(Date) }),
      }),
    );
  });

  it('RESTORED는 같은 곡을 되살리고 새 버전을 붙인다', async () => {
    const transaction = transactionHarness(
      [sourceItem()],
      [roomItem({ deleted_at: new Date('2026-08-05T00:00:00.000Z') })],
    );

    await expect(service(transaction).import({ ...base, expectedChangeCount: 1 })).resolves.toEqual(
      { added: 0, removed: 0, restored: 1, changed: 0 },
    );
    // 새로 만들지 않고 같은 행을 되살린다.
    expect(transaction.practiceRoomItem.create).not.toHaveBeenCalled();
    expect(transaction.practiceRoomItem.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: ITEM_ID }, data: { deleted_at: null } }),
    );
  });

  it('미리보기 이후 원본이 또 바뀌면 충돌로 거절한다', async () => {
    const transaction = transactionHarness([sourceItem({ performance_key: 'A' })]);

    await expect(service(transaction).import({ ...base, expectedChangeCount: 0 })).rejects.toThrow(
      WorshipConflictError,
    );
    expect(transaction.practiceItemVersion.create).not.toHaveBeenCalled();
  });

  it('OPEN이 아닌 방은 가져올 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.practiceRoom.findFirst.mockResolvedValue({
      id: ROOM_ID,
      team_id: 11n,
      status: PracticeRoomStatus.CLOSED,
      praiseSetlist: { praise: { id: 21n } },
      choirSetlist: null,
    });

    await expect(service(transaction).import({ ...base, expectedChangeCount: 0 })).rejects.toThrow(
      PracticeInvariantError,
    );
  });

  it('expectedChangeCount를 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(service(transaction).import({ ...base, expectedChangeCount: -1 })).rejects.toThrow(
      PracticeInvariantError,
    );
    await expect(
      service(transaction).import({ ...base, expectedChangeCount: 1.5 }),
    ).rejects.toThrow(PracticeInvariantError);
  });
});

describe('PracticeSetlistSyncService.import 버전 번호 유일', () => {
  it('같은 번호가 이미 있으면 충돌로 처리한다', async () => {
    const transaction = transactionHarness([sourceItem({ performance_key: 'A' })]);
    transaction.practiceItemVersion.create.mockRejectedValue(uniqueViolationError());

    await expect(
      service(transaction).import({
        actorUserId: ACTOR_ID,
        practiceRoomId: ROOM_ID,
        expectedChangeCount: 1,
      }),
    ).rejects.toThrow(WorshipConflictError);
  });
});
