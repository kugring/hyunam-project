import { BadRequestException, Injectable, type ArgumentMetadata, type PipeTransform } from '@nestjs/common';
import { registerDecorator, type ValidationOptions } from 'class-validator';

export const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

/**
 * 선행 0을 받지 않는다. `"007"`과 `"7"`은 같은 행을 가리키면서 문자열로는 달라서
 * 멱등 fingerprint와 커서 비교를 어긋나게 만든다. canonical 표현 하나만 받는다.
 * OpenAPI 선언은 기술스펙 §2의 `^[0-9]+$`를 유지한다. 런타임이 더 좁은 것은 문제가 아니다.
 */
export const ID_STRING_PATTERN = /^[1-9][0-9]{0,18}$/;
export const AMOUNT_STRING_PATTERN = /^(0|[1-9][0-9]{0,18})$/;

/** 19자리는 상한을 넘길 수 있어 정규식만으로는 부족하다. */
function withinSignedRange(value: string): boolean {
  return BigInt(value) <= MYSQL_SIGNED_BIGINT_MAX;
}

export function isIdString(value: unknown): value is string {
  return typeof value === 'string' && ID_STRING_PATTERN.test(value) && withinSignedRange(value);
}

export function isAmountString(value: unknown): value is string {
  return typeof value === 'string' && AMOUNT_STRING_PATTERN.test(value) && withinSignedRange(value);
}

function invalid(field: string, expectation: string): BadRequestException {
  return new BadRequestException({
    code: 'INVALID_ID',
    message: `${field}은(는) ${expectation}여야 합니다.`,
    details: {},
  });
}

export function parseIdString(value: unknown, field: string): bigint {
  if (!isIdString(value)) throw invalid(field, '양의 정수 10진 문자열');
  return BigInt(value);
}

export function parseAmountString(value: unknown, field: string): bigint {
  if (!isAmountString(value)) throw invalid(field, '0 이상 정수 10진 문자열');
  return BigInt(value);
}

function bigIntStringDecorator(
  name: string,
  validate: (value: unknown) => boolean,
  expectation: string,
) {
  return (options?: ValidationOptions): PropertyDecorator =>
    (target: object, propertyName: string | symbol): void => {
      registerDecorator({
        name,
        target: target.constructor,
        propertyName: propertyName as string,
        options,
        validator: {
          validate: (value: unknown) => validate(value),
          defaultMessage: () => `${String(propertyName)}은(는) ${expectation}여야 합니다.`,
        },
      });
    };
}

export const IsIdString = bigIntStringDecorator(
  'isIdString',
  isIdString,
  '양의 정수 10진 문자열',
);

export const IsAmountString = bigIntStringDecorator(
  'isAmountString',
  isAmountString,
  '0 이상 정수 10진 문자열',
);

/** `@Param('id', ParseIdPipe)` 자리에서 route 문자열을 bigint로 바꾼다. */
@Injectable()
export class ParseIdPipe implements PipeTransform<unknown, bigint> {
  transform(value: unknown, metadata: ArgumentMetadata): bigint {
    return parseIdString(value, metadata.data ?? 'id');
  }
}
