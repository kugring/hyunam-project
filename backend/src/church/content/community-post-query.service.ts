import { Injectable } from '@nestjs/common';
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
      },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        title: row.title,
        content: row.content,
        author_user_id: row.author_user_id.toString(),
      })),
      limit,
      (item) => [item.id],
    );
  }
}
