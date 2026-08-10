import { randomBytes } from 'node:crypto';

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { type JwtTokenPair } from './auth.types';
import { JwtTokenService } from './jwt-token.service';
import { RefreshTokenHasher } from './refresh-token-hasher';
import {
  normalizeSessionMetadata,
  type SessionMetadataInput,
} from './session-metadata';

const INVALID_SESSION_MESSAGE = '유효하지 않은 인증 세션입니다.';

@Injectable()
export class UserSessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtTokenService: JwtTokenService,
    private readonly refreshTokenHasher: RefreshTokenHasher,
  ) {}

  createSession(userId: bigint, metadataInput: SessionMetadataInput = {}): Promise<JwtTokenPair> {
    this.assertPositiveId(userId, 'User');
    const metadata = normalizeSessionMetadata(metadataInput);

    return this.prisma.$transaction(async (transaction) => {
      await this.requireActiveUser(transaction, userId);

      const now = new Date();
      const provisionalDigest = this.createProvisionalDigest();
      const session = await transaction.userSession.create({
        data: {
          user_id: userId,
          refresh_token_hash: provisionalDigest,
          expires_at: new Date(now.getTime() + 1_000),
          user_agent: metadata.userAgent,
          ip_address: metadata.ipAddress,
        },
        select: { id: true },
      });
      const tokenPair = this.jwtTokenService.issueTokenPair({
        userId,
        sessionId: session.id,
      });
      const mutation = await transaction.userSession.updateMany({
        where: {
          id: session.id,
          user_id: userId,
          deleted_at: null,
          refresh_token_hash: provisionalDigest,
        },
        data: {
          refresh_token_hash: tokenPair.refreshTokenHash,
          expires_at: tokenPair.refreshExpiresAt,
        },
      });

      if (mutation.count !== 1) {
        throw new Error(`SESSION_CREATE_UNEXPECTED_MUTATION_COUNT:${mutation.count}`);
      }

      return tokenPair;
    }, this.serializableTransaction());
  }

  async rotateRefreshToken(refreshToken: string): Promise<JwtTokenPair> {
    const claims = this.jwtTokenService.verifyRefreshToken(refreshToken);
    const userId = BigInt(claims.sub);
    const sessionId = BigInt(claims.sid);

    return this.prisma.$transaction(async (transaction) => {
      const now = new Date();
      const session = await transaction.userSession.findFirst({
        where: {
          id: sessionId,
          user_id: userId,
          deleted_at: null,
          expires_at: { gt: now },
        },
        select: { refresh_token_hash: true },
      });
      await this.requireActiveUser(transaction, userId);

      if (
        session === null ||
        !this.refreshTokenHasher.matches(refreshToken, session.refresh_token_hash)
      ) {
        throw this.invalidSession();
      }

      const tokenPair = this.jwtTokenService.issueTokenPair({ userId, sessionId });
      const mutation = await transaction.userSession.updateMany({
        where: {
          id: sessionId,
          user_id: userId,
          deleted_at: null,
          expires_at: { gt: now },
          refresh_token_hash: session.refresh_token_hash,
        },
        data: {
          refresh_token_hash: tokenPair.refreshTokenHash,
          expires_at: tokenPair.refreshExpiresAt,
          last_used_at: now,
        },
      });

      if (mutation.count !== 1) {
        throw this.invalidSession();
      }

      return tokenPair;
    }, this.serializableTransaction());
  }

  async revokeSession(userId: bigint, sessionId: bigint): Promise<boolean> {
    this.assertPositiveId(userId, 'User');
    this.assertPositiveId(sessionId, 'UserSession');
    const mutation = await this.prisma.userSession.updateMany({
      where: { id: sessionId, user_id: userId, deleted_at: null },
      data: { deleted_at: new Date() },
    });

    if (!Number.isInteger(mutation.count) || mutation.count < 0 || mutation.count > 1) {
      throw new Error(`SESSION_REVOKE_UNEXPECTED_MUTATION_COUNT:${mutation.count}`);
    }

    return mutation.count === 1;
  }

  async revokeAllSessions(userId: bigint): Promise<number> {
    this.assertPositiveId(userId, 'User');
    const mutation = await this.prisma.userSession.updateMany({
      where: { user_id: userId, deleted_at: null },
      data: { deleted_at: new Date() },
    });

    if (!Number.isInteger(mutation.count) || mutation.count < 0) {
      throw new Error(`SESSION_REVOKE_ALL_INVALID_MUTATION_COUNT:${mutation.count}`);
    }

    return mutation.count;
  }

  private async requireActiveUser(
    transaction: Prisma.TransactionClient,
    userId: bigint,
  ): Promise<void> {
    const user = await transaction.user.findFirst({
      where: { id: userId, deleted_at: null },
      select: { id: true },
    });

    if (user === null) {
      throw this.invalidSession();
    }
  }

  private createProvisionalDigest(): string {
    return this.refreshTokenHasher.digest(randomBytes(32).toString('base64url'));
  }

  private invalidSession(): UnauthorizedException {
    return new UnauthorizedException(INVALID_SESSION_MESSAGE);
  }

  private serializableTransaction(): { isolationLevel: Prisma.TransactionIsolationLevel } {
    return { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };
  }

  private assertPositiveId(id: bigint, label: string): void {
    if (id <= 0n) {
      throw new Error(`${label} ID는 양수여야 합니다.`);
    }
  }
}
