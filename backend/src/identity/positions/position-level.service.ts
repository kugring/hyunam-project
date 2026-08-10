import { ForbiddenException, Injectable } from '@nestjs/common';

import { PrismaService } from '@/common/database';

export interface CurrentPosition {
  id: bigint;
  code: string;
  name: string;
  authorityLevel: number;
}

@Injectable()
export class PositionLevelService {
  constructor(private readonly prisma: PrismaService) {}

  async currentPosition(userId: bigint): Promise<CurrentPosition | null> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        deleted_at: null,
        churchPosition: { deleted_at: null },
      },
      select: {
        churchPosition: {
          select: { id: true, code: true, name: true, authority_level: true },
        },
      },
    });
    if (user === null) return null;
    return {
      id: user.churchPosition.id,
      code: user.churchPosition.code,
      name: user.churchPosition.name,
      authorityLevel: user.churchPosition.authority_level,
    };
  }

  async requireLevel(userId: bigint, minimumLevel: number): Promise<CurrentPosition> {
    if (!Number.isInteger(minimumLevel) || minimumLevel < 1 || minimumLevel > 100) {
      throw new RangeError('최소 직책 레벨은 1~100 정수여야 합니다.');
    }
    const position = await this.currentPosition(userId);
    if (position === null || position.authorityLevel < minimumLevel) {
      throw new ForbiddenException('요청에 필요한 현재 직책 레벨이 없습니다.');
    }
    return position;
  }
}
