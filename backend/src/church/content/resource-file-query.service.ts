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
  created_at: string;
  /*
   * 파일 이름과 크기를 함께 준다. 자료실은 **받으려고 오는 화면**인데 무엇을 받는지
   * 모르고 누르게 하면 안 된다 — 이름으로 형식을 알고 크기로 지금 받을지 정한다.
   * `FileObject` 관계가 이미 있어 조인 한 번이면 되고, 크기는 BIGINT라 문자열이다.
   */
  file_name: string;
  file_size: string;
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
        created_at: true,
        file: { select: { original_name: true, size: true } },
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
        created_at: row.created_at.toISOString(),
        file_name: row.file.original_name,
        file_size: row.file.size.toString(),
      })),
      limit,
      (item) => [item.id],
    );
  }
}
