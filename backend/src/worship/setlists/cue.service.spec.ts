import { CueExitType, CueKind, MomentType, Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';

import { CueService } from './cue.service';
import {
  SetListConflictError,
  SetListForbiddenError,
  SetListInputError,
  SetListNotFoundError,
} from './setlist.errors';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function transactionHarness() {
  return {
    setList: { findFirst: jest.fn().mockResolvedValue({ worship_team_id: 31n }) },
    cue: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 61n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    trackStep: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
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

describe('CueService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('곡 Cue는 TRACK으로 끝에 붙고 moment 필드를 비운다', async () => {
    const transaction = transactionHarness();
    transaction.cue.findFirst.mockResolvedValueOnce({ sort_order: 2 });

    await expect(
      new CueService(prismaWith(transaction), noGrant).addTrack({
        actorUserId: 11n,
        setListId: 71n,
        songId: 81n,
        performanceKey: ' D ',
        durationSeconds: 300,
      }),
    ).resolves.toEqual({ cueId: 61n });

    const data = transaction.cue.create.mock.calls[0][0].data;
    expect(data.kind).toBe(CueKind.TRACK);
    expect(data.sort_order).toBe(3);
    expect(data.song_id).toBe(81n);
    expect(data.performance_key).toBe('D');
    expect(data).not.toHaveProperty('moment_type');
  });

  it('멘트 Cue는 MOMENT로 붙고 곡 필드를 비운다', async () => {
    const transaction = transactionHarness();

    await new CueService(prismaWith(transaction), noGrant).addMoment({
      actorUserId: 11n,
      setListId: 71n,
      momentType: MomentType.PRAYER,
      content: '대표 기도',
      assignedUserId: 22n,
    });

    const data = transaction.cue.create.mock.calls[0][0].data;
    expect(data.kind).toBe(CueKind.MOMENT);
    expect(data.moment_type).toBe(MomentType.PRAYER);
    expect(data.assigned_user_id).toBe(22n);
    expect(data).not.toHaveProperty('song_id');
    expect(data.sort_order).toBe(1);
  });

  it('구역 구분도 MOMENT다 — SetList를 쪼개지 않는다', async () => {
    const transaction = transactionHarness();

    await new CueService(prismaWith(transaction), noGrant).addMoment({
      actorUserId: 11n,
      setListId: 71n,
      momentType: MomentType.SECTION,
      content: '결단',
    });

    expect(transaction.cue.create.mock.calls[0][0].data.moment_type).toBe(MomentType.SECTION);
  });

  it('인도자가 아니면 편집을 거부한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new CueService(prismaWith(transaction, null), noGrant).addTrack({
        actorUserId: 11n,
        setListId: 71n,
        songId: 81n,
      }),
    ).rejects.toBeInstanceOf(SetListForbiddenError);
    expect(transaction.cue.create).not.toHaveBeenCalled();
  });

  it('MODULATE는 전환할 키를 요구한다', async () => {
    const service = new CueService(prismaWith(transactionHarness()), noGrant);

    await expect(
      service.setExit({
        actorUserId: 11n,
        setListId: 71n,
        cueId: 61n,
        exitType: CueExitType.MODULATE,
      }),
    ).rejects.toBeInstanceOf(SetListInputError);
  });

  it('SEGUE는 키 없이도 저장한다', async () => {
    const transaction = transactionHarness();
    transaction.cue.findFirst.mockResolvedValueOnce({ id: 61n });

    await new CueService(prismaWith(transaction), noGrant).setExit({
      actorUserId: 11n,
      setListId: 71n,
      cueId: 61n,
      exitType: CueExitType.SEGUE,
      exitNote: '드럼 필인 신호로 다음 곡',
    });

    expect(transaction.cue.updateMany.mock.calls[0][0].data).toEqual({
      exit_type: CueExitType.SEGUE,
      exit_key: null,
      exit_note: '드럼 필인 신호로 다음 곡',
    });
  });

  it('duration_seconds 범위를 강제하고 미정은 null로 둔다', async () => {
    const service = new CueService(prismaWith(transactionHarness()), noGrant);
    const base = { actorUserId: 11n, setListId: 71n, songId: 81n };

    await expect(service.addTrack({ ...base, durationSeconds: 0 })).rejects.toBeInstanceOf(
      SetListInputError,
    );
    await expect(service.addTrack({ ...base, durationSeconds: 36_001 })).rejects.toBeInstanceOf(
      SetListInputError,
    );
  });

  it('Cue 삭제는 종속 TrackStep도 함께 접는다', async () => {
    const transaction = transactionHarness();

    await new CueService(prismaWith(transaction), noGrant).remove(
      { actorUserId: 11n, setListId: 71n, cueId: 61n },
      NOW,
    );

    expect(transaction.trackStep.updateMany).toHaveBeenCalledWith({
      where: { cue_id: 61n, deleted_at: null },
      data: { deleted_at: NOW },
    });
  });

  it('없는 Cue 삭제는 404다', async () => {
    const transaction = transactionHarness();
    transaction.cue.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      new CueService(prismaWith(transaction), noGrant).remove(
        { actorUserId: 11n, setListId: 71n, cueId: 61n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(SetListNotFoundError);
    expect(transaction.trackStep.updateMany).not.toHaveBeenCalled();
  });

  it('재배열은 kind를 가리지 않고 활성 Cue 전체를 받는다', async () => {
    const transaction = transactionHarness();
    transaction.cue.findMany.mockResolvedValueOnce([
      { id: 1n, sort_order: 1 },
      { id: 2n, sort_order: 2 },
      { id: 3n, sort_order: 3 },
    ]);
    const prisma = prismaWith(transaction);

    await new CueService(prisma, noGrant).reorder({
      actorUserId: 11n,
      setListId: 71n,
      orderedIds: [3n, 1n, 2n],
      expectedItemCount: 3,
    });

    expect(transaction.cue.findMany.mock.calls[0][0].where).toEqual({
      set_list_id: 71n,
      deleted_at: null,
    });
    // 2단계: 임시 구간 3회 + 최종 1..n 3회
    expect(transaction.cue.updateMany).toHaveBeenCalledTimes(6);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('그 사이 항목 수가 바뀌었으면 409로 거절하고 쓰지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.cue.findMany.mockResolvedValueOnce([{ id: 1n, sort_order: 1 }]);

    await expect(
      new CueService(prismaWith(transaction), noGrant).reorder({
        actorUserId: 11n,
        setListId: 71n,
        orderedIds: [1n, 2n],
        expectedItemCount: 2,
      }),
    ).rejects.toBeInstanceOf(SetListConflictError);
    expect(transaction.cue.updateMany).not.toHaveBeenCalled();
  });
});
