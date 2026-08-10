import { Injectable } from '@nestjs/common';
import { Prisma, SessionRoleCategory, TeamType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';

import {
  SessionRoleConflictError,
  SessionRoleForbiddenError,
  SessionRoleInputError,
  SessionRoleNotFoundError,
} from './session-role.errors';
import { isWorshipLeader } from './worship-leader';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const CATEGORY_SET = new Set<SessionRoleCategory>(Object.values(SessionRoleCategory));
const NAME_MAX = 80;

export interface CreateSessionRoleInput {
  actorUserId: bigint;
  worshipTeamId: bigint;
  name: string;
  category: SessionRoleCategory;
}

export interface UpdateSessionRoleInput {
  actorUserId: bigint;
  worshipTeamId: bigint;
  sessionRoleId: bigint;
  name?: string;
  category?: SessionRoleCategory;
}

export interface SessionRoleIdentityInput {
  actorUserId: bigint;
  worshipTeamId: bigint;
  sessionRoleId: bigint;
}

/**
 * 세션 역할은 팀이 직접 만드는 데이터다(D-2). 성부·악기를 enum으로 고정하지 않는다.
 *
 * 삭제는 소프트 삭제다. 과거 `LineupSlot`이 계속 참조하므로 편성 기록이 깨지지 않는다.
 */
@Injectable()
export class SessionRoleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async create(input: CreateSessionRoleInput): Promise<{ sessionRoleId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.worshipTeamId, 'worshipTeamId');
    const name = this.normalizeName(input.name);
    this.validateCategory(input.category);

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeader(input.actorUserId, input.worshipTeamId);
        await this.requireActiveTeam(transaction, input.worshipTeamId);
        await this.requireNameAvailable(transaction, input.worshipTeamId, name, null);

        // 순서는 끝에 붙인다. sort_order에 유일 제약이 없어 조밀할 필요가 없고,
        // 표시 정렬은 (sort_order, id)로 결정적이다.
        const last = await transaction.sessionRole.findFirst({
          where: { worship_team_id: input.worshipTeamId, deleted_at: null },
          orderBy: { sort_order: 'desc' },
          select: { sort_order: true },
        });

        const created = await transaction.sessionRole.create({
          data: {
            worship_team_id: input.worshipTeamId,
            name,
            category: input.category,
            sort_order: (last?.sort_order ?? 0) + 1,
          },
          select: { id: true },
        });
        return { sessionRoleId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async update(input: UpdateSessionRoleInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.worshipTeamId, 'worshipTeamId');
    this.validateId(input.sessionRoleId, 'sessionRoleId');
    const name = input.name === undefined ? undefined : this.normalizeName(input.name);
    if (input.category !== undefined) this.validateCategory(input.category);
    if (name === undefined && input.category === undefined) {
      throw new SessionRoleInputError('수정할 필드가 없습니다.');
    }

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeader(input.actorUserId, input.worshipTeamId);
        await this.requireOwnedRole(transaction, input.worshipTeamId, input.sessionRoleId);
        if (name !== undefined) {
          await this.requireNameAvailable(
            transaction,
            input.worshipTeamId,
            name,
            input.sessionRoleId,
          );
        }

        await transaction.sessionRole.updateMany({
          where: { id: input.sessionRoleId, deleted_at: null },
          data: {
            ...(name === undefined ? {} : { name }),
            ...(input.category === undefined ? {} : { category: input.category }),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /** 소프트 삭제. 과거 편성이 이 역할을 계속 가리키므로 행을 지우지 않는다. */
  async remove(input: SessionRoleIdentityInput): Promise<void> {
    await this.setDeletedAt(input, new Date());
  }

  async restore(input: SessionRoleIdentityInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.worshipTeamId, 'worshipTeamId');
    this.validateId(input.sessionRoleId, 'sessionRoleId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeader(input.actorUserId, input.worshipTeamId);
        await this.requireActiveTeam(transaction, input.worshipTeamId);

        const target = await transaction.sessionRole.findFirst({
          where: {
            id: input.sessionRoleId,
            worship_team_id: input.worshipTeamId,
            deleted_at: { not: null },
          },
          select: { name: true },
        });
        if (target === null) {
          throw new SessionRoleNotFoundError('복원할 세션 역할을 찾을 수 없습니다.');
        }

        // 삭제된 사이 같은 이름이 다시 생겼을 수 있다. 활성 유일을 복원으로 깨지 않는다.
        await this.requireNameAvailable(
          transaction,
          input.worshipTeamId,
          target.name,
          input.sessionRoleId,
        );

        await transaction.sessionRole.updateMany({
          where: { id: input.sessionRoleId, deleted_at: { not: null } },
          data: { deleted_at: null },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async setDeletedAt(input: SessionRoleIdentityInput, deletedAt: Date): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.worshipTeamId, 'worshipTeamId');
    this.validateId(input.sessionRoleId, 'sessionRoleId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeader(input.actorUserId, input.worshipTeamId);
        await this.requireOwnedRole(transaction, input.worshipTeamId, input.sessionRoleId);

        await transaction.sessionRole.updateMany({
          where: { id: input.sessionRoleId, deleted_at: null },
          data: { deleted_at: deletedAt },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async requireLeader(actorUserId: bigint, worshipTeamId: bigint): Promise<void> {
    const allowed = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: actorUserId,
      worshipTeamId,
    });
    if (!allowed) {
      throw new SessionRoleForbiddenError('세션 역할을 관리할 권한이 없습니다.');
    }
  }

  private async requireActiveTeam(
    transaction: Prisma.TransactionClient,
    worshipTeamId: bigint,
  ): Promise<void> {
    const team = await transaction.worshipTeam.findFirst({
      where: {
        id: worshipTeamId,
        deleted_at: null,
        team: { deleted_at: null, team_type: TeamType.WORSHIP },
      },
      select: { id: true },
    });
    if (team === null) {
      throw new SessionRoleNotFoundError('찬양팀을 찾을 수 없습니다.');
    }
  }

  private async requireOwnedRole(
    transaction: Prisma.TransactionClient,
    worshipTeamId: bigint,
    sessionRoleId: bigint,
  ): Promise<void> {
    const role = await transaction.sessionRole.findFirst({
      where: { id: sessionRoleId, worship_team_id: worshipTeamId, deleted_at: null },
      select: { id: true },
    });
    if (role === null) {
      throw new SessionRoleNotFoundError('세션 역할을 찾을 수 없습니다.');
    }
  }

  private async requireNameAvailable(
    transaction: Prisma.TransactionClient,
    worshipTeamId: bigint,
    name: string,
    excludeId: bigint | null,
  ): Promise<void> {
    const duplicate = await transaction.sessionRole.findFirst({
      where: {
        worship_team_id: worshipTeamId,
        name,
        deleted_at: null,
        ...(excludeId === null ? {} : { id: { not: excludeId } }),
      },
      select: { id: true },
    });
    if (duplicate !== null) {
      throw new SessionRoleConflictError('같은 이름의 세션 역할이 이미 있습니다.');
    }
  }

  private normalizeName(value: unknown): string {
    if (typeof value !== 'string') {
      throw new SessionRoleInputError('세션 역할 이름은 문자열이어야 합니다.');
    }
    const trimmed = value.trim();
    if (trimmed.length === 0 || trimmed.length > NAME_MAX) {
      throw new SessionRoleInputError(`세션 역할 이름은 1~${NAME_MAX}자여야 합니다.`);
    }
    return trimmed;
  }

  private validateCategory(value: SessionRoleCategory): void {
    if (!CATEGORY_SET.has(value)) {
      throw new SessionRoleInputError('지원하지 않는 세션 역할 분류입니다.');
    }
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new SessionRoleInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
