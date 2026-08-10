import { BadRequestException } from '@nestjs/common';
import { validateSync } from 'class-validator';

import {
  IsAmountString,
  IsIdString,
  isAmountString,
  isIdString,
  MYSQL_SIGNED_BIGINT_MAX,
  ParseIdPipe,
  parseAmountString,
  parseIdString,
} from './bigint-string';

const OVER_MAX = (MYSQL_SIGNED_BIGINT_MAX + 1n).toString(10);

describe('isIdString', () => {
  it('양의 10진 문자열을 받는다', () => {
    expect(isIdString('1')).toBe(true);
    expect(isIdString(MYSQL_SIGNED_BIGINT_MAX.toString(10))).toBe(true);
  });

  it('0·선행 0·음수·공백·부호·비문자열을 거부한다', () => {
    for (const value of ['0', '007', '-1', '+1', ' 1', '1 ', '1.0', '', 'abc', 1, 1n, null]) {
      expect(isIdString(value)).toBe(false);
    }
  });

  it('signed BIGINT 상한을 넘는 19·20자리를 거부한다', () => {
    expect(isIdString('9999999999999999999')).toBe(false);
    expect(isIdString(OVER_MAX)).toBe(false);
  });
});

describe('isAmountString', () => {
  it('0을 허용하고 나머지 규칙은 ID와 같다', () => {
    expect(isAmountString('0')).toBe(true);
    expect(isAmountString('1000')).toBe(true);
    expect(isAmountString('00')).toBe(false);
    expect(isAmountString('-1')).toBe(false);
    expect(isAmountString(OVER_MAX)).toBe(false);
  });
});

describe('parseIdString / parseAmountString', () => {
  it('bigint로 바꾼다', () => {
    expect(parseIdString('41', 'id')).toBe(41n);
    expect(parseAmountString('0', 'amount')).toBe(0n);
  });

  it('실패는 INVALID_ID와 필드명을 담는다', () => {
    expect.assertions(3);
    try {
      parseIdString('0', 'cafe_account_id');
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const body = (error as BadRequestException).getResponse() as {
        code: string;
        message: string;
      };
      expect(body.code).toBe('INVALID_ID');
      expect(body.message).toContain('cafe_account_id');
    }
  });
});

describe('ParseIdPipe', () => {
  const pipe = new ParseIdPipe();

  it('route param을 bigint로 바꾼다', () => {
    expect(pipe.transform('41', { type: 'param', data: 'id' })).toBe(41n);
  });

  it('param 이름이 없으면 id로 보고한다', () => {
    expect.assertions(1);
    try {
      pipe.transform('abc', { type: 'param' });
    } catch (error) {
      expect(((error as BadRequestException).getResponse() as { message: string }).message).toContain(
        'id',
      );
    }
  });
});

describe('IsIdString / IsAmountString 데코레이터', () => {
  class OrderQuery {
    @IsIdString()
    cafe_account_id!: unknown;

    @IsAmountString()
    amount!: unknown;
  }

  function validate(cafeAccountId: unknown, amount: unknown): string[] {
    const query = new OrderQuery();
    query.cafe_account_id = cafeAccountId;
    query.amount = amount;
    return validateSync(query).map((error) => error.property);
  }

  it('올바른 값은 통과한다', () => {
    expect(validate('41', '0')).toEqual([]);
  });

  it('어긋난 필드만 보고한다', () => {
    expect(validate('0', '1000')).toEqual(['cafe_account_id']);
    expect(validate('41', '-1')).toEqual(['amount']);
    expect(validate(41, undefined)).toEqual(['cafe_account_id', 'amount']);
  });
});
