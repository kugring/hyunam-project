import { BadRequestException } from '@nestjs/common';
import { type Request } from 'express';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

/**
 * route param을 BIGINT로 읽는다.
 *
 * BIGINT 식별자는 API에서 10진 문자열이므로 형식이 어긋나면 403이 아니라 400이다.
 * 권한이 없는 게 아니라 요청이 잘못된 것이다.
 */
export function readWorshipRouteId(request: Request, routeParam: string): bigint {
  const value = request.params[routeParam];
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new BadRequestException(`유효하지 않은 route ID입니다: ${routeParam}`);
  }
  const id = BigInt(value);
  if (id > MYSQL_SIGNED_BIGINT_MAX) {
    throw new BadRequestException(`유효하지 않은 route ID입니다: ${routeParam}`);
  }
  return id;
}

/** 본문에서 BIGINT를 읽는다. 연습방 생성처럼 URL이 아니라 body가 대상을 정할 때 쓴다. */
export function readWorshipBodyId(request: Request, field: string): bigint {
  const body = request.body as Record<string, unknown> | undefined;
  const value = body?.[field];
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new BadRequestException(`유효하지 않은 ${field}입니다.`);
  }
  const id = BigInt(value);
  if (id > MYSQL_SIGNED_BIGINT_MAX) {
    throw new BadRequestException(`유효하지 않은 ${field}입니다.`);
  }
  return id;
}
