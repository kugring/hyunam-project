import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PermissionScopeType, TeamType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { canAccessWorshipTeam } from '@/common/worship-access';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  normalizeLimit,
  type CursorPage,
} from '@/common/http';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

export interface WorshipTeamView {
  id: string;
  team_id: string;
  name: string;
  description: string | null;
}

export interface WorshipTeamMemberView {
  id: string;
  user_id: string;
  user_name: string | null;
  default_session_role: string | null;
  is_leader: boolean;
}

export interface SessionRoleView {
  id: string;
  name: string;
  category: string;
  sort_order: number;
}

/**
 * 워십 조회. 목록은 "접근 가능한 팀"만 보여준다.
 *
 * 성가대 통합(D-1)으로 `ChurchOrganizationQueryService`의 department/other 분기와
 * 같은 모양이 되었지만, 워십은 구성원 판정에 직책 레벨 90+ 예외가 있어 따로 둔다.
 */
@Injectable()
export class WorshipTeamQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async listTeams(input: {
    actorUserId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<WorshipTeamView>> {
    const limit = normalizeLimit(input.limit);
    const accessFilter = await this.accessibleTeamFilter(input.actorUserId);
    const rows = await this.prisma.worshipTeam.findMany({
      where: {
        deleted_at: null,
        team: { deleted_at: null, team_type: TeamType.WORSHIP },
        ...accessFilter,
        ...idCursorWhere(input.cursor),
      },
      orderBy: { id: 'asc' },
      take: cursorTake(limit),
      select: { id: true, team_id: true, name: true, description: true },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        team_id: row.team_id.toString(),
        name: row.name,
        description: row.description,
      })),
      limit,
      (item) => [item.id],
    );
  }

  async getTeam(actorUserId: bigint, worshipTeamId: bigint): Promise<WorshipTeamView> {
    await this.requireAccess(actorUserId, worshipTeamId);
    const team = await this.prisma.worshipTeam.findFirst({
      where: {
        id: worshipTeamId,
        deleted_at: null,
        team: { deleted_at: null, team_type: TeamType.WORSHIP },
      },
      select: { id: true, team_id: true, name: true, description: true },
    });
    if (team === null) throw new NotFoundException('찬양팀을 찾을 수 없습니다.');
    return {
      id: team.id.toString(),
      team_id: team.team_id.toString(),
      name: team.name,
      description: team.description,
    };
  }

  async listMembers(input: {
    actorUserId: bigint;
    worshipTeamId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<WorshipTeamMemberView>> {
    await this.requireAccess(input.actorUserId, input.worshipTeamId);
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.worshipTeamMember.findMany({
      where: {
        worship_team_id: input.worshipTeamId,
        deleted_at: null,
        ...idCursorWhere(input.cursor),
      },
      orderBy: { id: 'asc' },
      take: cursorTake(limit),
      select: {
        id: true,
        user_id: true,
        is_leader: true,
        user: { select: { name: true } },
        defaultSessionRole: { select: { name: true } },
      },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        user_id: row.user_id.toString(),
        user_name: row.user.name,
        default_session_role: row.defaultSessionRole?.name ?? null,
        is_leader: row.is_leader,
      })),
      limit,
      (item) => [item.id],
    );
  }

  /** 역할 목록은 페이지네이션하지 않는다. 팀당 십수 개를 넘지 않는다. */
  async listSessionRoles(
    actorUserId: bigint,
    worshipTeamId: bigint,
  ): Promise<{ items: SessionRoleView[] }> {
    await this.requireAccess(actorUserId, worshipTeamId);
    const rows = await this.prisma.sessionRole.findMany({
      where: { worship_team_id: worshipTeamId, deleted_at: null },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true, category: true, sort_order: true },
    });
    return {
      items: rows.map((row) => ({
        id: row.id.toString(),
        name: row.name,
        category: row.category,
        sort_order: row.sort_order,
      })),
    };
  }

  async getSessionRole(
    actorUserId: bigint,
    worshipTeamId: bigint,
    sessionRoleId: bigint,
  ): Promise<SessionRoleView> {
    const { items } = await this.listSessionRoles(actorUserId, worshipTeamId);
    const found = items.find((item) => item.id === sessionRoleId.toString());
    if (found === undefined) throw new NotFoundException('세션 역할을 찾을 수 없습니다.');
    return found;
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

  /**
   * 목록에 보일 팀. 조직 생성 권한자와 레벨 90+는 전부 보고,
   * 나머지는 소속 팀과 위임받은 팀만 본다.
   */
  private async accessibleTeamFilter(
    actorUserId: bigint,
  ): Promise<{ id?: { in: bigint[] } }> {
    if (await this.permissionGrantService.hasOrganizationCreationGrant(actorUserId)) {
      return {};
    }
    const position = await this.positionLevelService.currentPosition(actorUserId);
    if (position !== null && position.authorityLevel >= 90) return {};

    const [grants, memberships] = await Promise.all([
      this.prisma.userPermissionGrant.findMany({
        where: {
          grantee_user_id: actorUserId,
          permission_code: 'ORG_MANAGE',
          deleted_at: null,
          scope_type: PermissionScopeType.WORSHIP,
          scope_id: { not: null },
        },
        select: { scope_id: true },
      }),
      this.prisma.worshipTeamMember.findMany({
        where: { user_id: actorUserId, deleted_at: null },
        select: { worship_team_id: true },
      }),
    ]);

    const ids = new Set<bigint>();
    for (const grant of grants) {
      if (grant.scope_id !== null) ids.add(grant.scope_id);
    }
    for (const membership of memberships) ids.add(membership.worship_team_id);
    return { id: { in: [...ids] } };
  }
}

/** id 오름차순 단일 키 커서. 워십 목록은 정렬 컬럼이 따로 없어 id 하나면 충분하다. */
function idCursorWhere(cursor: string | undefined): { id?: { gt: bigint } } {
  if (cursor === undefined || cursor === '') return {};
  const [id] = decodeCursor(cursor, 1);
  if (!/^[1-9]\d*$/.test(id!)) {
    throw new BadRequestException({
      code: 'INVALID_CURSOR',
      message: '커서를 확인해 주세요.',
      details: {},
    });
  }
  return { id: { gt: BigInt(id!) } };
}
