import { Module } from '@nestjs/common';

import { AuthController, AuthModule } from './auth';
import { PermissionGrantLifecycleService } from './permission-grants';
import { PositionLevelGuard, PositionLevelService } from './positions';
import { UserAccountLifecycleService, UserOAuthAccountService } from './users';

@Module({
  imports: [AuthModule],
  controllers: [AuthController],
  providers: [
    PermissionGrantLifecycleService,
    PositionLevelGuard,
    PositionLevelService,
    UserAccountLifecycleService,
    UserOAuthAccountService,
  ],
  exports: [
    AuthModule,
    PermissionGrantLifecycleService,
    PositionLevelGuard,
    PositionLevelService,
    UserAccountLifecycleService,
    UserOAuthAccountService,
  ],
})
export class IdentityModule {}
