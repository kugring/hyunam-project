import { BadRequestException, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/** express는 헤더 이름을 소문자로 정규화한다. */
export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';

/**
 * 공백 없는 출력 가능 ASCII 1~120자.
 * 이 값은 DB 유일 키가 되고 로그에 남는다. 개행·제어문자·유니코드 정규화 차이가
 * 들어가면 같은 요청이 다른 키가 된다. UUID·ULID·base64는 모두 통과한다.
 * 길이 상한은 `point-order`·`order-lifecycle`·`ledger-posting` 서비스와 같다.
 */
export const IDEMPOTENCY_KEY_PATTERN = /^[!-~]{1,120}$/;

export function parseIdempotencyKey(raw: unknown): string {
  if (raw === undefined || raw === null) {
    throw new BadRequestException({
      code: 'IDEMPOTENCY_KEY_REQUIRED',
      message: 'Idempotency-Key 헤더가 필요합니다.',
      details: {},
    });
  }

  // 같은 헤더가 두 번 오면 express가 배열을 준다. 어느 쪽이 의도인지 알 수 없다.
  const key = typeof raw === 'string' ? raw.trim() : '';
  if (!IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw new BadRequestException({
      code: 'INVALID_IDEMPOTENCY_KEY',
      message: 'Idempotency-Key는 공백 없는 1~120자 ASCII여야 합니다.',
      details: {},
    });
  }

  return key;
}

/** `@IdempotencyKey() key: string` 자리에서 헤더를 검증해 넘긴다. */
export const IdempotencyKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string =>
    parseIdempotencyKey(context.switchToHttp().getRequest<Request>().headers[IDEMPOTENCY_KEY_HEADER]),
);
