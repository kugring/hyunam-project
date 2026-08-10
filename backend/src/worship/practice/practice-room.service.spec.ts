import { CueKind, PracticeRoomStatus, PracticeVersionSource } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';

import { PracticeRoomService } from './practice-room.service';
import {
  PracticeForbiddenError,
  PracticeInputError,
  PracticeNotFoundError,
} from './practice.errors';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function trackCue(id: bigint, sortOrder: number) {
  return {
    id,
    sort_order: sortOrder,
    performance_key: 'D',
    note: null,
    exit_type: 'SEGUE',
    exit_key: null,
    exit_note: null,
    song: { primary_title: '약할 때 강함되시네' },
    rendition: {
      artist: '마커스워십',
      scores: [{ file: { id: 201n, checksum: 'abc' } }],
    },
    trackSteps: [{ label: null, repeat_count: 2, part: { code: 'B' } }],
  };
}

function transactionHarness() {
  return {
    setList: {
      findFirst: jest.fn().mockResolvedValue({
        worship_team_id: 31n,
        worshipTeam: { team_id: 21n, deleted_at: null },
      }),
    },
    cue: { findMany: jest.fn().mockResolvedValue([trackCue(61n, 1), trackCue(62n, 2)]) },
    practiceRoom: {
      findFirst: jest.fn().mockResolvedValue({ setList: { worship_team_id: 31n } }),
      create: jest.fn().mockResolvedValue({ id: 301n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    practiceRoomItem: {
      create: jest.fn().mockResolvedValue({ id: 311n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    practiceItemVersion: { create: jest.fn().mockResolvedValue({ id: 321n }) },
  };
}

function prismaWith(
  transaction: ReturnType<typeof transactionHarness>,
  leader: { id: bigint } | null = { id: 1n },
) {
  return {
    worshipTeamMember: { findFirst: jest.fn().mockResolvedValue(leader) },
    $transaction: jest.fn().mockImplementation((fn: (tx: unknown) => unknown) => fn(transaction)),
  } as unknown as PrismaService;
}

const noGrant = {
  hasOrganizationManagementGrant: jest.fn().mockResolvedValue(false),
} as unknown as PermissionGrantService;

describe('PracticeRoomService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('kind=TRACK인 Cue만 스냅샷한다 — 멘트는 악보가 없다', async () => {
    const transaction = transactionHarness();

    const result = await new PracticeRoomService(prismaWith(transaction), noGrant).open(
      { actorUserId: 11n, setListId: 71n },
      NOW,
    );

    expect(result).toEqual({ practiceRoomId: 301n, itemCount: 2 });
    expect(transaction.cue.findMany.mock.calls[0][0].where).toEqual({
      set_list_id: 71n,
      kind: CueKind.TRACK,
      deleted_at: null,
    });
  });

  it('set_list_id 하나만 참조한다 — 이중 nullable FK가 사라졌다', async () => {
    const transaction = transactionHarness();

    await new PracticeRoomService(prismaWith(transaction), noGrant).open(
      { actorUserId: 11n, setListId: 71n },
      NOW,
    );

    const data = transaction.practiceRoom.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      team_id: 21n,
      set_list_id: 71n,
      status: PracticeRoomStatus.OPEN,
      opened_by_user_id: 11n,
    });
    expect(data).not.toHaveProperty('praise_setlist_id');
    expect(data).not.toHaveProperty('choir_setlist_id');
  });

  it('곡마다 SETLIST_SNAPSHOT v1을 만들고 current_version_id를 채운다', async () => {
    const transaction = transactionHarness();

    await new PracticeRoomService(prismaWith(transaction), noGrant).open(
      { actorUserId: 11n, setListId: 71n },
      NOW,
    );

    expect(transaction.practiceItemVersion.create).toHaveBeenCalledTimes(2);
    const version = transaction.practiceItemVersion.create.mock.calls[0][0].data;
    expect(version).toMatchObject({
      version_source: PracticeVersionSource.SETLIST_SNAPSHOT,
      version_number: 1,
      title_snapshot: '약할 때 강함되시네',
      artist_snapshot: '마커스워십',
      source_file_id: 201n,
    });
    expect(version.source_fingerprint).toMatch(/^[0-9a-f]{64}$/);
    // 커밋 시점에 current_version_id가 비어 있는 곡은 없다
    expect(transaction.practiceRoomItem.updateMany).toHaveBeenCalledTimes(2);
  });

  it('진행표가 다르면 fingerprint도 다르다', async () => {
    const transaction = transactionHarness();
    const other = trackCue(62n, 2);
    other.trackSteps = [{ label: null, repeat_count: 3, part: { code: 'B' } }];
    transaction.cue.findMany.mockResolvedValueOnce([trackCue(61n, 1), other]);

    await new PracticeRoomService(prismaWith(transaction), noGrant).open(
      { actorUserId: 11n, setListId: 71n },
      NOW,
    );

    const [first, second] = transaction.practiceItemVersion.create.mock.calls;
    expect(first[0].data.source_fingerprint).not.toBe(second[0].data.source_fingerprint);
  });

  it('곡이 하나도 없으면 빈 연습방을 만들지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.cue.findMany.mockResolvedValueOnce([]);

    await expect(
      new PracticeRoomService(prismaWith(transaction), noGrant).open(
        { actorUserId: 11n, setListId: 71n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(PracticeInputError);
    expect(transaction.practiceRoom.create).not.toHaveBeenCalled();
  });

  it('인도자가 아니면 열지 못한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new PracticeRoomService(prismaWith(transaction, null), noGrant).open(
        { actorUserId: 11n, setListId: 71n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(PracticeForbiddenError);
  });

  it('삭제된 팀의 콘티로는 열지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.setList.findFirst.mockResolvedValueOnce({
      worship_team_id: 31n,
      worshipTeam: { team_id: 21n, deleted_at: NOW },
    });

    await expect(
      new PracticeRoomService(prismaWith(transaction), noGrant).open(
        { actorUserId: 11n, setListId: 71n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(PracticeNotFoundError);
  });

  it('닫기는 OPEN인 방만 대상이다', async () => {
    const transaction = transactionHarness();

    await new PracticeRoomService(prismaWith(transaction), noGrant).close(
      { actorUserId: 11n, practiceRoomId: 301n },
      NOW,
    );

    expect(transaction.practiceRoom.findFirst.mock.calls[0][0].where.status).toBe(
      PracticeRoomStatus.OPEN,
    );
    expect(transaction.practiceRoom.updateMany.mock.calls[0][0].data).toEqual({
      status: PracticeRoomStatus.CLOSED,
      closed_at: NOW,
    });
  });
});
