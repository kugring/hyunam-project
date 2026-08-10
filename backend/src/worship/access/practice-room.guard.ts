import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Request } from 'express';

import { PrismaService } from '@/common/database';
import { canAccessWorshipTeam } from '@/common/worship-access';
import { PermissionGrantService, requireAuthPrincipal } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

import { isWorshipLeader } from '../teams/worship-leader';
import {
  PRACTICE_ROOM_ACCESS_REQUIREMENT,
  type PracticeRoomAccessRequirement,
} from './worship-access.metadata';
import { readWorshipBodyId, readWorshipRouteId } from './worship-route-id';

const FORBIDDEN_MESSAGE = '연습방 권한이 없습니다.';

/**
 * 연습방 권한.
 *
 * - `create` — 본문 `set_list_id`로 팀을 유도하고 **인도자만** 연다.
 * - `room`·`itemVersion` — 소유 팀 **참가 판정**(구성원·위임·레벨 90+). 연습은 팀 전체가 한다.
 *
 * 여는 사람과 참가하는 사람의 기준이 다르다. 방을 여는 건 준비의 일부라 인도자 몫이지만,
 * 들어와서 악보 보고 주석 다는 건 팀원 전체가 해야 하기 때문이다.
 */
@Injectable()
export class PracticeRoomGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.getAllAndOverride<PracticeRoomAccessRequirement>(
      PRACTICE_ROOM_ACCESS_REQUIREMENT,
      [context.getHandler(), context.getClass()],
    );
    if (requirement === undefined) {
      throw new Error('PRACTICE_ROOM_ACCESS_REQUIREMENT_MISSING');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const principal = requireAuthPrincipal(request);

    if (requirement.mode === 'create') {
      const setListId = readWorshipBodyId(request, 'set_list_id');
      const setList = await this.prisma.setList.findFirst({
        where: { id: setListId, deleted_at: null },
        select: { worship_team_id: true },
      });
      if (setList === null) throw new NotFoundException('콘티를 찾을 수 없습니다.');

      const leader = await isWorshipLeader({
        prisma: this.prisma,
        permissionGrantService: this.permissionGrantService,
        userId: principal.userId,
        worshipTeamId: setList.worship_team_id,
      });
      if (!leader) throw new ForbiddenException(FORBIDDEN_MESSAGE);
      return true;
    }

    const id = readWorshipRouteId(request, requirement.routeParam);
    const worshipTeamId =
      requirement.mode === 'room'
        ? await this.teamIdFromRoom(id)
        : await this.teamIdFromItemVersion(id);

    const allowed = await canAccessWorshipTeam({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      positionLevelService: this.positionLevelService,
      userId: principal.userId,
      worshipTeamId,
    });
    if (!allowed) throw new ForbiddenException(FORBIDDEN_MESSAGE);
    return true;
  }

  private async teamIdFromRoom(practiceRoomId: bigint): Promise<bigint> {
    const room = await this.prisma.practiceRoom.findFirst({
      where: { id: practiceRoomId, deleted_at: null },
      select: { setList: { select: { worship_team_id: true } } },
    });
    if (room === null) throw new NotFoundException('연습방을 찾을 수 없습니다.');
    return room.setList.worship_team_id;
  }

  private async teamIdFromItemVersion(itemVersionId: bigint): Promise<bigint> {
    const version = await this.prisma.practiceItemVersion.findFirst({
      where: { id: itemVersionId, deleted_at: null },
      select: {
        practiceRoomItem: {
          select: { practiceRoom: { select: { setList: { select: { worship_team_id: true } } } } },
        },
      },
    });
    if (version === null) throw new NotFoundException('곡 버전을 찾을 수 없습니다.');
    return version.practiceRoomItem.practiceRoom.setList.worship_team_id;
  }
}
