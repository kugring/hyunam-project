import { HttpStatus } from '@nestjs/common';

import { DomainErrorRegistry } from './domain-error.registry';

class SampleError extends Error {}
class SampleConflictError extends SampleError {}
class SampleConcurrencyError extends SampleConflictError {}

abstract class CodedError extends Error {
  abstract readonly code: string;
}
class CodedNotFoundError extends CodedError {
  readonly code = 'SAMPLE_NOT_FOUND';
}

describe('DomainErrorRegistry', () => {
  let registry: DomainErrorRegistry;

  beforeEach(() => {
    registry = new DomainErrorRegistry();
  });

  it('등록된 오류를 상태·코드·메시지로 옮긴다', () => {
    registry.register([
      { error: SampleError, status: HttpStatus.BAD_REQUEST, code: 'SAMPLE_INPUT_INVALID' },
    ]);

    expect(registry.resolve(new SampleError('제목은 1~200자여야 합니다.'))).toEqual({
      status: HttpStatus.BAD_REQUEST,
      code: 'SAMPLE_INPUT_INVALID',
      message: '제목은 1~200자여야 합니다.',
    });
  });

  it('상위 클래스만 등록해도 하위 클래스가 상속받는다', () => {
    registry.register([{ error: SampleError, status: HttpStatus.BAD_REQUEST, code: 'SAMPLE' }]);

    expect(registry.resolve(new SampleConcurrencyError('충돌'))?.code).toBe('SAMPLE');
  });

  it('가장 구체적인 등록이 이긴다', () => {
    registry.register([
      { error: SampleError, status: HttpStatus.BAD_REQUEST, code: 'SAMPLE' },
      { error: SampleConflictError, status: HttpStatus.CONFLICT, code: 'SAMPLE_CONFLICT' },
    ]);

    expect(registry.resolve(new SampleConcurrencyError('충돌'))).toEqual({
      status: HttpStatus.CONFLICT,
      code: 'SAMPLE_CONFLICT',
      message: '충돌',
    });
    expect(registry.resolve(new SampleError('입력'))?.code).toBe('SAMPLE');
  });

  it('오류 인스턴스의 code가 규칙 code보다 우선한다', () => {
    registry.register([
      { error: CodedNotFoundError, status: HttpStatus.NOT_FOUND, code: 'RULE_CODE' },
    ]);

    expect(registry.resolve(new CodedNotFoundError('없습니다.'))?.code).toBe('SAMPLE_NOT_FOUND');
  });

  it('규칙 message는 도메인 message를 덮는다', () => {
    registry.register([
      {
        error: SampleError,
        status: HttpStatus.FORBIDDEN,
        code: 'SAMPLE_FORBIDDEN',
        message: '권한이 없습니다.',
      },
    ]);

    expect(registry.resolve(new SampleError('user 41 lacks ORG_MANAGE on team 7'))?.message).toBe(
      '권한이 없습니다.',
    );
  });

  it('등록되지 않은 오류와 Error가 아닌 값은 null이다', () => {
    registry.register([{ error: SampleError, status: HttpStatus.BAD_REQUEST, code: 'SAMPLE' }]);

    expect(registry.resolve(new TypeError('내부'))).toBeNull();
    expect(registry.resolve('문자열')).toBeNull();
    expect(registry.resolve(null)).toBeNull();
    expect(registry.resolve({ code: 'FAKE' })).toBeNull();
  });

  it('code를 알 수 없으면 null로 두어 500이 되게 한다', () => {
    const registered = registry as unknown as {
      register(rules: readonly { error: unknown; status: number }[]): void;
    };
    registered.register([{ error: SampleError, status: HttpStatus.BAD_REQUEST }]);

    expect(registry.resolve(new SampleError('입력'))).toBeNull();
  });

  it('같은 클래스를 두 번 등록하면 즉시 실패한다', () => {
    registry.register([{ error: SampleError, status: HttpStatus.BAD_REQUEST, code: 'SAMPLE' }]);

    expect(() =>
      registry.register([{ error: SampleError, status: HttpStatus.CONFLICT, code: 'OTHER' }]),
    ).toThrow('이미 등록된 도메인 오류입니다: SampleError');
  });

  it('Error 자체를 등록하지 않으면 표준 오류는 새지 않는다', () => {
    registry.register([{ error: SampleError, status: HttpStatus.BAD_REQUEST, code: 'SAMPLE' }]);

    expect(registry.resolve(new Error('database credential'))).toBeNull();
  });
});
