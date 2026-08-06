import {
  BadRequestException,
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionScopeType } from '@prisma/client';
import { type Request } from 'express';

import { PrismaService } from '@/common/database';
import { PermissionGrantService, requireAuthPrincipal } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

import {
  PRACTICE_ROOM_ACCESS_REQUIREMENT,
  type PracticeRoomAccessRequirement,
} from './worship-access.metadata';
import { canAccessWorshipOrganization, type WorshipOrgKind } from './worship-org-access';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const PARTICIPATE_FORBIDDEN = '연습방 참가 권한이 없습니다.';
const MANAGE_FORBIDDEN = '연습방 생성 권한이 없습니다.';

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
      return this.allowCreate(request, principal.userId);
    }

    const owner =
      requirement.mode === 'room'
        ? await this.loadOwnerByRoomId(readRouteId(request, requirement.routeParam, '연습방'))
        : await this.loadOwnerByItemVersionId(
            readRouteId(request, requirement.routeParam, '연습 버전'),
          );

    const allowed = await canAccessWorshipOrganization({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      positionLevelService: this.positionLevelService,
      userId: principal.userId,
      kind: owner.kind,
      organizationId: owner.organizationId,
    });
    if (!allowed) throw new ForbiddenException(PARTICIPATE_FORBIDDEN);
    return true;
  }

  private async allowCreate(request: Request, userId: bigint): Promise<boolean> {
    const owner = await this.resolveCreateOwner(request.body);
    const allowed = await this.permissionGrantService.hasOrganizationManagementGrant(
      userId,
      owner.kind === 'praise' ? PermissionScopeType.PRAISE : PermissionScopeType.CHOIR,
      owner.organizationId,
    );
    if (!allowed) throw new ForbiddenException(MANAGE_FORBIDDEN);
    return true;
  }

  private async resolveCreateOwner(body: unknown): Promise<{
    kind: WorshipOrgKind;
    organizationId: bigint;
  }> {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('연습방 생성 본문이 필요합니다.');
    }
    const record = body as Record<string, unknown>;
    const praiseSetlistId = optionalBigIntField(record, 'praise_setlist_id');
    const choirSetlistId = optionalBigIntField(record, 'choir_setlist_id');
    if ((praiseSetlistId === null) === (choirSetlistId === null)) {
      throw new BadRequestException('praise_setlist_id와 choir_setlist_id 중 정확히 하나가 필요합니다.');
    }

    if (praiseSetlistId !== null) {
      const setlist = await this.prisma.praiseSetlist.findFirst({
        where: { id: praiseSetlistId, deleted_at: null },
        select: { praise_id: true },
      });
      if (setlist === null) throw new ForbiddenException(MANAGE_FORBIDDEN);
      return { kind: 'praise', organizationId: setlist.praise_id };
    }

    const setlist = await this.prisma.choirSetlist.findFirst({
      where: { id: choirSetlistId as bigint, deleted_at: null },
      select: { choir_id: true },
    });
    if (setlist === null) throw new ForbiddenException(MANAGE_FORBIDDEN);
    return { kind: 'choir', organizationId: setlist.choir_id };
  }

  private async loadOwnerByRoomId(roomId: bigint): Promise<{
    kind: WorshipOrgKind;
    organizationId: bigint;
  }> {
    const room = await this.prisma.practiceRoom.findFirst({
      where: { id: roomId, deleted_at: null },
      select: {
        praiseSetlist: { select: { praise: { select: { id: true } } } },
        choirSetlist: { select: { choir: { select: { id: true } } } },
      },
    });
    if (room === null) throw new ForbiddenException(PARTICIPATE_FORBIDDEN);

    const praiseId = room.praiseSetlist?.praise.id ?? null;
    const choirId = room.choirSetlist?.choir.id ?? null;
    if ((praiseId === null) === (choirId === null)) {
      throw new ForbiddenException(PARTICIPATE_FORBIDDEN);
    }
    return praiseId !== null
      ? { kind: 'praise', organizationId: praiseId }
      : { kind: 'choir', organizationId: choirId as bigint };
  }

  private async loadOwnerByItemVersionId(versionId: bigint): Promise<{
    kind: WorshipOrgKind;
    organizationId: bigint;
  }> {
    const version = await this.prisma.practiceItemVersion.findFirst({
      where: { id: versionId, deleted_at: null },
      select: {
        practiceRoomItem: {
          select: {
            deleted_at: true,
            practice_room_id: true,
          },
        },
      },
    });
    if (version === null || version.practiceRoomItem.deleted_at !== null) {
      throw new ForbiddenException(PARTICIPATE_FORBIDDEN);
    }
    return this.loadOwnerByRoomId(version.practiceRoomItem.practice_room_id);
  }
}

function readRouteId(request: Request, routeParam: string, label: string): bigint {
  const value = request.params[routeParam];
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new BadRequestException(`유효하지 않은 ${label} route ID입니다: ${routeParam}`);
  }
  const id = BigInt(value);
  if (id > MYSQL_SIGNED_BIGINT_MAX) {
    throw new BadRequestException(`유효하지 않은 ${label} route ID입니다: ${routeParam}`);
  }
  return id;
}

function optionalBigIntField(record: Record<string, unknown>, field: string): bigint | null {
  if (!(field in record) || record[field] === null || record[field] === undefined) {
    return null;
  }
  const value = record[field];
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new BadRequestException(`${field}는 양수 BIGINT 문자열이어야 합니다.`);
  }
  const id = BigInt(value);
  if (id > MYSQL_SIGNED_BIGINT_MAX) {
    throw new BadRequestException(`${field}는 양수 BIGINT 문자열이어야 합니다.`);
  }
  return id;
}
