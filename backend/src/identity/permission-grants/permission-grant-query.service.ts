import { Injectable } from '@nestjs/common';
import { PermissionGrantSource, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
  parseIdString,
} from '@/common/http';
import { PositionLevelService } from '@/identity/positions/position-level.service';

const LIST_LEVEL = 80;

export interface PermissionGrantView {
  id: string;
  grantee_user_id: string;
  permission_code: string;
  scope_type: string;
  scope_id: string | null;
  can_delegate: boolean;
  grant_source: string;
  granted_by_user_id: string;
  reason: string | null;
}

@Injectable()
export class PermissionGrantQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async listGrants(input: {
    actorUserId: bigint;
    granteeUserId?: string;
    permissionCode?: string;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<PermissionGrantView>> {
    await this.positionLevelService.requireLevel(input.actorUserId, LIST_LEVEL);
    const limit = normalizeLimit(input.limit);

    const where: Prisma.UserPermissionGrantWhereInput = {
      deleted_at: null,
      grant_source: PermissionGrantSource.MANUAL,
      ...(input.granteeUserId !== undefined && input.granteeUserId !== ''
        ? { grantee_user_id: parseIdString(input.granteeUserId, 'grantee_user_id') }
        : {}),
      ...(input.permissionCode !== undefined && input.permissionCode !== ''
        ? { permission_code: input.permissionCode }
        : {}),
      ...(input.cursor !== undefined && input.cursor !== ''
        ? { id: { lt: BigInt(decodeCursor(input.cursor, 1)[0]) } }
        : {}),
    };

    const rows = await this.prisma.userPermissionGrant.findMany({
      where,
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: {
        id: true,
        grantee_user_id: true,
        permission_code: true,
        scope_type: true,
        scope_id: true,
        can_delegate: true,
        grant_source: true,
        granted_by_user_id: true,
        reason: true,
      },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        grantee_user_id: row.grantee_user_id.toString(),
        permission_code: row.permission_code,
        scope_type: row.scope_type,
        scope_id: row.scope_id === null ? null : row.scope_id.toString(),
        can_delegate: row.can_delegate,
        grant_source: row.grant_source,
        granted_by_user_id: row.granted_by_user_id.toString(),
        reason: row.reason,
      })),
      limit,
      (item) => [item.id],
    );
  }
}
