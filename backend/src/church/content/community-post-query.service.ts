import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';

export interface CommunityPostView {
  id: string;
  title: string;
  content: string;
  author_user_id: string;
  /* 게시판에 날짜가 없을 수는 없다. DB에는 있는데 select에서만 빠져 있었다. */
  created_at: string;
  /*
   * 공개 방문자는 `GET /users`(직책 레벨 100)를 못 부르므로 여기서 이름을 실어 준다.
   * 닉네임을 먼저 쓴다 — 공개 게시판에 본명이 그대로 나가는 것보다 낫다.
   */
  author_name: string;
}

@Injectable()
export class CommunityPostQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listPosts(input: {
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<CommunityPostView>> {
    const limit = normalizeLimit(input.limit);
    const where: Prisma.CommunityPostWhereInput = {
      deleted_at: null,
      ...(input.cursor !== undefined && input.cursor !== ''
        ? { id: { lt: BigInt(decodeCursor(input.cursor, 1)[0]) } }
        : {}),
    };

    const rows = await this.prisma.communityPost.findMany({
      where,
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: {
        id: true,
        title: true,
        content: true,
        author_user_id: true,
        created_at: true,
        author: { select: { name: true, nickname: true } },
      },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        title: row.title,
        content: row.content,
        author_user_id: row.author_user_id.toString(),
        created_at: row.created_at.toISOString(),
        author_name: row.author.nickname ?? row.author.name,
      })),
      limit,
      (item) => [item.id],
    );
  }

  /**
   * 글 1건.
   *
   * 목록에서 찾게 두면 커서 첫 페이지 밖의 오래된 글이 "없는 게시글"로 보인다.
   * 공지(`getNotice`)와 같은 이유로 단건 경로를 둔다.
   */
  async getPost(postId: bigint): Promise<CommunityPostView> {
    const row = await this.prisma.communityPost.findFirst({
      where: { id: postId, deleted_at: null },
      select: {
        id: true,
        title: true,
        content: true,
        author_user_id: true,
        created_at: true,
        author: { select: { name: true, nickname: true } },
      },
    });
    if (row === null) throw new NotFoundException('게시글을 찾을 수 없습니다.');
    return {
      id: row.id.toString(),
      title: row.title,
      content: row.content,
      author_user_id: row.author_user_id.toString(),
      created_at: row.created_at.toISOString(),
      author_name: row.author.nickname ?? row.author.name,
    };
  }

}
