import { type OAuthProvider } from '@prisma/client';

export interface OAuthAuthorizationCallback {
  provider: OAuthProvider;
  code: string;
  state: string;
}

export interface OAuthProviderProfile {
  provider: OAuthProvider;
  providerAccountId: string;
  name: string | null;
  nickname: string | null;
  email: string | null;
}
