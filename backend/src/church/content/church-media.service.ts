import { Injectable } from '@nestjs/common';
import { ChurchMediaSourceType, ChurchMediaType, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  MEDIA_ARCHIVE_LEVEL,
  MEDIA_CREATE_LEVEL,
  MEDIA_EDIT_ANY_LEVEL,
  MEDIA_EDIT_OWN_LEVEL,
  MEDIA_RESTORE_LEVEL,
  normalizeOptionalText,
  normalizeServiceDate,
  normalizeTitle,
  requireActiveFile,
  requireAuthorityLevel,
  requireMediaAuthority,
  validateContentId,
  validateNow,
} from './church-content.authorization';
import {
  ChurchContentConflictError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
} from './church-content.errors';
import {
  resolveChurchMediaPreacher,
  resolveChurchMediaSource,
  resolveChurchMediaSourceChange,
  type ChurchMediaSource,
} from './church-media-source';
import { ChurchMediaSourceError } from './church-media.errors';

const MEDIA_TYPES = new Set<ChurchMediaType>(Object.values(ChurchMediaType));

export interface CreateChurchMediaInput {
  actorUserId: bigint;
  mediaType: ChurchMediaType;
  title: string;
  serviceDate: Date;
  sourceType: ChurchMediaSourceType;
  externalUrl?: string | null;
  fileId?: bigint | null;
  preacherUserId?: bigint | null;
  preacherName?: string | null;
  description?: string | null;
}

export interface UpdateChurchMediaInput {
  actorUserId: bigint;
  churchMediaId: bigint;
  mediaType?: ChurchMediaType;
  title?: string;
  serviceDate?: Date;
  description?: string | null;
  sourceType?: ChurchMediaSourceType;
  externalUrl?: string | null;
  fileId?: bigint | null;
  preacherUserId?: bigint | null;
  preacherName?: string | null;
}

export interface ChurchMediaIdentityInput {
  actorUserId: bigint;
  churchMediaId: bigint;
}

export interface ChurchMediaRecord {
  id: bigint;
  mediaType: ChurchMediaType;
  title: string;
  description: string | null;
  serviceDate: Date;
  sourceType: ChurchMediaSourceType;
  externalUrl: string | null;
  fileId: bigint | null;
  preacherUserId: bigint | null;
  preacherName: string | null;
  createdByUserId: bigint;
  deletedAt: Date | null;
}

interface StoredChurchMedia {
  id: bigint;
  media_type: ChurchMediaType;
  title: string;
  description: string | null;
  service_date: Date;
  source_type: ChurchMediaSourceType;
  external_url: string | null;
  file_id: bigint | null;
  preacher_user_id: bigint | null;
  preacher_name: string | null;
  created_by_user_id: bigint;
  deleted_at: Date | null;
}

/** 설교·특별집회 영상 lifecycle. source 조합은 항상 CHECK를 만족하는 형태로만 쓴다. */
@Injectable()
export class ChurchMediaService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateChurchMediaInput): Promise<ChurchMediaRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    this.validateMediaType(input.mediaType);
    const title = normalizeTitle(input.title);
    const description = normalizeOptionalText(input.description ?? null, 'description');
    const serviceDate = normalizeServiceDate(input.serviceDate, 'serviceDate');
    const source = resolveChurchMediaSource({
      sourceType: input.sourceType,
      externalUrl: input.externalUrl,
      fileId: input.fileId,
    });
    const preacher = resolveChurchMediaPreacher({
      preacherUserId: input.preacherUserId,
      preacherName: input.preacherName,
    });

    return this.prisma.$transaction(async (transaction) => {
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        MEDIA_CREATE_LEVEL,
        'MEDIA_UPLOAD',
      );
      await this.requireSourceFile(transaction, source);
      const created = await transaction.churchMedia.create({
        data: {
          media_type: input.mediaType,
          title,
          description,
          service_date: serviceDate,
          source_type: source.sourceType,
          external_url: source.externalUrl,
          file_id: source.fileId,
          preacher_user_id: preacher.preacherUserId,
          preacher_name: preacher.preacherName,
          created_by_user_id: input.actorUserId,
        },
        select: this.selection(),
      });
      return this.toRecord(created);
    });
  }

  async update(input: UpdateChurchMediaInput): Promise<ChurchMediaRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.churchMediaId, 'churchMediaId');
    if (input.mediaType !== undefined) this.validateMediaType(input.mediaType);
    const title = input.title === undefined ? undefined : normalizeTitle(input.title);
    const description =
      input.description === undefined
        ? undefined
        : normalizeOptionalText(input.description, 'description');
    const serviceDate =
      input.serviceDate === undefined
        ? undefined
        : normalizeServiceDate(input.serviceDate, 'serviceDate');

    return this.prisma.$transaction(async (transaction) => {
      const media = await this.requireChurchMedia(transaction, input.churchMediaId, true);
      const source = resolveChurchMediaSourceChange(media, {
        sourceType: input.sourceType,
        externalUrl: input.externalUrl,
        fileId: input.fileId,
      });
      // 한쪽만 보내도 설교자를 바꾸려는 뜻이다(FK를 지우고 이름을 넣는 경우가 그렇다).
      const preacherTouched =
        input.preacherUserId !== undefined || input.preacherName !== undefined;
      const preacher = resolveChurchMediaPreacher({
        preacherUserId: input.preacherUserId,
        preacherName: input.preacherName,
      });
      if (
        title === undefined &&
        description === undefined &&
        serviceDate === undefined &&
        input.mediaType === undefined &&
        source === null &&
        !preacherTouched
      ) {
        throw new ChurchContentInputError('수정할 내용이 없습니다.');
      }

      const isOwn = media.created_by_user_id === input.actorUserId;
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        isOwn ? MEDIA_EDIT_OWN_LEVEL : MEDIA_EDIT_ANY_LEVEL,
        isOwn ? 'MEDIA_EDIT_OWN' : 'MEDIA_EDIT_ANY',
      );
      if (source !== null) await this.requireSourceFile(transaction, source);

      const updated = await transaction.churchMedia.update({
        where: { id: media.id },
        data: {
          ...(input.mediaType === undefined ? {} : { media_type: input.mediaType }),
          ...(title === undefined ? {} : { title }),
          ...(description === undefined ? {} : { description }),
          ...(serviceDate === undefined ? {} : { service_date: serviceDate }),
          // source는 세 컬럼을 항상 한 묶음으로 쓴다. CHECK를 위반하는 중간 상태를 만들지 않는다.
          ...(source === null
            ? {}
            : {
                source_type: source.sourceType,
                external_url: source.externalUrl,
                file_id: source.fileId,
              }),
          /*
           * 설교자도 두 컬럼이 한 CHECK에 묶여 있어 한 묶음으로 쓴다. 한쪽만 바꾸면
           * "FK와 이름이 둘 다 찬" 중간 상태가 생겨 DB가 거절한다.
           *
           * 어느 쪽도 안 보냈으면 건드리지 않는다 — 제목만 고치려던 요청이 설교자를
           * 지우면 안 된다.
           */
          ...(preacherTouched
            ? {
                preacher_user_id: preacher.preacherUserId,
                preacher_name: preacher.preacherName,
              }
            : {}),
        },
        select: this.selection(),
      });
      return this.toRecord(updated);
    });
  }

  async archive(input: ChurchMediaIdentityInput, now = new Date()): Promise<ChurchMediaRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.churchMediaId, 'churchMediaId');
    validateNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const media = await this.requireChurchMedia(transaction, input.churchMediaId, true);
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        MEDIA_ARCHIVE_LEVEL,
        'MEDIA_ARCHIVE',
      );
      const archived = await transaction.churchMedia.updateMany({
        where: { id: media.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new ChurchContentConflictError('영상이 이미 보관됐습니다.');
      }
      return { ...this.toRecord(media), deletedAt: now };
    });
  }

  async restore(input: ChurchMediaIdentityInput): Promise<ChurchMediaRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.churchMediaId, 'churchMediaId');

    return this.prisma.$transaction(async (transaction) => {
      const media = await this.requireChurchMedia(transaction, input.churchMediaId, false);
      await requireAuthorityLevel(transaction, input.actorUserId, MEDIA_RESTORE_LEVEL);
      const restored = await transaction.churchMedia.updateMany({
        where: { id: media.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new ChurchContentConflictError('영상이 이미 활성입니다.');
      }
      return { ...this.toRecord(media), deletedAt: null };
    });
  }

  private requireSourceFile(
    transaction: Prisma.TransactionClient,
    source: ChurchMediaSource,
  ): Promise<void> {
    if (source.sourceType !== ChurchMediaSourceType.FILE) return Promise.resolve();
    return requireActiveFile(transaction, source.fileId);
  }

  private async requireChurchMedia(
    transaction: Prisma.TransactionClient,
    churchMediaId: bigint,
    active: boolean,
  ): Promise<StoredChurchMedia> {
    const media = await transaction.churchMedia.findFirst({
      where: { id: churchMediaId, deleted_at: active ? null : { not: null } },
      select: this.selection(),
    });
    if (media === null) {
      throw new ChurchContentNotFoundError(
        active ? '활성 영상을 찾을 수 없습니다.' : '보관된 영상을 찾을 수 없습니다.',
      );
    }
    return media;
  }

  private validateMediaType(mediaType: ChurchMediaType): void {
    if (!MEDIA_TYPES.has(mediaType)) {
      throw new ChurchMediaSourceError('media_type은 SERMON 또는 SPECIAL_EVENT여야 합니다.');
    }
  }

  private selection() {
    return {
      id: true,
      media_type: true,
      title: true,
      description: true,
      service_date: true,
      source_type: true,
      external_url: true,
      file_id: true,
      preacher_user_id: true,
      preacher_name: true,
      created_by_user_id: true,
      deleted_at: true,
    } as const;
  }

  private toRecord(media: StoredChurchMedia): ChurchMediaRecord {
    return {
      id: media.id,
      mediaType: media.media_type,
      title: media.title,
      description: media.description,
      serviceDate: media.service_date,
      sourceType: media.source_type,
      externalUrl: media.external_url,
      fileId: media.file_id,
      preacherUserId: media.preacher_user_id,
      preacherName: media.preacher_name,
      createdByUserId: media.created_by_user_id,
      deletedAt: media.deleted_at,
    };
  }
}
