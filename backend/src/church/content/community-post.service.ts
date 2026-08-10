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

export interface CreateCommunityPostInput {
  actorUserId: bigint;
  title: string;
  content: string;
}

export interface UpdateCommunityPostInput {
  actorUserId: bigint;
  postId: bigint;
  title?: string;
  content?: string;
}

export interface CommunityPostIdentityInput {
  actorUserId: bigint;
  postId: bigint;
}

export interface CommunityPostRecord {
  id: bigint;
  title: string;
  content: string;
  authorUserId: bigint;
  createdAt: Date;
  /** 응답 DTO가 공개 방문자용 작성자 이름을 싣는다. 닉네임 우선. */
  authorName: string;
  deletedAt: Date | null;
}

interface StoredCommunityPost {
  id: bigint;
  title: string;
  content: string;
  author_user_id: bigint;
  created_at: Date;
  author: { name: string; nickname: string | null };
  deleted_at: Date | null;
}

/**
 * 자유게시판 lifecycle. 작성은 활성 User면 가능하고
 * 수정·보관은 작성자 본인이거나 해당 미디어 권한을 가진 사용자만 할 수 있다.
 */
@Injectable()
export class CommunityPostService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateCommunityPostInput): Promise<CommunityPostRecord> {
    this.validateId(input.actorUserId, 'actorUserId');
    const title = this.normalizeTitle(input.title);
    const content = this.normalizeContent(input.content);

    return this.prisma.$transaction(async (transaction) => {
      await this.requireActiveUser(transaction, input.actorUserId);
      const created = await transaction.communityPost.create({
        data: { title, content, author_user_id: input.actorUserId },
        select: this.selection(),
      });
      return this.toRecord(created);
    });
  }

  async update(input: UpdateCommunityPostInput): Promise<CommunityPostRecord> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.postId, 'postId');
    const title = input.title === undefined ? undefined : this.normalizeTitle(input.title);
    const content = input.content === undefined ? undefined : this.normalizeContent(input.content);
    if (title === undefined && content === undefined) {
      throw new ChurchContentInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const post = await this.requirePost(transaction, input.postId, true);
      await this.requireOwnerOrGrant(transaction, input.actorUserId, post, 'MEDIA_EDIT_ANY');
      const updated = await transaction.communityPost.update({
        where: { id: post.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(content === undefined ? {} : { content }),
        },
        select: this.selection(),
      });
      return this.toRecord(updated);
    });
  }

  async archive(input: CommunityPostIdentityInput, now = new Date()): Promise<CommunityPostRecord> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.postId, 'postId');
    this.validateNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const post = await this.requirePost(transaction, input.postId, true);
      await this.requireOwnerOrGrant(transaction, input.actorUserId, post, 'MEDIA_ARCHIVE');
      const archived = await transaction.communityPost.updateMany({
        where: { id: post.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new ChurchContentConflictError('글이 이미 보관됐습니다.');
      }
      return { ...this.toRecord(post), deletedAt: now };
    });
  }

  async restore(input: CommunityPostIdentityInput): Promise<CommunityPostRecord> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.postId, 'postId');

    return this.prisma.$transaction(async (transaction) => {
      const post = await this.requirePost(transaction, input.postId, false);
      await this.requireAuthorityLevel(transaction, input.actorUserId, RESTORE_AUTHORITY_LEVEL);
      const restored = await transaction.communityPost.updateMany({
        where: { id: post.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new ChurchContentConflictError('글이 이미 활성입니다.');
      }
      return { ...this.toRecord(post), deletedAt: null };
    });
  }

  private async requirePost(
    transaction: Prisma.TransactionClient,
    postId: bigint,
    active: boolean,
  ): Promise<StoredCommunityPost> {
    const post = await transaction.communityPost.findFirst({
      where: { id: postId, deleted_at: active ? null : { not: null } },
      select: this.selection(),
    });
    if (post === null) {
      throw new ChurchContentNotFoundError(
        active ? '활성 글을 찾을 수 없습니다.' : '보관된 글을 찾을 수 없습니다.',
      );
    }
    return post;
  }

  private async requireOwnerOrGrant(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    post: StoredCommunityPost,
    permissionCode: 'MEDIA_EDIT_ANY' | 'MEDIA_ARCHIVE',
  ): Promise<void> {
    await this.requireActiveUser(transaction, actorUserId);
    if (post.author_user_id === actorUserId) return;

    const grant = await transaction.userPermissionGrant.findFirst({
      where: {
        grantee_user_id: actorUserId,
        permission_code: permissionCode,
        scope_type: PermissionScopeType.GLOBAL,
        scope_id: null,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (grant === null) {
      throw new ChurchContentForbiddenError(`작성자 본인이거나 ${permissionCode} 권한이 필요합니다.`);
    }
  }

  private async requireActiveUser(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
  ): Promise<void> {
    const actor = await transaction.user.findFirst({
      where: { id: actorUserId, deleted_at: null },
      select: { id: true },
    });
    if (actor === null) {
      throw new ChurchContentForbiddenError('활성 User가 필요합니다.');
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
      author_user_id: true,
      created_at: true,
      author: { select: { name: true, nickname: true } },
      deleted_at: true,
    } as const;
  }

  private toRecord(post: StoredCommunityPost): CommunityPostRecord {
    return {
      id: post.id,
      title: post.title,
      content: post.content,
      authorUserId: post.author_user_id,
      createdAt: post.created_at,
      authorName: post.author.nickname ?? post.author.name,
      deletedAt: post.deleted_at,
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
