import type { Request, Response } from 'express';

import { createOAuthState, isOAuthState, matchesOAuthState } from './oauth-state';

export const OAUTH_STATE_COOKIE = 'hyunam_oauth_state';
const OAUTH_STATE_MAX_AGE_SECONDS = 600;

/** Cookie 헤더에서 단일 이름을 읽는다. cookie-parser 없이 동작한다. */
export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.cookie;
  if (typeof header !== 'string' || header.length === 0) return undefined;

  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const separator = trimmed.indexOf('=');
    if (separator <= 0) continue;
    const key = trimmed.slice(0, separator);
    if (key !== name) continue;
    return decodeURIComponent(trimmed.slice(separator + 1));
  }
  return undefined;
}

export function issueOAuthStateCookie(response: Response): string {
  const state = createOAuthState();
  response.cookie(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: OAUTH_STATE_MAX_AGE_SECONDS * 1_000,
    path: '/api/auth',
  });
  return state;
}

export function clearOAuthStateCookie(response: Response): void {
  response.clearCookie(OAUTH_STATE_COOKIE, { path: '/api/auth' });
}

/** 콜백 state가 start에서 심은 쿠키와 같은지 본다. */
export function verifyOAuthStateCookie(request: Request, callbackState: string): boolean {
  const expected = readCookie(request, OAUTH_STATE_COOKIE);
  if (expected === undefined || !isOAuthState(callbackState)) return false;
  return matchesOAuthState(expected, callbackState);
}
