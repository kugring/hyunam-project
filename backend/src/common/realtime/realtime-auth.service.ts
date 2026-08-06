import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/common/database';
import { JwtTokenService } from '@/identity/auth';
import { PinSessionTokenError, PinSessionTokenService } from '@/jraum/accounts';

import {
  KioskClientTokenError,
  KioskClientTokenService,
} from './kiosk-client-token.service';
import type { RealtimePrincipal } from './realtime-principal';

export class RealtimeAuthError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

@Injectable()
export class RealtimeAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtTokenService: JwtTokenService,
    private readonly pinSessionTokens: PinSessionTokenService,
    private readonly kioskClientTokens: KioskClientTokenService,
  ) {}

  async resolveHandshakeAuth(auth: unknown): Promise<RealtimePrincipal | null> {
    const fields = readAuthFields(auth);
    const present = [fields.accessToken, fields.pinSession, fields.kioskToken].filter(
      (value) => value !== undefined,
    );
    if (present.length === 0) return null;
    if (present.length > 1) {
      throw new RealtimeAuthError(
        'REALTIME_AUTH_AMBIGUOUS',
        'access_token·pin_session·kiosk_token 중 하나만 보낼 수 있습니다.',
      );
    }
    if (fields.accessToken !== undefined) {
      return this.resolveUser(fields.accessToken);
    }
    if (fields.pinSession !== undefined) {
      return this.resolvePin(fields.pinSession);
    }
    return this.resolveKiosk(fields.kioskToken as string);
  }

  issueKioskSession(clientKey: string): {
    issued: {
      kiosk_token: string;
      client_key: string;
      expires_at: string;
    };
    principal: RealtimePrincipal;
  } {
    try {
      const issued = this.kioskClientTokens.issue(clientKey);
      const claims = this.kioskClientTokens.verify(issued.token);
      return {
        issued: {
          kiosk_token: issued.token,
          client_key: issued.clientKey,
          expires_at: issued.expiresAt.toISOString(),
        },
        principal: {
          kind: 'kiosk',
          clientKey: claims.clientKey,
          tokenId: claims.tokenId,
        },
      };
    } catch (error) {
      if (error instanceof KioskClientTokenError) {
        throw new RealtimeAuthError(error.code, error.message);
      }
      throw error;
    }
  }

  private async resolveUser(accessToken: string): Promise<RealtimePrincipal> {
    let userId: bigint;
    let sessionId: bigint;
    try {
      const claims = this.jwtTokenService.verifyAccessToken(accessToken);
      userId = BigInt(claims.sub);
      sessionId = BigInt(claims.sid);
    } catch {
      throw new RealtimeAuthError('REALTIME_AUTH_INVALID', '유효하지 않은 인증 정보입니다.');
    }
    const session = await this.prisma.userSession.findFirst({
      where: {
        id: sessionId,
        user_id: userId,
        deleted_at: null,
        expires_at: { gt: new Date() },
        user: { deleted_at: null },
      },
      select: { id: true },
    });
    if (session === null) {
      throw new RealtimeAuthError('REALTIME_AUTH_INVALID', '유효하지 않은 인증 정보입니다.');
    }
    return { kind: 'user', userId, sessionId };
  }

  private async resolvePin(pinSession: string): Promise<RealtimePrincipal> {
    let claims;
    try {
      claims = this.pinSessionTokens.verify(pinSession);
    } catch (error) {
      if (error instanceof PinSessionTokenError) {
        throw new RealtimeAuthError(error.code, error.message);
      }
      throw new RealtimeAuthError('REALTIME_AUTH_INVALID', '유효하지 않은 인증 정보입니다.');
    }
    const account = await this.prisma.cafeAccount.findFirst({
      where: { id: claims.cafeAccountId, deleted_at: null },
      select: { id: true },
    });
    if (account === null) {
      throw new RealtimeAuthError('REALTIME_AUTH_INVALID', '유효하지 않은 인증 정보입니다.');
    }
    return {
      kind: 'pin',
      cafeAccountId: claims.cafeAccountId,
      type: claims.type,
      tokenId: claims.tokenId,
    };
  }

  private resolveKiosk(kioskToken: string): RealtimePrincipal {
    try {
      const claims = this.kioskClientTokens.verify(kioskToken);
      return {
        kind: 'kiosk',
        clientKey: claims.clientKey,
        tokenId: claims.tokenId,
      };
    } catch (error) {
      if (error instanceof KioskClientTokenError) {
        throw new RealtimeAuthError(error.code, error.message);
      }
      throw error;
    }
  }
}

function readAuthFields(auth: unknown): {
  accessToken?: string;
  pinSession?: string;
  kioskToken?: string;
} {
  if (auth === undefined || auth === null) return {};
  if (typeof auth !== 'object') {
    throw new RealtimeAuthError('REALTIME_AUTH_INVALID', '유효하지 않은 인증 정보입니다.');
  }
  const record = auth as Record<string, unknown>;
  return {
    accessToken: readOptionalString(record.access_token),
    pinSession: readOptionalString(record.pin_session),
    kioskToken: readOptionalString(record.kiosk_token),
  };
}

function readOptionalString(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') {
    throw new RealtimeAuthError('REALTIME_AUTH_INVALID', '유효하지 않은 인증 정보입니다.');
  }
  return value;
}
