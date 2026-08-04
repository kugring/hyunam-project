import { Injectable } from '@nestjs/common';
import { LineupStatus, PermissionScopeType, type Prisma } from '@prisma/client';

import { normalizeServiceDate } from '@/church/content';
import { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipInputError,
  WorshipNotFoundError,
  normalizeNullableText,
  requireActivePraise,
  requireActiveServiceOccurrence,
  requireOrganizationManageGrant,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';

const LINEUP_STATUSES = new Set<LineupStatus>(Object.values(LineupStatus));

export interface CreatePraiseLineupInput {
  actorUserId: bigint;
  praiseId: bigint;
  serviceDate: Date;
  status?: LineupStatus;
  serviceOccurrenceId?: bigint | null;
  note?: string | null;
}

export interface UpdatePraiseLineupInput {
  actorUserId: bigint;
  praiseLineupId: bigint;
  serviceDate?: Date;
  status?: LineupStatus;
  serviceOccurrenceId?: bigint | null;
  note?: string | null;
}

export interface PraiseLineupIdentityInput {
  actorUserId: bigint;
  praiseLineupId: bigint;
}

export interface PraiseLineupRecord {
  id: bigint;
  praiseId: bigint;
  serviceOccurrenceId: bigint | null;
  serviceDate: Date;
  status: LineupStatus;
  note: string | null;
  createdById: bigint;
  deletedAt: Date | null;
}

export interface StoredPraiseLineup {
  id: bigint;
  praise_id: bigint;
  service_occurrence_id: bigint | null;
  service_date: Date;
  status: LineupStatus;
  note: string | null;
  created_by_id: bigint;
  deleted_at: Date | null;
}

export const PRAISE_LINEUP_SELECTION = {
  id: true,
  praise_id: true,
  service_occurrence_id: true,
  service_date: true,
  status: true,
  note: true,
  created_by_id: true,
  deleted_at: true,
} as const;

export function toPraiseLineupRecord(lineup: StoredPraiseLineup): PraiseLineupRecord {
  return {
    id: lineup.id,
    praiseId: lineup.praise_id,
    serviceOccurrenceId: lineup.service_occurrence_id,
    serviceDate: lineup.service_date,
    status: lineup.status,
    note: lineup.note,
    createdById: lineup.created_by_id,
    deletedAt: lineup.deleted_at,
  };
}

export async function requirePraiseLineup(
  transaction: Prisma.TransactionClient,
  praiseLineupId: bigint,
  active: boolean,
): Promise<StoredPraiseLineup> {
  const lineup = await transaction.praiseLineup.findFirst({
    where: { id: praiseLineupId, deleted_at: active ? null : { not: null } },
    select: PRAISE_LINEUP_SELECTION,
  });
  if (lineup === null) {
    throw new WorshipNotFoundError(
      active ? '활성 편성을 찾을 수 없습니다.' : '보관된 편성을 찾을 수 없습니다.',
    );
  }
  return lineup;
}

export function validateLineupStatus(status: LineupStatus): LineupStatus {
  if (!LINEUP_STATUSES.has(status)) {
    throw new WorshipInputError('status는 DRAFT 또는 CONFIRMED여야 합니다.');
  }
  return status;
}

/**
 * 찬양팀 편성 lifecycle.
 * `status`는 일반 수정 필드이며 DRAFT와 CONFIRMED 사이를 양방향으로 오갈 수 있다.
 * 기술스펙 §9.2가 수정과 확정을 하나의 PATCH로 두기 때문이다.
 */
@Injectable()
export class PraiseLineupService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreatePraiseLineupInput): Promise<PraiseLineupRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseId, 'praiseId');
    const serviceDate = normalizeServiceDate(input.serviceDate, 'serviceDate');
    const status = validateLineupStatus(input.status ?? LineupStatus.DRAFT);
    const note = normalizeNullableText(input.note ?? null, 'note');
    const serviceOccurrenceId = input.serviceOccurrenceId ?? null;

    return this.prisma.$transaction(async (transaction) => {
      await requireActivePraise(transaction, input.praiseId);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        input.praiseId,
      );
      await requireActiveServiceOccurrence(transaction, serviceOccurrenceId);
      const created = await transaction.praiseLineup.create({
        data: {
          praise_id: input.praiseId,
          service_occurrence_id: serviceOccurrenceId,
          service_date: serviceDate,
          status,
          note,
          created_by_id: input.actorUserId,
        },
        select: PRAISE_LINEUP_SELECTION,
      });
      return toPraiseLineupRecord(created);
    });
  }

  async update(input: UpdatePraiseLineupInput): Promise<PraiseLineupRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseLineupId, 'praiseLineupId');
    const serviceDate =
      input.serviceDate === undefined
        ? undefined
        : normalizeServiceDate(input.serviceDate, 'serviceDate');
    const status = input.status === undefined ? undefined : validateLineupStatus(input.status);
    const note = input.note === undefined ? undefined : normalizeNullableText(input.note, 'note');
    if (
      serviceDate === undefined &&
      status === undefined &&
      note === undefined &&
      input.serviceOccurrenceId === undefined
    ) {
      throw new WorshipInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const lineup = await requirePraiseLineup(transaction, input.praiseLineupId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        lineup.praise_id,
      );
      if (input.serviceOccurrenceId !== undefined) {
        await requireActiveServiceOccurrence(transaction, input.serviceOccurrenceId);
      }
      const updated = await transaction.praiseLineup.update({
        where: { id: lineup.id },
        data: {
          ...(serviceDate === undefined ? {} : { service_date: serviceDate }),
          ...(status === undefined ? {} : { status }),
          ...(note === undefined ? {} : { note }),
          ...(input.serviceOccurrenceId === undefined
            ? {}
            : { service_occurrence_id: input.serviceOccurrenceId }),
        },
        select: PRAISE_LINEUP_SELECTION,
      });
      return toPraiseLineupRecord(updated);
    });
  }

  async archive(input: PraiseLineupIdentityInput, now = new Date()): Promise<PraiseLineupRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseLineupId, 'praiseLineupId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const lineup = await requirePraiseLineup(transaction, input.praiseLineupId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        lineup.praise_id,
      );
      // 배정은 건드리지 않는다. 편성을 복원하면 개별 보관하지 않은 배정이 그대로 돌아온다.
      const archived = await transaction.praiseLineup.updateMany({
        where: { id: lineup.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new WorshipConflictError('편성이 이미 보관됐습니다.');
      }
      return { ...toPraiseLineupRecord(lineup), deletedAt: now };
    });
  }

  async restore(input: PraiseLineupIdentityInput): Promise<PraiseLineupRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseLineupId, 'praiseLineupId');

    return this.prisma.$transaction(async (transaction) => {
      const lineup = await requirePraiseLineup(transaction, input.praiseLineupId, false);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        lineup.praise_id,
      );
      const restored = await transaction.praiseLineup.updateMany({
        where: { id: lineup.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new WorshipConflictError('편성이 이미 활성입니다.');
      }
      return { ...toPraiseLineupRecord(lineup), deletedAt: null };
    });
  }
}
