export { AuthController } from './auth.controller';
export { AuthMeService, type AuthMeView } from './auth-me.service';
export { AuthModule } from './auth.module';
export {
  attachAuthPrincipal,
  type AuthPrincipal,
  CurrentPrincipal,
  getAuthPrincipal,
  requireAuthPrincipal,
} from './auth-principal';
export { IdentityDomainErrorRegistration } from './identity-domain-errors';
export {
  type JwtClaims,
  type JwtTokenPair,
  type JwtTokenSubject,
  type JwtTokenType,
  JWT_TOKEN_TYPES,
  parseJwtClaims,
} from './auth.types';
export { JwtAuthGuard } from './jwt-auth.guard';
export { JwtTokenService } from './jwt-token.service';
export type {
  OAuthAuthorizationCallback,
  OAuthProviderProfile,
} from './oauth-adapter.types';
export { OAuthHttpClient } from './oauth-http-client';
export {
  isOAuthProviderSlug,
  OAUTH_PROVIDER_SLUGS,
  parseOAuthProvider,
  toOAuthProviderSlug,
  type OAuthProviderSlug,
} from './oauth-provider';
export { OAuthProviderAdapterService } from './oauth-provider-adapter.service';
export { OrganizationScopeGuard } from './organization-scope.guard';
export { PermissionGrantGuard } from './permission-grant.guard';
export { PermissionGrantService } from './permission-grant.service';
export {
  ORGANIZATION_REQUIREMENT_METADATA,
  PERMISSION_REQUIREMENT_METADATA,
  RequireGlobalPermission,
  RequireOrganizationCreation,
  RequireOrganizationManagement,
  RequireScopedPermission,
  type OrganizationRequirement,
  type PermissionRequirement,
} from './permission.metadata';
export {
  globalPermissionScope,
  ORGANIZATION_SCOPE_TYPES,
  PERMISSION_CODES,
  type GlobalPermissionScope,
  type OrganizationScopeType,
  type PermissionCode,
  type PermissionScope,
  type ScopedPermissionScope,
  type ScopedPermissionType,
  scopedPermissionScope,
} from './permission.types';
export { createOAuthState, isOAuthState, matchesOAuthState } from './oauth-state';
export { RefreshTokenHasher } from './refresh-token-hasher';
export {
  normalizeSessionMetadata,
  type SessionMetadata,
  type SessionMetadataInput,
} from './session-metadata';
export { parseTokenDuration } from './token-duration';
export { UserSessionService } from './user-session.service';
