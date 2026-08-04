import { Module } from '@nestjs/common';

import { AuthModule } from './auth';
import { PositionLevelGuard, PositionLevelService } from './positions';
import { UserOAuthAccountService } from './users';

@Module({
  imports: [AuthModule],
  providers: [PositionLevelGuard, PositionLevelService, UserOAuthAccountService],
  exports: [
    AuthModule,
    PositionLevelGuard,
    PositionLevelService,
    UserOAuthAccountService,
  ],
})
export class IdentityModule {}
