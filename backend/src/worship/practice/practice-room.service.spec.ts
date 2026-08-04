import { PermissionScopeType, PracticeRoomStatus, PracticeVersionSource } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { WorshipForbiddenError, WorshipInputError, WorshipNotFoundError } from '../shared';
import { PracticeRoomService } from './practice-room.service';
import { PracticeInvariantError } from './practice.errors';

const ACTOR_ID = 7n;
const TEAM_ID = 11n;
const PRAISE_ID = 21n;
const CHOIR_ID = 22n;
const PRAISE_SETLIST_ID = 61n;
const CHOIR_SETLIST_ID = 111n;
const ROOM_ID = 151n;
const NOW = new Date('2026-08-05T09:10:11.012Z');

function praiseSetlist(items: unknown[] = [praiseItem()]) {
  return { praise: { id: PRAISE_ID, team_id: TEAM_ID }, items };
}

function praiseItem(overrides: Record<string, unknown> = {}) {
  return {
    id: 71n,
    sort_order: 1,
    performance_key: 'G',
    tempo_note: null,
    repeat_note: null,
    song: { title: '주 은혜임을', artist: '어노인팅' },
    sourceScoreFile: { id: 51n, checksum: 'a'.repeat(64), deleted_at: null },
    ...overrides,
  };
}

function choirSetlist(pieces: unknown[] = [choirPiece()]) {
  return { choir: { id: CHOIR_ID, team_id: TEAM_ID }, pieces };
}

function choirPiece(overrides: Record<string, unknown> = {}) {
  return {
    id: 121n,
    title: '주 하나님 지으신 모든 세계',
    sort_order: 1,
    note: '4부 합창',
    scoreFile: { id: 52n, checksum: 'b'.repeat(64), deleted_at: null },
    ...overrides,
  };
}

function transactionHarness() {
  let nextItemId = 200n;
  let nextVersionId = 300n;
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 91n }) },
    praiseSetlist: { findFirst: jest.fn().mockResolvedValue(praiseSetlist()) },
    choirSetlist: { findFirst: jest.fn().mockResolvedValue(choirSetlist()) },
    practiceRoom: {
      create: jest.fn().mockResolvedValue({
        id: ROOM_ID,
        team_id: TEAM_ID,
        praise_setlist_id: PRAISE_SETLIST_ID,
        choir_setlist_id: null,
        status: PracticeRoomStatus.OPEN,
        opened_by_user_id: ACTOR_ID,
        opened_at: NOW,
      }),
    },
    practiceRoomItem: {
      create: jest.fn().mockImplementation(() => Promise.resolve({ id: (nextItemId += 1n) })),
      update: jest.fn().mockResolvedValue({}),
    },
    practiceItemVersion: {
      create: jest.fn().mockImplementation(() => Promise.resolve({ id: (nextVersionId += 1n) })),
    },
  };
}

function service(transaction: object): PracticeRoomService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new PracticeRoomService(prisma);
}

describe('PracticeRoomService.open 원본 선택', () => {
  it('찬양팀 콘티와 성가대 콘티를 함께 주면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).open(
        {
          actorUserId: ACTOR_ID,
          praiseSetlistId: PRAISE_SETLIST_ID,
          choirSetlistId: CHOIR_SETLIST_ID,
        },
        NOW,
      ),
    ).rejects.toThrow(PracticeInvariantError);
    expect(transaction.practiceRoom.create).not.toHaveBeenCalled();
  });

  it('둘 다 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).open({ actorUserId: ACTOR_ID }, NOW),
    ).rejects.toThrow(PracticeInvariantError);
  });

  it('활성 콘티가 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).open(
        { actorUserId: ACTOR_ID, praiseSetlistId: PRAISE_SETLIST_ID },
        NOW,
      ),
    ).rejects.toThrow(WorshipNotFoundError);
  });

  it('활성 곡이 없는 콘티로는 열 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.findFirst.mockResolvedValue(praiseSetlist([]));

    await expect(
      service(transaction).open(
        { actorUserId: ACTOR_ID, praiseSetlistId: PRAISE_SETLIST_ID },
        NOW,
      ),
    ).rejects.toThrow(PracticeInvariantError);
    expect(transaction.practiceRoom.create).not.toHaveBeenCalled();
  });

  it('actorUserId를 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).open({ actorUserId: 0n, praiseSetlistId: PRAISE_SETLIST_ID }, NOW),
    ).rejects.toThrow(WorshipInputError);
  });
});

describe('PracticeRoomService.open 권한', () => {
  it('찬양팀 콘티는 PRAISE scope 권한을 요구한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).open(
      { actorUserId: ACTOR_ID, praiseSetlistId: PRAISE_SETLIST_ID },
      NOW,
    );

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
            { scope_type: PermissionScopeType.PRAISE, scope_id: PRAISE_ID },
          ],
        }),
      }),
    );
  });

  it('성가대 콘티는 CHOIR scope 권한을 요구한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).open(
      { actorUserId: ACTOR_ID, choirSetlistId: CHOIR_SETLIST_ID },
      NOW,
    );

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
            { scope_type: PermissionScopeType.CHOIR, scope_id: CHOIR_ID },
          ],
        }),
      }),
    );
  });

  it('권한이 없으면 방을 만들지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).open(
        { actorUserId: ACTOR_ID, praiseSetlistId: PRAISE_SETLIST_ID },
        NOW,
      ),
    ).rejects.toThrow(WorshipForbiddenError);
    expect(transaction.practiceRoom.create).not.toHaveBeenCalled();
  });
});

describe('PracticeRoomService.open 스냅샷', () => {
  it('team_id를 입력받지 않고 콘티가 속한 조직에서 가져온다', async () => {
    const transaction = transactionHarness();

    const room = await service(transaction).open(
      { actorUserId: ACTOR_ID, praiseSetlistId: PRAISE_SETLIST_ID },
      NOW,
    );

    expect(room.teamId).toBe(TEAM_ID);
    expect(transaction.practiceRoom.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          team_id: TEAM_ID,
          praise_setlist_id: PRAISE_SETLIST_ID,
          choir_setlist_id: null,
          status: PracticeRoomStatus.OPEN,
          opened_by_user_id: ACTOR_ID,
          opened_at: NOW,
        },
      }),
    );
  });

  it('찬양팀 곡을 SETLIST_SNAPSHOT v1로 스냅샷한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).open(
      { actorUserId: ACTOR_ID, praiseSetlistId: PRAISE_SETLIST_ID },
      NOW,
    );

    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          version_source: PracticeVersionSource.SETLIST_SNAPSHOT,
          version_number: 1,
          previous_version_id: null,
          title_snapshot: '주 은혜임을',
          artist_snapshot: '어노인팅',
          performance_key: 'G',
          item_note: null,
          source_file_id: 51n,
          created_by_user_id: ACTOR_ID,
        }),
      }),
    );
  });

  it('성가대 곡목은 artist와 연주 정보가 null이고 note가 item_note로 간다', async () => {
    const transaction = transactionHarness();

    await service(transaction).open(
      { actorUserId: ACTOR_ID, choirSetlistId: CHOIR_SETLIST_ID },
      NOW,
    );

    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title_snapshot: '주 하나님 지으신 모든 세계',
          artist_snapshot: null,
          performance_key: null,
          tempo_note: null,
          repeat_note: null,
          item_note: '4부 합창',
          source_file_id: 52n,
        }),
      }),
    );
  });

  it('모든 곡의 current_version_id를 v1으로 채운다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.findFirst.mockResolvedValue(
      praiseSetlist([praiseItem(), praiseItem({ id: 72n, sort_order: 2 })]),
    );

    const room = await service(transaction).open(
      { actorUserId: ACTOR_ID, praiseSetlistId: PRAISE_SETLIST_ID },
      NOW,
    );

    expect(room.items).toHaveLength(2);
    expect(transaction.practiceRoomItem.update).toHaveBeenCalledTimes(2);
    for (const item of room.items) {
      expect(item.currentVersionId).toBeDefined();
    }
  });

  it('삭제된 악보는 연결하지 않고 곡 정보만 남긴다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.findFirst.mockResolvedValue(
      praiseSetlist([
        praiseItem({ sourceScoreFile: { id: 51n, checksum: 'a'.repeat(64), deleted_at: NOW } }),
      ]),
    );

    await service(transaction).open(
      { actorUserId: ACTOR_ID, praiseSetlistId: PRAISE_SETLIST_ID },
      NOW,
    );

    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ source_file_id: null, title_snapshot: '주 은혜임을' }),
      }),
    );
  });

  it('악보가 없는 곡도 스냅샷한다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlist.findFirst.mockResolvedValue(
      choirSetlist([choirPiece({ scoreFile: null })]),
    );

    await expect(
      service(transaction).open({ actorUserId: ACTOR_ID, choirSetlistId: CHOIR_SETLIST_ID }, NOW),
    ).resolves.toBeDefined();
    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ source_file_id: null }) }),
    );
  });

  it('활성 곡만 sort_order 순서로 조회한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).open(
      { actorUserId: ACTOR_ID, praiseSetlistId: PRAISE_SETLIST_ID },
      NOW,
    );

    expect(transaction.praiseSetlist.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: PRAISE_SETLIST_ID, deleted_at: null, praise: { deleted_at: null } },
        select: expect.objectContaining({
          items: expect.objectContaining({
            where: { deleted_at: null },
            orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          }),
        }),
      }),
    );
  });

  it('같은 곡의 fingerprint는 64자 hex다', async () => {
    const transaction = transactionHarness();

    await service(transaction).open(
      { actorUserId: ACTOR_ID, praiseSetlistId: PRAISE_SETLIST_ID },
      NOW,
    );

    const call = transaction.practiceItemVersion.create.mock.calls[0][0] as {
      data: { source_fingerprint: string };
    };
    expect(call.data.source_fingerprint).toMatch(/^[0-9a-f]{64}$/);
  });
});
