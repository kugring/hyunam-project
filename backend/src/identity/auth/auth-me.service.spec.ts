import { UnauthorizedException } from '@nestjs/common';
import { PermissionScopeType } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { AuthMeService } from './auth-me.service';

describe('AuthMeService', () => {
  it('활성 User·직책·권한을 조립한다', async () => {
    const prisma = {
      user: {
        findFirst: jest.fn().mockResolvedValue({
          id: 41n,
          name: '홍길동',
          nickname: '길동',
          email: 'a@example.com',
          phone_number: '01012345678',
          churchPosition: {
            id: 2n,
            code: 'MEMBER',
            name: '성도',
            authority_level: 10,
            deleted_at: null,
          },
        }),
      },
      userPermissionGrant: {
        findMany: jest.fn().mockResolvedValue([
          {
            permission_code: 'MEDIA_VIEW',
            scope_type: PermissionScopeType.GLOBAL,
            scope_id: null,
            can_delegate: false,
          },
          {
            permission_code: 'ORG_MANAGE',
            scope_type: PermissionScopeType.WORSHIP,
            scope_id: 3n,
            can_delegate: true,
          },
        ]),
      },
    } as unknown as PrismaService;

    await expect(new AuthMeService(prisma).getMe(41n)).resolves.toEqual({
      id: '41',
      name: '홍길동',
      nickname: '길동',
      email: 'a@example.com',
      phone: '01012345678',
      position: {
        id: '2',
        code: 'MEMBER',
        name: '성도',
        authority_level: 10,
      },
      permissions: [
        {
          permission_code: 'MEDIA_VIEW',
          scope_type: 'GLOBAL',
          scope_id: null,
          can_delegate: false,
        },
        {
          permission_code: 'ORG_MANAGE',
          scope_type: 'WORSHIP',
          scope_id: '3',
          can_delegate: true,
        },
      ],
    });
  });

  it('삭제된 User나 직책이면 401이다', async () => {
    const prisma = {
      user: {
        findFirst: jest.fn().mockResolvedValue({
          id: 41n,
          name: '홍길동',
          nickname: null,
          email: null,
          phone_number: null,
          churchPosition: {
            id: 2n,
            code: 'MEMBER',
            name: '성도',
            authority_level: 10,
            deleted_at: new Date(),
          },
        }),
      },
      userPermissionGrant: { findMany: jest.fn() },
    } as unknown as PrismaService;

    await expect(new AuthMeService(prisma).getMe(41n)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
