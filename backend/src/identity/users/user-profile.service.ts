import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '@/common/database';
import { PositionLevelService } from '@/identity/positions/position-level.service';

import { UserQueryService, type UserSummaryView } from './user-query.service';

const MANAGE_LEVEL = 80;
const SUPER_LEVEL = 100;

export interface PatchUserInput {
  name?: string;
  nickname?: string | null;
  phone?: string | null;
  position_id?: string;
}

@Injectable()
export class UserProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly positionLevelService: PositionLevelService,
    private readonly userQueryService: UserQueryService,
  ) {}

  async patchUser(
    actorUserId: bigint,
    targetUserId: bigint,
    patch: PatchUserInput,
  ): Promise<UserSummaryView> {
    const fields = normalizePatch(patch);
    const isSelf = actorUserId === targetUserId;
    const actorPosition = await this.positionLevelService.currentPosition(actorUserId);
    const actorLevel = actorPosition?.authorityLevel ?? 0;

    if (!isSelf && actorLevel < MANAGE_LEVEL) {
      throw new ForbiddenException('사용자 정보를 수정할 권한이 없습니다.');
    }

    if (fields.positionId !== undefined && actorLevel < SUPER_LEVEL) {
      throw new ForbiddenException('직책 변경은 레벨 100만 가능합니다.');
    }

    const existing = await this.prisma.user.findFirst({
      where: { id: targetUserId, deleted_at: null },
      select: { id: true },
    });
    if (existing === null) throw new NotFoundException('사용자를 찾을 수 없습니다.');

    if (fields.positionId !== undefined) {
      const position = await this.prisma.churchPosition.findFirst({
        where: { id: fields.positionId, deleted_at: null },
        select: { id: true },
      });
      if (position === null) {
        throw new BadRequestException({
          code: 'INVALID_POSITION',
          message: '활성 직책을 찾을 수 없습니다.',
          details: {},
        });
      }
    }

    await this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        ...(fields.name !== undefined ? { name: fields.name } : {}),
        ...(fields.nickname !== undefined ? { nickname: fields.nickname } : {}),
        ...(fields.phone !== undefined ? { phone_number: fields.phone } : {}),
        ...(fields.positionId !== undefined ? { position_id: fields.positionId } : {}),
      },
    });

    return this.userQueryService.getUser(actorUserId, targetUserId);
  }
}

function normalizePatch(patch: PatchUserInput): {
  name?: string;
  nickname?: string | null;
  phone?: string | null;
  positionId?: bigint;
} {
  const hasAny =
    patch.name !== undefined ||
    patch.nickname !== undefined ||
    patch.phone !== undefined ||
    patch.position_id !== undefined;
  if (!hasAny) {
    throw new BadRequestException({
      code: 'EMPTY_PATCH',
      message: '수정할 필드를 한 개 이상 보내 주세요.',
      details: {},
    });
  }

  const result: {
    name?: string;
    nickname?: string | null;
    phone?: string | null;
    positionId?: bigint;
  } = {};

  if (patch.name !== undefined) {
    const name = patch.name.trim();
    if (name.length === 0 || Array.from(name).length > 100) {
      throw new BadRequestException({
        code: 'INVALID_NAME',
        message: '이름은 1~100자여야 합니다.',
        details: {},
      });
    }
    result.name = name;
  }

  if (patch.nickname !== undefined) {
    if (patch.nickname === null) {
      result.nickname = null;
    } else {
      const nickname = patch.nickname.trim();
      if (nickname.length === 0) {
        result.nickname = null;
      } else if (Array.from(nickname).length > 100) {
        throw new BadRequestException({
          code: 'INVALID_NICKNAME',
          message: '닉네임은 100자 이하여야 합니다.',
          details: {},
        });
      } else {
        result.nickname = nickname;
      }
    }
  }

  if (patch.phone !== undefined) {
    if (patch.phone === null) {
      result.phone = null;
    } else {
      const phone = patch.phone.trim();
      if (phone.length === 0) {
        result.phone = null;
      } else if (phone.length > 30 || !/^[0-9+\-()\s]+$/.test(phone)) {
        throw new BadRequestException({
          code: 'INVALID_PHONE',
          message: '연락처 형식을 확인해 주세요.',
          details: {},
        });
      } else {
        result.phone = phone;
      }
    }
  }

  if (patch.position_id !== undefined) {
    if (!/^[1-9][0-9]*$/.test(patch.position_id)) {
      throw new BadRequestException({
        code: 'INVALID_POSITION_ID',
        message: 'position_id는 양의 정수 문자열이어야 합니다.',
        details: {},
      });
    }
    result.positionId = BigInt(patch.position_id);
  }

  return result;
}
