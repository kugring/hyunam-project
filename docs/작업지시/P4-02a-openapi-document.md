# P4-02a · OpenAPI 문서 생성 기반

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-01b 완료 |
| 브랜치 | `codex/p4-02-openapi` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

[P4-00 계획](P4-00-계획.md) §4의 P4-02를 둘로 나눈 앞부분이다. `@nestjs/swagger`를 들이고, OpenAPI 문서를 만들어 파일로 떨어뜨리고, 커밋된 파일이 코드와 어긋나지 않게 막는다. 문서 내용 규칙 검증기(`verify:openapi`)는 P4-02b다.

컨트롤러가 아직 0개라 지금 생성되는 `paths`는 비어 있다. 그것이 정상이다. 이 스텝은 **다음 22개 컨트롤러 스텝이 문서를 자동으로 키우는 배관**을 놓는다.

### 입력

- `docs/현암교회-기술스펙.md` §2 공통 API 계약
- `docs/현암교회-구현진행.md` 확정된 결정 `API 타입`
- `backend/test/app.module.spec.ts` (DB 없이 AppModule을 구성하는 기존 방식)
- `backend/src/common/config/environment.schema.ts` (test 환경 필수값 완화)

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/package.json`
- `backend/package-lock.json`
- `backend/src/common/http/openapi.ts`
- `backend/src/common/http/openapi.spec.ts`
- `backend/src/common/http/index.ts`
- `backend/src/main.ts`
- `backend/scripts/generate-openapi.ts`
- `backend/test/openapi.contract.spec.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-02a-openapi-document.md`

### 기술 기본값

1. **`@nestjs/swagger` ^7.4.2를 쓴다.** v8은 Nest 11 대상이고 현재는 Nest 10이다. 7.4.2는 `swagger-ui-dist`를 품고 있어 `swagger-ui-express`를 따로 받지 않는다.
2. **Swagger UI는 production에서 띄우지 않는다.** 라우트·DTO 전체 목록은 공격자에게 지도다. `NODE_ENV !== 'production'`일 때만 `/api/docs`에 붙인다.
3. **문서 경로에 전역 prefix를 넣지 않는다.** `ignoreGlobalPrefix: true`로 만들고 prefix는 `servers: [{ url: '/api' }]` 한 곳에만 적는다. `verify:guards`도 데코레이터 경로를 prefix 없이 대조하므로 두 검증이 같은 좌표계를 쓴다.
4. **생성은 `NODE_ENV=test`로 DB 없이 부팅한다.** `PrismaService.onModuleInit`은 test에서 `$connect`를 건너뛰고, 환경 스키마도 test에서 필수값을 완화한다. `backend/test/app.module.spec.ts`가 이미 같은 방식으로 AppModule을 구성한다.
5. **`openapi.json`을 저장소에 커밋한다.** 프론트 타입 생성이 이 파일을 읽는다. 코드와 어긋나면 프론트가 조용히 낡은 타입을 쓴다.
6. **어긋남은 Jest 테스트로 막는다.** 문서를 메모리에서 다시 만들어 커밋된 파일과 비교한다. 새 라우트를 넣고 재생성을 잊으면 게이트가 즉시 빨개진다. 별도 게이트 단계를 늘리지 않고 이미 도는 Jest에 얹는다.
7. **BIGINT property 데코레이터를 만든다.** `@ApiProperty({ type: Number })`로 잘못 선언하는 것이 P4 전체에서 가장 나오기 쉬운 실수다. `ApiIdProperty`·`ApiAmountProperty`·`ApiSignedAmountProperty` 셋으로 좁힌다.
8. **데코레이터의 옵션 계산을 순수 함수로 뺀다.** swagger 메타데이터를 리플렉션으로 들여다보는 테스트는 내부 구현에 묶인다. 옵션을 만드는 함수를 따로 두고 그것을 검사한다.
9. **환경 변수를 셸에서 넘기지 않는다.** Windows PowerShell에는 `VAR=x cmd` 문법이 없다. 생성 스크립트가 자기 안에서 `NODE_ENV`를 정한다.

### 작업 내용

- [ ] `@nestjs/swagger`를 의존성에 넣는다.
- [ ] document builder와 BIGINT property 데코레이터를 만든다.
- [ ] production을 제외하고 Swagger UI를 붙이는 `configureOpenApi`를 `main.ts`에 연결한다.
- [ ] `openapi.json` 생성 스크립트와 npm script를 만든다.
- [ ] 생성 문서와 커밋 파일이 같은지 Jest로 고정한다.
- [ ] 기술스펙 §2에 OpenAPI 산출 규약을 적는다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- 컨트롤러·DTO 선행 구현
- `verify:openapi` 검증기 (P4-02b)
- `npm audit fix` 실행
- 프론트 클라이언트 타입 생성 (P4-24)
- DB 연결, migration 적용·seed 실행
- legacy 경로 읽기·복사

### 완료 조건

```text
npm --prefix backend run openapi:generate
npm --prefix backend test -- --runInBand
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
| `backend/package.json`·`package-lock.json` | `@nestjs/swagger` ^7.4.2, `openapi:generate` script |
| `backend/src/common/http/openapi.ts` | document builder, `configureOpenApi`, BIGINT property 옵션·데코레이터 |
| `backend/src/common/http/openapi.spec.ts` | 테스트 5개 |
| `backend/src/common/http/index.ts` | 배럴 |
| `backend/src/main.ts` | production 제외 Swagger UI 연결 |
| `backend/scripts/generate-openapi.ts` | DB 없이 부팅해 `openapi.json` 기록 |
| `backend/test/openapi.contract.spec.ts` | 어긋남 차단·prefix·보안 스키마 테스트 3개 |
| `backend/openapi.json` | 생성 문서 (현재 라우트 0개) |
| `docs/현암교회-기술스펙.md` | §2에 OpenAPI 산출 규약 추가 |
| `docs/현암교회-구현계획.md` | P4-02a 결과 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 |
| `docs/작업지시/P4-02a-openapi-document.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend run openapi:generate  → 라우트 0개 생성 완료
npm --prefix backend test -- --runInBand   → 90 suites / 970 tests 통과
npm run gate (저장소 루트)                   → exit 0
  verify:docs        75개 파일, 상대 링크 127개 통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:guards:docs Guard 10개, 명시 라우트 25개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       90 suites / 970 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                            → 통과
DB 연결·migration 적용·seed 실행              → 0건
```

어긋남 차단이 실제로 동작하는지 확인하려고 `openapi.json`의 `info.version`을 손대고 테스트를 돌려 실패를 확인한 뒤 되돌렸다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **BIGINT 데코레이터를 검사가 아니라 구조로 막았다.** 처음에는 `{ type: String, pattern, ...options }` 순서로 써서 호출자가 `type: Number`로 덮어쓸 수 있었다. 그 구멍을 테스트로 문서화하려다 방향이 틀렸다고 판단했다. `type`·`pattern`을 spread 뒤로 옮기니 호출자가 설명·예시·nullable만 얹을 수 있고 BIGINT 계약은 깨지지 않는다. [구현계획 §5](../현암교회-구현계획.md)의 "검사로 막기 어려우면 구조로 막는다"를 그대로 적용했다.
- **어긋남 차단을 게이트 단계가 아니라 Jest에 얹었다.** 별도 `verify:openapi:fresh` 단계를 늘리면 게이트가 길어지고, 문서를 만들려면 어차피 Nest를 부팅해야 한다. 이미 `test/app.module.spec.ts`가 DB 없이 AppModule을 구성하고 있어 같은 방식을 쓰면 비용이 추가되지 않는다.
- **전역 prefix를 경로에서 뺐다.** `ignoreGlobalPrefix: true`로 문서 경로를 기술스펙 표와 같은 좌표계에 두었다. `verify:guards`도 데코레이터 경로를 prefix 없이 대조하므로, 두 검증이 같은 문자열을 본다. prefix는 `servers` 한 줄에만 있다.
- **Swagger UI를 production에서 뺐다.** 라우트·DTO 전체 목록은 공격자에게 지도다. 문서 생성 자체는 환경과 무관하고 UI 마운트만 막는다.
- **환경 변수를 셸에서 넘기지 않았다.** Windows PowerShell에는 `VAR=x cmd` 문법이 없어 npm script에 `NODE_ENV=test`를 적으면 이 환경에서 깨진다. 스크립트가 자기 안에서 정하게 했다.
- **생성 스크립트에서 동적 import를 썼다.** `NODE_ENV` 설정이 module import보다 먼저 일어나도록 보장한다. 지금은 ConfigModule 검증이 module 인스턴스화 시점이라 정적 import여도 동작하지만, 그 순서에 기대고 싶지 않았다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| `scripts/generate-openapi.ts`가 `tsconfig.json`의 `include` 밖이라 `nest build`가 타입 검사하지 않는다. 스크립트가 깨져도 게이트가 잡지 못한다 | P4-02b |
| 문서 내용 규칙(BIGINT property가 number로 선언되지 않았는가, 응답 envelope 선언) 검증 | P4-02b |
| 컨트롤러가 붙기 시작하면 `openapi.json` diff가 매 스텝 커밋에 섞인다. 크기가 커지면 별도 커밋으로 분리할지 재평가 | P4-09 무렵 |

### 판정

- 완료
