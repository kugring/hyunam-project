import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  MEDIA_ARCHIVE_LEVEL,
  MEDIA_CREATE_LEVEL,
  MEDIA_EDIT_ANY_LEVEL,
  MEDIA_EDIT_OWN_LEVEL,
  MEDIA_RESTORE_LEVEL,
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

export interface CreateBulletinInput {
  actorUserId: bigint;
  title: string;
  serviceDate: Date;
  fileId: bigint;
}

export interface UpdateBulletinInput {
  actorUserId: bigint;
  bulletinId: bigint;
  title?: string;
  serviceDate?: Date;
  fileId?: bigint;
}

export interface BulletinIdentityInput {
  actorUserId: bigint;
  bulletinId: bigint;
}

export interface BulletinRecord {
  id: bigint;
  title: string;
  serviceDate: Date;
  fileId: bigint;
  createdByUserId: bigint;
  deletedAt: Date | null;
}

interface StoredBulletin {
  id: bigint;
  title: string;
  service_date: Date;
  file_id: bigint;
  created_by_user_id: bigint;
  deleted_at: Date | null;
}

/** 주보 lifecycle. 권한은 요청 시점의 직책 레벨 또는 위임 grant로 매번 다시 판정한다. */
@Injectable()
export class BulletinService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateBulletinInput): Promise<BulletinRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.fileId, 'fileId');
    const title = normalizeTitle(input.title);
    const serviceDate = normalizeServiceDate(input.serviceDate, 'serviceDate');

    return this.prisma.$transaction(async (transaction) => {
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        MEDIA_CREATE_LEVEL,
        'MEDIA_UPLOAD',
      );
      await requireActiveFile(transaction, input.fileId);
      const created = await transaction.bulletin.create({
        data: {
          title,
          service_date: serviceDate,
          file_id: input.fileId,
          created_by_user_id: input.actorUserId,
        },
        select: this.selection(),
      });
      return this.toRecord(created);
    });
  }

  async update(input: UpdateBulletinInput): Promise<BulletinRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.bulletinId, 'bulletinId');
    if (input.fileId !== undefined) validateContentId(input.fileId, 'fileId');
    const title = input.title === undefined ? undefined : normalizeTitle(input.title);
    const serviceDate =
      input.serviceDate === undefined
        ? undefined
        : normalizeServiceDate(input.serviceDate, 'serviceDate');
    if (title === undefined && serviceDate === undefined && input.fileId === undefined) {
      throw new ChurchContentInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const bulletin = await this.requireBulletin(transaction, input.bulletinId, true);
      const isOwn = bulletin.created_by_user_id === input.actorUserId;
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        isOwn ? MEDIA_EDIT_OWN_LEVEL : MEDIA_EDIT_ANY_LEVEL,
        isOwn ? 'MEDIA_EDIT_OWN' : 'MEDIA_EDIT_ANY',
      );
      if (input.fileId !== undefined) await requireActiveFile(transaction, input.fileId);
      const updated = await transaction.bulletin.update({
        where: { id: bulletin.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(serviceDate === undefined ? {} : { service_date: serviceDate }),
          ...(input.fileId === undefined ? {} : { file_id: input.fileId }),
        },
        select: this.selection(),
      });
      return this.toRecord(updated);
    });
  }

  async archive(input: BulletinIdentityInput, now = new Date()): Promise<BulletinRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.bulletinId, 'bulletinId');
    validateNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const bulletin = await this.requireBulletin(transaction, input.bulletinId, true);
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        MEDIA_ARCHIVE_LEVEL,
        'MEDIA_ARCHIVE',
      );
      // 파일은 여러 콘텐츠가 공유할 수 있으므로 FileObject를 함께 삭제하지 않는다.
      const archived = await transaction.bulletin.updateMany({
        where: { id: bulletin.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new ChurchContentConflictError('주보가 이미 보관됐습니다.');
      }
      return { ...this.toRecord(bulletin), deletedAt: now };
    });
  }

  async restore(input: BulletinIdentityInput): Promise<BulletinRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.bulletinId, 'bulletinId');

    return this.prisma.$transaction(async (transaction) => {
      const bulletin = await this.requireBulletin(transaction, input.bulletinId, false);
      await requireAuthorityLevel(transaction, input.actorUserId, MEDIA_RESTORE_LEVEL);
      const restored = await transaction.bulletin.updateMany({
        where: { id: bulletin.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new ChurchContentConflictError('주보가 이미 활성입니다.');
      }
      return { ...this.toRecord(bulletin), deletedAt: null };
    });
  }

  private async requireBulletin(
    transaction: Prisma.TransactionClient,
    bulletinId: bigint,
    active: boolean,
  ): Promise<StoredBulletin> {
    const bulletin = await transaction.bulletin.findFirst({
      where: { id: bulletinId, deleted_at: active ? null : { not: null } },
      select: this.selection(),
    });
    if (bulletin === null) {
      throw new ChurchContentNotFoundError(
        active ? '활성 주보를 찾을 수 없습니다.' : '보관된 주보를 찾을 수 없습니다.',
      );
    }
    return bulletin;
  }

  private selection() {
    return {
      id: true,
      title: true,
      service_date: true,
      file_id: true,
      created_by_user_id: true,
      deleted_at: true,
    } as const;
  }

  private toRecord(bulletin: StoredBulletin): BulletinRecord {
    return {
      id: bulletin.id,
      title: bulletin.title,
      serviceDate: bulletin.service_date,
      fileId: bulletin.file_id,
      createdByUserId: bulletin.created_by_user_id,
      deletedAt: bulletin.deleted_at,
    };
  }
}
