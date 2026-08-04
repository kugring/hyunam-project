import { createHash } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import { CafeAccountType } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  InvalidPinError,
  PinAuthenticationConfigurationError,
  PinAuthenticationUnavailableError,
} from './pin-authentication.errors';
import {
  PIN_ATTEMPT_STORE,
  type PinAttemptStore,
} from './pin-attempt.store';
import { PinCredentialInputError, PinCredentialService } from './pin-credential.service';
import {
  type IssuedPinSession,
  PinSessionTokenService,
} from './pin-session-token.service';

const POLICY_KEYS = [
  'pin_account_max_attempts',
  'pin_account_lock_seconds',
  'pin_kiosk_max_attempts',
  'pin_kiosk_window_seconds',
] as const;

type PolicyKey = (typeof POLICY_KEYS)[number];

const POLICY_DEFAULTS: Record<PolicyKey, number> = {
  pin_account_max_attempts: 5,
  pin_account_lock_seconds: 300,
  pin_kiosk_max_attempts: 20,
  pin_kiosk_window_seconds: 300,
};

export interface AuthenticatePinInput {
  pin: string;
  clientId: string;
}

export interface PinSecurityPolicy {
  accountMaxAttempts: number;
  accountLockSeconds: number;
  kioskMaxAttempts: number;
  kioskWindowSeconds: number;
}

export interface AuthenticatedCafeAccount {
  cafeAccountId: bigint;
  accountType: CafeAccountType;
  displayName: string;
  balance: bigint;
  pinChangeRequired: boolean;
  session: IssuedPinSession;
}

@Injectable()
export class PinAuthenticationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pinCredential: PinCredentialService,
    @Inject(PIN_ATTEMPT_STORE) private readonly attempts: PinAttemptStore,
    private readonly sessions: PinSessionTokenService,
  ) {}

  async authenticate(input: AuthenticatePinInput): Promise<AuthenticatedCafeAccount> {
    const clientKey = this.clientAttemptKey(input.clientId);
    const policy = await this.readPolicy();
    if ((await this.attempts.check(clientKey, policy.kioskMaxAttempts)).blocked) {
      throw new InvalidPinError('PIN이 유효하지 않습니다.');
    }

    let lookup: string;
    try {
      lookup = this.pinCredential.lookup(input.pin);
    } catch (error) {
      if (!(error instanceof PinCredentialInputError)) throw error;
      await this.consumeClientFailure(clientKey, policy);
      throw new InvalidPinError('PIN이 유효하지 않습니다.');
    }

    const account = await this.prisma.cafeAccount.findFirst({
      where: { pin_lookup: lookup, deleted_at: null },
      select: {
        id: true,
        account_type: true,
        display_name: true,
        pin_hash: true,
        pin_change_required: true,
        wallet: { select: { balance: true, deleted_at: true } },
      },
    });
    if (account === null) {
      await this.consumeClientFailure(clientKey, policy);
      throw new InvalidPinError('PIN이 유효하지 않습니다.');
    }

    const accountKey = `account:${account.id.toString(10)}`;
    if ((await this.attempts.check(accountKey, policy.accountMaxAttempts)).blocked) {
      await this.consumeClientFailure(clientKey, policy);
      throw new InvalidPinError('PIN이 유효하지 않습니다.');
    }

    let verified = false;
    try {
      verified = await this.pinCredential.verify(account.pin_hash, input.pin);
    } catch {
      verified = false;
    }
    if (!verified) {
      await Promise.all([
        this.attempts.consume(
          accountKey,
          policy.accountMaxAttempts,
          policy.accountLockSeconds,
        ),
        this.consumeClientFailure(clientKey, policy),
      ]);
      throw new InvalidPinError('PIN이 유효하지 않습니다.');
    }
    if (account.wallet === null || account.wallet.deleted_at !== null) {
      throw new PinAuthenticationUnavailableError(
        '활성 CafeWallet이 없어 포인트 session을 발급할 수 없습니다.',
      );
    }

    await this.attempts.clear(accountKey);
    const sessionType = account.pin_change_required ? 'pin_setup' : 'point_order';
    return {
      cafeAccountId: account.id,
      accountType: account.account_type,
      displayName: account.display_name,
      balance: account.wallet.balance,
      pinChangeRequired: account.pin_change_required,
      session: this.sessions.issue(account.id, sessionType),
    };
  }

  async readPolicy(): Promise<PinSecurityPolicy> {
    const rows = await this.prisma.cafeSetting.findMany({
      where: { key: { in: [...POLICY_KEYS] }, deleted_at: null },
      select: { key: true, value: true },
    });
    const values = { ...POLICY_DEFAULTS };
    for (const row of rows) {
      if (!POLICY_KEYS.includes(row.key as PolicyKey)) continue;
      if (typeof row.value !== 'number' || !Number.isInteger(row.value) || row.value <= 0) {
        throw new PinAuthenticationConfigurationError(
          `CafeSetting ${row.key}는 양의 정수여야 합니다.`,
        );
      }
      values[row.key as PolicyKey] = row.value;
    }
    return {
      accountMaxAttempts: values.pin_account_max_attempts,
      accountLockSeconds: values.pin_account_lock_seconds,
      kioskMaxAttempts: values.pin_kiosk_max_attempts,
      kioskWindowSeconds: values.pin_kiosk_window_seconds,
    };
  }

  private clientAttemptKey(clientId: string): string {
    const normalized = clientId.trim();
    if (normalized.length === 0 || normalized.length > 200) {
      throw new InvalidPinError('PIN이 유효하지 않습니다.');
    }
    return `client:${createHash('sha256').update(normalized, 'utf8').digest('hex')}`;
  }

  private consumeClientFailure(
    clientKey: string,
    policy: PinSecurityPolicy,
  ) {
    return this.attempts.consume(
      clientKey,
      policy.kioskMaxAttempts,
      policy.kioskWindowSeconds,
    );
  }
}
