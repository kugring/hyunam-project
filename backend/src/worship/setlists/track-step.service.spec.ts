import { CueKind } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';

import {
  SetListConflictError,
  SetListForbiddenError,
  SetListInputError,
  SetListNotFoundError,
} from './setlist.errors';
import { TrackStepService } from './track-step.service';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function transactionHarness(kind: CueKind = CueKind.TRACK) {
  return {
    cue: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ kind, setList: { worship_team_id: 31n } }),
    },
    trackStep: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 95n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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

describe('TrackStepService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('진행표 줄을 끝에 붙이고 반복 기본값은 1이다', async () => {
    const transaction = transactionHarness();
    transaction.trackStep.findFirst.mockResolvedValueOnce({ sort_order: 2 });

    await expect(
      new TrackStepService(prismaWith(transaction), noGrant).add({
        actorUserId: 11n,
        cueId: 61n,
        partId: 101n,
      }),
    ).resolves.toEqual({ trackStepId: 95n });

    expect(transaction.trackStep.create.mock.calls[0][0].data).toEqual({
      cue_id: 61n,
      sort_order: 3,
      part_id: 101n,
      label: null,
      repeat_count: 1,
      note: null,
    });
  });

  it('Part 없이 label만으로도 만든다 — 간주·애드리브', async () => {
    const transaction = transactionHarness();

    await new TrackStepService(prismaWith(transaction), noGrant).add({
      actorUserId: 11n,
      cueId: 61n,
      label: '  간주  ',
      repeatCount: 2,
    });

    expect(transaction.trackStep.create.mock.calls[0][0].data).toMatchObject({
      part_id: null,
      label: '간주',
      repeat_count: 2,
    });
  });

  it('Part도 label도 없으면 거부한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new TrackStepService(prismaWith(transaction), noGrant).add({
        actorUserId: 11n,
        cueId: 61n,
      }),
    ).rejects.toBeInstanceOf(SetListInputError);
    expect(transaction.trackStep.create).not.toHaveBeenCalled();
  });

  it('멘트(MOMENT) Cue에는 진행표를 만들지 않는다', async () => {
    const transaction = transactionHarness(CueKind.MOMENT);

    await expect(
      new TrackStepService(prismaWith(transaction), noGrant).add({
        actorUserId: 11n,
        cueId: 61n,
        partId: 101n,
      }),
    ).rejects.toBeInstanceOf(SetListInputError);
    expect(transaction.trackStep.create).not.toHaveBeenCalled();
  });

  it('반복 횟수 범위를 강제한다', async () => {
    const service = new TrackStepService(prismaWith(transactionHarness()), noGrant);
    const base = { actorUserId: 11n, cueId: 61n, partId: 101n };

    await expect(service.add({ ...base, repeatCount: 0 })).rejects.toBeInstanceOf(
      SetListInputError,
    );
    await expect(service.add({ ...base, repeatCount: 100 })).rejects.toBeInstanceOf(
      SetListInputError,
    );
  });

  it('수정은 최종 상태 기준으로 Part·label 둘 다 비는 걸 막는다', async () => {
    const transaction = transactionHarness();
    // 현재는 Part만 있고 label이 없다. Part를 지우면 둘 다 빈다.
    transaction.trackStep.findFirst.mockResolvedValueOnce({ part_id: 101n, label: null });

    await expect(
      new TrackStepService(prismaWith(transaction), noGrant).update({
        actorUserId: 11n,
        cueId: 61n,
        trackStepId: 95n,
        partId: null,
      }),
    ).rejects.toBeInstanceOf(SetListInputError);
    expect(transaction.trackStep.updateMany).not.toHaveBeenCalled();
  });

  it('Part를 지우면서 label을 주면 통과한다', async () => {
    const transaction = transactionHarness();
    transaction.trackStep.findFirst.mockResolvedValueOnce({ part_id: 101n, label: null });

    await new TrackStepService(prismaWith(transaction), noGrant).update({
      actorUserId: 11n,
      cueId: 61n,
      trackStepId: 95n,
      partId: null,
      label: '애드리브',
    });

    expect(transaction.trackStep.updateMany.mock.calls[0][0].data).toEqual({
      part_id: null,
      label: '애드리브',
    });
  });

  it('인도자가 아니면 거부한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new TrackStepService(prismaWith(transaction, null), noGrant).add({
        actorUserId: 11n,
        cueId: 61n,
        partId: 101n,
      }),
    ).rejects.toBeInstanceOf(SetListForbiddenError);
  });

  it('없는 줄 삭제는 404다', async () => {
    const transaction = transactionHarness();
    transaction.trackStep.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      new TrackStepService(prismaWith(transaction), noGrant).remove(
        { actorUserId: 11n, cueId: 61n, trackStepId: 95n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(SetListNotFoundError);
  });

  it('재배열은 Cue와 같은 2단계 임시구간을 쓴다', async () => {
    const transaction = transactionHarness();
    transaction.trackStep.findMany.mockResolvedValueOnce([
      { id: 1n, sort_order: 1 },
      { id: 2n, sort_order: 2 },
    ]);

    await new TrackStepService(prismaWith(transaction), noGrant).reorder({
      actorUserId: 11n,
      cueId: 61n,
      orderedIds: [2n, 1n],
      expectedItemCount: 2,
    });

    expect(transaction.trackStep.updateMany).toHaveBeenCalledTimes(4);
  });

  it('그 사이 줄 수가 바뀌었으면 409다', async () => {
    const transaction = transactionHarness();
    transaction.trackStep.findMany.mockResolvedValueOnce([{ id: 1n, sort_order: 1 }]);

    await expect(
      new TrackStepService(prismaWith(transaction), noGrant).reorder({
        actorUserId: 11n,
        cueId: 61n,
        orderedIds: [1n, 2n],
        expectedItemCount: 2,
      }),
    ).rejects.toBeInstanceOf(SetListConflictError);
    expect(transaction.trackStep.updateMany).not.toHaveBeenCalled();
  });
});
