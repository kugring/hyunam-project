import { Module } from '@nestjs/common';

import { AuthController, AuthModule } from './auth';
import { PermissionGrantLifecycleService } from './permission-grants';
import { PositionLevelGuard, PositionLevelService } from './positions';
import {
  UserAccountLifecycleService,
  UserOAuthAccountService,
  UserProfileService,
  UserQueryService,
  UsersDomainErrorRegistration,
} from './users';
import { UsersController } from './users/users.controller';

@Module({
  imports: [AuthModule],
  controllers: [AuthController, UsersController],
  providers: [
    PermissionGrantLifecycleService,
    PositionLevelGuard,
    PositionLevelService,
    UserAccountLifecycleService,
    UserOAuthAccountService,
    UserProfileService,
    UserQueryService,
    UsersDomainErrorRegistration,
  ],
  exports: [
    AuthModule,
    PermissionGrantLifecycleService,
    PositionLevelGuard,
    PositionLevelService,
    UserAccountLifecycleService,
    UserOAuthAccountService,
    UserProfileService,
    UserQueryService,
  ],
})
export class IdentityModule {}
