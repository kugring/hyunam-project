import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';

export interface BulletinView {
  id: string;
  title: string;
  service_date: string;
  file_id: string;
  created_by_user_id: string;
}

@Injectable()
export class BulletinQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listBulletins(input: {
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<BulletinView>> {
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.bulletin.findMany({
      where: {
        deleted_at: null,
        ...bulletinCursorWhere(input.cursor),
      },
      orderBy: [{ service_date: 'desc' }, { id: 'desc' }],
      take: cursorTake(limit),
      select: {
        id: true,
        title: true,
        service_date: true,
        file_id: true,
        created_by_user_id: true,
      },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        title: row.title,
        service_date: formatDateOnly(row.service_date),
        file_id: row.file_id.toString(),
        created_by_user_id: row.created_by_user_id.toString(),
      })),
      limit,
      (item) => [item.service_date, item.id],
    );
  }
}

export function formatDateOnly(value: Date): string {
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const day = String(value.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function bulletinCursorWhere(cursor: string | undefined): Prisma.BulletinWhereInput {
  if (cursor === undefined || cursor === '') return {};
  const [serviceDate, id] = decodeCursor(cursor, 2);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate)) {
    throw new BadRequestException({
      code: 'INVALID_CURSOR',
      message: '커서를 확인해 주세요.',
      details: {},
    });
  }
  const cursorDate = new Date(`${serviceDate}T00:00:00.000Z`);
  const cursorId = BigInt(id);
  return {
    OR: [
      { service_date: { lt: cursorDate } },
      { service_date: cursorDate, id: { lt: cursorId } },
    ],
  };
}
