import {
  ID_SCHEMA_PATTERN,
  SIGNED_AMOUNT_SCHEMA_PATTERN,
  amountPropertyOptions,
  idPropertyOptions,
  signedAmountPropertyOptions,
} from './openapi';

describe('BIGINT property 옵션', () => {
  it('식별자는 문자열 + 숫자 pattern이다', () => {
    expect(idPropertyOptions()).toEqual({
      type: String,
      pattern: ID_SCHEMA_PATTERN,
      example: '41',
    });
  });

  it('금액도 같은 pattern을 쓰고 예시만 다르다', () => {
    expect(amountPropertyOptions()).toMatchObject({
      type: String,
      pattern: ID_SCHEMA_PATTERN,
      example: '3500',
    });
  });

  it('회계 표시값만 부호를 허용한다', () => {
    expect(signedAmountPropertyOptions()).toMatchObject({
      pattern: SIGNED_AMOUNT_SCHEMA_PATTERN,
      example: '-3500',
    });
  });

  it('호출자가 설명·예시·nullable을 덧붙일 수 있다', () => {
    expect(
      idPropertyOptions({ description: '카페 계정 ID', example: '7', nullable: true }),
    ).toEqual({
      type: String,
      pattern: ID_SCHEMA_PATTERN,
      description: '카페 계정 ID',
      example: '7',
      nullable: true,
    });
  });

  it('호출자가 type·pattern을 덮어쓸 수 없다', () => {
    expect(idPropertyOptions({ type: Number, pattern: '^.*$' })).toMatchObject({
      type: String,
      pattern: ID_SCHEMA_PATTERN,
    });
  });
});
