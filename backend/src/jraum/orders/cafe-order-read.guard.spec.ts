import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

import { CafeOrderReadGuard } from './cafe-order-read.guard';

describe('CafeOrderReadGuard', () => {
  function createGuard(opts: {
    order?: { id: bigint; cafe_account_id: bigint | null } | null;
    pinClaims?: { cafeAccountId: bigint; type: 'point_order'; tokenId: string };
    pinThrows?: boolean;
    jwtClaims?: { sub: string; sid: string };
    session?: { id: bigint } | null;
    keeper?: { id: bigint } | null;
    account?: { id: bigint } | null;
  }) {
    const prisma = {
      cafeOrder: {
        findFirst: jest.fn().mockResolvedValue(opts.order === undefined ? null : opts.order),
      },
      cafeAccount: {
        findFirst: jest.fn().mockImplementation(async (args: { where?: Record<string, unknown> }) => {
          if (args.where && 'is_keeper' in (args.where as object)) {
            return opts.keeper ?? null;
          }
          return opts.account ?? null;
        }),
      },
      userSession: {
        findFirst: jest.fn().mockResolvedValue(opts.session ?? null),
      },
    };

    const pinSessionTokens = {
      verify: jest.fn(() => {
        if (opts.pinThrows) throw new Error('bad pin');
        if (opts.pinClaims === undefined) throw new Error('no pin');
        return opts.pinClaims;
      }),
    };
    const jwtTokenService = {
      verifyAccessToken: jest.fn(() => {
        if (opts.jwtClaims === undefined) throw new Error('bad jwt');
        return opts.jwtClaims;
      }),
    };

    return {
      guard: new CafeOrderReadGuard(
        prisma as never,
        pinSessionTokens as never,
        jwtTokenService as never,
      ),
    };
  }

  function context(headers: Record<string, string>, id = '9') {
    const request = { headers, params: { id } };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as never;
  }

  it('PIN 세션이 주문 계정과 일치하면 통과', async () => {
    const { guard } = createGuard({
      order: { id: 9n, cafe_account_id: 7n },
      pinClaims: { cafeAccountId: 7n, type: 'point_order', tokenId: 't1' },
      account: { id: 7n },
    });
    await expect(
      guard.canActivate(context({ 'x-pin-session': 'token' })),
    ).resolves.toBe(true);
  });

  it('현금 주문은 PIN으로 열 수 없고 카페지기는 통과', async () => {
    const { guard } = createGuard({
      order: { id: 9n, cafe_account_id: null },
      pinThrows: true,
      jwtClaims: { sub: '11', sid: '22' },
      session: { id: 22n },
      keeper: { id: 33n },
    });
    await expect(
      guard.canActivate(
        context({ authorization: 'Bearer access', 'x-pin-session': 'token' }),
      ),
    ).resolves.toBe(true);
  });

  it('인증이 없으면 Unauthorized', async () => {
    const { guard } = createGuard({
      order: { id: 9n, cafe_account_id: 7n },
      pinThrows: true,
    });
    await expect(guard.canActivate(context({}))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('주문이 없으면 Forbidden', async () => {
    const { guard } = createGuard({ order: null });
    await expect(guard.canActivate(context({}))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
