import { Injectable } from '@nestjs/common';
import { LineupStatus, PermissionScopeType, type Prisma } from '@prisma/client';

import { normalizeServiceDate } from '@/church/content';
import { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipInputError,
  WorshipNotFoundError,
  normalizeNullableText,
  requireActiveChoir,
  requireActiveServiceOccurrence,
  requireOrganizationManageGrant,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';

const LINEUP_STATUSES = new Set<LineupStatus>(Object.values(LineupStatus));

export interface CreateChoirLineupInput {
  actorUserId: bigint;
  choirId: bigint;
  serviceDate: Date;
  status?: LineupStatus;
  serviceOccurrenceId?: bigint | null;
  note?: string | null;
}

export interface UpdateChoirLineupInput {
  actorUserId: bigint;
  choirLineupId: bigint;
  serviceDate?: Date;
  status?: LineupStatus;
  serviceOccurrenceId?: bigint | null;
  note?: string | null;
}

export interface ChoirLineupIdentityInput {
  actorUserId: bigint;
  choirLineupId: bigint;
}

export interface ChoirLineupRecord {
  id: bigint;
  choirId: bigint;
  serviceOccurrenceId: bigint | null;
  serviceDate: Date;
  status: LineupStatus;
  note: string | null;
  createdById: bigint;
  deletedAt: Date | null;
}

export interface StoredChoirLineup {
  id: bigint;
  choir_id: bigint;
  service_occurrence_id: bigint | null;
  service_date: Date;
  status: LineupStatus;
  note: string | null;
  created_by_id: bigint;
  deleted_at: Date | null;
}

export const CHOIR_LINEUP_SELECTION = {
  id: true,
  choir_id: true,
  service_occurrence_id: true,
  service_date: true,
  status: true,
  note: true,
  created_by_id: true,
  deleted_at: true,
} as const;

export function toChoirLineupRecord(lineup: StoredChoirLineup): ChoirLineupRecord {
  return {
    id: lineup.id,
    choirId: lineup.choir_id,
    serviceOccurrenceId: lineup.service_occurrence_id,
    serviceDate: lineup.service_date,
    status: lineup.status,
    note: lineup.note,
    createdById: lineup.created_by_id,
    deletedAt: lineup.deleted_at,
  };
}

export async function requireChoirLineup(
  transaction: Prisma.TransactionClient,
  choirLineupId: bigint,
  active: boolean,
): Promise<StoredChoirLineup> {
  const lineup = await transaction.choirLineup.findFirst({
    where: { id: choirLineupId, deleted_at: active ? null : { not: null } },
    select: CHOIR_LINEUP_SELECTION,
  });
  if (lineup === null) {
    throw new WorshipNotFoundError(
      active ? '활성 성가대 편성을 찾을 수 없습니다.' : '보관된 성가대 편성을 찾을 수 없습니다.',
    );
  }
  return lineup;
}

export function validateChoirLineupStatus(status: LineupStatus): LineupStatus {
  if (!LINEUP_STATUSES.has(status)) {
    throw new WorshipInputError('status는 DRAFT 또는 CONFIRMED여야 합니다.');
  }
  return status;
}

/** 성가대 편성 lifecycle. 찬양팀 편성과 같이 status는 양방향 전이가 가능한 일반 수정 필드다. */
@Injectable()
export class ChoirLineupService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateChoirLineupInput): Promise<ChoirLineupRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirId, 'choirId');
    const serviceDate = normalizeServiceDate(input.serviceDate, 'serviceDate');
    const status = validateChoirLineupStatus(input.status ?? LineupStatus.DRAFT);
    const note = normalizeNullableText(input.note ?? null, 'note');
    const serviceOccurrenceId = input.serviceOccurrenceId ?? null;

    return this.prisma.$transaction(async (transaction) => {
      await requireActiveChoir(transaction, input.choirId);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        input.choirId,
      );
      await requireActiveServiceOccurrence(transaction, serviceOccurrenceId);
      const created = await transaction.choirLineup.create({
        data: {
          choir_id: input.choirId,
          service_occurrence_id: serviceOccurrenceId,
          service_date: serviceDate,
          status,
          note,
          created_by_id: input.actorUserId,
        },
        select: CHOIR_LINEUP_SELECTION,
      });
      return toChoirLineupRecord(created);
    });
  }

  async update(input: UpdateChoirLineupInput): Promise<ChoirLineupRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirLineupId, 'choirLineupId');
    const serviceDate =
      input.serviceDate === undefined
        ? undefined
        : normalizeServiceDate(input.serviceDate, 'serviceDate');
    const status =
      input.status === undefined ? undefined : validateChoirLineupStatus(input.status);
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
      const lineup = await requireChoirLineup(transaction, input.choirLineupId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        lineup.choir_id,
      );
      if (input.serviceOccurrenceId !== undefined) {
        await requireActiveServiceOccurrence(transaction, input.serviceOccurrenceId);
      }
      const updated = await transaction.choirLineup.update({
        where: { id: lineup.id },
        data: {
          ...(serviceDate === undefined ? {} : { service_date: serviceDate }),
          ...(status === undefined ? {} : { status }),
          ...(note === undefined ? {} : { note }),
          ...(input.serviceOccurrenceId === undefined
            ? {}
            : { service_occurrence_id: input.serviceOccurrenceId }),
        },
        select: CHOIR_LINEUP_SELECTION,
      });
      return toChoirLineupRecord(updated);
    });
  }

  async archive(input: ChoirLineupIdentityInput, now = new Date()): Promise<ChoirLineupRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirLineupId, 'choirLineupId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const lineup = await requireChoirLineup(transaction, input.choirLineupId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        lineup.choir_id,
      );
      // 배정은 건드리지 않는다.
      const archived = await transaction.choirLineup.updateMany({
        where: { id: lineup.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new WorshipConflictError('성가대 편성이 이미 보관됐습니다.');
      }
      return { ...toChoirLineupRecord(lineup), deletedAt: now };
    });
  }

  async restore(input: ChoirLineupIdentityInput): Promise<ChoirLineupRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirLineupId, 'choirLineupId');

    return this.prisma.$transaction(async (transaction) => {
      const lineup = await requireChoirLineup(transaction, input.choirLineupId, false);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        lineup.choir_id,
      );
      const restored = await transaction.choirLineup.updateMany({
        where: { id: lineup.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new WorshipConflictError('성가대 편성이 이미 활성입니다.');
      }
      return { ...toChoirLineupRecord(lineup), deletedAt: null };
    });
  }
}
