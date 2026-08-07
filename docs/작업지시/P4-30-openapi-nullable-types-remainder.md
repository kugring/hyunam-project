# P4-30 · OpenAPI nullable 타입 잔여 필드 정리

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-29 완료 |
| 브랜치 | (커밋 없음 · 작업 트리) |
| 상태 | 자체 검토 완료 (원장 반영·커밋은 부모/사용자) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

P4-29에서 Worship catalog(15개)만 고친 뒤 남은 `@ApiProperty({ nullable: true })` / `@ApiPropertyOptional({ nullable: true })` 의 `type` 누락을 전부 해소한다.  
Nest Swagger가 빈 `type: "object"` 로 방출하는 필드를 실제 TS 타입에 맞게 `String`/`Number`/`Boolean`/`[String]` 등으로 문서화한다.

**런타임 동작·응답 JSON·validation은 바꾸지 않는다.** OpenAPI 문서화 메타데이터만 수정한다.

### 재조사 결과 (openapi.json 전수 대조)

nullable 이면서 빈 `type: "object"`(properties / additionalProperties / $ref / allOf·oneOf·anyOf 없음) 필드:

| 구분 | 개수 |
|---|---|
| **잔여 위반 후보(스캐너)** | **88** |
| 그중 진짜 객체(수정 제외) | 4 |
| **이번 스텝 수정 대상** | **84** (전부 `string \| null` → `type: String`) |

P4-29가 말한 잔여 88과 **일치**한다 (catalog 15 수정 후 103−15=88).

#### 진짜 객체로 제외 (건드리지 않음)

| 스키마.필드 | DTO TS 타입 | 근거 |
|---|---|---|
| `OrderAdjustmentDto.metadata` | `unknown` · 이미 `type: Object` | 의도적 JSON object |
| `LedgerTransactionDetailDto.metadata` | `unknown` | 의도적 JSON object |
| `PracticeAnnotationDto.path` | `Record<string, unknown> \| null` · 이미 `type: Object` | 주석 path JSON |
| `PatchPracticeAnnotationBodyDto.path` | `Record<string, unknown>` · 이미 `type: Object` | 주석 path JSON |

이 4개는 수정 후에도 빈 `type: "object"` nullable로 남으며, `schema.d.ts` 의 `Record<string, never> \| null` 도 동일 이유로 4건 남는다(P4-29 규칙 6 · DEFER).

#### Number / Boolean / [String]

재조사 대상 84개 중 **해당 없음**. (`duration_seconds` 등 `number \| null` 은 이미 `type: Number`.)  
`PracticeAnnotationDto.x` / `y` 는 TS가 `string \| null`(좌표 문자열)이므로 `type: String`.

부수: `PatchPracticeAnnotationBodyDto.x` / `y` 는 TS `number` 이라 `type: Number` 를 명시했다(원래 위반 목록에는 없었으나, 일괄 수정 중 잘못 `String`이 붙을 뻔해 올바른 `Number`로 고정).

### 입력

- `docs/작업지시/P4-29-openapi-nullable-string-types.md`
- `backend/openapi.json` (현행 · 잔여 위반 확인)
- `frontend/src/lib/api/schema.d.ts` (현행 · 깨진 타입 확인)
- `backend/src/worship/catalog/dto/songs.dto.ts` (모범 사례)
- 아래 산출물 DTO 파일들

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P4-30-openapi-nullable-types-remainder.md`
- `backend/src/church/teams/dto/departments.dto.ts`
- `backend/src/church/teams/dto/others.dto.ts`
- `backend/src/identity/permission-grants/dto/permission-grants.dto.ts`
- `backend/src/jraum/catalog/dto/catalog.dto.ts`
- `backend/src/jraum/catalog/dto/promotions.dto.ts`
- `backend/src/jraum/charges/dto/charges.dto.ts`
- `backend/src/jraum/orders/dto/orders.dto.ts`
- `backend/src/jraum/ledger/dto/ledger.dto.ts`
- `backend/src/worship/organizations/dto/praises.dto.ts`
- `backend/src/worship/organizations/dto/choirs.dto.ts`
- `backend/src/worship/setlists/dto/praise-setlists.dto.ts`
- `backend/src/worship/setlists/dto/choir-setlists.dto.ts`
- `backend/src/worship/lineups/dto/praise-lineups.dto.ts`
- `backend/src/worship/lineups/dto/choir-lineups.dto.ts`
- `backend/src/worship/practice/dto/practice.dto.ts`
- `backend/openapi.json` (`openapi:generate` 재생성)
- `frontend/src/lib/api/schema.d.ts` (`generate:api` 재생성만 · 수동 편집 금지)

### 작업 내용

- [x] 84개 필드에 DTO TS 타입에 맞는 `type` 명시 (`String`)
- [x] `openapi.json` 재생성 → 이어서 `generate:api` (연속 수행)
- [x] openapi 전수 대조: 문자열 위반 0 · 진짜 객체 4만 잔존 설명
- [x] `schema.d.ts` 에서 수정 대상 필드의 `Record<string, never> \| null` 해소 확인
- [x] `npm run gate:backend` (테스트 1220 = P4-29와 동일)
- [x] `npm --prefix frontend run verify:api`
- [x] `npm --prefix frontend run build`
- [x] 구현 보고·자체 검토

### 금지

- `_legacy-reference/`·`backend/src-legacy/`·`backend/prisma-legacy/`·`backend/test-legacy/` 읽기·복사
- DB 연결 명령 (`migrate`·`db push`·`seed`·`reset`)
- `backend/prisma/schema.prisma`·`backend/prisma/migrations/` 수정
- `docs/현암교회-구현진행.md` 수정 (최종 응답에 원장용 마크다운만 제시)
- `frontend/` 수동 수정 (`schema.d.ts` 재생성 제외)
- 동시 작업 경로 수정: `frontend/src/lib/api/resources/**`, `fixtures/**`, `features/worship/**`, `pages/worship/**`, `styles/tokens/**`, `scripts/verify-a11y.ts`, `docs/현암교회-디자인토큰.md`
- `npm run gate` (full) 실행
- validation 데코레이터·런타임 동작 변경·커밋
- 진짜 객체 필드에 `type: String` 부착 금지

### 완료 조건

```bash
npm run gate:backend
npm --prefix frontend run verify:api
npm --prefix frontend run build
# openapi: 문자열 nullable 빈 object 위반 0
# schema.d.ts: 수정 대상 필드가 string | null
```

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

| 파일 | 내용 |
|---|---|
| `docs/작업지시/P4-30-openapi-nullable-types-remainder.md` | 지시서·이 보고·재조사 결과 |
| `backend/src/church/teams/dto/departments.dto.ts` | description·contact·role → `type: String` |
| `backend/src/church/teams/dto/others.dto.ts` | description·role → `type: String` |
| `backend/src/identity/permission-grants/dto/permission-grants.dto.ts` | `CreatePermissionGrantBodyDto.reason` → `type: String` |
| `backend/src/jraum/catalog/dto/catalog.dto.ts` | menu description → `type: String` |
| `backend/src/jraum/catalog/dto/promotions.dto.ts` | ends_at → `type: String` |
| `backend/src/jraum/charges/dto/charges.dto.ts` | note → `type: String` |
| `backend/src/jraum/orders/dto/orders.dto.ts` | menu_category·promotion_name·call_name·*_at·reason → `type: String` (metadata 제외) |
| `backend/src/jraum/ledger/dto/ledger.dto.ts` | ManualAdjustmentBodyDto.note → `type: String` (metadata 제외) |
| `backend/src/worship/organizations/dto/praises.dto.ts` | description·part·joined_at → `type: String` |
| `backend/src/worship/organizations/dto/choirs.dto.ts` | description·joined_at → `type: String` |
| `backend/src/worship/setlists/dto/praise-setlists.dto.ts` | scripture/theme/leader_note/performance_key/tempo_note/repeat_note → `type: String` |
| `backend/src/worship/setlists/dto/choir-setlists.dto.ts` | note → `type: String` |
| `backend/src/worship/lineups/dto/praise-lineups.dto.ts` | note → `type: String` |
| `backend/src/worship/lineups/dto/choir-lineups.dto.ts` | note → `type: String` |
| `backend/src/worship/practice/dto/practice.dto.ts` | snapshot·note·nickname·closed_at·annotation x/y/text → `type: String`; body x/y → `type: Number` (path 제외) |
| `backend/openapi.json` | `openapi:generate` 재생성 |
| `frontend/src/lib/api/schema.d.ts` | `generate:api` 재생성 |

#### 파일별 수정 필드 (`type: String` 84 + body 좌표 `Number` 2)

| DTO 파일 | 필드 (type) |
|---|---|
| `departments.dto.ts` | Create/Patch/DepartmentDto.description·contact; Create/DepartmentMemberDto.role → String |
| `others.dto.ts` | Create/Patch/OtherDto.description; Create/OtherMemberDto.role → String |
| `permission-grants.dto.ts` | CreatePermissionGrantBodyDto.reason → String |
| `catalog.dto.ts` | CreateMenuBodyDto·CafeMenuDto.description → String |
| `promotions.dto.ts` | Create/Patch/PromotionDto.ends_at → String |
| `charges.dto.ts` | CreatePointChargeRequestBodyDto·DirectChargeBodyDto.note → String |
| `orders.dto.ts` | OrderItemDto.menu_category; OrderAdjustmentDto.promotion_name; OrderDto.call_name·completed_at·cancelled_at·refunded_at; OrderTransitionBodyDto.reason → String |
| `ledger.dto.ts` | ManualAdjustmentBodyDto.note → String |
| `praises.dto.ts` | Create/Patch/PraiseDto.description; Create/PraiseMemberDto.part; CreatePraiseMemberBodyDto.joined_at → String |
| `choirs.dto.ts` | Create/Patch/ChoirDto.description; CreateChoirMemberBodyDto.joined_at → String |
| `praise-setlists.dto.ts` | scripture_reference·theme·leader_note·performance_key·tempo_note·repeat_note (Create/Patch/Dto) → String |
| `choir-setlists.dto.ts` | note (Create/Patch/Dto/Piece) → String |
| `praise-lineups.dto.ts` | note (Create/Patch/Dto) → String |
| `choir-lineups.dto.ts` | note (Create/Patch/Dto) → String |
| `practice.dto.ts` | CreateManualEditVersion·PracticeItemVersion 문자열들; nickname; closed_at; Annotation x/y/text → String; PatchPracticeAnnotationBodyDto.x/y → **Number** |

### 게이트

| 명령 | 결과 |
|---|---|
| `npm run gate:backend` | 통과 (prisma validate · verify · lint · build · **1220 tests** · P4-29와 동일) |
| `npm --prefix frontend run verify:api` | 통과 |
| `npm --prefix frontend run build` | 통과 (`tsc -b` · vite build) |
| `npm run gate` (full) | **실행 안 함** (지시서 금지) |
| openapi 전수 대조 | 빈 object nullable **4** (진짜 객체만) · 문자열 위반 **0** |
| `schema.d.ts` `Record<string, never> \| null` | **4건** (metadata×2 · path×2) |

### 지시서와 달라진 점

- 작업 시작 시 setlist DTO 워킹트리에 HEAD에 없는 `duration_seconds`·reorder body 등이 이미 있었다. P4-30은 해당 필드를 추가·삭제하지 않았고 `type` 보강만 했다. `openapi:generate`는 현재 워킹트리 DTO 전체를 반영한다.
- `PatchPracticeAnnotationBodyDto.x`/`y`에 `type: Number`를 명시했다(TS `number`).

### 판단이 필요했던 지점

- 잔여 88 중 4개는 진짜 JSON object라 `type: String`을 붙이지 않음. `Record<string, never> \| null` 잔존은 P4-29 규칙 6과 동일하게 DEFER.
- `PracticeAnnotationDto.x`/`y`는 응답 DTO가 `string \| null` → `String`. body의 x/y는 `number` → `Number`.

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | 잔여 84개 nullable 문자열 `type` 누락 → `type: String` | 해소 · 생성물 `string \| null` 확인 |
| FIX | annotation body x/y 오적용 방지 → `type: Number` | 해소 |
| DEFER | 진짜 객체 4필드(`metadata`×2·`path`×2)의 `Record<string, never>` · `additionalProperties` 정교화 | 후속 합의 |
| DEFER | setlist duration/reorder 등 HEAD 대비 선반영 워킹트리 내용의 커밋 귀속 | 해당 기능 스텝/부모 |
