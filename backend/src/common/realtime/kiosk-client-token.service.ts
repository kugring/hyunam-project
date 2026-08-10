import { createHmac, randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import type { AppEnvironment } from '@/common/config';

const SESSION_TTL_SECONDS = 12 * 60 * 60;
const SESSION_AUDIENCE = 'hyunam:kiosk';
const SESSION_KEY_CONTEXT = 'hyunam:kiosk-client-session:v1';
const KIOSK_CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

export interface IssuedKioskClientToken {
  token: string;
  clientKey: string;
  expiresAt: Date;
}

export interface KioskClientClaims {
  clientKey: string;
  tokenId: string;
}

export class KioskClientTokenError extends Error {
  readonly code = 'KIOSK_CLIENT_TOKEN_INVALID';
}

@Injectable()
export class KioskClientTokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService<AppEnvironment, true>,
  ) {}

  issue(clientKey: string): IssuedKioskClientToken {
    const normalized = this.normalizeClientKey(clientKey);
    const issuedAt = Date.now();
    const token = this.jwt.sign(
      { sub: normalized, typ: 'kiosk', jti: randomUUID() },
      {
        algorithm: 'HS256',
        audience: SESSION_AUDIENCE,
        expiresIn: SESSION_TTL_SECONDS,
        secret: this.derivedSecret(),
      },
    );
    return {
      token,
      clientKey: normalized,
      expiresAt: new Date(issuedAt + SESSION_TTL_SECONDS * 1_000),
    };
  }

  verify(token: string): KioskClientClaims {
    try {
      if (token.trim().length === 0) throw new Error('empty token');
      const decoded = this.jwt.verify<Record<string, unknown>>(token, {
        algorithms: ['HS256'],
        audience: SESSION_AUDIENCE,
        secret: this.derivedSecret(),
      });
      if (decoded.typ !== 'kiosk') throw new Error('invalid type');
      if (typeof decoded.jti !== 'string' || decoded.jti.length === 0) {
        throw new Error('invalid jti');
      }
      if (typeof decoded.sub !== 'string') throw new Error('invalid subject');
      return {
        clientKey: this.normalizeClientKey(decoded.sub),
        tokenId: decoded.jti,
      };
    } catch {
      throw new KioskClientTokenError('유효하지 않은 kiosk client token입니다.');
    }
  }

  private normalizeClientKey(clientKey: string): string {
    const value = clientKey.trim();
    if (!KIOSK_CLIENT_ID_PATTERN.test(value)) {
      throw new KioskClientTokenError('kiosk client_key는 8~128자의 opaque 식별자여야 합니다.');
    }
    return value;
  }

  private derivedSecret(): string {
    const accessSecret = this.config.get('JWT_ACCESS_SECRET', { infer: true });
    if (accessSecret === undefined || accessSecret.length < 32) {
      throw new KioskClientTokenError('JWT access secret이 설정되지 않았습니다.');
    }
    return createHmac('sha256', accessSecret)
      .update(SESSION_KEY_CONTEXT, 'utf8')
      .digest('hex');
  }
}
