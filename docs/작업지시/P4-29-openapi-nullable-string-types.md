# P4-29 · OpenAPI nullable 문자열 타입 결함 수정 (Worship catalog)

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-28 완료 |
| 브랜치 | (커밋 없음 · 작업 트리) |
| 상태 | 자체 검토 완료 (원장 반영·커밋은 부모/사용자) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

`@ApiProperty({ nullable: true })` / `@ApiPropertyOptional({ nullable: true })` 에 `type` 이 빠져 Nest Swagger가 `type: "object"` 로 방출하는 결함을 고친다.  
프론트 `generate:api` 결과가 `Record<string, never> | null` 이 아니라 `string | null` 이 되게 한다.

**런타임 동작·응답 JSON은 바꾸지 않는다.** OpenAPI 문서화 메타데이터만 수정한다.

### 스텝 번호 근거

- 직전 백엔드 스텝은 **P4-28** (Worship 계약 확장 API).
- 본 작업은 Nest DTO Swagger 메타데이터·`openapi.json`·클라이언트 타입 재생성으로 **P4(API 계약) 계열**.
- P6-28은 프론트 워크스페이스 UI 진행 중이며, **P6-29~P6-32는 곡 라이브러리 UI용으로 예약**되어 있어 번호 충돌을 피한다.
- 따라서 **P4-29**.

### 진단 (확인됨)

| 위치 | 증상 |
|---|---|
| `SongDto.artist` / `default_key` / `note` | `openapi.json` → `"type": "object", "nullable": true` |
| 동일 필드 `schema.d.ts` | `Record<string, never> \| null` |
| 같은 DTO의 `deleted_at` / `last_scheduled_at` | `"type": "string", "nullable": true` → `string \| null` (정상) |

원인: TS 프로퍼티 타입이 `string | null` 일 때 Nest Swagger reflect-metadata가 단일 설계 타입을 얻지 못하고, `nullable: true` 만으로는 스키마 `type` 을 채우지 않아 기본값 `object` 가 된다.  
모범 사례(저장소 내): `identity/users/dto/users.dto.ts` 의 `@ApiPropertyOptional({ nullable: true, type: String, ... })`, 및 같은 `SongDto` 의 `deleted_at` (`type: String`).

### 범위 조사 결과

`backend/openapi.json` 전수 대조: nullable 이면서 **빈 `type: "object"`**(properties/additionalProperties 없음) 인 필드 **103개**.  
수십 곳이므로 **한 스텝에 전량 수정하지 않는다.**

| 구분 | 범위 |
|---|---|
| **이번 스텝** | `backend/src/worship/catalog/dto/` — Song·ServiceOccurrence 관련 DTO (깨진 필드 15개) |
| **후속 제안** | 나머지 ~88개 (worship setlists/lineups/orgs/practice, jraum, church teams, permission 등) → **P4-30** 후보 |

근거: P6 곡 라이브러리(P6-29~)가 `SongDto` 생성 타입에 바로 의존하고, catalog 모듈만으로도 재발 규칙·검증·재생성 흐름을 확정할 수 있다.

### nullable 필드 선언 규칙 (재발 방지)

1. `string | null` / `string | null | undefined` → **반드시** `type: String` (또는 `type: 'string'`).
2. `number | null` → **반드시** `type: Number`.
3. `boolean | null` → **반드시** `type: Boolean`.
4. `string[] | null` → `type: [String]` (이미 tags 등에서 정상 방출됨).
5. 중첩 DTO → `type: NestedDtoClass` 또는 `$ref` 가 생기도록 class 지정.
6. 의도적 JSON object → `type: Object` **또는** `additionalProperties: true` 를 명시하고, 프론트에서 `Record<string, unknown>` 등이 필요하면 후속으로 schema 옵션을 별도 합의한다. (`type: Object` 단독은 현재 `Record<string, never>` 로 생성될 수 있음 — 이번 스텝 밖.)
7. `nullable: true` / `maxLength` / `description` 만으로는 **타입을 추론하지 않는다고 가정**한다. `type` 생략 금지.
8. 수정 후 `openapi:generate` → `generate:api` 로 해당 필드가 `string | null`(또는 해당 원시 타입)인지 **생성물로 확인**한다. 선언만 보고 완료하지 않는다.

### 입력

- `backend/src/worship/catalog/dto/songs.dto.ts`
- `backend/src/worship/catalog/dto/service-occurrences.dto.ts`
- `backend/openapi.json` (현행 · 깨진 방출 확인용)
- `frontend/src/lib/api/schema.d.ts` (현행 · 깨진 타입 확인용)
- `identity/users/dto/users.dto.ts` (모범 사례)
- `docs/작업지시/P4-28-worship-contract-extension-api.md` (지시서·보고 형식)

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P4-29-openapi-nullable-string-types.md`
- `backend/src/worship/catalog/dto/songs.dto.ts`
- `backend/src/worship/catalog/dto/service-occurrences.dto.ts`
- `backend/openapi.json` (`openapi:generate` 재생성)
- `frontend/src/lib/api/schema.d.ts` (`generate:api` 재생성만 · 수동 편집 금지)

### 작업 내용

- [x] catalog DTO nullable 문자열에 `type: String` 명시
- [x] `openapi.json` 재생성 (Windows `writeFileSync` UNKNOWN 시 tmp→rename으로 생성)
- [x] `npm --prefix frontend run generate:api`
- [x] openapi·schema.d.ts 에서 Song·ServiceOccurrence 필드 확인
- [x] `npm run gate:backend`
- [x] `npm --prefix frontend run verify:api`
- [x] `npm --prefix frontend run build` (통과)
- [x] 구현 보고·자체 검토

### 금지

- `_legacy-reference/`·`backend/src-legacy/`·`backend/prisma-legacy/`·`backend/test-legacy/` 읽기·복사
- DB 연결 명령 (`migrate`·`db push`·`seed`·`reset`)
- `backend/prisma/schema.prisma`·`backend/prisma/migrations/` 수정
- `docs/현암교회-구현진행.md` 수정 (최종 응답에 원장용 마크다운만 제시)
- `frontend/` 수동 수정 (`schema.d.ts` 재생성 제외)
- 다른 에이전트 작업 파일 (`layouts/**`, `use-media-query.ts`, `use-persistent-state.ts`, `components/ui/**`, `theme.css`, `routes.tsx`, `components-page.tsx`, 컴포넌트·프론트용어 문서 등) 수정
- `npm run gate` (full) 실행
- 런타임 동작 변경·커밋

### 완료 조건

```bash
npm run gate:backend
npm --prefix frontend run verify:api
# openapi.json SongDto.artist 등 type:string
# schema.d.ts SongDto.artist 등 string | null
```

### 확인 필요

없음.

### 후속 (P4-30 후보 · 이번 스텝에서 고치지 않음)

깨진 nullable 필드(catalog 제외, openapi 대조 기준):

- church teams: Department*/Other* description·contact·role
- identity: CreatePermissionGrantBodyDto.reason
- jraum: DirectChargeBodyDto.note, CafeMenuDto.description, Promotion*.ends_at, Order* 일부, Charge/Ledger note·metadata
- worship orgs: Praise*/Choir* description·part·joined_at
- worship setlists: PraiseSetlist*·ChoirSetlist* scripture/theme/leader_note/performance_key/tempo_note/repeat_note/note
- worship lineups: PraiseLineup*/ChoirLineup* note
- worship practice: PracticeItemVersion*·PracticeRoom·annotation 좌표·path·text 등

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

| 파일 | 내용 |
|---|---|
| `docs/작업지시/P4-29-openapi-nullable-string-types.md` | 지시서·이 보고·nullable 선언 규칙 |
| `backend/src/worship/catalog/dto/songs.dto.ts` | Song DTO nullable 문자열에 `type: String` |
| `backend/src/worship/catalog/dto/service-occurrences.dto.ts` | ServiceOccurrence DTO nullable 문자열에 `type: String` |
| `backend/openapi.json` | 재생성 · catalog 15필드 `type: string` |
| `frontend/src/lib/api/schema.d.ts` | `generate:api` 재생성 · `string \| null` |

### 게이트

| 명령 | 결과 |
|---|---|
| `npm run gate:backend` | 통과 (prisma validate · verify · lint · build · **1220 tests**) |
| `npm --prefix frontend run verify:api` | 통과 |
| `npm --prefix frontend run build` | 통과 (`tsc -b` · vite build) |
| `npm run gate` (full) | **실행 안 함** (지시서 금지 · 프론트 동시 변경) |

### 지시서와 달라진 점

- `npm run openapi:generate` 가 Windows에서 `openapi.json` `writeFileSync` UNKNOWN으로 실패해, 동일 Nest document를 `.tmp`에 쓴 뒤 `renameSync`로 교체했다. 산출물 내용은 `openapi:generate`와 동일 경로의 `buildOpenApiDocument` 결과다. `verify:openapi`·`openapi.contract.spec.ts`로 커밋 파일 정합을 확인했다.

### 판단이 필요했던 지점

- 깨진 nullable 필드가 openapi 기준 **103개**라 전량 수정 대신 **Worship catalog(15개)** 만 이번 스텝에 포함. 잔여 **88개**는 P4-30 후보로 DEFER.
- 스텝 번호 **P4-29**: P4-28 직후 백엔드 계약 수정이며, P6-29~32 곡 라이브러리 UI 예약과 충돌하지 않음.

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | catalog nullable 문자열 `type` 누락 → `type: String` | 해소 · 생성물 `string \| null` 확인 |
| DEFER | 잔여 88개 nullable object 방출 (setlists·lineups·practice·jraum·church teams·permission 등) | **P4-30** 제안 |
| DEFER | `scripts/generate-openapi.ts` Windows 직접 `writeFileSync` 불안정 → tmp+rename 견고화 | 인프라 후속 |
