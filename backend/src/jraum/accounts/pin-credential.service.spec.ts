import { createHmac } from 'node:crypto';

import type { ConfigService } from '@nestjs/config';

import type { AppEnvironment } from '@/common/config';

import {
  PinCredentialConfigurationError,
  PinCredentialInputError,
  type PinCryptoProvider,
  PinCredentialService,
} from './pin-credential.service';

const SECRET = 'pin-lookup-secret-that-is-at-least-32-characters';

function config(secret: string | undefined) {
  return {
    get: jest.fn().mockReturnValue(secret),
  } as unknown as ConfigService<AppEnvironment, true>;
}

function cryptoProvider(): jest.Mocked<PinCryptoProvider> {
  return {
    hash: jest.fn().mockImplementation(async (pin) => `argon2id:${pin}`),
    verify: jest.fn().mockImplementation(async (hash, pin) => hash === `argon2id:${pin}`),
    randomPin: jest.fn().mockReturnValue('004321'),
  };
}

describe('PinCredentialService', () => {
  it('숫자 6자리만 허용하고 HMAC-SHA-256 64자 lookup을 만든다', () => {
    const service = new PinCredentialService(config(SECRET), cryptoProvider());
    const expected = createHmac('sha256', SECRET).update('260123', 'utf8').digest('hex');

    expect(service.lookup('260123')).toBe(expected);
    expect(service.lookup('260123')).toHaveLength(64);
    expect(() => service.lookup('12345')).toThrow(PinCredentialInputError);
    expect(() => service.lookup('12a456')).toThrow(PinCredentialInputError);
  });

  it('출생연도 suffix와 정규화한 전화번호 뒤 4자리로 초기 PIN을 만든다', () => {
    const service = new PinCredentialService(config(SECRET), cryptoProvider());

    expect(service.initialUserPin('87', '010-1234-5678')).toBe('875678');
    expect(() => service.initialUserPin('1987', '01012345678')).toThrow(
      PinCredentialInputError,
    );
    try {
      service.initialUserPin('87', '12-3');
      throw new Error('예외가 필요합니다.');
    } catch (error) {
      expect(error).toMatchObject({ code: 'PHONE_REQUIRED_FOR_INITIAL_PIN' });
    }
  });

  it('hash·verify는 PIN 검증 뒤 crypto provider에 위임한다', async () => {
    const crypto = cryptoProvider();
    const service = new PinCredentialService(config(SECRET), crypto);

    await expect(service.hash('123456')).resolves.toBe('argon2id:123456');
    await expect(service.verify('argon2id:123456', '123456')).resolves.toBe(true);
    expect(crypto.hash).toHaveBeenCalledWith('123456');
    expect(crypto.verify).toHaveBeenCalledWith('argon2id:123456', '123456');
  });

  it('CSPRNG provider 결과도 6자리 계약을 다시 검사한다', () => {
    const crypto = cryptoProvider();
    const service = new PinCredentialService(config(SECRET), crypto);
    expect(service.randomTemporaryPin()).toBe('004321');

    crypto.randomPin.mockReturnValueOnce('123');
    expect(() => service.randomTemporaryPin()).toThrow(PinCredentialInputError);
  });

  it('PIN_LOOKUP_SECRET이 없거나 짧으면 fail-closed한다', () => {
    expect(() => new PinCredentialService(config(undefined), cryptoProvider()).lookup('123456'))
      .toThrow(PinCredentialConfigurationError);
    expect(() => new PinCredentialService(config('short'), cryptoProvider()).lookup('123456'))
      .toThrow(PinCredentialConfigurationError);
  });
});
