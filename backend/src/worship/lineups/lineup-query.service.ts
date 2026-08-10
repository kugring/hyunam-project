import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AvailabilityStatus, LineupStatus } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { canAccessWorshipTeam } from '@/common/worship-access';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

export interface LineupSlotView {
  id: string;
  session_role_id: string;
  session_role_name: string;
  user_id: string | null;
  user_name: string | null;
  note: string | null;
  /** 이 사람이 그날 밝힌 가용성. `null`이면 입력이 없거나 가능하다는 뜻이다. */
  availability_status: AvailabilityStatus | null;
  availability_note: string | null;
}

export interface LineupView {
  id: string;
  praise_id: string;
  status: LineupStatus;
  note: string | null;
  slots: LineupSlotView[];
  /** 사람이 안 정해진 자리 수. 홈 카드가 이걸로 경고를 띄운다. */
  unassigned_count: number;
}

export interface AvailabilityView {
  id: string;
  user_id: string;
  user_name: string | null;
  target_date: string;
  status: AvailabilityStatus;
  note: string | null;
}

@Injectable()
export class LineupQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  /**
   * 편성 조회. **슬롯마다 그날 가용성을 함께 실어 보낸다.**
   * 클라이언트가 재조회 없이 경고를 띄우게 하기 위함이며, 저장을 막지는 않는다(§5.3).
   */
  async getByPraise(actorUserId: bigint, praiseId: bigint): Promise<LineupView> {
    const praise = await this.prisma.praise.findFirst({
      where: { id: praiseId, deleted_at: null },
      select: { worship_team_id: true, scheduled_at: true },
    });
    if (praise === null) throw new NotFoundException('예배를 찾을 수 없습니다.');
    await this.requireAccess(actorUserId, praise.worship_team_id);

    const lineup = await this.prisma.lineup.findFirst({
      where: { praise_id: praiseId, deleted_at: null },
      select: {
        id: true,
        praise_id: true,
        status: true,
        note: true,
        slots: {
          where: { deleted_at: null },
          orderBy: [{ session_role_id: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            session_role_id: true,
            user_id: true,
            note: true,
            sessionRole: { select: { name: true, sort_order: true } },
            user: { select: { name: true } },
          },
        },
      },
    });
    if (lineup === null) throw new NotFoundException('편성을 찾을 수 없습니다.');

    const targetDate = toSeoulDateOnly(praise.scheduled_at);
    const userIds = lineup.slots
      .map((slot) => slot.user_id)
      .filter((id): id is bigint => id !== null);

    const availabilities =
      userIds.length === 0
        ? []
        : await this.prisma.availability.findMany({
            where: {
              worship_team_id: praise.worship_team_id,
              user_id: { in: userIds },
              target_date: targetDate,
              deleted_at: null,
            },
            select: { user_id: true, status: true, note: true },
          });
    const byUser = new Map(availabilities.map((row) => [row.user_id.toString(), row]));

    const slots: LineupSlotView[] = lineup.slots
      .slice()
      .sort((a, b) => a.sessionRole.sort_order - b.sessionRole.sort_order)
      .map((slot) => {
        const availability =
          slot.user_id === null ? undefined : byUser.get(slot.user_id.toString());
        // AVAILABLE은 경고가 아니므로 내려보내지 않는다. 화면이 조용해야 진짜 경고가 눈에 띈다.
        const warn =
          availability !== undefined && availability.status !== AvailabilityStatus.AVAILABLE;
        return {
          id: slot.id.toString(),
          session_role_id: slot.session_role_id.toString(),
          session_role_name: slot.sessionRole.name,
          user_id: slot.user_id === null ? null : slot.user_id.toString(),
          user_name: slot.user?.name ?? null,
          note: slot.note,
          availability_status: warn ? availability.status : null,
          availability_note: warn ? availability.note : null,
        };
      });

    return {
      id: lineup.id.toString(),
      praise_id: lineup.praise_id.toString(),
      status: lineup.status,
      note: lineup.note,
      slots,
      unassigned_count: slots.filter((slot) => slot.user_id === null).length,
    };
  }

  /** 팀의 월별 가용성. 인도자가 편성을 짤 때 달력으로 본다. */
  async listAvailability(input: {
    actorUserId: bigint;
    worshipTeamId: bigint;
    year: number;
    month: number;
  }): Promise<{ items: AvailabilityView[] }> {
    await this.requireAccess(input.actorUserId, input.worshipTeamId);
    const start = new Date(Date.UTC(input.year, input.month - 1, 1));
    const end = new Date(
      Date.UTC(
        input.month === 12 ? input.year + 1 : input.year,
        input.month === 12 ? 0 : input.month,
        1,
      ),
    );

    const rows = await this.prisma.availability.findMany({
      where: {
        worship_team_id: input.worshipTeamId,
        target_date: { gte: start, lt: end },
        deleted_at: null,
      },
      orderBy: [{ target_date: 'asc' }, { user_id: 'asc' }],
      select: {
        id: true,
        user_id: true,
        target_date: true,
        status: true,
        note: true,
        user: { select: { name: true } },
      },
    });

    return {
      items: rows.map((row) => ({
        id: row.id.toString(),
        user_id: row.user_id.toString(),
        user_name: row.user.name,
        target_date: row.target_date.toISOString().slice(0, 10),
        status: row.status,
        note: row.note,
      })),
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

/** 예배 시각의 Asia/Seoul 날짜. UTC로 그냥 자르면 새벽 예배가 전날로 잡힌다. */
function toSeoulDateOnly(value: Date): Date {
  const seoul = new Date(value.getTime() + 9 * 60 * 60 * 1000);
  return new Date(
    Date.UTC(seoul.getUTCFullYear(), seoul.getUTCMonth(), seoul.getUTCDate(), 0, 0, 0, 0),
  );
}
