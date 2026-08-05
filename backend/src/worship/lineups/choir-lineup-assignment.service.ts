import { Injectable } from '@nestjs/common';
import { ChoirVoicePart, PermissionScopeType, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  isUniqueViolation,
  WorshipConflictError,
  WorshipInputError,
  WorshipNotFoundError,
  requireActiveWorshipUser,
  requireOrganizationManageGrant,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';
import { requireChoirLineup } from './choir-lineup.service';

const VOICE_PARTS = new Set<ChoirVoicePart>(Object.values(ChoirVoicePart));

export interface AddChoirLineupAssignmentInput {
  actorUserId: bigint;
  choirLineupId: bigint;
  userId: bigint;
  voicePart: ChoirVoicePart;
}

export interface UpdateChoirLineupAssignmentInput {
  actorUserId: bigint;
  assignmentId: bigint;
  userId?: bigint;
  voicePart?: ChoirVoicePart;
}

export interface ChoirLineupAssignmentIdentityInput {
  actorUserId: bigint;
  assignmentId: bigint;
}

export interface ChoirLineupAssignmentRecord {
  id: bigint;
  choirLineupId: bigint;
  userId: bigint;
  voicePart: ChoirVoicePart;
  deletedAt: Date | null;
}

interface StoredChoirAssignment {
  id: bigint;
  choir_lineup_id: bigint;
  user_id: bigint;
  voice_part: ChoirVoicePart;
  deleted_at: Date | null;
}

const ASSIGNMENT_SELECTION = {
  id: true,
  choir_lineup_id: true,
  user_id: true,
  voice_part: true,
  deleted_at: true,
} as const;

/**
 * 성가대 성부 배정 lifecycle.
 * 활성 (편성, 사람, 성부)는 유일하다. 같은 사람을 같은 성부에 두 번 넣을 수 없고
 * 다른 성부로 겸하는 것은 허용한다. 2026-08-05 사용자 결정이다.
 * 배정 대상은 활성 User면 되고 ChoirMember 소속을 요구하지 않는다.
 */
@Injectable()
export class ChoirLineupAssignmentService {
  constructor(private readonly prisma: PrismaService) {}

  async add(input: AddChoirLineupAssignmentInput): Promise<ChoirLineupAssignmentRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirLineupId, 'choirLineupId');
    validateWorshipId(input.userId, 'userId');
    const voicePart = this.validateVoicePart(input.voicePart);

    return this.prisma.$transaction(async (transaction) => {
      // 보관된 편성에는 배정을 추가할 수 없다.
      const lineup = await requireChoirLineup(transaction, input.choirLineupId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        lineup.choir_id,
      );
      await requireActiveWorshipUser(transaction, input.userId);
      const created = await this.withDuplicateConflict(() =>
        transaction.choirLineupAssignment.create({
          data: {
            choir_lineup_id: lineup.id,
            user_id: input.userId,
            voice_part: voicePart,
          },
          select: ASSIGNMENT_SELECTION,
        }),
      );
      return this.toRecord(created);
    });
  }

  async update(input: UpdateChoirLineupAssignmentInput): Promise<ChoirLineupAssignmentRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.assignmentId, 'assignmentId');
    if (input.userId !== undefined) validateWorshipId(input.userId, 'userId');
    const voicePart =
      input.voicePart === undefined ? undefined : this.validateVoicePart(input.voicePart);
    if (voicePart === undefined && input.userId === undefined) {
      throw new WorshipInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const assignment = await this.requireAssignment(transaction, input.assignmentId, true);
      const lineup = await requireChoirLineup(transaction, assignment.choir_lineup_id, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        lineup.choir_id,
      );
      if (input.userId !== undefined) {
        await requireActiveWorshipUser(transaction, input.userId);
      }
      const updated = await this.withDuplicateConflict(() =>
        transaction.choirLineupAssignment.update({
          where: { id: assignment.id },
          data: {
            ...(voicePart === undefined ? {} : { voice_part: voicePart }),
            ...(input.userId === undefined ? {} : { user_id: input.userId }),
          },
          select: ASSIGNMENT_SELECTION,
        }),
      );
      return this.toRecord(updated);
    });
  }

  async archive(
    input: ChoirLineupAssignmentIdentityInput,
    now = new Date(),
  ): Promise<ChoirLineupAssignmentRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.assignmentId, 'assignmentId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const assignment = await this.requireAssignment(transaction, input.assignmentId, true);
      const lineup = await requireChoirLineup(transaction, assignment.choir_lineup_id, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        lineup.choir_id,
      );
      const archived = await transaction.choirLineupAssignment.updateMany({
        where: { id: assignment.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new WorshipConflictError('배정이 이미 보관됐습니다.');
      }
      return { ...this.toRecord(assignment), deletedAt: now };
    });
  }

  async restore(input: ChoirLineupAssignmentIdentityInput): Promise<ChoirLineupAssignmentRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.assignmentId, 'assignmentId');

    return this.prisma.$transaction(async (transaction) => {
      const assignment = await this.requireAssignment(transaction, input.assignmentId, false);
      const lineup = await requireChoirLineup(transaction, assignment.choir_lineup_id, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        lineup.choir_id,
      );
      // 보관 사이에 같은 사람이 같은 성부로 다시 배정됐으면 복원이 유일 제약에 걸린다.
      const restored = await this.withDuplicateConflict(() =>
        transaction.choirLineupAssignment.updateMany({
          where: { id: assignment.id, deleted_at: { not: null } },
          data: { deleted_at: null },
        }),
      );
      if (restored.count !== 1) {
        throw new WorshipConflictError('배정이 이미 활성입니다.');
      }
      return { ...this.toRecord(assignment), deletedAt: null };
    });
  }

  private async requireAssignment(
    transaction: Prisma.TransactionClient,
    assignmentId: bigint,
    active: boolean,
  ): Promise<StoredChoirAssignment> {
    const assignment = await transaction.choirLineupAssignment.findFirst({
      where: { id: assignmentId, deleted_at: active ? null : { not: null } },
      select: ASSIGNMENT_SELECTION,
    });
    if (assignment === null) {
      throw new WorshipNotFoundError(
        active ? '활성 배정을 찾을 수 없습니다.' : '보관된 배정을 찾을 수 없습니다.',
      );
    }
    return assignment;
  }

  /** 활성 (편성, 사람, 성부) 유일 위반을 도메인 충돌로 옮긴다. */
  private async withDuplicateConflict<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new WorshipConflictError('같은 편성에 이미 있는 사람과 성부 조합입니다.');
      }
      throw error;
    }
  }

  private validateVoicePart(voicePart: ChoirVoicePart): ChoirVoicePart {
    if (!VOICE_PARTS.has(voicePart)) {
      throw new WorshipInputError('voicePart는 ChoirVoicePart 값이어야 합니다.');
    }
    return voicePart;
  }

  private toRecord(assignment: StoredChoirAssignment): ChoirLineupAssignmentRecord {
    return {
      id: assignment.id,
      choirLineupId: assignment.choir_lineup_id,
      userId: assignment.user_id,
      voicePart: assignment.voice_part,
      deletedAt: assignment.deleted_at,
    };
  }
}
