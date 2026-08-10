import { Module } from '@nestjs/common';

import { AuthController, AuthModule } from './auth';
import {
  PermissionGrantLifecycleService,
  PermissionGrantQueryService,
  PermissionGrantsDomainErrorRegistration,
} from './permission-grants';
import { PermissionGrantsController } from './permission-grants/permission-grants.controller';
import {
  ChurchPositionLifecycleService,
  PositionLevelGuard,
  PositionLevelService,
  PositionsDomainErrorRegistration,
} from './positions';
import { ChurchPositionsController } from './positions/church-positions.controller';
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
  controllers: [
    AuthController,
    UsersController,
    ChurchPositionsController,
    PermissionGrantsController,
  ],
  providers: [
    PermissionGrantLifecycleService,
    PermissionGrantQueryService,
    PermissionGrantsDomainErrorRegistration,
    ChurchPositionLifecycleService,
    PositionLevelGuard,
    PositionLevelService,
    PositionsDomainErrorRegistration,
    UserAccountLifecycleService,
    UserOAuthAccountService,
    UserProfileService,
    UserQueryService,
    UsersDomainErrorRegistration,
  ],
  exports: [
    AuthModule,
    PermissionGrantLifecycleService,
    PermissionGrantQueryService,
    ChurchPositionLifecycleService,
    PositionLevelGuard,
    PositionLevelService,
    UserAccountLifecycleService,
    UserOAuthAccountService,
    UserProfileService,
    UserQueryService,
  ],
})
export class IdentityModule {}
