import { Injectable } from '@nestjs/common';
import { PermissionScopeType, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  ChurchContentConflictError,
  ChurchContentForbiddenError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
} from './church-content.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const MAX_TITLE_LENGTH = 250;
const RESTORE_AUTHORITY_LEVEL = 100;

export interface CreateNoticeInput {
  actorUserId: bigint;
  title: string;
  content: string;
  isPinned?: boolean;
}

export interface UpdateNoticeInput {
  actorUserId: bigint;
  noticeId: bigint;
  title?: string;
  content?: string;
  isPinned?: boolean;
}

export interface NoticeIdentityInput {
  actorUserId: bigint;
  noticeId: bigint;
}

export interface NoticeRecord {
  id: bigint;
  title: string;
  content: string;
  isPinned: boolean;
  createdByUserId: bigint;
  createdAt: Date;
  /** 응답 DTO가 공개 방문자용 작성자 이름을 싣는다. 여기서도 같이 들고 다닌다. */
  authorName: string;
  deletedAt: Date | null;
}

interface StoredNotice {
  id: bigint;
  title: string;
  content: string;
  is_pinned: boolean;
  created_by_user_id: bigint;
  created_at: Date;
  createdBy: { name: string; nickname: string | null };
  deleted_at: Date | null;
}

/**
 * 공지 lifecycle. 권한은 요청 시점의 활성 grant와 현재 직책으로 매번 다시 판정한다.
 * Controller·Guard 배선은 P4에서 붙인다.
 */
@Injectable()
export class NoticeService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateNoticeInput): Promise<NoticeRecord> {
    this.validateId(input.actorUserId, 'actorUserId');
    const title = this.normalizeTitle(input.title);
    const content = this.normalizeContent(input.content);
    const isPinned = this.normalizePinned(input.isPinned);

    return this.prisma.$transaction(async (transaction) => {
      await this.requireGrant(transaction, input.actorUserId, 'MEDIA_UPLOAD');
      const created = await transaction.notice.create({
        data: {
          title,
          content,
          is_pinned: isPinned,
          created_by_user_id: input.actorUserId,
        },
        select: this.selection(),
      });
      return this.toRecord(created);
    });
  }

  async update(input: UpdateNoticeInput): Promise<NoticeRecord> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.noticeId, 'noticeId');
    const title = input.title === undefined ? undefined : this.normalizeTitle(input.title);
    const content = input.content === undefined ? undefined : this.normalizeContent(input.content);
    const isPinned = input.isPinned === undefined ? undefined : this.normalizePinned(input.isPinned);
    if (title === undefined && content === undefined && isPinned === undefined) {
      throw new ChurchContentInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const notice = await this.requireNotice(transaction, input.noticeId, true);
      // 본인 글과 타인 글의 요구 권한이 다르다.
      const isOwn = notice.created_by_user_id === input.actorUserId;
      await this.requireGrant(
        transaction,
        input.actorUserId,
        isOwn ? 'MEDIA_EDIT_OWN' : 'MEDIA_EDIT_ANY',
      );
      const updated = await transaction.notice.update({
        where: { id: notice.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(content === undefined ? {} : { content }),
          ...(isPinned === undefined ? {} : { is_pinned: isPinned }),
        },
        select: this.selection(),
      });
      return this.toRecord(updated);
    });
  }

  async archive(input: NoticeIdentityInput, now = new Date()): Promise<NoticeRecord> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.noticeId, 'noticeId');
    this.validateNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const notice = await this.requireNotice(transaction, input.noticeId, true);
      await this.requireGrant(transaction, input.actorUserId, 'MEDIA_ARCHIVE');
      const archived = await transaction.notice.updateMany({
        where: { id: notice.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new ChurchContentConflictError('공지가 이미 보관됐습니다.');
      }
      return { ...this.toRecord(notice), deletedAt: now };
    });
  }

  async restore(input: NoticeIdentityInput): Promise<NoticeRecord> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.noticeId, 'noticeId');

    return this.prisma.$transaction(async (transaction) => {
      const notice = await this.requireNotice(transaction, input.noticeId, false);
      await this.requireAuthorityLevel(transaction, input.actorUserId, RESTORE_AUTHORITY_LEVEL);
      const restored = await transaction.notice.updateMany({
        where: { id: notice.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new ChurchContentConflictError('공지가 이미 활성입니다.');
      }
      return { ...this.toRecord(notice), deletedAt: null };
    });
  }

  private async requireNotice(
    transaction: Prisma.TransactionClient,
    noticeId: bigint,
    active: boolean,
  ): Promise<StoredNotice> {
    const notice = await transaction.notice.findFirst({
      where: { id: noticeId, deleted_at: active ? null : { not: null } },
      select: this.selection(),
    });
    if (notice === null) {
      throw new ChurchContentNotFoundError(
        active ? '활성 공지를 찾을 수 없습니다.' : '보관된 공지를 찾을 수 없습니다.',
      );
    }
    return notice;
  }

  private async requireGrant(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    permissionCode: 'MEDIA_UPLOAD' | 'MEDIA_EDIT_OWN' | 'MEDIA_EDIT_ANY' | 'MEDIA_ARCHIVE',
  ): Promise<void> {
    const [actor, grant] = await Promise.all([
      transaction.user.findFirst({
        where: { id: actorUserId, deleted_at: null },
        select: { id: true },
      }),
      transaction.userPermissionGrant.findFirst({
        where: {
          grantee_user_id: actorUserId,
          permission_code: permissionCode,
          scope_type: PermissionScopeType.GLOBAL,
          scope_id: null,
          deleted_at: null,
        },
        select: { id: true },
      }),
    ]);
    if (actor === null || grant === null) {
      throw new ChurchContentForbiddenError(`활성 ${permissionCode} 권한이 필요합니다.`);
    }
  }

  private async requireAuthorityLevel(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    minimumLevel: number,
  ): Promise<void> {
    const actor = await transaction.user.findFirst({
      where: { id: actorUserId, deleted_at: null, churchPosition: { deleted_at: null } },
      select: { churchPosition: { select: { authority_level: true } } },
    });
    if (actor === null || actor.churchPosition.authority_level < minimumLevel) {
      throw new ChurchContentForbiddenError(`직책 레벨 ${minimumLevel} 이상이 필요합니다.`);
    }
  }

  private selection() {
    return {
      id: true,
      title: true,
      content: true,
      is_pinned: true,
      created_by_user_id: true,
      created_at: true,
      createdBy: { select: { name: true, nickname: true } },
      deleted_at: true,
    } as const;
  }

  private toRecord(notice: StoredNotice): NoticeRecord {
    return {
      id: notice.id,
      title: notice.title,
      content: notice.content,
      isPinned: notice.is_pinned,
      createdByUserId: notice.created_by_user_id,
      createdAt: notice.created_at,
      authorName: notice.createdBy.nickname ?? notice.createdBy.name,
      deletedAt: notice.deleted_at,
    };
  }

  private normalizeTitle(title: string): string {
    if (typeof title !== 'string') {
      throw new ChurchContentInputError('제목은 문자열이어야 합니다.');
    }
    const normalized = title.trim();
    if (normalized.length === 0 || Array.from(normalized).length > MAX_TITLE_LENGTH) {
      throw new ChurchContentInputError(`제목은 1~${MAX_TITLE_LENGTH}자여야 합니다.`);
    }
    return normalized;
  }

  private normalizeContent(content: string): string {
    if (typeof content !== 'string') {
      throw new ChurchContentInputError('본문은 문자열이어야 합니다.');
    }
    const normalized = content.trim();
    if (normalized.length === 0) {
      throw new ChurchContentInputError('본문은 비어 있을 수 없습니다.');
    }
    return normalized;
  }

  private normalizePinned(isPinned: boolean | undefined): boolean {
    if (isPinned === undefined) return false;
    if (typeof isPinned !== 'boolean') {
      throw new ChurchContentInputError('isPinned는 boolean이어야 합니다.');
    }
    return isPinned;
  }

  private validateId(id: bigint, field: string): void {
    if (typeof id !== 'bigint' || id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new ChurchContentInputError(`${field}는 양수 BIGINT여야 합니다.`);
    }
  }

  private validateNow(now: Date): void {
    if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
      throw new ChurchContentInputError('현재 시각이 유효하지 않습니다.');
    }
  }
}
