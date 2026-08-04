import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { JwtTokenService } from './jwt-token.service';
import { RefreshTokenHasher } from './refresh-token-hasher';

@Module({
  imports: [JwtModule.register({})],
  providers: [JwtTokenService, RefreshTokenHasher],
  exports: [JwtTokenService, RefreshTokenHasher],
})
export class AuthModule {}
