import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { JwtTokenService } from './jwt-token.service';
import { RefreshTokenHasher } from './refresh-token-hasher';
import { UserSessionService } from './user-session.service';

@Module({
  imports: [JwtModule.register({})],
  providers: [JwtTokenService, RefreshTokenHasher, UserSessionService],
  exports: [JwtTokenService, RefreshTokenHasher, UserSessionService],
})
export class AuthModule {}
