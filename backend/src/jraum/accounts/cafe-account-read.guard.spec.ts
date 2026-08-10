import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { CafeAccountType } from '@prisma/client';

import { CafeAccountReadGuard } from './cafe-account-read.guard';
import { PIN_SESSION_HEADER } from './pin-session.metadata';

describe('CafeAccountReadGuard', () => {
  function executionContext(params: {
    id?: string;
    pinHeader?: string;
    authorization?: string;
  }) {
    const request = {
      params: { id: params.id ?? '5' },
      headers: {
        ...(params.pinHeader === undefined
          ? {}
          : { [PIN_SESSION_HEADER]: params.pinHeader }),
        ...(params.authorization === undefined
          ? {}
          : { authorization: params.authorization }),
      },
    };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as never;
  }

  it('point_order 세션이 경로 계정과 같으면 통과한다', async () => {
    const guard = new CafeAccountReadGuard(
      {
        cafeAccount: {
          findFirst: jest.fn().mockResolvedValue({ id: 5n }),
        },
        userSession: { findFirst: jest.fn() },
      } as never,
      {
        verify: jest.fn().mockReturnValue({
          cafeAccountId: 5n,
          type: 'point_order',
          tokenId: 't1',
        }),
      } as never,
      { verifyAccessToken: jest.fn() } as never,
    );
    await expect(
      guard.canActivate(executionContext({ pinHeader: 'pin-token' })),
    ).resolves.toBe(true);
  });

  it('카페지기 JWT면 통과한다', async () => {
    const guard = new CafeAccountReadGuard(
      {
        cafeAccount: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({ id: 11n })
            .mockResolvedValueOnce({ id: 5n }),
        },
        userSession: {
          findFirst: jest.fn().mockResolvedValue({ id: 1n }),
        },
      } as never,
      { verify: jest.fn() } as never,
      {
        verifyAccessToken: jest.fn().mockReturnValue({ sub: '7', sid: '1' }),
      } as never,
    );
    await expect(
      guard.canActivate(
        executionContext({ authorization: 'Bearer access-token' }),
      ),
    ).resolves.toBe(true);
  });

  it('둘 다 아니면 거절한다', async () => {
    const guard = new CafeAccountReadGuard(
      {
        cafeAccount: { findFirst: jest.fn().mockResolvedValue(null) },
        userSession: { findFirst: jest.fn().mockResolvedValue(null) },
      } as never,
      { verify: jest.fn(() => { throw new Error('bad'); }) } as never,
      { verifyAccessToken: jest.fn(() => { throw new UnauthorizedException(); }) } as never,
    );
    await expect(guard.canActivate(executionContext({}))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('카페지기가 아니면 403이다', async () => {
    const guard = new CafeAccountReadGuard(
      {
        cafeAccount: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
        userSession: {
          findFirst: jest.fn().mockResolvedValue({ id: 1n }),
        },
      } as never,
      { verify: jest.fn() } as never,
      {
        verifyAccessToken: jest.fn().mockReturnValue({ sub: '7', sid: '1' }),
      } as never,
    );
    await expect(
      guard.canActivate(
        executionContext({ authorization: 'Bearer access-token' }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('keeper 조회는 USER 계정만 본다', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const guard = new CafeAccountReadGuard(
      {
        cafeAccount: { findFirst },
        userSession: {
          findFirst: jest.fn().mockResolvedValue({ id: 1n }),
        },
      } as never,
      { verify: jest.fn() } as never,
      {
        verifyAccessToken: jest.fn().mockReturnValue({ sub: '7', sid: '1' }),
      } as never,
    );
    await expect(
      guard.canActivate(
        executionContext({ authorization: 'Bearer access-token' }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          account_type: CafeAccountType.USER,
          is_keeper: true,
        }),
      }),
    );
  });
});
