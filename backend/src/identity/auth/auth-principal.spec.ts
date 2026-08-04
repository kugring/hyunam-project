import { type Request } from 'express';

import {
  attachAuthPrincipal,
  getAuthPrincipal,
  requireAuthPrincipal,
} from './auth-principal';

describe('AuthPrincipal request 경계', () => {
  it('Guard 전 request에는 principal이 없다', () => {
    expect(getAuthPrincipal({} as Request)).toBeUndefined();
    expect(() => requireAuthPrincipal({} as Request)).toThrow('인증 principal이 없습니다');
  });

  it('문자열 property와 충돌하지 않는 symbol 경계에 동결해 저장한다', () => {
    const request = { authPrincipal: { userId: 'spoofed' } } as unknown as Request;

    attachAuthPrincipal(request, { userId: 1n, sessionId: 2n });
    const principal = getAuthPrincipal(request);

    expect(principal).toEqual({ userId: 1n, sessionId: 2n });
    expect(Object.isFrozen(principal)).toBe(true);
    expect((request as unknown as { authPrincipal: unknown }).authPrincipal).toEqual({
      userId: 'spoofed',
    });
  });
});
