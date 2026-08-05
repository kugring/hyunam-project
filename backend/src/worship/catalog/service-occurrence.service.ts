import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipInputError,
  WorshipNotFoundError,
  normalizeNullableText,
  normalizeRequiredText,
  requireChurchPositionLevel,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';

const MAX_TITLE_LENGTH = 150;
const MAX_SERVICE_TYPE_LENGTH = 80;
const MAX_LOCATION_LENGTH = 150;

/** 예배 일정은 교회 전체 정보라 교역자급만 관리한다. 2026-08-05 결정. */
export const SERVICE_OCCURRENCE_MANAGE_LEVEL = 80;

export interface CreateServiceOccurrenceInput {
  actorUserId: bigint;
  title: string;
  startsAt: Date;
  serviceType?: string | null;
  location?: string | null;
}

export interface UpdateServiceOccurrenceInput {
  actorUserId: bigint;
  serviceOccurrenceId: bigint;
  title?: string;
  startsAt?: Date;
  serviceType?: string | null;
  location?: string | null;
}

export interface ServiceOccurrenceIdentityInput {
  actorUserId: bigint;
  serviceOccurrenceId: bigint;
}

export interface ServiceOccurrenceRecord {
  id: bigint;
  title: string;
  serviceType: string | null;
  startsAt: Date;
  location: string | null;
  deletedAt: Date | null;
}

interface StoredServiceOccurrence {
  id: bigint;
  title: string;
  service_type: string | null;
  starts_at: Date;
  location: string | null;
  deleted_at: Date | null;
}

const OCCURRENCE_SELECTION = {
  id: true,
  title: true,
  service_type: true,
  starts_at: true,
  location: true,
  deleted_at: true,
} as const;

/** 콘티·편성이 연결하는 개별 예배 회차. */
@Injectable()
export class ServiceOccurrenceService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateServiceOccurrenceInput): Promise<ServiceOccurrenceRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    const title = normalizeRequiredText(input.title, 'title', MAX_TITLE_LENGTH);
    const startsAt = this.validateStartsAt(input.startsAt);
    const serviceType = normalizeNullableText(
      input.serviceType ?? null,
      'serviceType',
      MAX_SERVICE_TYPE_LENGTH,
    );
    const location = normalizeNullableText(
      input.location ?? null,
      'location',
      MAX_LOCATION_LENGTH,
    );

    return this.prisma.$transaction(async (transaction) => {
      await requireChurchPositionLevel(
        transaction,
        input.actorUserId,
        SERVICE_OCCURRENCE_MANAGE_LEVEL,
      );
      const created = await transaction.serviceOccurrence.create({
        data: { title, service_type: serviceType, starts_at: startsAt, location },
        select: OCCURRENCE_SELECTION,
      });
      return this.toRecord(created);
    });
  }

  async update(input: UpdateServiceOccurrenceInput): Promise<ServiceOccurrenceRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.serviceOccurrenceId, 'serviceOccurrenceId');
    const title =
      input.title === undefined
        ? undefined
        : normalizeRequiredText(input.title, 'title', MAX_TITLE_LENGTH);
    const startsAt =
      input.startsAt === undefined ? undefined : this.validateStartsAt(input.startsAt);
    const serviceType =
      input.serviceType === undefined
        ? undefined
        : normalizeNullableText(input.serviceType, 'serviceType', MAX_SERVICE_TYPE_LENGTH);
    const location =
      input.location === undefined
        ? undefined
        : normalizeNullableText(input.location, 'location', MAX_LOCATION_LENGTH);
    if (
      title === undefined &&
      startsAt === undefined &&
      serviceType === undefined &&
      location === undefined
    ) {
      throw new WorshipInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const occurrence = await this.requireOccurrence(
        transaction,
        input.serviceOccurrenceId,
        true,
      );
      await requireChurchPositionLevel(
        transaction,
        input.actorUserId,
        SERVICE_OCCURRENCE_MANAGE_LEVEL,
      );
      const updated = await transaction.serviceOccurrence.update({
        where: { id: occurrence.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(startsAt === undefined ? {} : { starts_at: startsAt }),
          ...(serviceType === undefined ? {} : { service_type: serviceType }),
          ...(location === undefined ? {} : { location }),
        },
        select: OCCURRENCE_SELECTION,
      });
      return this.toRecord(updated);
    });
  }

  async archive(
    input: ServiceOccurrenceIdentityInput,
    now = new Date(),
  ): Promise<ServiceOccurrenceRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.serviceOccurrenceId, 'serviceOccurrenceId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const occurrence = await this.requireOccurrence(
        transaction,
        input.serviceOccurrenceId,
        true,
      );
      await requireChurchPositionLevel(
        transaction,
        input.actorUserId,
        SERVICE_OCCURRENCE_MANAGE_LEVEL,
      );
      // 이미 연결된 콘티·편성은 그대로 둔다.
      const archived = await transaction.serviceOccurrence.updateMany({
        where: { id: occurrence.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new WorshipConflictError('예배 회차가 이미 보관됐습니다.');
      }
      return { ...this.toRecord(occurrence), deletedAt: now };
    });
  }

  async restore(input: ServiceOccurrenceIdentityInput): Promise<ServiceOccurrenceRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.serviceOccurrenceId, 'serviceOccurrenceId');

    return this.prisma.$transaction(async (transaction) => {
      const occurrence = await this.requireOccurrence(
        transaction,
        input.serviceOccurrenceId,
        false,
      );
      await requireChurchPositionLevel(
        transaction,
        input.actorUserId,
        SERVICE_OCCURRENCE_MANAGE_LEVEL,
      );
      const restored = await transaction.serviceOccurrence.updateMany({
        where: { id: occurrence.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new WorshipConflictError('예배 회차가 이미 활성입니다.');
      }
      return { ...this.toRecord(occurrence), deletedAt: null };
    });
  }

  private async requireOccurrence(
    transaction: Prisma.TransactionClient,
    serviceOccurrenceId: bigint,
    active: boolean,
  ): Promise<StoredServiceOccurrence> {
    const occurrence = await transaction.serviceOccurrence.findFirst({
      where: { id: serviceOccurrenceId, deleted_at: active ? null : { not: null } },
      select: OCCURRENCE_SELECTION,
    });
    if (occurrence === null) {
      throw new WorshipNotFoundError(
        active ? '활성 예배 회차를 찾을 수 없습니다.' : '보관된 예배 회차를 찾을 수 없습니다.',
      );
    }
    return occurrence;
  }

  /** DATETIME(3)이라 날짜 정규화 없이 받은 시각을 그대로 쓴다. */
  private validateStartsAt(startsAt: Date): Date {
    if (!(startsAt instanceof Date) || Number.isNaN(startsAt.getTime())) {
      throw new WorshipInputError('startsAt은 유효한 Date여야 합니다.');
    }
    return startsAt;
  }

  private toRecord(occurrence: StoredServiceOccurrence): ServiceOccurrenceRecord {
    return {
      id: occurrence.id,
      title: occurrence.title,
      serviceType: occurrence.service_type,
      startsAt: occurrence.starts_at,
      location: occurrence.location,
      deletedAt: occurrence.deleted_at,
    };
  }
}
