import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  MEDIA_ARCHIVE_LEVEL,
  MEDIA_CREATE_LEVEL,
  MEDIA_EDIT_ANY_LEVEL,
  MEDIA_EDIT_OWN_LEVEL,
  MEDIA_RESTORE_LEVEL,
  normalizeOptionalText,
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

const MAX_CATEGORY_LENGTH = 100;

export interface CreateResourceFileInput {
  actorUserId: bigint;
  title: string;
  fileId: bigint;
  description?: string | null;
  category?: string | null;
}

export interface UpdateResourceFileInput {
  actorUserId: bigint;
  resourceFileId: bigint;
  title?: string;
  fileId?: bigint;
  description?: string | null;
  category?: string | null;
}

export interface ResourceFileIdentityInput {
  actorUserId: bigint;
  resourceFileId: bigint;
}

export interface ResourceFileRecord {
  id: bigint;
  title: string;
  description: string | null;
  category: string | null;
  fileId: bigint;
  createdByUserId: bigint;
  createdAt: Date;
  /* 응답 DTO가 파일 이름·크기를 싣는다 — 받기 전에 무엇을 받는지 알아야 한다. */
  fileName: string;
  fileSize: bigint;
  deletedAt: Date | null;
}

interface StoredResourceFile {
  id: bigint;
  title: string;
  description: string | null;
  category: string | null;
  file_id: bigint;
  created_by_user_id: bigint;
  created_at: Date;
  file: { original_name: string; size: bigint };
  deleted_at: Date | null;
}

/** 자료실 lifecycle. 주보와 같은 미디어 권한 정책을 쓴다. */
@Injectable()
export class ResourceFileService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateResourceFileInput): Promise<ResourceFileRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.fileId, 'fileId');
    const title = normalizeTitle(input.title);
    const description = normalizeOptionalText(input.description ?? null, 'description');
    const category = normalizeOptionalText(
      input.category ?? null,
      'category',
      MAX_CATEGORY_LENGTH,
    );

    return this.prisma.$transaction(async (transaction) => {
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        MEDIA_CREATE_LEVEL,
        'MEDIA_UPLOAD',
      );
      await requireActiveFile(transaction, input.fileId);
      const created = await transaction.resourceFile.create({
        data: {
          title,
          description,
          category,
          file_id: input.fileId,
          created_by_user_id: input.actorUserId,
        },
        select: this.selection(),
      });
      return this.toRecord(created);
    });
  }

  async update(input: UpdateResourceFileInput): Promise<ResourceFileRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.resourceFileId, 'resourceFileId');
    if (input.fileId !== undefined) validateContentId(input.fileId, 'fileId');
    const title = input.title === undefined ? undefined : normalizeTitle(input.title);
    const description =
      input.description === undefined
        ? undefined
        : normalizeOptionalText(input.description, 'description');
    const category =
      input.category === undefined
        ? undefined
        : normalizeOptionalText(input.category, 'category', MAX_CATEGORY_LENGTH);
    if (
      title === undefined &&
      description === undefined &&
      category === undefined &&
      input.fileId === undefined
    ) {
      throw new ChurchContentInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const resource = await this.requireResourceFile(transaction, input.resourceFileId, true);
      const isOwn = resource.created_by_user_id === input.actorUserId;
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        isOwn ? MEDIA_EDIT_OWN_LEVEL : MEDIA_EDIT_ANY_LEVEL,
        isOwn ? 'MEDIA_EDIT_OWN' : 'MEDIA_EDIT_ANY',
      );
      if (input.fileId !== undefined) await requireActiveFile(transaction, input.fileId);
      const updated = await transaction.resourceFile.update({
        where: { id: resource.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(description === undefined ? {} : { description }),
          ...(category === undefined ? {} : { category }),
          ...(input.fileId === undefined ? {} : { file_id: input.fileId }),
        },
        select: this.selection(),
      });
      return this.toRecord(updated);
    });
  }

  async archive(input: ResourceFileIdentityInput, now = new Date()): Promise<ResourceFileRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.resourceFileId, 'resourceFileId');
    validateNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const resource = await this.requireResourceFile(transaction, input.resourceFileId, true);
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        MEDIA_ARCHIVE_LEVEL,
        'MEDIA_ARCHIVE',
      );
      const archived = await transaction.resourceFile.updateMany({
        where: { id: resource.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new ChurchContentConflictError('자료가 이미 보관됐습니다.');
      }
      return { ...this.toRecord(resource), deletedAt: now };
    });
  }

  async restore(input: ResourceFileIdentityInput): Promise<ResourceFileRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.resourceFileId, 'resourceFileId');

    return this.prisma.$transaction(async (transaction) => {
      const resource = await this.requireResourceFile(transaction, input.resourceFileId, false);
      await requireAuthorityLevel(transaction, input.actorUserId, MEDIA_RESTORE_LEVEL);
      const restored = await transaction.resourceFile.updateMany({
        where: { id: resource.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new ChurchContentConflictError('자료가 이미 활성입니다.');
      }
      return { ...this.toRecord(resource), deletedAt: null };
    });
  }

  private async requireResourceFile(
    transaction: Prisma.TransactionClient,
    resourceFileId: bigint,
    active: boolean,
  ): Promise<StoredResourceFile> {
    const resource = await transaction.resourceFile.findFirst({
      where: { id: resourceFileId, deleted_at: active ? null : { not: null } },
      select: this.selection(),
    });
    if (resource === null) {
      throw new ChurchContentNotFoundError(
        active ? '활성 자료를 찾을 수 없습니다.' : '보관된 자료를 찾을 수 없습니다.',
      );
    }
    return resource;
  }

  private selection() {
    return {
      id: true,
      title: true,
      description: true,
      category: true,
      file_id: true,
      created_by_user_id: true,
      created_at: true,
      file: { select: { original_name: true, size: true } },
      deleted_at: true,
    } as const;
  }

  private toRecord(resource: StoredResourceFile): ResourceFileRecord {
    return {
      id: resource.id,
      title: resource.title,
      description: resource.description,
      category: resource.category,
      fileId: resource.file_id,
      createdByUserId: resource.created_by_user_id,
      createdAt: resource.created_at,
      fileName: resource.file.original_name,
      fileSize: resource.file.size,
      deletedAt: resource.deleted_at,
    };
  }
}
