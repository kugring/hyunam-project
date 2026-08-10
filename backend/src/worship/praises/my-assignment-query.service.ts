import { Injectable } from '@nestjs/common';
import { LineupStatus, TeamType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

import { WorshipTeamQueryService } from '../teams';

export interface MyAssignmentSlotView {
  session_role_name: string;
  user_id: string | null;
  user_name: string | null;
  availability_status: 'AVAILABLE' | 'UNAVAILABLE' | 'MAYBE' | null;
  availability_note: string | null;
}

export interface MyAssignmentView {
  praise_id: string;
  worship_team_id: string;
  worship_team_name: string;
  title: string;
  scheduled_at: string;
  theme: string | null;
  scripture_reference: string | null;
  /** 콘티가 아직 없으면 `null`. 홈이 "콘티 비었음"을 그릴 수 있어야 한다. */
  set_list_id: string | null;
  cue_count: number;
  lineup_status: LineupStatus | null;
  unassigned_count: number;
  /** 내가 맡은 자리. 여러 자리를 맡을 수 있다. */
  my_roles: string[];
  /** 가용성이 걸린 자리만. 홈 경고가 이걸 그대로 편다. */
  warning_slots: MyAssignmentSlotView[];
}

/**
 * 홈 할 일 카드 집계.
 *
 * 홈은 원래 팀 목록 → 팀마다 예배 목록 → 예배마다 편성을 따로 불렀다. 팀 2개에
 * 예배가 4개면 **호출이 11번**이고, 팀·예배가 늘수록 선형으로 는다.
 *
 * 여기서 한 번에 모은다. 화면이 D-day 순으로 펴기만 하면 되도록 경고에 필요한
 * 것(빈 자리 수, 불가·애매인 사람)까지 함께 싣는다 — 카드마다 다시 묻지 않게.
 */
@Injectable()
export class MyAssignmentQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
    private readonly teamQueryService: WorshipTeamQueryService,
  ) {}

  async listUpcoming(input: {
    actorUserId: bigint;
    from: Date;
    limit?: number;
  }): Promise<{ items: MyAssignmentView[] }> {
    const teams = await this.teamQueryService.listTeams({
      actorUserId: input.actorUserId,
      limit: 100,
    });
    if (teams.items.length === 0) return { items: [] };

    const teamNames = new Map(teams.items.map((team) => [team.id, team.name]));
    const teamIds = teams.items.map((team) => BigInt(team.id));

    const praises = await this.prisma.praise.findMany({
      where: {
        worship_team_id: { in: teamIds },
        deleted_at: null,
        // 지난 예배는 할 일이 아니다. 홈이 과거 경고로 덮이면 안 된다.
        scheduled_at: { gte: input.from },
        worshipTeam: { deleted_at: null, team: { deleted_at: null, team_type: TeamType.WORSHIP } },
      },
      orderBy: [{ scheduled_at: 'asc' }, { id: 'asc' }],
      take: Math.min(Math.max(input.limit ?? 20, 1), 50),
      select: {
        id: true,
        worship_team_id: true,
        title: true,
        scheduled_at: true,
        theme: true,
        scripture_reference: true,
        setLists: {
          where: { deleted_at: null },
          take: 1,
          select: { id: true, _count: { select: { cues: { where: { deleted_at: null } } } } },
        },
        lineups: {
          where: { deleted_at: null },
          take: 1,
          select: {
            status: true,
            slots: {
              where: { deleted_at: null },
              select: {
                user_id: true,
                sessionRole: { select: { name: true } },
                user: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    // 가용성은 예배 날짜별로 한 번에 읽는다. 슬롯마다 묻으면 다시 N+1이다.
    const availability = await this.loadAvailability(teamIds, praises);

    return {
      items: praises.map((praise) => {
        const setList = praise.setLists[0] ?? null;
        const lineup = praise.lineups[0] ?? null;
        const slots = lineup?.slots ?? [];
        const dateKey = seoulDateKey(praise.scheduled_at);

        const warningSlots: MyAssignmentSlotView[] = [];
        for (const slot of slots) {
          if (slot.user_id === null) continue;
          const mark = availability.get(`${slot.user_id.toString()}|${dateKey}`);
          if (mark === undefined || mark.status === 'AVAILABLE') continue;
          warningSlots.push({
            session_role_name: slot.sessionRole.name,
            user_id: slot.user_id.toString(),
            user_name: slot.user?.name ?? null,
            availability_status: mark.status,
            availability_note: mark.note,
          });
        }

        return {
          praise_id: praise.id.toString(),
          worship_team_id: praise.worship_team_id.toString(),
          worship_team_name: teamNames.get(praise.worship_team_id.toString()) ?? '',
          title: praise.title,
          scheduled_at: praise.scheduled_at.toISOString(),
          theme: praise.theme,
          scripture_reference: praise.scripture_reference,
          set_list_id: setList?.id.toString() ?? null,
          cue_count: setList?._count.cues ?? 0,
          lineup_status: lineup?.status ?? null,
          unassigned_count: slots.filter((slot) => slot.user_id === null).length,
          my_roles: slots
            .filter((slot) => slot.user_id === input.actorUserId)
            .map((slot) => slot.sessionRole.name),
          warning_slots: warningSlots,
        };
      }),
    };
  }

  private async loadAvailability(
    teamIds: bigint[],
    praises: Array<{ scheduled_at: Date }>,
  ): Promise<Map<string, { status: 'AVAILABLE' | 'UNAVAILABLE' | 'MAYBE'; note: string | null }>> {
    const dates = [...new Set(praises.map((praise) => seoulDateKey(praise.scheduled_at)))];
    if (dates.length === 0) return new Map();

    const rows = await this.prisma.availability.findMany({
      where: {
        worship_team_id: { in: teamIds },
        deleted_at: null,
        target_date: { in: dates.map((date) => new Date(`${date}T00:00:00.000Z`)) },
      },
      select: { user_id: true, target_date: true, status: true, note: true },
    });

    return new Map(
      rows.map((row) => [
        `${row.user_id.toString()}|${row.target_date.toISOString().slice(0, 10)}`,
        { status: row.status, note: row.note },
      ]),
    );
  }
}

/** `Availability.target_date`는 날짜 전용 컬럼이라 서울 날짜로 맞춰 비교한다. */
function seoulDateKey(at: Date): string {
  return new Date(at.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
