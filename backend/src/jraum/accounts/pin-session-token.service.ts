import { createHmac, randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import type { AppEnvironment } from '@/common/config';

const SESSION_TTL_SECONDS = 10 * 60;
const SESSION_AUDIENCE = 'hyunam:jraum-pin';
const SESSION_KEY_CONTEXT = 'hyunam:jraum-pin-session:v1';
const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export type PinSessionType = 'pin_setup' | 'point_order';

export interface IssuedPinSession {
  token: string;
  type: PinSessionType;
  cafeAccountId: bigint;
  expiresAt: Date;
}

export interface PinSessionClaims {
  cafeAccountId: bigint;
  type: PinSessionType;
  tokenId: string;
}

export class PinSessionTokenError extends Error {
  readonly code = 'PIN_SESSION_TOKEN_INVALID';
}

@Injectable()
export class PinSessionTokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService<AppEnvironment, true>,
  ) {}

  issue(cafeAccountId: bigint, type: PinSessionType): IssuedPinSession {
    this.validateAccountId(cafeAccountId);
    this.validateType(type);
    const issuedAt = Date.now();
    const token = this.jwt.sign(
      { sub: cafeAccountId.toString(10), typ: type, jti: randomUUID() },
      {
        algorithm: 'HS256',
        audience: SESSION_AUDIENCE,
        expiresIn: SESSION_TTL_SECONDS,
        secret: this.derivedSecret(),
      },
    );
    return {
      token,
      type,
      cafeAccountId,
      expiresAt: new Date(issuedAt + SESSION_TTL_SECONDS * 1_000),
    };
  }

  verify(token: string, expectedType?: PinSessionType): PinSessionClaims {
    try {
      if (token.trim().length === 0) throw new Error('empty token');
      const decoded = this.jwt.verify<Record<string, unknown>>(token, {
        algorithms: ['HS256'],
        audience: SESSION_AUDIENCE,
        secret: this.derivedSecret(),
      });
      const type = decoded.typ;
      const tokenId = decoded.jti;
      const subject = decoded.sub;
      if (type !== 'pin_setup' && type !== 'point_order') throw new Error('invalid type');
      if (expectedType !== undefined && type !== expectedType) throw new Error('wrong type');
      if (typeof tokenId !== 'string' || tokenId.length === 0) throw new Error('invalid jti');
      if (typeof subject !== 'string' || !/^[1-9][0-9]*$/.test(subject)) {
        throw new Error('invalid subject');
      }
      const cafeAccountId = BigInt(subject);
      this.validateAccountId(cafeAccountId);
      return { cafeAccountId, type, tokenId };
    } catch {
      throw new PinSessionTokenError('유효하지 않은 PIN session token입니다.');
    }
  }

  private derivedSecret(): string {
    const accessSecret = this.config.get('JWT_ACCESS_SECRET', { infer: true });
    if (accessSecret === undefined || accessSecret.length < 32) {
      throw new PinSessionTokenError('JWT access secret이 설정되지 않았습니다.');
    }
    return createHmac('sha256', accessSecret)
      .update(SESSION_KEY_CONTEXT, 'utf8')
      .digest('hex');
  }

  private validateAccountId(id: bigint): void {
    if (id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PinSessionTokenError('CafeAccount ID가 유효하지 않습니다.');
    }
  }

  private validateType(type: string): asserts type is PinSessionType {
    if (type !== 'pin_setup' && type !== 'point_order') {
      throw new PinSessionTokenError('PIN session type이 유효하지 않습니다.');
    }
  }
}
