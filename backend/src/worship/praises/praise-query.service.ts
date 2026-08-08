import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '@/common/database';
import { canAccessWorshipTeam } from '@/common/worship-access';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

export interface PraiseView {
  id: string;
  worship_team_id: string;
  title: string;
  scheduled_at: string;
  theme: string | null;
  scripture_reference: string | null;
  sermon_note: string | null;
  word_set_by_user_id: string | null;
  word_set_at: string | null;
}

export interface PraiseCommentView {
  id: string;
  author_user_id: string;
  author_name: string | null;
  content: string;
  song_id: string | null;
  song_title: string | null;
  parent_id: string | null;
  created_at: string;
}

@Injectable()
export class PraiseQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  /** 월 범위 목록. 달력 화면이 한 달치를 통째로 들고 있어 커서를 쓰지 않는다. */
  async listByTeam(input: {
    actorUserId: bigint;
    worshipTeamId: bigint;
    from?: Date;
    to?: Date;
  }): Promise<{ items: PraiseView[] }> {
    await this.requireAccess(input.actorUserId, input.worshipTeamId);
    const rows = await this.prisma.praise.findMany({
      where: {
        worship_team_id: input.worshipTeamId,
        deleted_at: null,
        ...(input.from === undefined && input.to === undefined
          ? {}
          : {
              scheduled_at: {
                ...(input.from === undefined ? {} : { gte: input.from }),
                ...(input.to === undefined ? {} : { lt: input.to }),
              },
            }),
      },
      orderBy: [{ scheduled_at: 'asc' }, { id: 'asc' }],
      select: this.praiseSelect(),
    });
    return { items: rows.map((row) => this.toView(row)) };
  }

  async getPraise(actorUserId: bigint, praiseId: bigint): Promise<PraiseView> {
    const row = await this.prisma.praise.findFirst({
      where: { id: praiseId, deleted_at: null },
      select: this.praiseSelect(),
    });
    if (row === null) throw new NotFoundException('예배를 찾을 수 없습니다.');
    await this.requireAccess(actorUserId, row.worship_team_id);
    return this.toView(row);
  }

  async listComments(
    actorUserId: bigint,
    praiseId: bigint,
  ): Promise<{ items: PraiseCommentView[] }> {
    const praise = await this.prisma.praise.findFirst({
      where: { id: praiseId, deleted_at: null },
      select: { worship_team_id: true },
    });
    if (praise === null) throw new NotFoundException('예배를 찾을 수 없습니다.');
    await this.requireAccess(actorUserId, praise.worship_team_id);

    const rows = await this.prisma.praiseComment.findMany({
      where: { praise_id: praiseId, deleted_at: null },
      // 원글과 답글이 섞이지 않도록 부모 먼저, 그 안에서 작성 순서로 편다.
      orderBy: [{ parent_id: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        author_user_id: true,
        content: true,
        song_id: true,
        parent_id: true,
        created_at: true,
        author: { select: { name: true } },
        song: { select: { primary_title: true } },
      },
    });

    return {
      items: rows.map((row) => ({
        id: row.id.toString(),
        author_user_id: row.author_user_id.toString(),
        author_name: row.author.name,
        content: row.content,
        song_id: row.song_id === null ? null : row.song_id.toString(),
        song_title: row.song?.primary_title ?? null,
        parent_id: row.parent_id === null ? null : row.parent_id.toString(),
        created_at: row.created_at.toISOString(),
      })),
    };
  }

  private praiseSelect() {
    return {
      id: true,
      worship_team_id: true,
      title: true,
      scheduled_at: true,
      theme: true,
      scripture_reference: true,
      sermon_note: true,
      word_set_by_user_id: true,
      word_set_at: true,
    } as const;
  }

  private toView(row: {
    id: bigint;
    worship_team_id: bigint;
    title: string;
    scheduled_at: Date;
    theme: string | null;
    scripture_reference: string | null;
    sermon_note: string | null;
    word_set_by_user_id: bigint | null;
    word_set_at: Date | null;
  }): PraiseView {
    return {
      id: row.id.toString(),
      worship_team_id: row.worship_team_id.toString(),
      title: row.title,
      scheduled_at: row.scheduled_at.toISOString(),
      theme: row.theme,
      scripture_reference: row.scripture_reference,
      sermon_note: row.sermon_note,
      word_set_by_user_id:
        row.word_set_by_user_id === null ? null : row.word_set_by_user_id.toString(),
      word_set_at: row.word_set_at === null ? null : row.word_set_at.toISOString(),
    };
  }

  private async requireAccess(actorUserId: bigint, worshipTeamId: bigint): Promise<void> {
    const allowed = await canAccessWorshipTeam({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      positionLevelService: this.positionLevelService,
      userId: actorUserId,
      worshipTeamId,
    });
    if (!allowed) throw new ForbiddenException('찬양팀 열람 권한이 없습니다.');
  }
}
