import { CueExitType, CueKind, MomentType, Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';

import {
  SetListConflictError,
  SetListForbiddenError,
  SetListInputError,
  SetListNotFoundError,
} from './setlist.errors';
import { SetListService } from './setlist.service';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function transactionHarness() {
  return {
    worshipTeam: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    praise: { findFirst: jest.fn().mockResolvedValue({ id: 51n }) },
    setList: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 71n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    cue: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 91n }),
    },
    trackStep: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 95n }),
    },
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

describe('SetListService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('praise_id를 비우면 재사용 템플릿으로 만든다', async () => {
    const transaction = transactionHarness();

    await expect(
      new SetListService(prismaWith(transaction), noGrant).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        title: '기본 3단 구성',
      }),
    ).resolves.toEqual({ setListId: 71n });

    expect(transaction.setList.create.mock.calls[0][0].data.praise_id).toBeNull();
    // 템플릿도 소유 팀을 잃지 않는다
    expect(transaction.setList.create.mock.calls[0][0].data.worship_team_id).toBe(31n);
    expect(transaction.praise.findFirst).not.toHaveBeenCalled();
  });

  it('이미 콘티가 있는 예배에는 만들지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.setList.findFirst.mockResolvedValueOnce({ id: 70n });

    await expect(
      new SetListService(prismaWith(transaction), noGrant).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        praiseId: 51n,
        title: '주일 3부',
      }),
    ).rejects.toBeInstanceOf(SetListConflictError);
    expect(transaction.setList.create).not.toHaveBeenCalled();
  });

  it('다른 팀의 예배에는 붙이지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.praise.findFirst.mockResolvedValueOnce(null);

    await expect(
      new SetListService(prismaWith(transaction), noGrant).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        praiseId: 51n,
        title: '주일 3부',
      }),
    ).rejects.toBeInstanceOf(SetListNotFoundError);
    expect(transaction.praise.findFirst.mock.calls[0][0].where.worship_team_id).toBe(31n);
  });

  it('인도자가 아니면 거부한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new SetListService(prismaWith(transaction, null), noGrant).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        title: '주일 3부',
      }),
    ).rejects.toBeInstanceOf(SetListForbiddenError);
  });

  it('복사는 참조가 아니라 Cue·TrackStep까지 깊은 복사다', async () => {
    const transaction = transactionHarness();
    transaction.setList.findFirst
      .mockResolvedValueOnce({ worship_team_id: 31n, title: '지난주', note: '메모' })
      .mockResolvedValueOnce(null);
    transaction.cue.findMany.mockResolvedValueOnce([
      {
        id: 61n,
        sort_order: 1,
        kind: CueKind.TRACK,
        song_id: 81n,
        rendition_id: null,
        performance_key: 'D',
        moment_type: null,
        content: null,
        assigned_user_id: null,
        exit_type: CueExitType.SEGUE,
        exit_key: null,
        exit_note: null,
        duration_seconds: 300,
        note: null,
      },
      {
        id: 62n,
        sort_order: 2,
        kind: CueKind.MOMENT,
        song_id: null,
        rendition_id: null,
        performance_key: null,
        moment_type: MomentType.PRAYER,
        content: '대표 기도',
        assigned_user_id: 22n,
        exit_type: CueExitType.STOP,
        exit_key: null,
        exit_note: null,
        duration_seconds: null,
        note: null,
      },
    ]);
    transaction.trackStep.findMany.mockResolvedValueOnce([
      { sort_order: 1, part_id: 101n, label: null, repeat_count: 1, note: null },
      { sort_order: 2, part_id: 102n, label: null, repeat_count: 2, note: '2회차부터 드럼' },
    ]);
    const prisma = prismaWith(transaction);

    await expect(
      new SetListService(prisma, noGrant).copyFrom({
        actorUserId: 11n,
        sourceSetListId: 70n,
        praiseId: 51n,
      }),
    ).resolves.toEqual({ setListId: 71n });

    // Cue 2개가 새 콘티로 복사되고 원본 id는 넘어가지 않는다
    expect(transaction.cue.create).toHaveBeenCalledTimes(2);
    for (const call of transaction.cue.create.mock.calls) {
      expect(call[0].data.set_list_id).toBe(71n);
      expect(call[0].data).not.toHaveProperty('id');
    }
    // TRACK인 Cue의 진행표만 복사한다 — MOMENT에는 TrackStep이 없다
    expect(transaction.trackStep.findMany).toHaveBeenCalledTimes(1);
    expect(transaction.trackStep.create).toHaveBeenCalledTimes(2);
    expect(transaction.trackStep.create.mock.calls[1][0].data).toEqual({
      sort_order: 2,
      part_id: 102n,
      label: null,
      repeat_count: 2,
      note: '2회차부터 드럼',
      cue_id: 91n,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('복사 대상 예배에 이미 콘티가 있으면 거절하고 아무것도 만들지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.setList.findFirst
      .mockResolvedValueOnce({ worship_team_id: 31n, title: '지난주', note: null })
      .mockResolvedValueOnce({ id: 70n });

    await expect(
      new SetListService(prismaWith(transaction), noGrant).copyFrom({
        actorUserId: 11n,
        sourceSetListId: 70n,
        praiseId: 51n,
      }),
    ).rejects.toBeInstanceOf(SetListConflictError);
    expect(transaction.setList.create).not.toHaveBeenCalled();
    expect(transaction.cue.create).not.toHaveBeenCalled();
  });

  it('praise_id 없이 복사하면 새 템플릿이 된다', async () => {
    const transaction = transactionHarness();
    transaction.setList.findFirst.mockResolvedValueOnce({
      worship_team_id: 31n,
      title: '지난주',
      note: null,
    });

    await new SetListService(prismaWith(transaction), noGrant).copyFrom({
      actorUserId: 11n,
      sourceSetListId: 70n,
      title: '기본 3단 구성',
    });

    expect(transaction.setList.create.mock.calls[0][0].data).toMatchObject({
      praise_id: null,
      title: '기본 3단 구성',
    });
  });

  it('보관은 Cue를 건드리지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.setList.findFirst.mockResolvedValueOnce({ worship_team_id: 31n });

    await new SetListService(prismaWith(transaction), noGrant).archive(
      { actorUserId: 11n, setListId: 71n },
      NOW,
    );

    expect(transaction.setList.updateMany).toHaveBeenCalledWith({
      where: { id: 71n, deleted_at: null },
      data: { deleted_at: NOW },
    });
    expect(transaction.cue.create).not.toHaveBeenCalled();
  });

  it('수정할 필드가 없으면 거부한다', async () => {
    await expect(
      new SetListService(prismaWith(transactionHarness()), noGrant).update({
        actorUserId: 11n,
        setListId: 71n,
      }),
    ).rejects.toBeInstanceOf(SetListInputError);
  });
});
