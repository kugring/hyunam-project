import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  ChurchPositionConflictError,
  ChurchPositionInputError,
  ChurchPositionNotFoundError,
} from './church-position.errors';
import { PositionLevelService } from './position-level.service';

const SUPER_LEVEL = 100;
const CODE_PATTERN = /^[A-Z][A-Z0-9_]{0,49}$/;

export interface ChurchPositionView {
  id: string;
  code: string;
  name: string;
  authority_level: number;
  display_order: number;
}

export interface CreateChurchPositionInput {
  code: string;
  name: string;
  authority_level: number;
  display_order: number;
}

export interface PatchChurchPositionInput {
  name?: string;
  authority_level?: number;
  display_order?: number;
}

@Injectable()
export class ChurchPositionLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async listPositions(): Promise<{ items: ChurchPositionView[] }> {
    const rows = await this.prisma.churchPosition.findMany({
      where: { deleted_at: null },
      orderBy: [{ display_order: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        code: true,
        name: true,
        authority_level: true,
        display_order: true,
      },
    });
    return { items: rows.map(toView) };
  }

  async createPosition(
    actorUserId: bigint,
    input: CreateChurchPositionInput,
  ): Promise<ChurchPositionView> {
    await this.positionLevelService.requireLevel(actorUserId, SUPER_LEVEL);
    const data = normalizeCreate(input);
    try {
      const created = await this.prisma.churchPosition.create({
        data,
        select: {
          id: true,
          code: true,
          name: true,
          authority_level: true,
          display_order: true,
        },
      });
      return toView(created);
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new ChurchPositionConflictError('동일한 code의 직책이 이미 있습니다.');
      }
      throw error;
    }
  }

  async patchPosition(
    actorUserId: bigint,
    positionId: bigint,
    patch: PatchChurchPositionInput,
  ): Promise<ChurchPositionView> {
    await this.positionLevelService.requireLevel(actorUserId, SUPER_LEVEL);
    const data = normalizePatch(patch);
    const existing = await this.prisma.churchPosition.findFirst({
      where: { id: positionId, deleted_at: null },
      select: { id: true },
    });
    if (existing === null) throw new ChurchPositionNotFoundError('활성 직책을 찾을 수 없습니다.');

    const updated = await this.prisma.churchPosition.update({
      where: { id: positionId },
      data,
      select: {
        id: true,
        code: true,
        name: true,
        authority_level: true,
        display_order: true,
      },
    });
    return toView(updated);
  }

  async deletePosition(actorUserId: bigint, positionId: bigint, now = new Date()): Promise<void> {
    await this.positionLevelService.requireLevel(actorUserId, SUPER_LEVEL);
    const existing = await this.prisma.churchPosition.findFirst({
      where: { id: positionId, deleted_at: null },
      select: { id: true },
    });
    if (existing === null) throw new ChurchPositionNotFoundError('활성 직책을 찾을 수 없습니다.');

    const users = await this.prisma.user.count({
      where: { position_id: positionId, deleted_at: null },
    });
    if (users > 0) {
      throw new ChurchPositionConflictError('활성 사용자가 참조 중인 직책은 삭제할 수 없습니다.');
    }

    const updated = await this.prisma.churchPosition.updateMany({
      where: { id: positionId, deleted_at: null },
      data: { deleted_at: now },
    });
    if (updated.count !== 1) {
      throw new ChurchPositionConflictError('직책 삭제 경쟁이 발생했습니다.');
    }
  }

  async restorePosition(actorUserId: bigint, positionId: bigint): Promise<ChurchPositionView> {
    await this.positionLevelService.requireLevel(actorUserId, SUPER_LEVEL);
    const existing = await this.prisma.churchPosition.findFirst({
      where: { id: positionId, deleted_at: { not: null } },
      select: {
        id: true,
        code: true,
        name: true,
        authority_level: true,
        display_order: true,
      },
    });
    if (existing === null) {
      throw new ChurchPositionNotFoundError('복원할 삭제 직책을 찾을 수 없습니다.');
    }

    const codeClash = await this.prisma.churchPosition.findFirst({
      where: { code: existing.code, deleted_at: null, NOT: { id: positionId } },
      select: { id: true },
    });
    if (codeClash !== null) {
      throw new ChurchPositionConflictError('동일한 code의 활성 직책이 이미 있습니다.');
    }

    const updated = await this.prisma.churchPosition.update({
      where: { id: positionId },
      data: { deleted_at: null },
      select: {
        id: true,
        code: true,
        name: true,
        authority_level: true,
        display_order: true,
      },
    });
    return toView(updated);
  }
}

function toView(row: {
  id: bigint;
  code: string;
  name: string;
  authority_level: number;
  display_order: number;
}): ChurchPositionView {
  return {
    id: row.id.toString(),
    code: row.code,
    name: row.name,
    authority_level: row.authority_level,
    display_order: row.display_order,
  };
}

function normalizeCreate(input: CreateChurchPositionInput): CreateChurchPositionInput {
  const code = input.code.trim().toUpperCase();
  if (!CODE_PATTERN.test(code)) {
    throw new ChurchPositionInputError('code는 영문 대문자로 시작하는 1~50자(A-Z0-9_)여야 합니다.');
  }
  const name = input.name.trim();
  if (name.length === 0 || Array.from(name).length > 100) {
    throw new ChurchPositionInputError('이름은 1~100자여야 합니다.');
  }
  assertLevel(input.authority_level);
  assertDisplayOrder(input.display_order);
  return {
    code,
    name,
    authority_level: input.authority_level,
    display_order: input.display_order,
  };
}

function normalizePatch(patch: PatchChurchPositionInput): {
  name?: string;
  authority_level?: number;
  display_order?: number;
} {
  if (
    patch.name === undefined &&
    patch.authority_level === undefined &&
    patch.display_order === undefined
  ) {
    throw new ChurchPositionInputError('수정할 필드를 한 개 이상 보내 주세요.');
  }
  const data: {
    name?: string;
    authority_level?: number;
    display_order?: number;
  } = {};
  if (patch.name !== undefined) {
    const name = patch.name.trim();
    if (name.length === 0 || Array.from(name).length > 100) {
      throw new ChurchPositionInputError('이름은 1~100자여야 합니다.');
    }
    data.name = name;
  }
  if (patch.authority_level !== undefined) {
    assertLevel(patch.authority_level);
    data.authority_level = patch.authority_level;
  }
  if (patch.display_order !== undefined) {
    assertDisplayOrder(patch.display_order);
    data.display_order = patch.display_order;
  }
  return data;
}

function assertLevel(level: number): void {
  if (!Number.isInteger(level) || level < 1 || level > 100) {
    throw new ChurchPositionInputError('authority_level은 1~100 정수여야 합니다.');
  }
}

function assertDisplayOrder(order: number): void {
  if (!Number.isInteger(order)) {
    throw new ChurchPositionInputError('display_order는 정수여야 합니다.');
  }
}

function isUniqueConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
