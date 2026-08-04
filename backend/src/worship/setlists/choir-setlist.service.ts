import { Injectable } from '@nestjs/common';
import { PermissionScopeType, type Prisma } from '@prisma/client';

import { normalizeServiceDate } from '@/church/content';
import { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipInputError,
  WorshipNotFoundError,
  normalizeNullableText,
  normalizeRequiredText,
  requireActiveChoir,
  requireActiveServiceOccurrence,
  requireOrganizationManageGrant,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';

const MAX_TITLE_LENGTH = 200;

export interface CreateChoirSetlistInput {
  actorUserId: bigint;
  choirId: bigint;
  title: string;
  serviceDate: Date;
  serviceOccurrenceId?: bigint | null;
  note?: string | null;
}

export interface UpdateChoirSetlistInput {
  actorUserId: bigint;
  choirSetlistId: bigint;
  title?: string;
  serviceDate?: Date;
  serviceOccurrenceId?: bigint | null;
  note?: string | null;
}

export interface ChoirSetlistIdentityInput {
  actorUserId: bigint;
  choirSetlistId: bigint;
}

export interface ChoirSetlistRecord {
  id: bigint;
  choirId: bigint;
  serviceOccurrenceId: bigint | null;
  title: string;
  serviceDate: Date;
  note: string | null;
  createdById: bigint;
  deletedAt: Date | null;
}

export interface StoredChoirSetlist {
  id: bigint;
  choir_id: bigint;
  service_occurrence_id: bigint | null;
  title: string;
  service_date: Date;
  note: string | null;
  created_by_id: bigint;
  deleted_at: Date | null;
}

export const CHOIR_SETLIST_SELECTION = {
  id: true,
  choir_id: true,
  service_occurrence_id: true,
  title: true,
  service_date: true,
  note: true,
  created_by_id: true,
  deleted_at: true,
} as const;

export function toChoirSetlistRecord(setlist: StoredChoirSetlist): ChoirSetlistRecord {
  return {
    id: setlist.id,
    choirId: setlist.choir_id,
    serviceOccurrenceId: setlist.service_occurrence_id,
    title: setlist.title,
    serviceDate: setlist.service_date,
    note: setlist.note,
    createdById: setlist.created_by_id,
    deletedAt: setlist.deleted_at,
  };
}

export async function requireChoirSetlist(
  transaction: Prisma.TransactionClient,
  choirSetlistId: bigint,
  active: boolean,
): Promise<StoredChoirSetlist> {
  const setlist = await transaction.choirSetlist.findFirst({
    where: { id: choirSetlistId, deleted_at: active ? null : { not: null } },
    select: CHOIR_SETLIST_SELECTION,
  });
  if (setlist === null) {
    throw new WorshipNotFoundError(
      active ? '활성 성가대 콘티를 찾을 수 없습니다.' : '보관된 성가대 콘티를 찾을 수 없습니다.',
    );
  }
  return setlist;
}

/** 성가대 콘티 lifecycle. 곡목은 ChoirSetlistPieceService가 맡는다. */
@Injectable()
export class ChoirSetlistService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateChoirSetlistInput): Promise<ChoirSetlistRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirId, 'choirId');
    const title = normalizeRequiredText(input.title, 'title', MAX_TITLE_LENGTH);
    const serviceDate = normalizeServiceDate(input.serviceDate, 'serviceDate');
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
      const created = await transaction.choirSetlist.create({
        data: {
          choir_id: input.choirId,
          service_occurrence_id: serviceOccurrenceId,
          title,
          service_date: serviceDate,
          note,
          created_by_id: input.actorUserId,
        },
        select: CHOIR_SETLIST_SELECTION,
      });
      return toChoirSetlistRecord(created);
    });
  }

  async update(input: UpdateChoirSetlistInput): Promise<ChoirSetlistRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirSetlistId, 'choirSetlistId');
    const title =
      input.title === undefined
        ? undefined
        : normalizeRequiredText(input.title, 'title', MAX_TITLE_LENGTH);
    const serviceDate =
      input.serviceDate === undefined
        ? undefined
        : normalizeServiceDate(input.serviceDate, 'serviceDate');
    const note = input.note === undefined ? undefined : normalizeNullableText(input.note, 'note');
    if (
      title === undefined &&
      serviceDate === undefined &&
      note === undefined &&
      input.serviceOccurrenceId === undefined
    ) {
      throw new WorshipInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const setlist = await requireChoirSetlist(transaction, input.choirSetlistId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        setlist.choir_id,
      );
      if (input.serviceOccurrenceId !== undefined) {
        await requireActiveServiceOccurrence(transaction, input.serviceOccurrenceId);
      }
      const updated = await transaction.choirSetlist.update({
        where: { id: setlist.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(serviceDate === undefined ? {} : { service_date: serviceDate }),
          ...(note === undefined ? {} : { note }),
          ...(input.serviceOccurrenceId === undefined
            ? {}
            : { service_occurrence_id: input.serviceOccurrenceId }),
        },
        select: CHOIR_SETLIST_SELECTION,
      });
      return toChoirSetlistRecord(updated);
    });
  }

  async archive(input: ChoirSetlistIdentityInput, now = new Date()): Promise<ChoirSetlistRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirSetlistId, 'choirSetlistId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const setlist = await requireChoirSetlist(transaction, input.choirSetlistId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        setlist.choir_id,
      );
      // 곡목은 건드리지 않는다. 콘티를 복원하면 개별 보관하지 않은 곡목이 그대로 돌아온다.
      const archived = await transaction.choirSetlist.updateMany({
        where: { id: setlist.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new WorshipConflictError('성가대 콘티가 이미 보관됐습니다.');
      }
      return { ...toChoirSetlistRecord(setlist), deletedAt: now };
    });
  }

  async restore(input: ChoirSetlistIdentityInput): Promise<ChoirSetlistRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirSetlistId, 'choirSetlistId');

    return this.prisma.$transaction(async (transaction) => {
      const setlist = await requireChoirSetlist(transaction, input.choirSetlistId, false);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        setlist.choir_id,
      );
      const restored = await transaction.choirSetlist.updateMany({
        where: { id: setlist.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new WorshipConflictError('성가대 콘티가 이미 활성입니다.');
      }
      return { ...toChoirSetlistRecord(setlist), deletedAt: null };
    });
  }
}
