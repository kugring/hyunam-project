# P2-02 · API 응답·오류·validation·BIGINT 공통 계약

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P2-01 완료 (`65a85fc`) |
| 브랜치 | `codex/p2-02-api-contract` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

기술스펙 §2의 성공·오류 envelope, request ID, DTO validation, BIGINT 10진 문자열 직렬화를 Nest 공통 HTTP 계층으로 구현하고 bootstrap에 적용한다. 도메인 Controller·Guard·OpenAPI는 후속 스텝으로 남긴다.

### 입력

- `docs/현암교회-기술스펙.md` §2 공통 API 계약, §13 환경 변수
- `docs/현암교회-아키텍처결정.md` §1.13 BIGINT 경계
- P2-01 `AppConfigModule`과 `AppEnvironment`

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/main.ts`
- `backend/src/common/http/api-contract.ts`
- `backend/src/common/http/bigint.serializer.ts`
- `backend/src/common/http/bigint.serializer.spec.ts`
- `backend/src/common/http/request-id.middleware.ts`
- `backend/src/common/http/request-id.middleware.spec.ts`
- `backend/src/common/http/api-response.interceptor.ts`
- `backend/src/common/http/api-response.interceptor.spec.ts`
- `backend/src/common/http/api-exception.filter.ts`
- `backend/src/common/http/api-exception.filter.spec.ts`
- `backend/src/common/http/http-app.setup.ts`
- `backend/src/common/http/index.ts`
- `docs/작업지시/P2-02-api-공통계약.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. 성공은 `{ data, meta: { request_id } }`, 오류는 `{ error: { code, message, details }, meta: { request_id } }`로 고정한다.
2. 안전한 `X-Request-Id`는 보존하고 없거나 형식이 나쁘면 `req_<uuid>`를 생성한다. 응답 header에도 같은 값을 둔다.
3. BIGINT는 중첩 object·array 전체에서 10진 문자열로 바꾼다. Date와 Buffer 같은 비-plain object는 훼손하지 않는다.
4. HttpException의 명시적 `code/message/details`는 보존한다. 그 외 상태는 표준 code로 매핑하고 500 내부 메시지는 노출하지 않는다.
5. ValidationPipe는 transform·whitelist·forbidNonWhitelisted를 사용하고 `VALIDATION_FAILED` 오류로 통일한다.
6. CORS origin은 P2-01 `CORS_ORIGINS` comma 목록을 trim·중복 제거해 적용하고 credential을 허용한다.
7. 전역 prefix는 `api`, port는 검증된 ConfigService 값을 사용한다.
8. Socket.IO 직렬화·OpenAPI schema는 후속 계약 스텝에서 같은 serializer 규칙을 재사용한다.

### 작업 내용

- [x] API envelope 타입과 request context 타입을 작성한다.
- [x] 재귀 BIGINT serializer와 불변성 테스트를 작성한다.
- [x] request ID middleware와 입력 검증 테스트를 작성한다.
- [x] 성공 interceptor와 오류 filter, 단위 테스트를 작성한다.
- [x] ValidationPipe·CORS·전역 filter/interceptor를 HTTP setup 함수에 구성한다.
- [x] main bootstrap이 검증된 config와 setup 함수를 사용하게 한다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- 실제 Controller·Guard·도메인 API 선행
- 500 error stack·내부 message·credential 응답 노출
- BigInt를 Number로 변환
- client request ID를 검증 없이 신뢰

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand common/http
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed 변경 0건
DB 연결 명령 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/main.ts`
- `backend/src/common/http/`의 API 계약·serializer·middleware·interceptor·filter·setup 11개 파일
- `docs/작업지시/P2-02-api-공통계약.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p2-02-api-contract`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand common/http
통과: 4 suites, 8 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 32개·상대 링크 46개
- backend 전체 8 suites·47 tests, schema·migration·lint·build 통과
- frontend tokens·a11y·build 통과

git diff --check
통과
```

DB·migration·seed·generate 명령은 실행하지 않았다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- 안전한 gateway request ID만 보존하고 나머지는 서버 UUID로 교체했다.
- BigInt는 Number를 거치지 않고 모든 plain object·array에서 10진 문자열로 바꾼다.
- 500 오류는 내부 message/details를 항상 숨기고, 명시적 HttpException domain 계약만 보존한다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- class-validator 오류의 `target`·`value`가 민감 입력을 반사하지 않도록 ValidationPipe에서 제거했다.

#### DEFER

- OpenAPI BIGINT string schema와 Socket.IO payload 직렬화는 후속 계약 스텝에서 구현한다.
- Idempotency-Key 실제 guard/interceptor는 금액 command 구현 스텝에서 연결한다.

### 판정

- 완료
