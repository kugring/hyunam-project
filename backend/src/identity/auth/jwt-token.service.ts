import { randomUUID } from 'node:crypto';

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';

import { type AppEnvironment } from '@/common/config';

import {
  type JwtClaims,
  type JwtTokenPair,
  type JwtTokenSubject,
  type JwtTokenType,
  parseJwtClaims,
} from './auth.types';
import { RefreshTokenHasher } from './refresh-token-hasher';
import { parseTokenDuration } from './token-duration';

interface TokenConfiguration {
  accessSecret: string;
  accessTtl: string;
  refreshSecret: string;
  refreshTtl: string;
}

@Injectable()
export class JwtTokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<AppEnvironment, true>,
    private readonly refreshTokenHasher: RefreshTokenHasher,
  ) {}

  issueTokenPair(subject: JwtTokenSubject): JwtTokenPair {
    const userId = this.toDecimalId(subject.userId, 'User');
    const sessionId = this.toDecimalId(subject.sessionId, 'UserSession');
    const configuration = this.readConfiguration();
    const issuedAt = Date.now();

    const accessToken = this.sign(
      this.createClaims(userId, sessionId, 'access'),
      configuration.accessSecret,
      configuration.accessTtl,
    );
    const refreshToken = this.sign(
      this.createClaims(userId, sessionId, 'refresh'),
      configuration.refreshSecret,
      configuration.refreshTtl,
    );

    return {
      accessToken,
      refreshToken,
      refreshTokenHash: this.refreshTokenHasher.digest(refreshToken),
      accessExpiresAt: new Date(issuedAt + parseTokenDuration(configuration.accessTtl)),
      refreshExpiresAt: new Date(issuedAt + parseTokenDuration(configuration.refreshTtl)),
    };
  }

  verifyAccessToken(token: string): JwtClaims {
    const configuration = this.readConfiguration();
    return this.verify(token, configuration.accessSecret, 'access');
  }

  verifyRefreshToken(token: string): JwtClaims {
    const configuration = this.readConfiguration();
    return this.verify(token, configuration.refreshSecret, 'refresh');
  }

  private createClaims(sub: string, sid: string, typ: JwtTokenType): JwtClaims {
    return { sub, sid, typ, jti: randomUUID() };
  }

  private sign(claims: JwtClaims, secret: string, expiresIn: string): string {
    const options: JwtSignOptions = {
      algorithm: 'HS256',
      secret,
      expiresIn: expiresIn as JwtSignOptions['expiresIn'],
    };

    return this.jwtService.sign(claims, options);
  }

  private verify(token: string, secret: string, expectedType: JwtTokenType): JwtClaims {
    try {
      const decoded = this.jwtService.verify<Record<string, unknown>>(token, {
        algorithms: ['HS256'],
        secret,
      });
      return parseJwtClaims(decoded, expectedType);
    } catch {
      throw new UnauthorizedException('유효하지 않은 인증 토큰입니다.');
    }
  }

  private readConfiguration(): TokenConfiguration {
    const accessSecret = this.requiredConfig('JWT_ACCESS_SECRET');
    const refreshSecret = this.requiredConfig('JWT_REFRESH_SECRET');

    if (accessSecret === refreshSecret) {
      throw new Error('JWT access와 refresh secret은 달라야 합니다.');
    }

    return {
      accessSecret,
      accessTtl: this.configService.get('JWT_ACCESS_TTL', { infer: true }),
      refreshSecret,
      refreshTtl: this.configService.get('JWT_REFRESH_TTL', { infer: true }),
    };
  }

  private requiredConfig(key: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET'): string {
    const value = this.configService.get(key, { infer: true });

    if (value === undefined) {
      throw new Error(`${key}가 설정되지 않았습니다.`);
    }

    return value;
  }

  private toDecimalId(id: bigint, label: string): string {
    if (id <= 0n) {
      throw new Error(`${label} ID는 양수여야 합니다.`);
    }

    return id.toString(10);
  }
}
