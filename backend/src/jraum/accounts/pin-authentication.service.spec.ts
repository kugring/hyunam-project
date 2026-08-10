import { CafeAccountType } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  InvalidPinError,
  PinAuthenticationConfigurationError,
  PinAuthenticationUnavailableError,
} from './pin-authentication.errors';
import { PinAuthenticationService } from './pin-authentication.service';
import type { PinAttemptStore } from './pin-attempt.store';
import { PinCredentialInputError, type PinCredentialService } from './pin-credential.service';
import type { PinSessionTokenService } from './pin-session-token.service';

function account(overrides: Record<string, unknown> = {}) {
  return {
    id: 31n,
    account_type: CafeAccountType.USER,
    display_name: '길동',
    pin_hash: 'argon2id-hash',
    pin_change_required: false,
    wallet: { balance: 12_300n, deleted_at: null },
    ...overrides,
  };
}

function harness() {
  const prisma = {
    cafeSetting: { findMany: jest.fn().mockResolvedValue([]) },
    cafeAccount: { findFirst: jest.fn().mockResolvedValue(account()) },
  } as unknown as PrismaService;
  const pin = {
    lookup: jest.fn().mockReturnValue('lookup'),
    verify: jest.fn().mockResolvedValue(true),
  } as unknown as jest.Mocked<PinCredentialService>;
  const attempts = {
    check: jest.fn().mockResolvedValue({ count: 0, blocked: false, retryAfterSeconds: 0 }),
    consume: jest.fn().mockResolvedValue({ count: 1, blocked: false, retryAfterSeconds: 300 }),
    clear: jest.fn().mockResolvedValue(undefined),
  } as jest.Mocked<PinAttemptStore>;
  const sessions = {
    issue: jest.fn().mockImplementation((cafeAccountId, type) => ({
      token: `token-${type}`,
      type,
      cafeAccountId,
      expiresAt: new Date('2026-08-04T00:10:00.000Z'),
    })),
  } as unknown as jest.Mocked<PinSessionTokenService>;
  return {
    prisma,
    pin,
    attempts,
    sessions,
    service: new PinAuthenticationService(prisma, pin, attempts, sessions),
  };
}

describe('PinAuthenticationService', () => {
  it('정상 PIN은 account counter만 지우고 point_order session과 BIGINT 잔액을 반환한다', async () => {
    const { service, prisma, pin, attempts, sessions } = harness();

    await expect(
      service.authenticate({ pin: '123456', clientId: ' kiosk-main ' }),
    ).resolves.toEqual({
      cafeAccountId: 31n,
      accountType: CafeAccountType.USER,
      displayName: '길동',
      balance: 12_300n,
      pinChangeRequired: false,
      session: expect.objectContaining({ token: 'token-point_order', type: 'point_order' }),
    });
    expect(pin.lookup).toHaveBeenCalledWith('123456');
    expect(prisma.cafeAccount.findFirst).toHaveBeenCalledWith({
      where: { pin_lookup: 'lookup', deleted_at: null },
      select: {
        id: true,
        account_type: true,
        display_name: true,
        pin_hash: true,
        pin_change_required: true,
        wallet: { select: { balance: true, deleted_at: true } },
      },
    });
    expect(attempts.clear).toHaveBeenCalledWith('account:31');
    expect(attempts.clear).toHaveBeenCalledTimes(1);
    expect(sessions.issue).toHaveBeenCalledWith(31n, 'point_order');
  });

  it('초기·재발급 계정은 주문 대신 pin_setup session을 반환한다', async () => {
    const { service, prisma, sessions } = harness();
    (prisma.cafeAccount.findFirst as jest.Mock).mockResolvedValueOnce(
      account({ pin_change_required: true }),
    );

    await expect(
      service.authenticate({ pin: '123456', clientId: 'kiosk' }),
    ).resolves.toMatchObject({
      pinChangeRequired: true,
      session: { type: 'pin_setup' },
    });
    expect(sessions.issue).toHaveBeenCalledWith(31n, 'pin_setup');
  });

  it('lookup 미일치·형식 오류는 client 실패만 증가시키고 동일 INVALID_PIN을 반환한다', async () => {
    const missing = harness();
    (missing.prisma.cafeAccount.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await expect(
      missing.service.authenticate({ pin: '111111', clientId: 'raw-client-id' }),
    ).rejects.toBeInstanceOf(InvalidPinError);
    expect(missing.attempts.consume).toHaveBeenCalledTimes(1);
    const clientKey = missing.attempts.consume.mock.calls[0][0];
    expect(clientKey).toMatch(/^client:[0-9a-f]{64}$/);
    expect(clientKey).not.toContain('raw-client-id');

    const malformed = harness();
    malformed.pin.lookup.mockImplementationOnce(() => {
      throw new PinCredentialInputError('invalid');
    });
    await expect(
      malformed.service.authenticate({ pin: 'abc', clientId: 'client' }),
    ).rejects.toMatchObject({ code: 'INVALID_PIN' });
    expect(malformed.prisma.cafeAccount.findFirst).not.toHaveBeenCalled();
    expect(malformed.attempts.consume).toHaveBeenCalledTimes(1);
  });

  it('client가 이미 차단되면 lookup·DB 조회 없이 동일 오류를 반환한다', async () => {
    const { service, attempts, pin, prisma } = harness();
    attempts.check.mockResolvedValueOnce({ count: 20, blocked: true, retryAfterSeconds: 100 });

    await expect(
      service.authenticate({ pin: '123456', clientId: 'client' }),
    ).rejects.toBeInstanceOf(InvalidPinError);
    expect(pin.lookup).not.toHaveBeenCalled();
    expect(prisma.cafeAccount.findFirst).not.toHaveBeenCalled();
  });

  it('account가 차단되면 client 실패를 추가하고 hash를 검증하지 않는다', async () => {
    const { service, attempts, pin } = harness();
    attempts.check
      .mockResolvedValueOnce({ count: 0, blocked: false, retryAfterSeconds: 0 })
      .mockResolvedValueOnce({ count: 5, blocked: true, retryAfterSeconds: 100 });

    await expect(
      service.authenticate({ pin: '123456', clientId: 'client' }),
    ).rejects.toMatchObject({ code: 'INVALID_PIN' });
    expect(pin.verify).not.toHaveBeenCalled();
    expect(attempts.consume).toHaveBeenCalledTimes(1);
  });

  it('lookup account의 hash 실패는 account와 client counter를 함께 증가시킨다', async () => {
    const { service, attempts, pin } = harness();
    pin.verify.mockResolvedValueOnce(false);

    await expect(
      service.authenticate({ pin: '123456', clientId: 'client' }),
    ).rejects.toBeInstanceOf(InvalidPinError);
    expect(attempts.consume).toHaveBeenCalledTimes(2);
    expect(attempts.consume.mock.calls.map((call) => call[0])).toEqual(
      expect.arrayContaining(['account:31', expect.stringMatching(/^client:/)]),
    );
  });

  it('CafeSetting이 없으면 5·300·20·300, 있으면 활성 양의 정수를 사용한다', async () => {
    const defaults = harness();
    await expect(defaults.service.readPolicy()).resolves.toEqual({
      accountMaxAttempts: 5,
      accountLockSeconds: 300,
      kioskMaxAttempts: 20,
      kioskWindowSeconds: 300,
    });

    const custom = harness();
    (custom.prisma.cafeSetting.findMany as jest.Mock).mockResolvedValueOnce([
      { key: 'pin_account_max_attempts', value: 7 },
      { key: 'pin_kiosk_window_seconds', value: 600 },
    ]);
    await expect(custom.service.readPolicy()).resolves.toMatchObject({
      accountMaxAttempts: 7,
      kioskWindowSeconds: 600,
    });

    const invalid = harness();
    (invalid.prisma.cafeSetting.findMany as jest.Mock).mockResolvedValueOnce([
      { key: 'pin_account_max_attempts', value: '5' },
    ]);
    await expect(invalid.service.readPolicy()).rejects.toBeInstanceOf(
      PinAuthenticationConfigurationError,
    );
  });

  it('활성 Wallet이 없거나 삭제되었으면 session을 발급하지 않는다', async () => {
    const missing = harness();
    (missing.prisma.cafeAccount.findFirst as jest.Mock).mockResolvedValueOnce(
      account({ wallet: null }),
    );
    await expect(
      missing.service.authenticate({ pin: '123456', clientId: 'client' }),
    ).rejects.toBeInstanceOf(PinAuthenticationUnavailableError);
    expect(missing.sessions.issue).not.toHaveBeenCalled();
  });

  it('DB·attempt store 오류는 INVALID_PIN으로 숨기지 않는다', async () => {
    const db = harness();
    const error = new Error('DB_UNAVAILABLE');
    (db.prisma.cafeSetting.findMany as jest.Mock).mockRejectedValueOnce(error);
    await expect(
      db.service.authenticate({ pin: '123456', clientId: 'client' }),
    ).rejects.toBe(error);

    const store = harness();
    store.attempts.check.mockRejectedValueOnce(new Error('REDIS_UNAVAILABLE'));
    await expect(
      store.service.authenticate({ pin: '123456', clientId: 'client' }),
    ).rejects.toThrow('REDIS_UNAVAILABLE');
  });
});
