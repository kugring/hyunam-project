import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  isUniqueViolation,
  normalizeRequiredText,
  requirePraiseManageGrant,
  validateWorshipId,
  validateWorshipNow,
  WorshipSetlistConflictError,
  WorshipSetlistInputError,
  WorshipSetlistNotFoundError,
} from '../setlists';
import { requirePraiseLineup } from './praise-lineup.service';

const MAX_PART_LENGTH = 80;

export interface AddPraiseLineupAssignmentInput {
  actorUserId: bigint;
  praiseLineupId: bigint;
  userId: bigint;
  part: string;
}

export interface UpdatePraiseLineupAssignmentInput {
  actorUserId: bigint;
  assignmentId: bigint;
  userId?: bigint;
  part?: string;
}

export interface PraiseLineupAssignmentIdentityInput {
  actorUserId: bigint;
  assignmentId: bigint;
}

export interface PraiseLineupAssignmentRecord {
  id: bigint;
  praiseLineupId: bigint;
  userId: bigint;
  part: string;
  deletedAt: Date | null;
}

interface StoredAssignment {
  id: bigint;
  praise_lineup_id: bigint;
  user_id: bigint;
  part: string;
  deleted_at: Date | null;
}

const ASSIGNMENT_SELECTION = {
  id: true,
  praise_lineup_id: true,
  user_id: true,
  part: true,
  deleted_at: true,
} as const;

/**
 * 편성 참여자 배정 lifecycle.
 * 배정 대상은 활성 User면 되고 PraiseMember 소속을 요구하지 않는다.
 * 스키마 FK가 User.id이고 정책 §10.4가 "날짜별 실제 참여자"라 객원을 배제하지 않는다.
 */
@Injectable()
export class PraiseLineupAssignmentService {
  constructor(private readonly prisma: PrismaService) {}

  async add(input: AddPraiseLineupAssignmentInput): Promise<PraiseLineupAssignmentRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseLineupId, 'praiseLineupId');
    validateWorshipId(input.userId, 'userId');
    const part = normalizeRequiredText(input.part, 'part', MAX_PART_LENGTH);

    return this.prisma.$transaction(async (transaction) => {
      // 보관된 편성에는 배정을 추가할 수 없다.
      const lineup = await requirePraiseLineup(transaction, input.praiseLineupId, true);
      await requirePraiseManageGrant(transaction, input.actorUserId, lineup.praise_id);
      await this.requireActiveUser(transaction, input.userId);
      const created = await this.withDuplicateConflict(() =>
        transaction.praiseLineupAssignment.create({
          data: {
            praise_lineup_id: lineup.id,
            user_id: input.userId,
            part,
          },
          select: ASSIGNMENT_SELECTION,
        }),
      );
      return this.toRecord(created);
    });
  }

  async update(
    input: UpdatePraiseLineupAssignmentInput,
  ): Promise<PraiseLineupAssignmentRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.assignmentId, 'assignmentId');
    if (input.userId !== undefined) validateWorshipId(input.userId, 'userId');
    const part =
      input.part === undefined
        ? undefined
        : normalizeRequiredText(input.part, 'part', MAX_PART_LENGTH);
    if (part === undefined && input.userId === undefined) {
      throw new WorshipSetlistInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const assignment = await this.requireAssignment(transaction, input.assignmentId, true);
      const lineup = await requirePraiseLineup(transaction, assignment.praise_lineup_id, true);
      await requirePraiseManageGrant(transaction, input.actorUserId, lineup.praise_id);
      if (input.userId !== undefined) await this.requireActiveUser(transaction, input.userId);
      const updated = await this.withDuplicateConflict(() =>
        transaction.praiseLineupAssignment.update({
          where: { id: assignment.id },
          data: {
            ...(part === undefined ? {} : { part }),
            ...(input.userId === undefined ? {} : { user_id: input.userId }),
          },
          select: ASSIGNMENT_SELECTION,
        }),
      );
      return this.toRecord(updated);
    });
  }

  async archive(
    input: PraiseLineupAssignmentIdentityInput,
    now = new Date(),
  ): Promise<PraiseLineupAssignmentRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.assignmentId, 'assignmentId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const assignment = await this.requireAssignment(transaction, input.assignmentId, true);
      const lineup = await requirePraiseLineup(transaction, assignment.praise_lineup_id, true);
      await requirePraiseManageGrant(transaction, input.actorUserId, lineup.praise_id);
      const archived = await transaction.praiseLineupAssignment.updateMany({
        where: { id: assignment.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new WorshipSetlistConflictError('배정이 이미 보관됐습니다.');
      }
      return { ...this.toRecord(assignment), deletedAt: now };
    });
  }

  async restore(
    input: PraiseLineupAssignmentIdentityInput,
  ): Promise<PraiseLineupAssignmentRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.assignmentId, 'assignmentId');

    return this.prisma.$transaction(async (transaction) => {
      const assignment = await this.requireAssignment(transaction, input.assignmentId, false);
      const lineup = await requirePraiseLineup(transaction, assignment.praise_lineup_id, true);
      await requirePraiseManageGrant(transaction, input.actorUserId, lineup.praise_id);
      // 보관 사이에 같은 사람이 같은 파트로 다시 배정됐으면 복원이 유일 제약에 걸린다.
      const restored = await this.withDuplicateConflict(() =>
        transaction.praiseLineupAssignment.updateMany({
          where: { id: assignment.id, deleted_at: { not: null } },
          data: { deleted_at: null },
        }),
      );
      if (restored.count !== 1) {
        throw new WorshipSetlistConflictError('배정이 이미 활성입니다.');
      }
      return { ...this.toRecord(assignment), deletedAt: null };
    });
  }

  private async requireAssignment(
    transaction: Prisma.TransactionClient,
    assignmentId: bigint,
    active: boolean,
  ): Promise<StoredAssignment> {
    const assignment = await transaction.praiseLineupAssignment.findFirst({
      where: { id: assignmentId, deleted_at: active ? null : { not: null } },
      select: ASSIGNMENT_SELECTION,
    });
    if (assignment === null) {
      throw new WorshipSetlistNotFoundError(
        active ? '활성 배정을 찾을 수 없습니다.' : '보관된 배정을 찾을 수 없습니다.',
      );
    }
    return assignment;
  }

  private async requireActiveUser(
    transaction: Prisma.TransactionClient,
    userId: bigint,
  ): Promise<void> {
    const user = await transaction.user.findFirst({
      where: { id: userId, deleted_at: null },
      select: { id: true },
    });
    if (user === null) {
      throw new WorshipSetlistInputError('활성 User를 찾을 수 없습니다.');
    }
  }

  private async withDuplicateConflict<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new WorshipSetlistConflictError('같은 편성에 이미 있는 사람과 파트 조합입니다.');
      }
      throw error;
    }
  }

  private toRecord(assignment: StoredAssignment): PraiseLineupAssignmentRecord {
    return {
      id: assignment.id,
      praiseLineupId: assignment.praise_lineup_id,
      userId: assignment.user_id,
      part: assignment.part,
      deletedAt: assignment.deleted_at,
    };
  }
}
