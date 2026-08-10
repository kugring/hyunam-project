import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { attachAuthPrincipal } from '@/identity/auth';

import { PositionLevelGuard } from './position-level.guard';
import type { PositionLevelService } from './position-level.service';

function executionContext(): ExecutionContext {
  const request = { headers: {} } as unknown as Request;
  attachAuthPrincipal(request, { userId: 1n, sessionId: 2n });
  return {
    getHandler: () => () => undefined,
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('PositionLevelGuard', () => {
  it('metadata 최소 레벨과 현재 principal을 service에 연결한다', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(80) } as unknown as Reflector;
    const service = { requireLevel: jest.fn().mockResolvedValue({}) } as unknown as PositionLevelService;

    await expect(
      new PositionLevelGuard(reflector, service).canActivate(executionContext()),
    ).resolves.toBe(true);
    expect(service.requireLevel).toHaveBeenCalledWith(1n, 80);
  });

  it('metadata 누락은 승인하지 않는다', async () => {
    const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
    const service = { requireLevel: jest.fn() } as unknown as PositionLevelService;
    await expect(
      new PositionLevelGuard(reflector, service).canActivate(executionContext()),
    ).rejects.toThrow('POSITION_LEVEL_METADATA_MISSING');
    expect(service.requireLevel).not.toHaveBeenCalled();
  });

  it.each([0, 1.5, 101])('잘못된 decorator 최소 레벨 %p를 거부한다', (level) => {
    const { RequirePositionLevel } = jest.requireActual('./position-level.metadata') as typeof import('./position-level.metadata');
    expect(() => RequirePositionLevel(level)).toThrow(RangeError);
  });

  it('service 권한·DB 오류를 숨기지 않는다', async () => {
    const error = new Error('DB_UNAVAILABLE');
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(10) } as unknown as Reflector;
    const service = { requireLevel: jest.fn().mockRejectedValue(error) } as unknown as PositionLevelService;
    await expect(
      new PositionLevelGuard(reflector, service).canActivate(executionContext()),
    ).rejects.toBe(error);
  });
});
