import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { JwtTokenService } from './jwt-token.service';
import { OAuthHttpClient } from './oauth-http-client';
import { OAuthProviderAdapterService } from './oauth-provider-adapter.service';
import { RefreshTokenHasher } from './refresh-token-hasher';
import { UserSessionService } from './user-session.service';

@Module({
  imports: [JwtModule.register({})],
  providers: [
    JwtTokenService,
    OAuthHttpClient,
    OAuthProviderAdapterService,
    RefreshTokenHasher,
    UserSessionService,
  ],
  exports: [
    JwtTokenService,
    OAuthProviderAdapterService,
    RefreshTokenHasher,
    UserSessionService,
  ],
})
export class AuthModule {}
