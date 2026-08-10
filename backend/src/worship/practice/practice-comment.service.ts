import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/common/database';
import { canAccessWorshipTeam } from '@/common/worship-access';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

import { isWorshipLeader } from '../teams/worship-leader';
import {
  PracticeForbiddenError,
  PracticeInputError,
  PracticeNotFoundError,
} from './practice.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const MAX_CONTENT = 2000;

export interface PracticeCommentView {
  id: string;
  practice_room_item_id: string;
  author_user_id: string;
  author_name: string | null;
  content: string;
  created_at: string;
}

/**
 * 연습방 나눔 — 곡마다 팀원이 남기는 이야기.
 *
 * 예배 게시판(`PraiseComment`)과 나눈 이유는 성격이 다르기 때문이다. 게시판은 콘티를
 * 짜기 전 "이 곡 어떨까요"이고 여기는 연습 중 "여기 이렇게 가요"다. 한 표에 두면
 * 예배 상세 게시판에 연습 중 대화가 그대로 뜬다. 템플릿으로 연 방에는 걸 `Praise`도 없다.
 *
 * **HTTP와 소켓이 이 서비스를 함께 쓴다.** 저장 규칙이 두 벌이 되면 한쪽만 고쳐지고,
 * 같은 방에서 들어온 경로에 따라 권한이 달라지는 사고가 난다.
 */
@Injectable()
export class PracticeCommentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async list(
    actorUserId: bigint,
    practiceRoomItemId: bigint,
  ): Promise<{ items: PracticeCommentView[] }> {
    this.validateId(practiceRoomItemId, 'practiceRoomItemId');
    await this.requireAccess(actorUserId, practiceRoomItemId);

    const rows = await this.prisma.practiceComment.findMany({
      where: { practice_room_item_id: practiceRoomItemId, deleted_at: null },
      // 시간순 한 줄. 연습 중 대화라 최신이 아래로 쌓이는 게 읽기 쉽다.
      orderBy: [{ id: 'asc' }],
      select: {
        id: true,
        practice_room_item_id: true,
        author_user_id: true,
        content: true,
        created_at: true,
        author: { select: { name: true } },
      },
    });

    return { items: rows.map((row) => toView(row)) };
  }

  /** 방에 들어올 수 있으면 쓸 수 있다. 연습은 팀 전체가 한다. */
  async create(input: {
    actorUserId: bigint;
    practiceRoomItemId: bigint;
    content: string;
  }): Promise<PracticeCommentView> {
    this.validateId(input.practiceRoomItemId, 'practiceRoomItemId');
    const content = input.content.trim();
    if (content === '') throw new PracticeInputError('내용이 비어 있습니다.');
    if (content.length > MAX_CONTENT) {
      throw new PracticeInputError(`내용은 ${MAX_CONTENT}자를 넘을 수 없습니다.`);
    }
    await this.requireAccess(input.actorUserId, input.practiceRoomItemId);

    const row = await this.prisma.practiceComment.create({
      data: {
        practice_room_item_id: input.practiceRoomItemId,
        author_user_id: input.actorUserId,
        content,
      },
      select: {
        id: true,
        practice_room_item_id: true,
        author_user_id: true,
        content: true,
        created_at: true,
        author: { select: { name: true } },
      },
    });

    return toView(row);
  }

  /** 남의 글은 인도자만 지운다. 수정은 본인만 — 남의 말을 바꿔 쓸 이유가 없다. */
  async remove(
    input: { actorUserId: bigint; commentId: bigint },
    now: Date,
  ): Promise<void> {
    this.validateId(input.commentId, 'commentId');
    const comment = await this.loadComment(input.commentId);

    if (comment.authorUserId !== input.actorUserId) {
      const leader = await isWorshipLeader({
        prisma: this.prisma,
        permissionGrantService: this.permissionGrantService,
        userId: input.actorUserId,
        worshipTeamId: comment.worshipTeamId,
      });
      if (!leader) throw new PracticeForbiddenError('이 글을 지울 권한이 없습니다.');
    }

    await this.prisma.practiceComment.updateMany({
      where: { id: input.commentId, deleted_at: null },
      data: { deleted_at: now },
    });
  }

  private async loadComment(
    commentId: bigint,
  ): Promise<{ authorUserId: bigint; worshipTeamId: bigint }> {
    const row = await this.prisma.practiceComment.findFirst({
      where: { id: commentId, deleted_at: null },
      select: {
        author_user_id: true,
        practiceRoomItem: {
          select: { practiceRoom: { select: { setList: { select: { worship_team_id: true } } } } },
        },
      },
    });
    if (row === null) throw new PracticeNotFoundError('글을 찾을 수 없습니다.');
    return {
      authorUserId: row.author_user_id,
      worshipTeamId: row.practiceRoomItem.practiceRoom.setList.worship_team_id,
    };
  }

  private async requireAccess(actorUserId: bigint, practiceRoomItemId: bigint): Promise<void> {
    const item = await this.prisma.practiceRoomItem.findFirst({
      where: { id: practiceRoomItemId, deleted_at: null },
      select: {
        practiceRoom: { select: { setList: { select: { worship_team_id: true } } } },
      },
    });
    if (item === null) throw new PracticeNotFoundError('연습방 곡을 찾을 수 없습니다.');

    const allowed = await canAccessWorshipTeam({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      positionLevelService: this.positionLevelService,
      userId: actorUserId,
      worshipTeamId: item.practiceRoom.setList.worship_team_id,
    });
    if (!allowed) throw new PracticeForbiddenError('연습방 참가 권한이 없습니다.');
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PracticeInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}

function toView(row: {
  id: bigint;
  practice_room_item_id: bigint;
  author_user_id: bigint;
  content: string;
  created_at: Date;
  author: { name: string | null };
}): PracticeCommentView {
  return {
    id: row.id.toString(),
    practice_room_item_id: row.practice_room_item_id.toString(),
    author_user_id: row.author_user_id.toString(),
    author_name: row.author.name,
    content: row.content,
    created_at: row.created_at.toISOString(),
  };
}
