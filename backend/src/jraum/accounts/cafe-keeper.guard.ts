import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { CafeAccountType } from '@prisma/client';
import { type Request } from 'express';

import { PrismaService } from '@/common/database';
import { requireAuthPrincipal } from '@/identity/auth';

import { attachCafeKeeperPrincipal } from './cafe-principal';

/**
 * `JwtAuthGuard`가 먼저 돌아 principal을 붙인다. 여기서 토큰을 다시 해석하지 않는다.
 * 카페지기는 개인 계정만 될 수 있다. Team 계정은 대상이 아니다.
 */
@Injectable()
export class CafeKeeperGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const principal = requireAuthPrincipal(request);

    const account = await this.prisma.cafeAccount.findFirst({
      where: {
        account_type: CafeAccountType.USER,
        user_id: principal.userId,
        is_keeper: true,
        deleted_at: null,
      },
      select: { id: true },
    });

    // 카페지기가 아닌 것과 계정이 없는 것을 구분해 알리지 않는다.
    if (account === null) throw new ForbiddenException('카페지기 권한이 필요합니다.');

    attachCafeKeeperPrincipal(request, {
      userId: principal.userId,
      cafeAccountId: account.id,
    });
    return true;
  }
}
