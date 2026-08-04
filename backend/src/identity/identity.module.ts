import { Module } from '@nestjs/common';

import { AuthModule } from './auth';
import { PermissionGrantLifecycleService } from './permission-grants';
import { PositionLevelGuard, PositionLevelService } from './positions';
import { UserOAuthAccountService } from './users';

@Module({
  imports: [AuthModule],
  providers: [
    PermissionGrantLifecycleService,
    PositionLevelGuard,
    PositionLevelService,
    UserOAuthAccountService,
  ],
  exports: [
    AuthModule,
    PermissionGrantLifecycleService,
    PositionLevelGuard,
    PositionLevelService,
    UserOAuthAccountService,
  ],
})
export class IdentityModule {}
