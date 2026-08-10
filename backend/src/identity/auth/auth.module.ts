import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { AuthMeService } from './auth-me.service';
import { IdentityDomainErrorRegistration } from './identity-domain-errors';
import { JwtAuthGuard } from './jwt-auth.guard';
import { JwtTokenService } from './jwt-token.service';
import { OAuthHttpClient } from './oauth-http-client';
import { OAuthProviderAdapterService } from './oauth-provider-adapter.service';
import { OrganizationScopeGuard } from './organization-scope.guard';
import { PermissionGrantGuard } from './permission-grant.guard';
import { PermissionGrantService } from './permission-grant.service';
import { RefreshTokenHasher } from './refresh-token-hasher';
import { UserSessionService } from './user-session.service';

@Module({
  imports: [JwtModule.register({})],
  providers: [
    AuthMeService,
    IdentityDomainErrorRegistration,
    JwtAuthGuard,
    JwtTokenService,
    OAuthHttpClient,
    OAuthProviderAdapterService,
    OrganizationScopeGuard,
    PermissionGrantGuard,
    PermissionGrantService,
    RefreshTokenHasher,
    UserSessionService,
  ],
  exports: [
    AuthMeService,
    JwtAuthGuard,
    JwtTokenService,
    OAuthProviderAdapterService,
    OrganizationScopeGuard,
    PermissionGrantGuard,
    PermissionGrantService,
    RefreshTokenHasher,
    UserSessionService,
  ],
})
export class AuthModule {}
