import { Global, Module } from '@nestjs/common';

import { DomainErrorRegistry } from './domain-error.registry';

/**
 * 도메인 모듈이 어디서든 자기 오류 규칙을 등록할 수 있도록 전역으로 둔다.
 * `configureHttpApp`가 `app.get`으로 꺼내 `ApiExceptionFilter`에 넘긴다.
 */
@Global()
@Module({
  providers: [DomainErrorRegistry],
  exports: [DomainErrorRegistry],
})
export class HttpContractModule {}
