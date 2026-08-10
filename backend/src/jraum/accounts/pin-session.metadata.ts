import { SetMetadata } from '@nestjs/common';

import type { PinSessionType } from './pin-session-token.service';

export const PIN_SESSION_REQUIREMENT_METADATA = 'hyunam:pin-session-requirement';

/** `X-Pin-Session`은 JWT access token 자리와 겹치지 않게 헤더를 나눈 것이다. */
export const PIN_SESSION_HEADER = 'x-pin-session';

/**
 * 라우트가 요구하는 session 종류를 명시한다.
 * metadata가 없으면 `CafePinGuard`는 통과시키지 않는다. fail-closed다.
 */
export const RequirePinSession = (type: PinSessionType) =>
  SetMetadata(PIN_SESSION_REQUIREMENT_METADATA, type);
