import { Injectable, UnauthorizedException } from '@nestjs/common';

import { PrismaService } from '@/common/database';

export interface AuthMeView {
  id: string;
  name: string;
  nickname: string | null;
  email: string | null;
  phone: string | null;
  position: {
    id: string;
    code: string;
    name: string;
    authority_level: number;
  };
  permissions: Array<{
    permission_code: string;
    scope_type: string;
    scope_id: string | null;
    can_delegate: boolean;
  }>;
}

@Injectable()
export class AuthMeService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: bigint): Promise<AuthMeView> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deleted_at: null },
      select: {
        id: true,
        name: true,
        nickname: true,
        email: true,
        phone_number: true,
        churchPosition: {
          select: {
            id: true,
            code: true,
            name: true,
            authority_level: true,
            deleted_at: true,
          },
        },
      },
    });

    if (user === null || user.churchPosition.deleted_at !== null) {
      throw new UnauthorizedException('유효하지 않은 인증 정보입니다.');
    }

    const grants = await this.prisma.userPermissionGrant.findMany({
      where: { grantee_user_id: userId, deleted_at: null },
      select: {
        permission_code: true,
        scope_type: true,
        scope_id: true,
        can_delegate: true,
      },
      orderBy: [{ permission_code: 'asc' }, { scope_type: 'asc' }, { id: 'asc' }],
    });

    return {
      id: user.id.toString(),
      name: user.name,
      nickname: user.nickname,
      email: user.email,
      phone: user.phone_number,
      position: {
        id: user.churchPosition.id.toString(),
        code: user.churchPosition.code,
        name: user.churchPosition.name,
        authority_level: user.churchPosition.authority_level,
      },
      permissions: grants.map((grant) => ({
        permission_code: grant.permission_code,
        scope_type: grant.scope_type,
        scope_id: grant.scope_id === null ? null : grant.scope_id.toString(),
        can_delegate: grant.can_delegate,
      })),
    };
  }
}
