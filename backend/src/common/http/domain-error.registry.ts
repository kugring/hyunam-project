import { HttpStatus, Injectable, Logger } from '@nestjs/common';

export type DomainErrorConstructor<T extends Error = Error> = abstract new (...args: never[]) => T;

/** worship·church·identity 계열은 `readonly code`를 갖고, jraum 4개 파일은 갖지 않는다. */
export type ErrorWithCode = Error & { readonly code: string };

interface DomainErrorRuleBase {
  status: HttpStatus;
  /** 도메인 message가 내부 사정을 드러낼 때만 쓴다. 기본은 오류 자신의 message다. */
  message?: string;
}

/**
 * `code`를 갖지 않는 오류 클래스는 규칙에 `code`를 반드시 적어야 한다.
 * union의 두 번째 갈래가 그것을 컴파일 시점에 강제한다.
 */
export type DomainErrorRule =
  | (DomainErrorRuleBase & { error: DomainErrorConstructor<ErrorWithCode>; code?: string })
  | (DomainErrorRuleBase & { error: DomainErrorConstructor; code: string });

export interface ResolvedDomainError {
  status: HttpStatus;
  code: string;
  message: string;
}

interface StoredRule {
  status: HttpStatus;
  code?: string;
  message?: string;
}

/**
 * 도메인 오류를 HTTP 상태·코드로 옮긴다.
 * `common/http`가 도메인을 import하면 공통 계층이 도메인에 의존하므로,
 * 각 도메인 모듈이 자기 규칙을 등록하는 방향으로 뒤집었다.
 */
@Injectable()
export class DomainErrorRegistry {
  private readonly logger = new Logger(DomainErrorRegistry.name);
  private readonly rules = new Map<DomainErrorConstructor, StoredRule>();

  register(rules: readonly DomainErrorRule[]): void {
    for (const rule of rules) {
      if (this.rules.has(rule.error)) {
        throw new Error(`이미 등록된 도메인 오류입니다: ${rule.error.name}`);
      }
      this.rules.set(rule.error, {
        status: rule.status,
        code: rule.code,
        message: rule.message,
      });
    }
  }

  /**
   * prototype chain을 올라가며 먼저 만나는 등록을 쓴다.
   * 상위 클래스만 등록해도 하위 클래스가 상속받고, 하위를 따로 등록하면 그것이 이긴다.
   * 등록되지 않은 오류는 `null`이며 호출자가 500으로 덮는다.
   */
  resolve(error: unknown): ResolvedDomainError | null {
    if (!(error instanceof Error)) return null;

    for (
      let prototype: object | null = Object.getPrototypeOf(error) as object | null;
      prototype !== null;
      prototype = Object.getPrototypeOf(prototype) as object | null
    ) {
      const constructor = (prototype as { constructor?: unknown }).constructor;
      const rule = this.rules.get(constructor as DomainErrorConstructor);
      if (rule === undefined) continue;

      const instanceCode = (error as { code?: unknown }).code;
      const code =
        typeof instanceCode === 'string' && instanceCode.length > 0 ? instanceCode : rule.code;

      if (code === undefined) {
        this.logger.warn(
          `code 없이 등록된 도메인 오류입니다: ${(constructor as DomainErrorConstructor).name}`,
        );
        return null;
      }

      return { status: rule.status, code, message: rule.message ?? error.message };
    }

    return null;
  }
}
