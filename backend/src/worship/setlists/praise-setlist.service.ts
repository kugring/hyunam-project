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
  requireActivePraise,
  requireActiveServiceOccurrence,
  requireOrganizationManageGrant,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';

const MAX_TITLE_LENGTH = 200;
const MAX_SCRIPTURE_LENGTH = 150;
const MAX_THEME_LENGTH = 200;

export interface CreatePraiseSetlistInput {
  actorUserId: bigint;
  praiseId: bigint;
  title: string;
  serviceDate: Date;
  serviceOccurrenceId?: bigint | null;
  scriptureReference?: string | null;
  theme?: string | null;
  leaderNote?: string | null;
}

export interface UpdatePraiseSetlistInput {
  actorUserId: bigint;
  praiseSetlistId: bigint;
  title?: string;
  serviceDate?: Date;
  serviceOccurrenceId?: bigint | null;
  scriptureReference?: string | null;
  theme?: string | null;
  leaderNote?: string | null;
}

export interface PraiseSetlistIdentityInput {
  actorUserId: bigint;
  praiseSetlistId: bigint;
}

export interface PraiseSetlistRecord {
  id: bigint;
  praiseId: bigint;
  serviceOccurrenceId: bigint | null;
  title: string;
  serviceDate: Date;
  scriptureReference: string | null;
  theme: string | null;
  leaderNote: string | null;
  createdById: bigint;
  deletedAt: Date | null;
}

export interface StoredPraiseSetlist {
  id: bigint;
  praise_id: bigint;
  service_occurrence_id: bigint | null;
  title: string;
  service_date: Date;
  scripture_reference: string | null;
  theme: string | null;
  leader_note: string | null;
  created_by_id: bigint;
  deleted_at: Date | null;
}

export const PRAISE_SETLIST_SELECTION = {
  id: true,
  praise_id: true,
  service_occurrence_id: true,
  title: true,
  service_date: true,
  scripture_reference: true,
  theme: true,
  leader_note: true,
  created_by_id: true,
  deleted_at: true,
} as const;

export function toPraiseSetlistRecord(setlist: StoredPraiseSetlist): PraiseSetlistRecord {
  return {
    id: setlist.id,
    praiseId: setlist.praise_id,
    serviceOccurrenceId: setlist.service_occurrence_id,
    title: setlist.title,
    serviceDate: setlist.service_date,
    scriptureReference: setlist.scripture_reference,
    theme: setlist.theme,
    leaderNote: setlist.leader_note,
    createdById: setlist.created_by_id,
    deletedAt: setlist.deleted_at,
  };
}

export async function requirePraiseSetlist(
  transaction: Prisma.TransactionClient,
  praiseSetlistId: bigint,
  active: boolean,
): Promise<StoredPraiseSetlist> {
  const setlist = await transaction.praiseSetlist.findFirst({
    where: { id: praiseSetlistId, deleted_at: active ? null : { not: null } },
    select: PRAISE_SETLIST_SELECTION,
  });
  if (setlist === null) {
    throw new WorshipNotFoundError(
      active ? '활성 콘티를 찾을 수 없습니다.' : '보관된 콘티를 찾을 수 없습니다.',
    );
  }
  return setlist;
}

/** 찬양팀 콘티 lifecycle. 곡은 PraiseSetlistItemService가 맡는다. */
@Injectable()
export class PraiseSetlistService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreatePraiseSetlistInput): Promise<PraiseSetlistRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseId, 'praiseId');
    const title = normalizeRequiredText(input.title, 'title', MAX_TITLE_LENGTH);
    const serviceDate = normalizeServiceDate(input.serviceDate, 'serviceDate');
    const scriptureReference = normalizeNullableText(
      input.scriptureReference ?? null,
      'scriptureReference',
      MAX_SCRIPTURE_LENGTH,
    );
    const theme = normalizeNullableText(input.theme ?? null, 'theme', MAX_THEME_LENGTH);
    const leaderNote = normalizeNullableText(input.leaderNote ?? null, 'leaderNote');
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
      const created = await transaction.praiseSetlist.create({
        data: {
          praise_id: input.praiseId,
          service_occurrence_id: serviceOccurrenceId,
          title,
          service_date: serviceDate,
          scripture_reference: scriptureReference,
          theme,
          leader_note: leaderNote,
          created_by_id: input.actorUserId,
        },
        select: PRAISE_SETLIST_SELECTION,
      });
      return toPraiseSetlistRecord(created);
    });
  }

  async update(input: UpdatePraiseSetlistInput): Promise<PraiseSetlistRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseSetlistId, 'praiseSetlistId');
    const title =
      input.title === undefined
        ? undefined
        : normalizeRequiredText(input.title, 'title', MAX_TITLE_LENGTH);
    const serviceDate =
      input.serviceDate === undefined
        ? undefined
        : normalizeServiceDate(input.serviceDate, 'serviceDate');
    const scriptureReference =
      input.scriptureReference === undefined
        ? undefined
        : normalizeNullableText(
            input.scriptureReference,
            'scriptureReference',
            MAX_SCRIPTURE_LENGTH,
          );
    const theme =
      input.theme === undefined
        ? undefined
        : normalizeNullableText(input.theme, 'theme', MAX_THEME_LENGTH);
    const leaderNote =
      input.leaderNote === undefined
        ? undefined
        : normalizeNullableText(input.leaderNote, 'leaderNote');
    if (
      title === undefined &&
      serviceDate === undefined &&
      scriptureReference === undefined &&
      theme === undefined &&
      leaderNote === undefined &&
      input.serviceOccurrenceId === undefined
    ) {
      throw new WorshipInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const setlist = await requirePraiseSetlist(transaction, input.praiseSetlistId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        setlist.praise_id,
      );
      if (input.serviceOccurrenceId !== undefined) {
        await requireActiveServiceOccurrence(transaction, input.serviceOccurrenceId);
      }
      const updated = await transaction.praiseSetlist.update({
        where: { id: setlist.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(serviceDate === undefined ? {} : { service_date: serviceDate }),
          ...(scriptureReference === undefined ? {} : { scripture_reference: scriptureReference }),
          ...(theme === undefined ? {} : { theme }),
          ...(leaderNote === undefined ? {} : { leader_note: leaderNote }),
          ...(input.serviceOccurrenceId === undefined
            ? {}
            : { service_occurrence_id: input.serviceOccurrenceId }),
        },
        select: PRAISE_SETLIST_SELECTION,
      });
      return toPraiseSetlistRecord(updated);
    });
  }

  async archive(input: PraiseSetlistIdentityInput, now = new Date()): Promise<PraiseSetlistRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseSetlistId, 'praiseSetlistId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const setlist = await requirePraiseSetlist(transaction, input.praiseSetlistId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        setlist.praise_id,
      );
      // 곡은 건드리지 않는다. 콘티를 복원하면 개별 보관하지 않은 곡이 그대로 돌아온다.
      const archived = await transaction.praiseSetlist.updateMany({
        where: { id: setlist.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new WorshipConflictError('콘티가 이미 보관됐습니다.');
      }
      return { ...toPraiseSetlistRecord(setlist), deletedAt: now };
    });
  }

  async restore(input: PraiseSetlistIdentityInput): Promise<PraiseSetlistRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseSetlistId, 'praiseSetlistId');

    return this.prisma.$transaction(async (transaction) => {
      const setlist = await requirePraiseSetlist(transaction, input.praiseSetlistId, false);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        setlist.praise_id,
      );
      const restored = await transaction.praiseSetlist.updateMany({
        where: { id: setlist.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new WorshipConflictError('콘티가 이미 활성입니다.');
      }
      return { ...toPraiseSetlistRecord(setlist), deletedAt: null };
    });
  }
}
