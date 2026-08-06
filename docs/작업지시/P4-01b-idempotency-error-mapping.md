# P4-01b · 멱등 키·도메인 오류 HTTP 매핑

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-01a 완료 |
| 브랜치 | `codex/p4-01b-idempotency-error-mapping` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

[P4-00 계획](P4-00-계획.md) §4 P4-01의 나머지 두 조각이다.

1. **`Idempotency-Key` 헤더 계약** — 금액이 움직이는 command가 모두 요구한다.
2. **도메인 오류 → HTTP 매핑 기반** — 컨트롤러가 `try/catch`로 상태 코드를 직접 고르지 않게 만든다.

도메인별 실제 규칙 등록은 각 컨트롤러 스텝이 한다. 이 스텝은 기구만 만든다.

### 입력

- `docs/현암교회-기술스펙.md` §2 공통 API 계약
- `backend/src/common/http/api-exception.filter.ts`
- `backend/src/jraum/orders/point-order.service.ts` (멱등 키 길이 계약)
- `backend/src/worship/shared/worship.errors.ts`·`backend/src/jraum/orders/order.errors.ts` (두 가지 오류 관례)

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/common/http/idempotency-key.ts`
- `backend/src/common/http/idempotency-key.spec.ts`
- `backend/src/common/http/domain-error.registry.ts`
- `backend/src/common/http/domain-error.registry.spec.ts`
- `backend/src/common/http/http-contract.module.ts`
- `backend/src/common/http/api-exception.filter.ts`
- `backend/src/common/http/api-exception.filter.spec.ts`
- `backend/src/common/http/http-app.setup.ts`
- `backend/src/common/http/index.ts`
- `backend/src/app.module.ts`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-01b-idempotency-error-mapping.md`

### 기술 기본값

1. **멱등 키는 trim 후 1~120자다.** `point-order`·`order-lifecycle`·`ledger-posting`이 이미 같은 상한을 쓴다. HTTP 경계가 서비스보다 느슨하면 검증이 두 겹이 되는 의미가 없다.
2. **문자 집합은 공백 없는 출력 가능 ASCII(`\x21`~`\x7E`)로 좁힌다.** 서비스는 임의 문자열을 받지만 이 값은 DB 유일 키가 되고 로그에 남는다. 개행·제어문자·유니코드 정규화 차이가 들어가면 같은 요청이 다른 키가 된다. UUID·ULID·base64는 모두 통과한다.
3. **헤더가 배열이면 거부한다.** 같은 헤더가 두 번 오면 어느 쪽이 의도인지 알 수 없다.
4. **오류 매핑은 등록제다.** `common/http`가 도메인 오류를 import하면 공통 계층이 도메인에 의존한다. 대신 registry를 두고 각 도메인 모듈이 자기 규칙을 등록한다.
5. **가장 구체적인 등록 클래스를 고른다.** `OrderConcurrencyError extends OrderConflictError extends OrderError`처럼 상속이 있으므로 prototype chain을 올라가며 먼저 만나는 등록을 쓴다. 상위 클래스만 등록해도 하위가 상속받는다.
6. **`code`는 오류 인스턴스가 우선이다.** worship·church 계열은 이미 `readonly code`를 갖는다. 그것을 쓰고, 없는 jraum 4개 파일은 규칙이 `code`를 준다. 타입 union으로 **`code` 없는 클래스는 규칙에 `code`를 반드시 적게** 강제한다.
7. **등록되지 않은 오류는 500이다.** fail-closed다. 매핑을 잊으면 내부 메시지가 새는 대신 조용히 500이 된다.
8. **registry는 `@Global()` 모듈의 provider다.** `configureHttpApp`가 `app.get`으로 꺼내 필터에 넘긴다. 필터는 요청 시점에 registry를 읽으므로 도메인 등록이 `onModuleInit`에서 일어나도 늦지 않다.
9. **500 응답 본문은 지금 규칙을 유지한다.** 코드 `INTERNAL_SERVER_ERROR`, 고정 메시지, 빈 `details`.

### 작업 내용

- [ ] `Idempotency-Key` 파싱·검증과 param 데코레이터를 만든다.
- [ ] `DomainErrorRegistry`와 규칙 타입, prototype chain 해석을 만든다.
- [ ] `ApiExceptionFilter`가 registry를 참고하도록 하고 기존 동작을 유지한다.
- [ ] `HttpContractModule`을 `AppModule`에 등록하고 `configureHttpApp`를 연결한다.
- [ ] 경계(배열 헤더, 공백만, 121자, 제어문자, 미등록 오류, 상속 해석, `code` 우선순위)를 테스트한다.
- [ ] 기술스펙 §2에 멱등 키 형식을 적는다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- 도메인별 오류 규칙 등록 (각 컨트롤러 스텝)
- 컨트롤러·DTO·Guard 선행 구현
- `@nestjs/swagger` 도입 (P4-02)
- 도메인 오류 클래스 수정
- DB 연결, migration 적용·seed 실행
- legacy 경로 읽기·복사

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/common/http
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/common/http/idempotency-key.ts` | 헤더 상수·형식, `parseIdempotencyKey`, `@IdempotencyKey()` 데코레이터 |
| `backend/src/common/http/idempotency-key.spec.ts` | 테스트 8개 |
| `backend/src/common/http/domain-error.registry.ts` | `DomainErrorRule` union, `DomainErrorRegistry` 등록·해석 |
| `backend/src/common/http/domain-error.registry.spec.ts` | 테스트 9개 |
| `backend/src/common/http/http-contract.module.ts` | `@Global()` registry provider |
| `backend/src/common/http/api-exception.filter.ts` | registry 참조, 해석 분리 |
| `backend/src/common/http/api-exception.filter.spec.ts` | 도메인 오류 경로 테스트 2개 추가 |
| `backend/src/common/http/http-app.setup.ts` | `app.get(DomainErrorRegistry)`를 필터에 전달 |
| `backend/src/common/http/index.ts` | 배럴 |
| `backend/src/app.module.ts` | `HttpContractModule` 등록 |
| `docs/현암교회-기술스펙.md` | §2에 멱등 키 형식·오류 등록 규약 추가 |
| `docs/현암교회-구현계획.md` | P4-01b 결과 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 |
| `docs/작업지시/P4-01b-idempotency-error-mapping.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand src/common/http  → 8 suites / 51 tests 통과
npm run gate (저장소 루트)                                  → exit 0
  verify:docs        74개 파일, 상대 링크 126개 통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:guards:docs Guard 10개, 명시 라우트 25개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       88 suites / 962 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                           → 통과
DB 연결·migration 적용·seed 실행                             → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **오류 매핑의 의존 방향을 뒤집었다.** `common/http`가 `jraum`·`worship`의 오류 클래스를 import하면 공통 계층이 도메인을 알게 된다. 도메인이 이미 `common`을 import하고 있어 순환이 생긴다. registry에 각 도메인이 자기 규칙을 등록하는 방향으로 바꾸니 공통 계층은 도메인 이름을 하나도 모른다.
- **`code` 누락을 타입으로 막았다.** worship·church 계열 오류는 `readonly code`를 갖지만 jraum 4개 파일(catalog·charges·ledger·orders, 29개 클래스)은 갖지 않는다. 규칙 타입을 union으로 만들어 `code` 없는 클래스에는 규칙 쪽 `code`를 컴파일 시점에 요구하게 했다. 런타임 검사로 미루면 등록을 잊은 도메인이 조용히 500이 된다.
- **prototype chain에서 가장 구체적인 등록을 고른다.** `OrderConcurrencyError extends OrderConflictError extends OrderError`처럼 세 단계 상속이 있다. 상위만 등록해도 하위가 상속받고, 하위를 따로 등록하면 그것이 이긴다. 도메인마다 기본 규칙 하나에 예외만 얹을 수 있다.
- **미등록 오류를 500으로 두었다.** 등록을 잊었을 때 400으로 내보내면 도메인 내부 메시지가 그대로 밖으로 나간다. fail-closed가 맞다. 대신 registry가 `code` 없는 등록을 경고 로그로 남겨 개발 중에 드러나게 했다.
- **5xx HttpException의 기존 동작을 유지했다.** 필터를 리팩터링하면서 `ServiceUnavailableException` 같은 5xx가 500으로 뭉개지지 않게 상태 코드는 그대로 두고 message·details만 감춘다. 기존 두 테스트가 그것을 고정하고 있었다.
- **멱등 키 문자 집합을 서비스보다 좁혔다.** 서비스는 trim 후 1~120자 아무 문자나 받지만, 이 값은 DB 유일 키가 되고 로그에 남는다. 개행이나 유니코드 정규화 차이가 들어가면 같은 요청이 다른 키가 된다. UUID·ULID·base64는 모두 통과하므로 실사용에 걸리지 않는다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 도메인별 오류 규칙 등록 (jraum 4개·church 3개·identity 3개·worship 2개 파일) | 각 컨트롤러 스텝 |
| 등록된 규칙과 실제 오류 클래스 목록을 대조하는 검증기. 지금은 등록을 잊으면 500으로만 드러난다 | P4-24 |

### 판정

- 완료
