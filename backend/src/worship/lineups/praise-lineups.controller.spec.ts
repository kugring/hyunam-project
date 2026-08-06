import { LineupStatus } from '@prisma/client';

import type { AuthPrincipal } from '@/identity/auth';

import {
  PraiseLineupAssignmentsController,
  PraiseLineupsController,
  PraiseLineupsNestedController,
} from './praise-lineups.controller';
import type { PraiseLineupAssignmentService } from './praise-lineup-assignment.service';
import type { PraiseLineupService } from './praise-lineup.service';
import type { WorshipLineupQueryService } from './worship-lineup-query.service';

describe('PraiseLineups controllers', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  it('중첩 생성은 praiseId·serviceDate를 lifecycle에 넘긴다', async () => {
    const create = jest.fn().mockResolvedValue({ id: 5n });
    const getPraiseLineup = jest.fn().mockResolvedValue({ id: '5', assignments: [] });
    await new PraiseLineupsNestedController(
      { getPraiseLineup } as unknown as WorshipLineupQueryService,
      { create } as unknown as PraiseLineupService,
    ).create(principal, { id: '1' }, {
      service_date: '2026-08-06',
      status: LineupStatus.DRAFT,
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 11n,
        praiseId: 1n,
        serviceDate: new Date('2026-08-06T00:00:00.000Z'),
        status: LineupStatus.DRAFT,
      }),
    );
  });

  it('보관은 archive를 호출한다', async () => {
    const archive = jest.fn().mockResolvedValue({});
    await expect(
      new PraiseLineupsController(
        {} as WorshipLineupQueryService,
        { archive } as unknown as PraiseLineupService,
        {} as PraiseLineupAssignmentService,
      ).remove(principal, { id: '5' }),
    ).resolves.toEqual({ deleted: true });
  });

  it('배정 추가는 user_id·part를 넘긴다', async () => {
    const add = jest.fn().mockResolvedValue({ id: 9n });
    const getPraiseLineupAssignment = jest.fn().mockResolvedValue({ id: '9' });
    await new PraiseLineupsController(
      { getPraiseLineupAssignment } as unknown as WorshipLineupQueryService,
      {} as PraiseLineupService,
      { add } as unknown as PraiseLineupAssignmentService,
    ).addAssignment(principal, { id: '5' }, { user_id: '41', part: 'keys' });
    expect(add).toHaveBeenCalledWith({
      actorUserId: 11n,
      praiseLineupId: 5n,
      userId: 41n,
      part: 'keys',
    });
  });

  it('배정 복원은 assignmentId를 넘긴다', async () => {
    const restore = jest.fn().mockResolvedValue({});
    const getPraiseLineupAssignment = jest.fn().mockResolvedValue({ id: '9' });
    await new PraiseLineupAssignmentsController(
      { getPraiseLineupAssignment } as unknown as WorshipLineupQueryService,
      { restore } as unknown as PraiseLineupAssignmentService,
    ).restore(principal, { id: '9' });
    expect(restore).toHaveBeenCalledWith({ actorUserId: 11n, assignmentId: 9n });
  });
});
