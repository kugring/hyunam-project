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

export interface NoticeView {
  id: string;
  title: string;
  content: string;
  is_pinned: boolean;
  created_by_user_id: string;
}

@Injectable()
export class NoticeQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listNotices(input: {
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<NoticeView>> {
    const limit = normalizeLimit(input.limit);
    const where: Prisma.NoticeWhereInput = {
      deleted_at: null,
      ...noticeCursorWhere(input.cursor),
    };

    const rows = await this.prisma.notice.findMany({
      where,
      orderBy: [{ is_pinned: 'desc' }, { id: 'desc' }],
      take: cursorTake(limit),
      select: {
        id: true,
        title: true,
        content: true,
        is_pinned: true,
        created_by_user_id: true,
      },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        title: row.title,
        content: row.content,
        is_pinned: row.is_pinned,
        created_by_user_id: row.created_by_user_id.toString(),
      })),
      limit,
      (item) => [item.is_pinned ? '1' : '0', item.id],
    );
  }

  async getNotice(noticeId: bigint): Promise<NoticeView> {
    const row = await this.prisma.notice.findFirst({
      where: { id: noticeId, deleted_at: null },
      select: {
        id: true,
        title: true,
        content: true,
        is_pinned: true,
        created_by_user_id: true,
      },
    });
    if (row === null) throw new NotFoundException('공지를 찾을 수 없습니다.');
    return {
      id: row.id.toString(),
      title: row.title,
      content: row.content,
      is_pinned: row.is_pinned,
      created_by_user_id: row.created_by_user_id.toString(),
    };
  }
}

function noticeCursorWhere(cursor: string | undefined): Prisma.NoticeWhereInput {
  if (cursor === undefined || cursor === '') return {};
  const [pin, id] = decodeCursor(cursor, 2);
  const isPinned = pin === '1';
  const cursorId = BigInt(id);
  if (isPinned) {
    return {
      OR: [
        { is_pinned: true, id: { lt: cursorId } },
        { is_pinned: false },
      ],
    };
  }
  return { is_pinned: false, id: { lt: cursorId } };
}
