import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';

import { isWorshipLeader } from '../teams/worship-leader';
import {
  PraiseCommentForbiddenError,
  PraiseCommentInputError,
  PraiseCommentNotFoundError,
} from './praise-comment.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const CONTENT_MAX = 2000;

export interface CreatePraiseCommentInput {
  actorUserId: bigint;
  praiseId: bigint;
  content: string;
  /** 곡을 콕 집어 추천할 때 연결한다. 화면은 곡 카드를 함께 보여준다. */
  songId?: bigint | null;
  parentId?: bigint | null;
}

export interface UpdatePraiseCommentInput {
  actorUserId: bigint;
  commentId: bigint;
  content: string;
}

/**
 * 팀원 의견·곡 추천. 콘티 본문은 인도자만 고치므로 의견과 결정이 섞이지 않는다(D-6).
 *
 * 작성은 활성 팀 구성원이면 누구나 한다. 수정은 본인만, 삭제는 본인 또는 인도자다 —
 * 연습방 주석과 같은 규칙이며, 게시판을 정리할 사람이 하나는 있어야 하기 때문이다.
 */
@Injectable()
export class PraiseCommentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async create(input: CreatePraiseCommentInput): Promise<{ commentId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.praiseId, 'praiseId');
    const content = this.normalizeContent(input.content);
    const songId = input.songId ?? null;
    if (songId !== null) this.validateId(songId, 'songId');
    const parentId = input.parentId ?? null;
    if (parentId !== null) this.validateId(parentId, 'parentId');

    return this.prisma.$transaction(
      async (transaction) => {
        const praise = await transaction.praise.findFirst({
          where: { id: input.praiseId, deleted_at: null },
          select: { worship_team_id: true },
        });
        if (praise === null) throw new PraiseCommentNotFoundError('예배를 찾을 수 없습니다.');
        await this.requireMember(transaction, praise.worship_team_id, input.actorUserId);

        if (songId !== null) {
          const song = await transaction.song.findFirst({
            where: { id: songId, deleted_at: null },
            select: { id: true },
          });
          if (song === null) throw new PraiseCommentNotFoundError('곡을 찾을 수 없습니다.');
        }
        if (parentId !== null) {
          // 답글은 같은 예배 안에서만 달린다. 한 단계까지만 허용해 스레드가 깊어지지 않게 한다.
          const parent = await transaction.praiseComment.findFirst({
            where: { id: parentId, praise_id: input.praiseId, deleted_at: null },
            select: { parent_id: true },
          });
          if (parent === null) throw new PraiseCommentNotFoundError('원 댓글을 찾을 수 없습니다.');
          if (parent.parent_id !== null) {
            throw new PraiseCommentInputError('답글에는 답글을 달 수 없습니다.');
          }
        }

        const created = await transaction.praiseComment.create({
          data: {
            praise_id: input.praiseId,
            author_user_id: input.actorUserId,
            content,
            song_id: songId,
            parent_id: parentId,
          },
          select: { id: true },
        });
        return { commentId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async update(input: UpdatePraiseCommentInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.commentId, 'commentId');
    const content = this.normalizeContent(input.content);

    await this.prisma.$transaction(
      async (transaction) => {
        const comment = await transaction.praiseComment.findFirst({
          where: { id: input.commentId, deleted_at: null },
          select: { author_user_id: true },
        });
        if (comment === null) throw new PraiseCommentNotFoundError('의견을 찾을 수 없습니다.');
        if (comment.author_user_id !== input.actorUserId) {
          throw new PraiseCommentForbiddenError('본인 글만 수정할 수 있습니다.');
        }

        await transaction.praiseComment.updateMany({
          where: { id: input.commentId, deleted_at: null },
          data: { content },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async remove(input: { actorUserId: bigint; commentId: bigint }, now: Date): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.commentId, 'commentId');

    await this.prisma.$transaction(
      async (transaction) => {
        const comment = await transaction.praiseComment.findFirst({
          where: { id: input.commentId, deleted_at: null },
          select: {
            author_user_id: true,
            praise: { select: { worship_team_id: true } },
          },
        });
        if (comment === null) throw new PraiseCommentNotFoundError('의견을 찾을 수 없습니다.');

        if (comment.author_user_id !== input.actorUserId) {
          const leader = await isWorshipLeader({
            prisma: this.prisma,
            permissionGrantService: this.permissionGrantService,
            userId: input.actorUserId,
            worshipTeamId: comment.praise.worship_team_id,
          });
          if (!leader) {
            throw new PraiseCommentForbiddenError('본인 글이거나 인도자여야 삭제할 수 있습니다.');
          }
        }

        await transaction.praiseComment.updateMany({
          where: { id: input.commentId, deleted_at: null },
          data: { deleted_at: now },
        });
        // 답글도 함께 접는다. 원글이 사라진 답글만 남으면 맥락을 잃는다.
        await transaction.praiseComment.updateMany({
          where: { parent_id: input.commentId, deleted_at: null },
          data: { deleted_at: now },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async requireMember(
    transaction: Prisma.TransactionClient,
    worshipTeamId: bigint,
    userId: bigint,
  ): Promise<void> {
    const membership = await transaction.worshipTeamMember.findFirst({
      where: { worship_team_id: worshipTeamId, user_id: userId, deleted_at: null },
      select: { id: true },
    });
    if (membership !== null) return;

    const leader = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId,
      worshipTeamId,
    });
    if (!leader) {
      throw new PraiseCommentForbiddenError('이 팀의 구성원만 의견을 남길 수 있습니다.');
    }
  }

  private normalizeContent(value: unknown): string {
    if (typeof value !== 'string') {
      throw new PraiseCommentInputError('content는 문자열이어야 합니다.');
    }
    const trimmed = value.trim();
    if (trimmed.length === 0 || trimmed.length > CONTENT_MAX) {
      throw new PraiseCommentInputError(`content는 1~${CONTENT_MAX}자여야 합니다.`);
    }
    return trimmed;
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PraiseCommentInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
