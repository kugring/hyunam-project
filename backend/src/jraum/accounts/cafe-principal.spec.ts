import { UnauthorizedException } from '@nestjs/common';
import { type Request } from 'express';

import {
  attachCafeKeeperPrincipal,
  attachPinSessionPrincipal,
  getCafeKeeperPrincipal,
  getPinSessionPrincipal,
  requireCafeKeeperPrincipal,
  requirePinSessionPrincipal,
} from './cafe-principal';

function emptyRequest(): Request {
  return { headers: {} } as unknown as Request;
}

describe('카페 principal', () => {
  it('붙이지 않은 요청에서는 undefined다', () => {
    const request = emptyRequest();

    expect(getCafeKeeperPrincipal(request)).toBeUndefined();
    expect(getPinSessionPrincipal(request)).toBeUndefined();
  });

  it('require는 없을 때 401을 던진다', () => {
    const request = emptyRequest();

    expect(() => requireCafeKeeperPrincipal(request)).toThrow(UnauthorizedException);
    expect(() => requirePinSessionPrincipal(request)).toThrow(UnauthorizedException);
  });

  it('붙인 principal을 그대로 돌려주고 얼린다', () => {
    const request = emptyRequest();
    attachCafeKeeperPrincipal(request, { userId: 41n, cafeAccountId: 9n });

    const principal = requireCafeKeeperPrincipal(request);

    expect(principal).toEqual({ userId: 41n, cafeAccountId: 9n });
    expect(Object.isFrozen(principal)).toBe(true);
  });

  it('두 principal이 서로 간섭하지 않는다', () => {
    const request = emptyRequest();
    attachCafeKeeperPrincipal(request, { userId: 41n, cafeAccountId: 9n });
    attachPinSessionPrincipal(request, {
      cafeAccountId: 12n,
      type: 'point_order',
      tokenId: 'jti-1',
    });

    expect(requireCafeKeeperPrincipal(request).cafeAccountId).toBe(9n);
    expect(requirePinSessionPrincipal(request).cafeAccountId).toBe(12n);
  });

  it('원본 객체를 나중에 바꿔도 principal은 변하지 않는다', () => {
    const request = emptyRequest();
    const source = { userId: 41n, cafeAccountId: 9n };
    attachCafeKeeperPrincipal(request, source);
    source.cafeAccountId = 99n;

    expect(requireCafeKeeperPrincipal(request).cafeAccountId).toBe(9n);
  });
});
