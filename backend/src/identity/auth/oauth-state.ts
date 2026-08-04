import { randomBytes, timingSafeEqual } from 'node:crypto';

const OAUTH_STATE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function createOAuthState(): string {
  return randomBytes(32).toString('base64url');
}

export function isOAuthState(value: string): boolean {
  return OAUTH_STATE_PATTERN.test(value);
}

export function matchesOAuthState(expected: string, actual: string): boolean {
  if (!isOAuthState(expected) || !isOAuthState(actual)) {
    return false;
  }

  return timingSafeEqual(Buffer.from(expected, 'base64url'), Buffer.from(actual, 'base64url'));
}
