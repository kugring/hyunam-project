import type { Request, Response } from 'express';

import {
  OAUTH_STATE_COOKIE,
  clearOAuthStateCookie,
  issueOAuthStateCookie,
  readCookie,
  verifyOAuthStateCookie,
} from './oauth-state-cookie';
import { createOAuthState } from './oauth-state';

describe('oauth-state-cookie', () => {
  it('Cookie 헤더에서 이름을 읽는다', () => {
    const request = {
      headers: { cookie: `a=1; ${OAUTH_STATE_COOKIE}=abc%2Bdef; b=2` },
    } as unknown as Request;
    expect(readCookie(request, OAUTH_STATE_COOKIE)).toBe('abc+def');
  });

  it('start에서 쿠키를 심고 같은 state를 검증한다', () => {
    let saved = '';
    const response = {
      cookie: jest.fn((_name: string, value: string) => {
        saved = value;
      }),
    } as unknown as Response;

    const state = issueOAuthStateCookie(response);
    expect(response.cookie).toHaveBeenCalledWith(
      OAUTH_STATE_COOKIE,
      state,
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/api/auth' }),
    );

    const request = {
      headers: { cookie: `${OAUTH_STATE_COOKIE}=${encodeURIComponent(saved)}` },
    } as unknown as Request;
    expect(verifyOAuthStateCookie(request, state)).toBe(true);
    expect(verifyOAuthStateCookie(request, createOAuthState())).toBe(false);
  });

  it('clearCookie를 path와 함께 호출한다', () => {
    const response = { clearCookie: jest.fn() } as unknown as Response;
    clearOAuthStateCookie(response);
    expect(response.clearCookie).toHaveBeenCalledWith(OAUTH_STATE_COOKIE, { path: '/api/auth' });
  });
});
