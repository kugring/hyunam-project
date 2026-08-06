import { ChoirVoicePart } from '@prisma/client';

import type { AuthPrincipal } from '@/identity/auth';

import {
  ChoirLineupAssignmentsController,
  ChoirLineupsController,
  ChoirLineupsNestedController,
} from './choir-lineups.controller';
import type { ChoirLineupAssignmentService } from './choir-lineup-assignment.service';
import type { ChoirLineupService } from './choir-lineup.service';
import type { WorshipLineupQueryService } from './worship-lineup-query.service';

describe('ChoirLineups controllers', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  it('중첩 생성은 choirId를 넘긴다', async () => {
    const create = jest.fn().mockResolvedValue({ id: 7n });
    const getChoirLineup = jest.fn().mockResolvedValue({ id: '7', assignments: [] });
    await new ChoirLineupsNestedController(
      { getChoirLineup } as unknown as WorshipLineupQueryService,
      { create } as unknown as ChoirLineupService,
    ).create(principal, { id: '3' }, { service_date: '2026-08-06' });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ actorUserId: 11n, choirId: 3n }),
    );
  });

  it('배정 추가는 voice_part를 넘긴다', async () => {
    const add = jest.fn().mockResolvedValue({ id: 4n });
    const getChoirLineupAssignment = jest.fn().mockResolvedValue({ id: '4' });
    await new ChoirLineupsController(
      { getChoirLineupAssignment } as unknown as WorshipLineupQueryService,
      {} as ChoirLineupService,
      { add } as unknown as ChoirLineupAssignmentService,
    ).addAssignment(principal, { id: '7' }, {
      user_id: '41',
      voice_part: ChoirVoicePart.TENOR,
    });
    expect(add).toHaveBeenCalledWith({
      actorUserId: 11n,
      choirLineupId: 7n,
      userId: 41n,
      voicePart: ChoirVoicePart.TENOR,
    });
  });

  it('배정 보관은 archive를 호출한다', async () => {
    const archive = jest.fn().mockResolvedValue({});
    await expect(
      new ChoirLineupAssignmentsController(
        {} as WorshipLineupQueryService,
        { archive } as unknown as ChoirLineupAssignmentService,
      ).remove(principal, { id: '4' }),
    ).resolves.toEqual({ deleted: true });
  });
});
