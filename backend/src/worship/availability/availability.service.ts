import { Injectable } from '@nestjs/common';
import { AvailabilityStatus, Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  AvailabilityForbiddenError,
  AvailabilityInputError,
  AvailabilityNotFoundError,
} from './availability.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const NOTE_MAX = 200;
const MAX_ENTRIES_PER_MONTH = 31;

export interface AvailabilityEntryInput {
  /** `YYYY-MM-DD` (Asia/Seoul 기준 날짜) */
  date: string;
  status: AvailabilityStatus;
  note?: string | null;
}

export interface ReplaceMonthAvailabilityInput {
  actorUserId: bigint;
  worshipTeamId: bigint;
  /** 본인 것만 쓸 수 있다. actorUserId와 달라야 할 이유가 없어 검증으로 막는다. */
  userId: bigint;
  year: number;
  month: number;
  entries: AvailabilityEntryInput[];
}

/**
 * 팀원이 밝히는 월별 가용성. 인도자가 이걸 보고 편성을 짠다.
 *
 * **본인만 쓸 수 있다.** 인도자도 남의 가용성을 대신 입력하지 못한다.
 * 이건 권한 문제가 아니라 의미 문제다 — "그 사람이 된다고 말했다"가 이 데이터의 전부인데
 * 남이 대신 써버리면 경고가 근거를 잃는다.
 *
 * 저장은 월 단위 통째 교체다. 달력 화면이 그 달 전체를 들고 있으므로
 * 날짜별 부분 갱신보다 어긋날 여지가 적다.
 */
@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  async replaceMonth(
    input: ReplaceMonthAvailabilityInput,
    now: Date,
  ): Promise<{ replaced: number }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.worshipTeamId, 'worshipTeamId');
    this.validateId(input.userId, 'userId');

    if (input.actorUserId !== input.userId) {
      throw new AvailabilityForbiddenError('가용성은 본인만 입력할 수 있습니다.');
    }
    const { year, month } = this.normalizeMonth(input.year, input.month);
    const entries = this.normalizeEntries(input.entries, year, month);

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireActiveMember(transaction, input.worshipTeamId, input.userId);

        const [rangeStart, rangeEnd] = this.monthRange(year, month);

        // 그 달의 기존 입력을 접고 새로 쓴다. 활성 유일이 (팀, 사람, 날짜)라
        // 접기 전에 넣으면 같은 날짜에서 충돌한다.
        await transaction.availability.updateMany({
          where: {
            worship_team_id: input.worshipTeamId,
            user_id: input.userId,
            target_date: { gte: rangeStart, lt: rangeEnd },
            deleted_at: null,
          },
          data: { deleted_at: now },
        });

        for (const entry of entries) {
          await transaction.availability.create({
            data: {
              worship_team_id: input.worshipTeamId,
              user_id: input.userId,
              target_date: entry.date,
              status: entry.status,
              note: entry.note,
            },
            select: { id: true },
          });
        }

        return { replaced: entries.length };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async requireActiveMember(
    transaction: Prisma.TransactionClient,
    worshipTeamId: bigint,
    userId: bigint,
  ): Promise<void> {
    const membership = await transaction.worshipTeamMember.findFirst({
      where: {
        worship_team_id: worshipTeamId,
        user_id: userId,
        deleted_at: null,
        worshipTeam: { deleted_at: null },
      },
      select: { id: true },
    });
    if (membership === null) {
      throw new AvailabilityNotFoundError('이 팀의 구성원이 아닙니다.');
    }
  }

  private normalizeMonth(year: number, month: number): { year: number; month: number } {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new AvailabilityInputError('year가 올바르지 않습니다.');
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new AvailabilityInputError('month는 1~12여야 합니다.');
    }
    return { year, month };
  }

  private monthRange(year: number, month: number): [Date, Date] {
    return [
      new Date(Date.UTC(year, month - 1, 1)),
      new Date(Date.UTC(month === 12 ? year + 1 : year, month === 12 ? 0 : month, 1)),
    ];
  }

  private normalizeEntries(
    entries: AvailabilityEntryInput[],
    year: number,
    month: number,
  ): Array<{ date: Date; status: AvailabilityStatus; note: string | null }> {
    if (!Array.isArray(entries)) {
      throw new AvailabilityInputError('entries는 배열이어야 합니다.');
    }
    if (entries.length > MAX_ENTRIES_PER_MONTH) {
      throw new AvailabilityInputError('한 달에 날짜는 31개를 넘을 수 없습니다.');
    }

    const seen = new Set<string>();
    return entries.map((entry) => {
      const date = this.parseDate(entry.date);
      if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month) {
        throw new AvailabilityInputError(`${entry.date}는 요청한 달의 날짜가 아닙니다.`);
      }
      const key = date.toISOString();
      if (seen.has(key)) {
        throw new AvailabilityInputError(`${entry.date}가 중복됐습니다.`);
      }
      seen.add(key);

      if (!Object.values(AvailabilityStatus).includes(entry.status)) {
        throw new AvailabilityInputError('지원하지 않는 가용성 상태입니다.');
      }
      return { date, status: entry.status, note: this.normalizeNote(entry.note) };
    });
  }

  private parseDate(value: string): Date {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new AvailabilityInputError('날짜는 YYYY-MM-DD 형식이어야 합니다.');
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value)) {
      throw new AvailabilityInputError(`${value}는 실제 날짜가 아닙니다.`);
    }
    return date;
  }

  private normalizeNote(value: string | null | undefined): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') {
      throw new AvailabilityInputError('note는 문자열이어야 합니다.');
    }
    const trimmed = value.trim();
    if (trimmed.length === 0) return null;
    if (trimmed.length > NOTE_MAX) {
      throw new AvailabilityInputError(`note는 ${NOTE_MAX}자 이하여야 합니다.`);
    }
    return trimmed;
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new AvailabilityInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
