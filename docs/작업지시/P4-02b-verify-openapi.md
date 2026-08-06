# P4-02b · OpenAPI 문서 내용 검증기

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-02a 완료 |
| 브랜치 | `codex/p4-02b-verify-openapi` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

P4-02a는 문서를 **만들고 어긋나지 않게** 했다. 이 스텝은 문서 **내용이 기술스펙 §2를 지키는지** 본다.

BIGINT를 `type: integer`로 선언하는 것이 P4에서 가장 나오기 쉬운 실수다. 데코레이터를 안 쓰고 `@ApiProperty()`만 붙이면 TypeScript `string` 타입이라도 pattern이 없고, `bigint`를 그대로 노출하면 number가 된다. 22개 컨트롤러 스텝 내내 이것을 사람이 기억하게 두지 않는다.

P4-02a의 DEFER 두 건(생성 스크립트 타입 검사, 문서 내용 규칙)을 함께 닫는다.

### 입력

- `docs/현암교회-기술스펙.md` §2 공통 API 계약
- `backend/openapi.json`
- `backend/prisma/schema.prisma` (BIGINT 필드 목록의 출처)
- `backend/scripts/verify-migration.mjs`·`verify-migration.test.mjs` (기존 검증기 형태)

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/scripts/verify-openapi.mjs`
- `backend/scripts/verify-openapi.test.mjs`
- `backend/tsconfig.json`
- `backend/tsconfig.build.json`
- `backend/tsconfig.scripts.json`
- `backend/package.json`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-02b-verify-openapi.md`

### 기술 기본값

1. **BIGINT 이름 목록을 `schema.prisma`에서 뽑는다.** 손으로 적으면 스키마가 바뀔 때 드리프트한다. `BigInt` 선언 필드 이름을 모아 쓰고, 여기에 `id`와 `_id` 접미사 규칙을 더한다.
2. **문서 전체를 깊이 순회한다.** property는 `components.schemas` 밖에도 있다. inline body schema, `items`, `allOf`, `additionalProperties` 어디든 나온다. `properties` map과 `parameters` 배열을 만나면 검사한다.
3. **허용 pattern은 두 개뿐이다.** `^[0-9]+$`와 `^-?[0-9]+$`. 기술스펙 §2가 정한 값이며 검증기가 문자열로 고정한다.
4. **`nullable`과 배열을 허용한다.** `type: string` + `nullable: true`도 통과하고, `type: array`의 `items`가 규약을 지키면 통과한다.
5. **전역 prefix와 보안 스키마도 함께 본다.** P4-02a가 Jest로 고정한 것과 겹치지만, 검증기는 커밋된 파일만 보고 판정하므로 부팅 없이도 계약이 지켜지는지 알 수 있다.
6. **생성 스크립트 타입 검사를 위해 `tsconfig.scripts.json`을 둔다.** 루트 `tsconfig.json`의 `include`를 넓히면 `nest build` 산출물에 스크립트가 섞인다. 전용 config로 `--noEmit` 검사만 한다.
7. **라우트 0개도 통과다.** 지금은 검사할 property가 없다. 검증기는 컨트롤러가 붙을 때 값을 낸다.

### 작업 내용

- [ ] `schema.prisma`에서 BIGINT 필드 이름을 뽑는 parser를 만든다.
- [ ] OpenAPI 문서를 깊이 순회하며 BIGINT property 선언을 검사한다.
- [ ] servers·경로 prefix·보안 스키마를 검사한다.
- [ ] fixture 문서로 위반 사례를 테스트한다.
- [ ] `tsconfig.scripts.json`과 `typecheck:scripts`를 만들고 `verify`에 연결한다.
- [ ] `verify:openapi`를 `verify`에, 검증기 테스트를 `test:contracts`에 연결한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- 컨트롤러·DTO 선행 구현
- `openapi.json` 내용 수정 (생성물이다)
- 프론트 클라이언트 타입 생성 (P4-24)
- DB 연결, migration 적용·seed 실행
- legacy 경로 읽기·복사

### 완료 조건

```text
npm --prefix backend run verify:openapi
npm --prefix backend run typecheck:scripts
npm --prefix backend run test:contracts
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
| `backend/scripts/verify-openapi.mjs` | BIGINT 이름 parser, 문서 깊이 순회, servers·prefix·보안 스키마 검사 |
| `backend/scripts/verify-openapi.test.mjs` | 테스트 11개 |
| `backend/tsconfig.scripts.json` | 스크립트 전용 `--noEmit` 타입 검사 config |
| `backend/package.json` | `verify:openapi`·`typecheck:scripts`를 `verify`에, 검증기 테스트를 `test:contracts`에 연결 |
| `docs/현암교회-기술스펙.md` | §2에 `verify:openapi` 규약 추가 |
| `docs/현암교회-구현계획.md` | P4-02b 결과 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 |
| `docs/작업지시/P4-02b-verify-openapi.md` | 지시서와 이 보고 |

`backend/tsconfig.json`·`tsconfig.build.json`은 결국 고치지 않았다. 아래 참조.

### 게이트

```text
npm --prefix backend run verify:openapi     → 라우트 0개, schema 0개, BIGINT 이름 76개 통과
npm --prefix backend run typecheck:scripts  → 통과
npm --prefix backend run test:contracts     → 26 tests 통과
npm run gate (저장소 루트)                    → exit 0
  verify:docs        76개 파일, 상대 링크 128개 통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:guards:docs Guard 10개, 명시 라우트 25개 통과
  verify:migration   통과
  verify:forbidden   통과
  verify:openapi     통과
  typecheck:scripts  통과
  backend jest       90 suites / 970 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                             → 통과
DB 연결·migration 적용·seed 실행               → 0건
```

검증기가 실제로 잡는지 확인하려고 `scripts/generate-openapi.ts`에 타입 오류를 넣어 `typecheck:scripts`가 `TS2322`로 실패하는 것을 보고 되돌렸다.

### 지시서와 달라진 점

- 산출물의 `backend/tsconfig.json`·`tsconfig.build.json`은 고치지 않았다. 전용 `tsconfig.scripts.json`이 `extends`로 baseUrl·paths를 물려받으므로 루트 config를 넓힐 필요가 없었다. 넓혔다면 `nest build` 산출물에 스크립트가 섞였을 것이다.

### 판단이 필요했던 지점

- **BIGINT 이름 목록을 스키마에서 뽑았다.** 처음에는 `amount`·`balance`·`total_amount` 같은 이름을 검증기에 적으려 했다. 그러면 스키마가 바뀔 때 조용히 드리프트한다. `schema.prisma`의 `BigInt` 선언에서 76개를 뽑으니 목록이 저절로 따라온다. `quantity`·`sort_order` 같은 `Int` 필드가 섞이지 않는 것도 테스트로 고정했다.
- **`components.schemas`만 보지 않았다.** Nest는 inline body schema를 만들기도 하고 property는 `items`·`allOf`·`additionalProperties` 안에도 들어간다. 문서 전체를 깊이 순회하고 `properties` map과 `parameters` 배열을 만날 때마다 검사한다. route parameter의 `:id`가 `type: integer`로 나오는 것이 실제로 흔한 실수라 그것도 대상으로 넣었다.
- **`$ref`를 통과시켰다.** 가리키는 schema가 `components.schemas` 순회에서 따로 검사된다. 여기서 또 보면 같은 위반이 두 번 보고된다.
- **루트 tsconfig을 넓히지 않았다.** `include`에 `scripts`를 넣으면 `nest build`가 스크립트를 `dist`에 컴파일해 넣는다. `extends`로 옵션만 물려받는 전용 config가 산출물을 오염시키지 않는다.
- **`verify:openapi`가 파일만 본다.** 부팅이 필요한 어긋남 차단은 P4-02a가 Jest로 하고, 내용 규칙은 커밋된 파일만으로 판정한다. 둘을 나누니 검증기가 빠르고 Nest에 묶이지 않는다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 목록 응답이 `items`+`page_info` 계약을 지키는지 검사. 지금은 목록 응답 DTO가 없어 규칙을 세울 대상이 없다 | 첫 목록 API가 붙는 P4-05 |
| `oneOf`·`allOf`로 표현된 nullable BIGINT는 현재 위반으로 잡힌다. Nest가 그런 형태를 만들면 규칙을 넓힌다 | 실제로 나오면 |

### 판정

- 완료
