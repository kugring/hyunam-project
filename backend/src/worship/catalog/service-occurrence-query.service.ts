import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';

export interface ServiceOccurrenceView {
  id: string;
  title: string;
  service_type: string | null;
  starts_at: string;
  location: string | null;
}

@Injectable()
export class ServiceOccurrenceQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listOccurrences(input: {
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<ServiceOccurrenceView>> {
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.serviceOccurrence.findMany({
      where: {
        deleted_at: null,
        ...occurrenceCursorWhere(input.cursor),
      },
      orderBy: [{ starts_at: 'desc' }, { id: 'desc' }],
      take: cursorTake(limit),
      select: occurrenceSelect,
    });
    return buildCursorPage(
      rows.map(toOccurrenceView),
      limit,
      (item) => [item.starts_at, item.id],
    );
  }

  async getOccurrence(occurrenceId: bigint): Promise<ServiceOccurrenceView> {
    const row = await this.prisma.serviceOccurrence.findFirst({
      where: { id: occurrenceId, deleted_at: null },
      select: occurrenceSelect,
    });
    if (row === null) throw new NotFoundException('예배 회차를 찾을 수 없습니다.');
    return toOccurrenceView(row);
  }
}

const occurrenceSelect = {
  id: true,
  title: true,
  service_type: true,
  starts_at: true,
  location: true,
} as const;

function toOccurrenceView(row: {
  id: bigint;
  title: string;
  service_type: string | null;
  starts_at: Date;
  location: string | null;
}): ServiceOccurrenceView {
  return {
    id: row.id.toString(),
    title: row.title,
    service_type: row.service_type,
    starts_at: row.starts_at.toISOString(),
    location: row.location,
  };
}

function occurrenceCursorWhere(cursor: string | undefined): {
  OR?: Array<
    | { starts_at: { lt: Date } }
    | { starts_at: Date; id: { lt: bigint } }
  >;
} {
  if (cursor === undefined || cursor === '') return {};
  const [startsAtRaw, id] = decodeCursor(cursor, 2);
  const startsAt = new Date(startsAtRaw);
  if (Number.isNaN(startsAt.getTime())) {
    throw new BadRequestException({
      code: 'INVALID_CURSOR',
      message: '커서를 확인해 주세요.',
      details: {},
    });
  }
  const cursorId = BigInt(id);
  return {
    OR: [
      { starts_at: { lt: startsAt } },
      { starts_at: startsAt, id: { lt: cursorId } },
    ],
  };
}
