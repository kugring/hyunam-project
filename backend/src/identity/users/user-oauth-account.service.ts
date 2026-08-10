import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import type { OAuthProviderProfile } from '@/identity/auth';

import {
  CurrentPositionUnavailableError,
  DefaultMemberPositionUnavailableError,
  OAuthAccountDeletedError,
  UserDeletedError,
} from './user-identity.errors';

const DEFAULT_MEMBER_CODE = 'MEMBER';
const DEFAULT_MEMBER_LEVEL = 10;
const EMPTY_NAME_PLACEHOLDER = '이름 미입력';

export interface ResolvedUserIdentity {
  userId: bigint;
  name: string;
  nickname: string | null;
  email: string | null;
  position: {
    id: bigint;
    code: string;
    authorityLevel: number;
  };
  created: boolean;
}

type OAuthAccountWithUser = Prisma.UserOAuthAccountGetPayload<{
  include: { user: { include: { churchPosition: true } } };
}>;

@Injectable()
export class UserOAuthAccountService {
  constructor(private readonly prisma: PrismaService) {}

  async resolveOrCreate(
    profile: OAuthProviderProfile,
    now = new Date(),
  ): Promise<ResolvedUserIdentity> {
    this.validateProfile(profile);
    if (Number.isNaN(now.getTime())) throw new RangeError('로그인 시각이 유효하지 않습니다.');

    try {
      return await this.prisma.$transaction(
        (transaction) => this.resolveInTransaction(transaction, profile, now),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (!this.isUniqueConflict(error)) throw error;
      return this.prisma.$transaction(
        async (transaction) => {
          const winner = await this.resolveActiveAccount(transaction, profile, now);
          if (winner === null) throw error;
          return winner;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    }
  }

  private async resolveInTransaction(
    transaction: Prisma.TransactionClient,
    profile: OAuthProviderProfile,
    now: Date,
  ): Promise<ResolvedUserIdentity> {
    const existing = await this.resolveActiveAccount(transaction, profile, now);
    if (existing !== null) return existing;

    const deletedAccount = await transaction.userOAuthAccount.findFirst({
      where: {
        provider: profile.provider,
        provider_account_id: profile.providerAccountId,
      },
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    if (deletedAccount !== null) throw new OAuthAccountDeletedError();
    const position = await transaction.churchPosition.findFirst({
      where: {
        code: DEFAULT_MEMBER_CODE,
        authority_level: DEFAULT_MEMBER_LEVEL,
        deleted_at: null,
      },
      select: { id: true, code: true, authority_level: true },
    });
    if (position === null) throw new DefaultMemberPositionUnavailableError();

    const name =
      this.normalizedOptional(profile.name, 100) ??
      this.normalizedOptional(profile.nickname, 100) ??
      EMPTY_NAME_PLACEHOLDER;
    const nickname = this.normalizedOptional(profile.nickname, 100);
    const email = this.normalizedEmail(profile.email);
    const user = await transaction.user.create({
      data: {
        name,
        nickname,
        email,
        position_id: position.id,
        oauthAccounts: {
          create: {
            provider: profile.provider,
            provider_account_id: profile.providerAccountId,
            provider_email: email,
            last_login_at: now,
          },
        },
      },
      select: { id: true, name: true, nickname: true, email: true },
    });

    return {
      userId: user.id,
      name: user.name,
      nickname: user.nickname,
      email: user.email,
      position: {
        id: position.id,
        code: position.code,
        authorityLevel: position.authority_level,
      },
      created: true,
    };
  }

  private async resolveActiveAccount(
    transaction: Prisma.TransactionClient,
    profile: OAuthProviderProfile,
    now: Date,
  ): Promise<ResolvedUserIdentity | null> {
    const account = await transaction.userOAuthAccount.findFirst({
      where: {
        provider: profile.provider,
        provider_account_id: profile.providerAccountId,
        deleted_at: null,
      },
      include: { user: { include: { churchPosition: true } } },
    });
    if (account === null) return null;
    this.assertActiveIdentity(account);

    await transaction.userOAuthAccount.update({
      where: { id: account.id },
      data: {
        provider_email: this.normalizedEmail(profile.email),
        last_login_at: now,
      },
    });
    return {
      userId: account.user.id,
      name: account.user.name,
      nickname: account.user.nickname,
      email: account.user.email,
      position: {
        id: account.user.churchPosition.id,
        code: account.user.churchPosition.code,
        authorityLevel: account.user.churchPosition.authority_level,
      },
      created: false,
    };
  }

  private assertActiveIdentity(account: OAuthAccountWithUser): void {
    if (account.user.deleted_at !== null) throw new UserDeletedError();
    if (account.user.churchPosition.deleted_at !== null) {
      throw new CurrentPositionUnavailableError();
    }
  }

  private validateProfile(profile: OAuthProviderProfile): void {
    if (
      profile.providerAccountId.length === 0 ||
      profile.providerAccountId.length > 255 ||
      profile.providerAccountId.trim() !== profile.providerAccountId
    ) {
      throw new RangeError('OAuth provider account ID가 유효하지 않습니다.');
    }
  }

  private normalizedOptional(value: string | null, maxLength: number): string | null {
    if (value === null) return null;
    const normalized = value.trim();
    if (normalized.length === 0) return null;
    if (normalized.length > maxLength) throw new RangeError('OAuth profile text가 너무 깁니다.');
    return normalized;
  }

  private normalizedEmail(value: string | null): string | null {
    const email = this.normalizedOptional(value, 320);
    return email?.toLowerCase() ?? null;
  }

  private isUniqueConflict(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }
}
