import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { requireAuthPrincipal } from '@/identity/auth';

import { POSITION_LEVEL_METADATA } from './position-level.metadata';
import { PositionLevelService } from './position-level.service';

@Injectable()
export class PositionLevelGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const minimumLevel = this.reflector.getAllAndOverride<number>(POSITION_LEVEL_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (minimumLevel === undefined) throw new Error('POSITION_LEVEL_METADATA_MISSING');

    const request = context.switchToHttp().getRequest<Request>();
    const principal = requireAuthPrincipal(request);
    await this.positionLevelService.requireLevel(principal.userId, minimumLevel);
    return true;
  }
}
