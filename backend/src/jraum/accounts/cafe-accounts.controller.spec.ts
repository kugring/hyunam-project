import { CafeAccountType } from '@prisma/client';

import type { AuthPrincipal } from '@/identity/auth';

import type { PointChargeService } from '../charges';
import type { CafeAccountLifecycleService } from './cafe-account-lifecycle.service';
import type { CafeAccountQueryService } from './cafe-account-query.service';
import { CafeAccountsController } from './cafe-accounts.controller';
import type { PinAuthenticationService } from './pin-authentication.service';
import type { PinSessionTokenService } from './pin-session-token.service';

describe('CafeAccountsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<CafeAccountQueryService>;
    lifecycle?: Partial<CafeAccountLifecycleService>;
    auth?: Partial<PinAuthenticationService>;
    sessions?: Partial<PinSessionTokenService>;
    charges?: Partial<PointChargeService>;
  } = {}) {
    return new CafeAccountsController(
      {
        listAccounts: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getAccount: jest.fn().mockResolvedValue({
          id: '5',
          account_type: CafeAccountType.USER,
          user_id: '1',
          team_id: null,
          display_name: '길동',
          pin_change_required: false,
          is_keeper: false,
          balance: '0',
        }),
        getWallet: jest.fn(),
        ...overrides.query,
      } as CafeAccountQueryService,
      {
        createUserAccount: jest.fn().mockResolvedValue({
          cafeAccountId: 5n,
          temporaryPin: '123456',
        }),
        createTeamAccount: jest.fn(),
        updateAccount: jest.fn(),
        changePin: jest.fn().mockResolvedValue({
          cafeAccountId: 5n,
          pinChangeRequired: false,
        }),
        reissuePin: jest.fn(),
        delete: jest.fn(),
        restore: jest.fn(),
        ...overrides.lifecycle,
      } as CafeAccountLifecycleService,
      {
        authenticate: jest.fn().mockResolvedValue({
          cafeAccountId: 5n,
          accountType: CafeAccountType.USER,
          displayName: '길동',
          balance: 100n,
          pinChangeRequired: false,
          session: {
            token: 'tok',
            type: 'point_order',
            expiresAt: new Date('2026-08-06T10:00:00.000Z'),
          },
        }),
        ...overrides.auth,
      } as PinAuthenticationService,
      {
        issue: jest.fn().mockReturnValue({
          token: 'new',
          type: 'point_order',
          expiresAt: new Date('2026-08-06T10:10:00.000Z'),
        }),
        ...overrides.sessions,
      } as PinSessionTokenService,
      {
        directCharge: jest.fn(),
        ...overrides.charges,
      } as unknown as PointChargeService,
    );
  }

  it('verify-pin 응답을 직렬화한다', async () => {
    await expect(
      controller().verifyPin({ pin: '123456', client_key: 'kiosk-1' }),
    ).resolves.toEqual({
      cafe_account_id: '5',
      account_type: CafeAccountType.USER,
      display_name: '길동',
      balance: '100',
      pin_change_required: false,
      session: {
        token: 'tok',
        type: 'point_order',
        expires_at: '2026-08-06T10:00:00.000Z',
      },
    });
  });

  it('USER 생성은 birth_year_suffix를 넘긴다', async () => {
    const createUserAccount = jest.fn().mockResolvedValue({
      cafeAccountId: 5n,
      temporaryPin: '654321',
    });
    await controller({ lifecycle: { createUserAccount } }).create(principal, {
      account_type: CafeAccountType.USER,
      user_id: '9',
      birth_year_suffix: '90',
    });
    expect(createUserAccount).toHaveBeenCalledWith({
      actorUserId: 11n,
      userId: 9n,
      birthYearSuffix: '90',
      displayName: undefined,
      isKeeper: undefined,
    });
  });

  it('change-pin은 point_order 세션을 재발급한다', async () => {
    const changePin = jest.fn().mockResolvedValue({
      cafeAccountId: 5n,
      pinChangeRequired: false,
    });
    const issue = jest.fn().mockReturnValue({
      token: 'new',
      type: 'point_order',
      expiresAt: new Date('2026-08-06T10:10:00.000Z'),
    });
    await expect(
      controller({ lifecycle: { changePin }, sessions: { issue } }).changePin(
        { cafeAccountId: 5n, type: 'pin_setup', tokenId: 't' },
        { new_pin: '111111' },
      ),
    ).resolves.toMatchObject({
      cafe_account_id: '5',
      session: { token: 'new', type: 'point_order' },
    });
    expect(changePin).toHaveBeenCalledWith(5n, '111111');
  });
});
