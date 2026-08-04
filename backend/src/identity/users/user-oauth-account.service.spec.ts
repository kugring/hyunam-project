import { OAuthProvider, Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { OAuthProviderProfile } from '@/identity/auth';

import {
  CurrentPositionUnavailableError,
  DefaultMemberPositionUnavailableError,
  OAuthAccountDeletedError,
  UserDeletedError,
} from './user-identity.errors';
import { UserOAuthAccountService } from './user-oauth-account.service';

const NOW = new Date('2026-08-04T01:02:03.004Z');

function profile(overrides: Partial<OAuthProviderProfile> = {}): OAuthProviderProfile {
  return {
    provider: OAuthProvider.KAKAO,
    providerAccountId: 'provider-user-1',
    name: '홍길동',
    nickname: '길동',
    email: 'USER@EXAMPLE.COM',
    ...overrides,
  };
}

function activeAccount(overrides: { userDeleted?: boolean; positionDeleted?: boolean } = {}) {
  return {
    id: 11n,
    deleted_at: null,
    user: {
      id: 21n,
      name: '기존 사용자',
      nickname: '기존',
      email: 'church@example.com',
      deleted_at: overrides.userDeleted ? NOW : null,
      churchPosition: {
        id: 31n,
        code: 'MEMBER',
        name: '성도',
        authority_level: 10,
        deleted_at: overrides.positionDeleted ? NOW : null,
      },
    },
  };
}

function prismaWithTransaction(transaction: object): PrismaService {
  return {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
}

describe('UserOAuthAccountService', () => {
  it('활성 연결은 provider 정보와 last login만 갱신하고 User 프로필은 덮어쓰지 않는다', async () => {
    const account = activeAccount();
    const update = jest.fn().mockResolvedValue({});
    const transaction = {
      userOAuthAccount: { findFirst: jest.fn().mockResolvedValue(account), update },
    };

    await expect(
      new UserOAuthAccountService(prismaWithTransaction(transaction)).resolveOrCreate(
        profile(),
        NOW,
      ),
    ).resolves.toEqual({
      userId: 21n,
      name: '기존 사용자',
      nickname: '기존',
      email: 'church@example.com',
      position: { id: 31n, code: 'MEMBER', authorityLevel: 10 },
      created: false,
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 11n },
      data: { provider_email: 'user@example.com', last_login_at: NOW },
    });
    expect(transaction).not.toHaveProperty('user.update');
  });

  it('활성 OAuth에 연결된 삭제 User는 로그인을 차단한다', async () => {
    const transaction = {
      userOAuthAccount: {
        findFirst: jest.fn().mockResolvedValue(activeAccount({ userDeleted: true })),
      },
    };
    await expect(
      new UserOAuthAccountService(prismaWithTransaction(transaction)).resolveOrCreate(
        profile(),
        NOW,
      ),
    ).rejects.toBeInstanceOf(UserDeletedError);
  });

  it('현재 직책이 삭제되었으면 로그인을 fail-closed한다', async () => {
    const transaction = {
      userOAuthAccount: {
        findFirst: jest.fn().mockResolvedValue(activeAccount({ positionDeleted: true })),
      },
    };
    await expect(
      new UserOAuthAccountService(prismaWithTransaction(transaction)).resolveOrCreate(
        profile(),
        NOW,
      ),
    ).rejects.toBeInstanceOf(CurrentPositionUnavailableError);
  });

  it('삭제 OAuth 이력이 있으면 중복 User를 만들지 않는다', async () => {
    const transaction = {
      userOAuthAccount: {
        findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 9n }),
      },
    };
    await expect(
      new UserOAuthAccountService(prismaWithTransaction(transaction)).resolveOrCreate(
        profile(),
        NOW,
      ),
    ).rejects.toBeInstanceOf(OAuthAccountDeletedError);
  });

  it('연결이 없으면 활성 MEMBER 레벨 10 User와 OAuth를 한 transaction에서 생성한다', async () => {
    const create = jest.fn().mockResolvedValue({
      id: 51n,
      name: '홍길동',
      nickname: '길동',
      email: 'user@example.com',
    });
    const transaction = {
      userOAuthAccount: {
        findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
      },
      churchPosition: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 41n, code: 'MEMBER', authority_level: 10 }),
      },
      user: { create },
    };
    const prisma = prismaWithTransaction(transaction);

    await expect(
      new UserOAuthAccountService(prisma).resolveOrCreate(profile(), NOW),
    ).resolves.toEqual({
      userId: 51n,
      name: '홍길동',
      nickname: '길동',
      email: 'user@example.com',
      position: { id: 41n, code: 'MEMBER', authorityLevel: 10 },
      created: true,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(create).toHaveBeenCalledWith({
      data: {
        name: '홍길동',
        nickname: '길동',
        email: 'user@example.com',
        position_id: 41n,
        oauthAccounts: {
          create: {
            provider: OAuthProvider.KAKAO,
            provider_account_id: 'provider-user-1',
            provider_email: 'user@example.com',
            last_login_at: NOW,
          },
        },
      },
      select: { id: true, name: true, nickname: true, email: true },
    });
  });

  it('provider name·nickname이 모두 없으면 reversible placeholder를 사용한다', async () => {
    const create = jest.fn().mockResolvedValue({
      id: 51n,
      name: '이름 미입력',
      nickname: null,
      email: null,
    });
    const transaction = {
      userOAuthAccount: {
        findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
      },
      churchPosition: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 41n, code: 'MEMBER', authority_level: 10 }),
      },
      user: { create },
    };
    await new UserOAuthAccountService(prismaWithTransaction(transaction)).resolveOrCreate(
      profile({ name: null, nickname: null, email: null }),
      NOW,
    );
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ name: '이름 미입력' }) }),
    );
  });

  it('활성 MEMBER 레벨 10 직책이 없으면 임의 생성하지 않는다', async () => {
    const transaction = {
      userOAuthAccount: {
        findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
      },
      churchPosition: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      new UserOAuthAccountService(prismaWithTransaction(transaction)).resolveOrCreate(
        profile(),
        NOW,
      ),
    ).rejects.toBeInstanceOf(DefaultMemberPositionUnavailableError);
  });

  it('동시 생성 P2002는 승자 활성 연결을 재조회한다', async () => {
    const conflict = { code: 'P2002' };
    const winnerTransaction = {
      userOAuthAccount: {
        findFirst: jest.fn().mockResolvedValue(activeAccount()),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockRejectedValueOnce(conflict)
        .mockImplementationOnce((callback: (value: object) => unknown) =>
          callback(winnerTransaction),
        ),
    } as unknown as PrismaService;

    await expect(
      new UserOAuthAccountService(prisma).resolveOrCreate(profile(), NOW),
    ).resolves.toMatchObject({ userId: 21n, created: false });
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('P2002 이외 DB 오류를 숨기지 않는다', async () => {
    const error = new Error('DB_UNAVAILABLE');
    const prisma = { $transaction: jest.fn().mockRejectedValue(error) } as unknown as PrismaService;
    await expect(new UserOAuthAccountService(prisma).resolveOrCreate(profile(), NOW)).rejects.toBe(
      error,
    );
  });
});
