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

export interface ResourceFileView {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  file_id: string;
  created_by_user_id: string;
}

@Injectable()
export class ResourceFileQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listResources(input: {
    category?: string;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<ResourceFileView>> {
    const limit = normalizeLimit(input.limit);
    const category =
      input.category === undefined || input.category.trim() === ''
        ? undefined
        : input.category.trim();

    const where: Prisma.ResourceFileWhereInput = {
      deleted_at: null,
      ...(category !== undefined ? { category } : {}),
      ...(input.cursor !== undefined && input.cursor !== ''
        ? { id: { lt: BigInt(decodeCursor(input.cursor, 1)[0]) } }
        : {}),
    };

    const rows = await this.prisma.resourceFile.findMany({
      where,
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        file_id: true,
        created_by_user_id: true,
      },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        title: row.title,
        description: row.description,
        category: row.category,
        file_id: row.file_id.toString(),
        created_by_user_id: row.created_by_user_id.toString(),
      })),
      limit,
      (item) => [item.id],
    );
  }
}
