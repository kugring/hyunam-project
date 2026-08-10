import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { type Prisma } from '@prisma/client';

import { type AppEnvironment, validateEnvironment } from '@/common/config';
import { PrismaService } from '@/common/database';

import { JwtTokenService } from './jwt-token.service';
import { RefreshTokenHasher } from './refresh-token-hasher';
import { UserSessionService } from './user-session.service';

const ACCESS_SECRET = 'access-secret-that-is-at-least-32-characters-long';
const REFRESH_SECRET = 'refresh-secret-that-is-at-least-32-characters-long';

function createHarness() {
  const transaction = {
    user: {
      findFirst: jest.fn().mockResolvedValue({ id: 1n }),
    },
    userSession: {
      create: jest.fn().mockResolvedValue({ id: 9n }),
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const rootUserSession = {
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const transactionRunner = jest.fn(
    (callback: (client: Prisma.TransactionClient) => Promise<unknown>) =>
      callback(transaction as unknown as Prisma.TransactionClient),
  );
  const prisma = {
    $transaction: transactionRunner,
    userSession: rootUserSession,
  } as unknown as PrismaService;
  const config = new ConfigService<AppEnvironment, true>(
    validateEnvironment({
      NODE_ENV: 'test',
      JWT_ACCESS_SECRET: ACCESS_SECRET,
      JWT_REFRESH_SECRET: REFRESH_SECRET,
    }),
  );
  const hasher = new RefreshTokenHasher();
  const jwtTokenService = new JwtTokenService(new JwtService(), config, hasher);
  const service = new UserSessionService(prisma, jwtTokenService, hasher);

  return { service, transaction, transactionRunner, rootUserSession, jwtTokenService, hasher };
}

describe('UserSessionService', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-04T01:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('활성 User의 session을 transaction 안에서 만들고 실제 refresh digest로 교체한다', async () => {
    const { service, transaction, transactionRunner, jwtTokenService } = createHarness();

    const pair = await service.createSession(1n, {
      userAgent: `agent-${'a'.repeat(600)}`,
      ipAddress: '127.0.0.1',
    });

    expect(transactionRunner).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    expect(transaction.user.findFirst).toHaveBeenCalledWith({
      where: { id: 1n, deleted_at: null },
      select: { id: true },
    });
    const createArguments = transaction.userSession.create.mock.calls[0][0];
    expect(createArguments.data).toMatchObject({
      user_id: 1n,
      user_agent: expect.any(String),
      ip_address: '127.0.0.1',
    });
    expect(Array.from(createArguments.data.user_agent)).toHaveLength(500);
    expect(createArguments.data.refresh_token_hash).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(createArguments.data.refresh_token_hash).not.toBe(pair.refreshTokenHash);
    expect(transaction.userSession.updateMany).toHaveBeenCalledWith({
      where: {
        id: 9n,
        user_id: 1n,
        deleted_at: null,
        refresh_token_hash: createArguments.data.refresh_token_hash,
      },
      data: {
        refresh_token_hash: pair.refreshTokenHash,
        expires_at: pair.refreshExpiresAt,
      },
    });
    expect(jwtTokenService.verifyRefreshToken(pair.refreshToken)).toMatchObject({
      sub: '1',
      sid: '9',
      typ: 'refresh',
    });
  });

  it('삭제되었거나 없는 User에는 session을 만들지 않는다', async () => {
    const { service, transaction } = createHarness();
    transaction.user.findFirst.mockResolvedValueOnce(null);

    await expect(service.createSession(1n)).rejects.toThrow(UnauthorizedException);
    expect(transaction.userSession.create).not.toHaveBeenCalled();
  });

  it('session 생성 후 digest 교체 수가 1이 아니면 transaction을 실패시킨다', async () => {
    const { service, transaction } = createHarness();
    transaction.userSession.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(service.createSession(1n)).rejects.toThrow(
      'SESSION_CREATE_UNEXPECTED_MUTATION_COUNT:0',
    );
  });

  it('유효한 refresh token을 한 번 회전하고 이전 digest를 CAS 조건으로 사용한다', async () => {
    const { service, transaction, jwtTokenService, hasher } = createHarness();
    const previous = jwtTokenService.issueTokenPair({ userId: 1n, sessionId: 9n });
    transaction.userSession.findFirst.mockResolvedValueOnce({
      refresh_token_hash: hasher.digest(previous.refreshToken),
    });

    const next = await service.rotateRefreshToken(previous.refreshToken);

    expect(next.refreshToken).not.toBe(previous.refreshToken);
    expect(transaction.userSession.findFirst).toHaveBeenCalledWith({
      where: {
        id: 9n,
        user_id: 1n,
        deleted_at: null,
        expires_at: { gt: new Date('2026-08-04T01:00:00.000Z') },
      },
      select: { refresh_token_hash: true },
    });
    expect(transaction.userSession.updateMany).toHaveBeenCalledWith({
      where: {
        id: 9n,
        user_id: 1n,
        deleted_at: null,
        expires_at: { gt: new Date('2026-08-04T01:00:00.000Z') },
        refresh_token_hash: previous.refreshTokenHash,
      },
      data: {
        refresh_token_hash: next.refreshTokenHash,
        expires_at: next.refreshExpiresAt,
        last_used_at: new Date('2026-08-04T01:00:00.000Z'),
      },
    });
  });

  it('저장 digest가 다르면 refresh token replay를 거부한다', async () => {
    const { service, transaction, jwtTokenService, hasher } = createHarness();
    const previous = jwtTokenService.issueTokenPair({ userId: 1n, sessionId: 9n });
    transaction.userSession.findFirst.mockResolvedValueOnce({
      refresh_token_hash: hasher.digest('already-rotated-token'),
    });

    await expect(service.rotateRefreshToken(previous.refreshToken)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(transaction.userSession.updateMany).not.toHaveBeenCalled();
  });

  it.each(['session', 'user'] as const)('활성 %s가 없으면 refresh를 거부한다', async (missing) => {
    const { service, transaction, transactionRunner, jwtTokenService } = createHarness();
    const previous = jwtTokenService.issueTokenPair({ userId: 1n, sessionId: 9n });
    transaction.userSession.findFirst.mockResolvedValueOnce(
      missing === 'session' ? null : { refresh_token_hash: previous.refreshTokenHash },
    );
    if (missing === 'user') transaction.user.findFirst.mockResolvedValueOnce(null);

    await expect(service.rotateRefreshToken(previous.refreshToken)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('동시 refresh로 이전 digest CAS가 실패하면 새 token을 반환하지 않는다', async () => {
    const { service, transaction, transactionRunner, jwtTokenService } = createHarness();
    const previous = jwtTokenService.issueTokenPair({ userId: 1n, sessionId: 9n });
    transaction.userSession.findFirst.mockResolvedValueOnce({
      refresh_token_hash: previous.refreshTokenHash,
    });
    transaction.userSession.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(service.rotateRefreshToken(previous.refreshToken)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('현재 session 폐기는 user와 session을 함께 조건으로 하며 반복 호출이 안전하다', async () => {
    const { service, rootUserSession } = createHarness();
    rootUserSession.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(service.revokeSession(1n, 9n)).resolves.toBe(true);
    await expect(service.revokeSession(1n, 9n)).resolves.toBe(false);
    expect(rootUserSession.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 9n, user_id: 1n, deleted_at: null },
      data: { deleted_at: new Date('2026-08-04T01:00:00.000Z') },
    });
  });

  it('User의 삭제되지 않은 모든 session을 폐기하고 변경 수를 반환한다', async () => {
    const { service, rootUserSession } = createHarness();
    rootUserSession.updateMany.mockResolvedValueOnce({ count: 3 });

    await expect(service.revokeAllSessions(1n)).resolves.toBe(3);
    expect(rootUserSession.updateMany).toHaveBeenCalledWith({
      where: { user_id: 1n, deleted_at: null },
      data: { deleted_at: new Date('2026-08-04T01:00:00.000Z') },
    });
  });
});
