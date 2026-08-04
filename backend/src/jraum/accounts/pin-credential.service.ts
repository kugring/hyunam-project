import { createHmac, randomInt } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';

import type { AppEnvironment } from '@/common/config';

const PIN_PATTERN = /^[0-9]{6}$/;
const BIRTH_YEAR_SUFFIX_PATTERN = /^[0-9]{2}$/;

export const PIN_CRYPTO_PROVIDER = Symbol('PIN_CRYPTO_PROVIDER');

export interface PinCryptoProvider {
  hash(pin: string): Promise<string>;
  verify(hash: string, pin: string): Promise<boolean>;
  randomPin(): string;
}

export const DEFAULT_PIN_CRYPTO_PROVIDER: PinCryptoProvider = {
  hash: (pin) => argon2.hash(pin, { type: argon2.argon2id }),
  verify: (hash, pin) => argon2.verify(hash, pin),
  randomPin: () => randomInt(0, 1_000_000).toString(10).padStart(6, '0'),
};

export class PinCredentialInputError extends Error {
  readonly code: string = 'PIN_INPUT_INVALID';
}

export class PinCredentialConfigurationError extends Error {
  readonly code = 'PIN_CREDENTIAL_CONFIGURATION_INVALID';
}

export class PhoneRequiredForInitialPinError extends PinCredentialInputError {
  override readonly code = 'PHONE_REQUIRED_FOR_INITIAL_PIN';
}

@Injectable()
export class PinCredentialService {
  constructor(
    private readonly config: ConfigService<AppEnvironment, true>,
    @Inject(PIN_CRYPTO_PROVIDER) private readonly cryptoProvider: PinCryptoProvider,
  ) {}

  validate(pin: string): void {
    if (!PIN_PATTERN.test(pin)) {
      throw new PinCredentialInputError('PIN은 숫자 6자리여야 합니다.');
    }
  }

  lookup(pin: string): string {
    this.validate(pin);
    return createHmac('sha256', this.lookupSecret()).update(pin, 'utf8').digest('hex');
  }

  hash(pin: string): Promise<string> {
    this.validate(pin);
    return this.cryptoProvider.hash(pin);
  }

  verify(hash: string, pin: string): Promise<boolean> {
    this.validate(pin);
    if (hash.trim().length === 0) {
      throw new PinCredentialInputError('PIN hash가 비어 있습니다.');
    }
    return this.cryptoProvider.verify(hash, pin);
  }

  initialUserPin(birthYearSuffix: string, phoneNumber: string | null): string {
    if (!BIRTH_YEAR_SUFFIX_PATTERN.test(birthYearSuffix)) {
      throw new PinCredentialInputError('출생연도 suffix는 숫자 2자리여야 합니다.');
    }
    const phoneDigits = phoneNumber?.replace(/[^0-9]/g, '') ?? '';
    if (phoneDigits.length < 4) {
      throw new PhoneRequiredForInitialPinError(
        '개인 초기 PIN에는 전화번호 숫자 뒤 4자리가 필요합니다.',
      );
    }
    return `${birthYearSuffix}${phoneDigits.slice(-4)}`;
  }

  randomTemporaryPin(): string {
    const pin = this.cryptoProvider.randomPin();
    this.validate(pin);
    return pin;
  }

  private lookupSecret(): string {
    const secret = this.config.get<string>('PIN_LOOKUP_SECRET');
    if (secret === undefined || secret.length < 32) {
      throw new PinCredentialConfigurationError(
        'PIN_LOOKUP_SECRET은 32자 이상이어야 합니다.',
      );
    }
    return secret;
  }
}
