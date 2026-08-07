# P4-28 · Worship 계약 확장 API 구현

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-27 완료 (계약·schema 확정) |
| 브랜치 | `codex/p4-28-worship-contract-extension-api` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-07)

### 목표

P4-27에서 확정한 Worship 계약 확장 5건을 NestJS controller·service·DTO·테스트·OpenAPI에 구현한다. **계약을 재설계하지 않는다.**

### 입력

- `docs/작업지시/P4-27-worship-contract-extension.md` (명세서)
- `docs/현암교회-기술스펙.md` §2·§9.2·§9.5
- `docs/현암교회-아키텍처결정.md` §5.2·§5.3·§5.6
- `docs/현암교회-데이터모델.md` §1·§3.4·§3.7·§3.12·§10
- `docs/현암교회-정책.md` §9.8·§9.10·§9.18
- `backend/prisma/schema.prisma` (`PraiseSetlistItem`·`ChoirSetlistPiece`·`Song` — 읽기 전용)
- `backend/src/worship/**` 기존 관례
- `backend/src/common/http/pagination.ts`
- 연습방 `expected_change_count` + `WorshipConflictError` 409 선례

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P4-28-worship-contract-extension-api.md`
- `backend/src/worship/shared/worship-authorization.ts` (소요시간 검증 헬퍼)
- `backend/src/worship/shared/worship-authorization.spec.ts`
- `backend/src/worship/setlists/reorder-setlist-items.ts` (신규 · 유일 제약 회피 재부여)
- `backend/src/worship/setlists/reorder-setlist-items.spec.ts` (신규)
- `backend/src/worship/setlists/dto/praise-setlists.dto.ts`
- `backend/src/worship/setlists/dto/choir-setlists.dto.ts`
- `backend/src/worship/setlists/praise-setlist-item.service.ts`
- `backend/src/worship/setlists/praise-setlist-item.service.spec.ts`
- `backend/src/worship/setlists/choir-setlist-piece.service.ts`
- `backend/src/worship/setlists/choir-setlist-piece.service.spec.ts`
- `backend/src/worship/setlists/praise-setlists.controller.ts`
- `backend/src/worship/setlists/praise-setlists.controller.spec.ts`
- `backend/src/worship/setlists/choir-setlists.controller.ts`
- `backend/src/worship/setlists/choir-setlists.controller.spec.ts`
- `backend/src/worship/setlists/worship-setlist-query.service.ts`
- `backend/src/worship/setlists/worship-setlist-query.service.spec.ts`
- `backend/src/worship/setlists/index.ts`
- `backend/src/worship/catalog/dto/songs.dto.ts`
- `backend/src/worship/catalog/song-query.service.ts`
- `backend/src/worship/catalog/song-query.service.spec.ts`
- `backend/src/worship/catalog/songs.controller.ts`
- `backend/src/worship/catalog/songs.controller.spec.ts`
- `backend/openapi.json` (재생성)
- `frontend/src/lib/api/schema.d.ts` (`generate:api` 재생성만)

규모가 과도하면 Song 조회·파생을 P4-29로 미루고 이 지시서 범위에서 재배열·소요시간·콘티 파생만 완결한다.

### 작업 내용

- [x] `duration_seconds` 생성·수정 DTO/서비스/응답 (null 또는 1~36000, number)
- [x] 콘티 **상세**에 `total_duration_seconds`·`duration_unknown_count` 파생 (목록 제외)
- [x] `POST .../items/reorder` · `POST .../pieces/reorder` (JWT + lifecycle ORG_MANAGE, 409 WORSHIP_CONFLICT, 유일 제약 회피)
- [x] SongDto `last_scheduled_at`·`setlist_use_count`·`deleted_at` (목록·상세, 페이지 단위 단일 집계)
- [x] `GET /worship/songs?status=&tag=` AND 조합 + 커서
- [x] `GET /worship/songs/tags` (`:id`보다 먼저 등록)
- [x] 테스트·openapi·generate:api·게이트

### 금지

- `_legacy-reference/`·`backend/src-legacy/`·`backend/prisma-legacy/`·`backend/test-legacy/` 읽기·복사
- DB 연결 명령 (`migrate`·`db push`·`seed`·`reset`)
- `backend/prisma/schema.prisma`·`backend/prisma/migrations/` 수정
- `docs/현암교회-구현진행.md` 수정 (부모 에이전트가 반영)
- `frontend/` 수동 수정 (`schema.d.ts` 재생성 제외)
- `frontend/src/components/ui/**`·`components-page.tsx`·`docs/현암교회-컴포넌트.md` 수정
- 계약 재설계·금지 식별자·커밋

### 완료 조건

```bash
npm --prefix backend run verify
npm --prefix backend run lint
npm --prefix backend run build
npm --prefix backend test
npm run gate:backend
npm --prefix backend run openapi:generate
npm --prefix frontend run generate:api
npm run gate:frontend   # verify:api 포함
npm run gate
```

### 확인 필요

없음. P4-27 확장 5건은 사용자 승인 완료.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

| 파일 | 내용 |
|---|---|
| `docs/작업지시/P4-28-worship-contract-extension-api.md` | 지시서·이 보고 |
| `backend/src/worship/shared/worship-authorization.ts` | `validateDurationSeconds` |
| `backend/src/worship/shared/worship-authorization.spec.ts` | 소요시간 경계 테스트 |
| `backend/src/worship/setlists/reorder-setlist-items.ts` | 활성 집합 대조·임시 오프셋 재부여 |
| `backend/src/worship/setlists/reorder-setlist-items.spec.ts` | 재배열 순수 함수 테스트 |
| `backend/src/worship/setlists/dto/praise-setlists.dto.ts` | duration·reorder·상세 파생 DTO |
| `backend/src/worship/setlists/dto/choir-setlists.dto.ts` | duration·reorder·상세 파생 DTO |
| `backend/src/worship/setlists/praise-setlist-item.service.ts` | duration CRUD·reorder |
| `backend/src/worship/setlists/praise-setlist-item.service.spec.ts` | duration·reorder·409 무변경 |
| `backend/src/worship/setlists/choir-setlist-piece.service.ts` | duration CRUD·reorder |
| `backend/src/worship/setlists/choir-setlist-piece.service.spec.ts` | reorder·409 |
| `backend/src/worship/setlists/praise-setlists.controller.ts` | `POST .../items/reorder` |
| `backend/src/worship/setlists/praise-setlists.controller.spec.ts` | reorder 배선 |
| `backend/src/worship/setlists/choir-setlists.controller.ts` | `POST .../pieces/reorder` |
| `backend/src/worship/setlists/choir-setlists.controller.spec.ts` | reorder 배선 |
| `backend/src/worship/setlists/worship-setlist-query.service.ts` | 상세 duration 파생 |
| `backend/src/worship/setlists/worship-setlist-query.service.spec.ts` | 합·미정 개수·목록 미포함 |
| `backend/src/worship/setlists/index.ts` | reorder 헬퍼 export |
| `backend/src/worship/catalog/dto/songs.dto.ts` | status·tag·파생 필드 |
| `backend/src/worship/catalog/song-query.service.ts` | 필터·사용 이력 단일 집계·tags |
| `backend/src/worship/catalog/song-query.service.spec.ts` | 필터·집계·tags |
| `backend/src/worship/catalog/songs.controller.ts` | `GET tags`를 `:id` 앞 등록 |
| `backend/src/worship/catalog/songs.controller.spec.ts` | status·tag·tags 배선 |
| `backend/openapi.json` | 라우트 138개 재생성 |
| `frontend/src/lib/api/schema.d.ts` | `generate:api` 재생성 |

### 게이트

```text
npm --prefix backend run verify     → 통과 (contracts 26, guards, schema, migration, forbidden, openapi 138라우트)
npm --prefix backend run lint       → 통과
npm --prefix backend run build      → 통과
npm --prefix backend test           → 163 suites / 1220 tests 통과
npm run gate:backend                → exit 0
npm --prefix backend run openapi:generate → 라우트 138개
npm --prefix frontend run generate:api → schema.d.ts 재생성
npm run gate:frontend               → verify:tokens·a11y·api·routes·build 통과
npm run gate                        → exit 0 (docs 144파일 + backend + frontend)
DB 연결·migration 적용·seed           → 0건
```

### 지시서와 달라진 점

- 없음. Song 조회·파생까지 한 스텝에서 완결했고 P4-29로 나누지 않았다.

### 판단이 필요했던 지점

- **재배열 유일 제약 회피.** 한 트랜잭션에서 (1) `max(현재 sort_order)+1` 연속 임시 구간으로 전항을 옮긴 뒤 (2) `ordered_ids` 순서대로 1..n을 쓴다. 임시 구간은 현재 활성 값과 배타적이라 단계 1의 각 UPDATE가 충돌하지 않고, 단계 2의 1..n도 임시 구간과 배타적이라 중간 중복이 없다. `max`가 INT32 상한에 막히면 `min-n` 음수 구간으로 폴백한다.
- **곡 사용 이력.** `praiseSetlistItem.findMany({ song_id: { in: pageIds }, deleted_at: null, praiseSetlist: { deleted_at: null } })` 한 번으로 가져온 뒤 메모리에서 `MAX(service_date)`·`COUNT`를 만든다. N+1이 아니다.
- **`GET /worship/songs/tags` 응답.** 계약이 "문자열 배열 하나"라 래퍼 객체 없이 `string[]`로 반환했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 태그 사전 테스트가 Windows `localeCompare('ko')` 순서를 라틴 우선으로 가정해 실패했다. 집합 동등 + 같은 comparator 정렬 검증으로 고쳤다.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| init migration을 실제 DB에 적용해 `duration_seconds`·활성 unique 재배열을 통합 확인 | 사용자 승인 + allowlist DB 스텝 |
| 다중 태그 AND/OR · `SongTag` 정규화 | 태그 UI 요구 발생 시 |
| `ChoirSetlistPiece` 성가곡 사용 이력 | 성가곡 카탈로그 요구 시 |

### 판정

- 완료
