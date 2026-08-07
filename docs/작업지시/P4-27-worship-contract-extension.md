# P4-27 · Worship 계약 확장 (소요시간·일괄 재배열·곡 사용 이력·보관 조회·태그 필터)

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | 자체 검토 (확장 5건은 사용자 승인 완료) |
| 선행 스텝 | P4-26 완료 |
| 브랜치 | `codex/p4-27-worship-contract-extension` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-07)

### 목표

사용자가 승인한 Worship 계약 확장 5건을 `schema.prisma`와 설계 문서에 고정한다. **계약만 확정하고 NestJS controller·service·DTO 코드는 만들지 않는다.**

### 스텝 번호 근거

[구현계획](../현암교회-구현계획.md) §P4는 "각 서비스 영역의 REST API… 응답 envelope, 오류 코드, 페이지네이션 …를 고정한다"로 정의된다. 확장 5건 중 4건(일괄 재배열 엔드포인트, 파생 DTO 필드, 보관 조회 쿼리 파라미터, 태그 필터)이 정확히 P4의 정의에 해당하고, 확장 1의 컬럼 2개는 그 계약을 받치는 최소 DB 지원이다.

- P1은 `schema.prisma`·migration·seed로 이미 닫혀 있고, 확장 5건 중 4건은 schema 변경이 전혀 없다. 그래서 P1 계열이 아니다.
- P4 원장은 P4-26에서 끝나므로 P4-27은 비어 있다. 프론트 화면 스텝이 쓰는 P6-27 이후와 충돌하지 않는다.
- P4 완료 판정 자체는 P4-26에서 이미 났다. P4-27은 그 뒤에 승인된 계약 확장을 같은 계열 번호로 덧붙이는 스텝이며 P4 판정을 되돌리지 않는다.

### 입력

- `docs/현암교회-아키텍처결정.md` §5.2·§5.3
- `docs/현암교회-데이터모델.md` §1·§3.4·§3.7·§3.12·§10
- `docs/현암교회-기술스펙.md` §2·§9.2·§9.5·§10.2
- `docs/현암교회-정책.md` §9.8·§9.10·§9.18
- `backend/prisma/schema.prisma` (`PraiseSetlistItem`·`ChoirSetlistPiece`·`Song`)
- `backend/prisma/migrations/20260804000000_init/migration.sql` (`praise_setlist_items`·`choir_setlist_pieces`)
- `backend/scripts/verify-migration.mjs`·`verify-schema.mjs` (컬럼 수 계약)

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P4-27-worship-contract-extension.md`
- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-ERD.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-화면목록.md`
- `docs/현암교회-화면API연결표.md`
- `docs/현암교회-정책.md`

migration·검증기 3개 파일은 부모 지시 목록에 없었으나 **schema만 고치면 게이트가 반드시 실패하므로 이 지시서에서 산출물로 편입한다.** 근거는 아래 "migration 수정 경계"다.

### migration 수정 경계

`verify:migration`은 schema 물리 컬럼과 `20260804000000_init/migration.sql`의 컬럼 집합이 **정확히 일치**할 것을 요구하고, 총 컬럼 수를 상수(580)로 고정한다. schema에만 컬럼 2개를 더하면 `gate:backend`가 다음 두 오류로 실패한다.

```text
Prisma 물리 컬럼 수 불일치: 582
praise_setlist_items migration 컬럼 누락: duration_seconds
choir_setlist_pieces migration 컬럼 누락: duration_seconds
```

`20260804000000_init`은 **한 번도 적용된 적이 없다.** 이 저장소는 DB 명령을 0건 실행했다. [P3-30](P3-30-migration-uniques.md)이 같은 상황에서 새 migration을 덧붙이지 않고 init을 제자리에서 고쳤고, 이 스텝도 같은 방식을 따른다.

이 스텝은 **설계 파일만 고치고 DB에 적용하지 않는다.** `prisma validate`(DB 비연결 정적 검사)까지만 실행한다. 적용은 [검증 게이트](../검증게이트.md) allowlist와 별도 사용자 승인이 있는 DB 스텝의 몫이다.

### 확장 1 — 콘티 항목 소요시간

| 항목 | 결정 |
|---|---|
| 컬럼 | `PraiseSetlistItem.duration_seconds`, `ChoirSetlistPiece.duration_seconds` |
| 타입 | `Int` (MySQL `INTEGER`). `@db.SmallInt`는 프로젝트에 선례가 없어 쓰지 않는다 |
| nullable | nullable, 기본값 없음. `@default(0)`은 "0초"와 "미정"을 구별하지 못하므로 금지 |
| 위치 | `PraiseSetlistItem`은 `repeat_note` 다음, `ChoirSetlistPiece`는 `sort_order` 다음 |
| 범위 검증 | `NULL` 또는 1~36000(10시간). **앱 계층 DTO 검증**이며 DB CHECK는 두지 않는다(프로젝트에 CHECK 선례가 이 성격으로는 없다) |
| 총합 저장 | **하지 않는다.** `PraiseSetlist`·`ChoirSetlist`에 `total_duration_seconds`를 만들지 않는다 |

총합을 저장하지 않는 근거는 포인트 잔액을 `User.point`에서 불변 원장 합산으로 바꾼 결정과 같다. 항목 추가·수정·소프트 삭제·복원마다 동기화가 필요하고 한 번 어긋나면 추적할 수 없으며, 항목 수가 콘티당 한 자릿수라 매 요청 합산 비용이 무의미하다.

콘티 **상세** 응답에만 파생 필드를 둔다.

```text
total_duration_seconds  number   활성 항목의 duration_seconds 합. NULL은 합에서 제외
duration_unknown_count  number   활성 항목 중 duration_seconds가 NULL인 개수
```

목록 응답에는 넣지 않는다. 커서 목록이 항목 조인을 요구하지 않기 때문이다.

`duration_seconds`는 BIGINT가 아니므로 API·Socket JSON에서 **문자열이 아니라 number**다. 기술스펙 §2에 BIGINT 10진 문자열 규칙과 구분해 명시한다.

### 확장 2 — 콘티 항목 일괄 재배열

개별 `PATCH`로 두 곡을 맞바꾸면 `sort_order`가 일시적으로 중복되어 활성 `(praise_setlist_id, sort_order)` 유일 제약과 충돌한다.

```text
POST /worship/praise-setlists/:id/items/reorder
POST /worship/choir-setlists/:id/pieces/reorder

body: {
  ordered_ids: string[];        // 활성 항목 전체 id(10진 문자열). 부분 배열 금지
  expected_item_count: number;  // 낙관적 동시성 토큰
}
```

- 한 트랜잭션에서 `ordered_ids` 순서대로 `sort_order`를 1..n으로 조밀 재부여한다.
- 활성 항목 수가 `expected_item_count`와 다르거나 `ordered_ids`가 활성 집합과 정확히 일치하지 않으면 **409 `WORSHIP_CONFLICT`** 를 반환하고 아무것도 바꾸지 않는다.
- 성가대도 같은 일괄 방식을 쓴다. `ChoirSetlistPiece.sort_order`에 유일 제약이 없어 개별 PATCH가 이론상 가능하지만, 조밀 재부여가 표시 순번을 결정적으로 만들고 프론트 코드 경로를 하나로 유지해야 두 도메인의 재배열 동작이 갈라지지 않는다.
- `Idempotency-Key`를 요구하지 않는다. 금액 변경 command가 아니며 `expected_item_count`가 보호 장치다.

**권한은 JWT + lifecycle `ORG_MANAGE`다.** 기술스펙 §9.2가 "콘티 ID·항목 ID 라우트는 경로에 조직 ID가 없으므로 JWT만 두고 lifecycle이 콘티→조직 유도 후 `ORG_MANAGE`를 판정한다"로 이미 고정했고, `:id`는 콘티 ID라 `OrganizationScopeGuard`의 조직 route param으로 쓸 수 없다. 실효 권한은 `ORG_MANAGE` GLOBAL 또는 해당 `PRAISE`/`CHOIR` scope로 동일하며 강제 계층만 다르다.

### 확장 3 — 곡별 사용 이력 파생 필드

`SongDto`에 파생 필드 2개를 둔다. 저장하지 않는다.

```text
last_scheduled_at   string | null   마지막 편성 날짜(YYYY-MM-DD)
setlist_use_count   number          활성 콘티 항목에서 쓰인 횟수
```

- 기준 날짜는 `PraiseSetlist.service_date`의 최댓값이다.
- 활성 판정은 `PraiseSetlist.deleted_at IS NULL` **그리고** `PraiseSetlistItem.deleted_at IS NULL`이다.
- `ChoirSetlistPiece`는 `Song`을 참조하지 않으므로 두 값 모두 찬양팀 콘티만 센다.
- 목록·상세 양쪽에 넣는다. 목록은 한 페이지 `song_id` 집합에 대한 단일 집계 쿼리로 계산하며 곡마다 쿼리를 돌리지 않는다.
- 새 테이블·컬럼을 만들지 않는다. `PraiseSetlistItem`의 `@@index([song_id, deleted_at])`가 이미 근거 인덱스다.

### 확장 4 — 보관 곡 조회

`GET /worship/songs`에 `status` 쿼리 파라미터를 둔다.

```text
status=ACTIVE | ARCHIVED   생략 시 ACTIVE
```

`SongDto`에 `deleted_at: string | null`을 노출한다.

- `status`는 저장 컬럼이 아니라 `deleted_at IS NULL` / `IS NOT NULL` 중 하나를 고르는 조회 필터다. 컬럼·플래그를 만들지 않으므로 `is_active` 금지 원칙과 충돌하지 않는다.
- `ALL`은 두지 않는다. 두 집합을 섞을 화면 요구가 없다.
- 보관 곡 조회 권한은 목록과 같은 JWT다. 복원은 계속 lifecycle `ORG_MANAGE`다.

### 확장 5 — 태그 필터

```text
GET /worship/songs?tag=<단일 태그>
GET /worship/songs/tags
```

- `tag`는 **한 번에 하나만** 받는다. 반복 파라미터·CSV를 받지 않는다.
- Prisma MySQL JSON 필터 `tags: { array_contains: tag }`로 구현한다. MySQL은 JSON 컬럼을 직접 인덱싱하지 못해 이 조건은 항상 스캔이다. 곡 카탈로그 규모에서는 감수 가능하다.
- `GET /worship/songs/tags`는 활성 곡의 `tags`를 모아 중복 제거·가나다 정렬한 문자열 배열 하나를 반환한다. 페이지네이션이 없다.
- `q`·`status`·cursor와 모두 AND로 조합한다.

### 함께 정리할 문서 불일치

활성 `(praise_setlist_id, sort_order)` 유일 제약은 데이터모델 §3.7에 있지만 `schema.prisma`에는 `@@index`만 있다. 실제로는 init migration의 `uq_praise_setlist_items_active_sort`(생성 컬럼 `active_unique_key` 기반)가 DB에서 강제하고 있고, MySQL이 부분 유일 인덱스를 표현하지 못해 Prisma schema에 나타나지 않을 뿐이다. 데이터모델 §1에 "활성 유일 제약의 유일한 선언 위치는 init migration이며 `schema.prisma`만 읽으면 알 수 없다"를 명시해 이 간극을 닫는다.

### 작업 내용

- [ ] `schema.prisma`에 `duration_seconds` 2개를 더한다.
- [ ] init migration의 두 테이블에 같은 컬럼을 더한다.
- [ ] `verify-migration.mjs`·`verify-migration.test.mjs`의 컬럼 수를 580 → 582로 올린다.
- [ ] 아키텍처결정 §5.2·§5.3·§5.6(신설)에 확장 5건을 한 줄씩 반영한다.
- [ ] 데이터모델 §1·§3.4·§3.7·§3.12·§10을 갱신한다.
- [ ] ERD의 `PraiseSetlistItem`·`ChoirSetlistPiece`에 컬럼을 더한다.
- [ ] 기술스펙 §2·§9.2·§9.5를 갱신한다.
- [ ] 정책 §9.8·§9.10·§9.18을 갱신한다.
- [ ] 화면목록·화면API연결표를 필요한 최소 범위로 갱신한다.
- [ ] 게이트를 통과시키고 구현 보고를 쓴다.

### 금지

- `backend/src-legacy/`·`backend/prisma-legacy/`·`backend/test-legacy/`·`_legacy-reference/` 읽기·복사
- **`prisma migrate dev`·`migrate deploy`·`db push`·`db seed`·`migrate reset` 등 DB에 연결하는 모든 명령**
- 새 migration 파일 추가
- `docs/현암교회-구현진행.md` 수정 (부모 에이전트가 다른 스텝과 함께 반영한다)
- `frontend/` 수정 (다른 에이전트가 동시에 프론트 스텝 진행 중)
- `backend/src/` NestJS controller·service·DTO 구현
- `backend/openapi.json` 재생성
- 승인 범위 밖 필드·테이블·enum·API 추가
- 금지 식별자 사용
- 커밋

### 완료 조건

```bash
npm run gate:docs
npm --prefix backend run prisma:validate
npm run gate
```

DB 연결·migration 적용·seed 실행 0건.

### 확인 필요

없음. 확장 5건은 사용자 승인이 끝났다.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/prisma/schema.prisma` | `PraiseSetlistItem.duration_seconds`, `ChoirSetlistPiece.duration_seconds` 추가 (`Int?`) |
| `backend/prisma/migrations/20260804000000_init/migration.sql` | 두 테이블에 `duration_seconds INTEGER NULL` 추가 |
| `backend/scripts/verify-migration.mjs` | 물리 컬럼 수 계약 580 → 582 |
| `backend/scripts/verify-migration.test.mjs` | 기대 컬럼 수 580 → 582 |
| `docs/현암교회-아키텍처결정.md` | §5.2·§5.3에 소요시간·일괄 재배열, §5.6 신설(Song 카탈로그 조회 계약) |
| `docs/현암교회-데이터모델.md` | §1 활성 유일 선언 위치, §3.4 Song 파생·조회 서술, §3.7·§3.12 컬럼과 재배열 서술, §10 불변식 2줄 |
| `docs/현암교회-ERD.md` | `PraiseSetlistItem`·`ChoirSetlistPiece`에 `int duration_seconds` |
| `docs/현암교회-기술스펙.md` | §2 number 계열 규칙, §9.2 reorder 2라우트와 파생 필드, §9.5 Song 쿼리 파라미터·파생 필드·`songs/tags` |
| `docs/현암교회-정책.md` | §9.8·§9.10 소요시간·재배열, §9.18 곡 조회 계약 |
| `docs/현암교회-화면목록.md` | §4.2·§4.3 콘티 상세 내용에 소요시간, 곡 라이브러리 조회 수단 |
| `docs/현암교회-화면API연결표.md` | 콘티 행에 reorder, 곡 라이브러리 행에 필터·태그 사전 |
| `docs/작업지시/P4-27-worship-contract-extension.md` | 지시서와 이 보고 |

### 게이트

```text
npm run gate:docs                        → 통과 (문서 142개, 상대 링크 178개)
npm --prefix backend run prisma:validate → 통과 (The schema at prisma/schema.prisma is valid)
npm --prefix backend run verify:schema   → 통과 (모델 59개, 필드 582개)
npm --prefix backend run verify:migration→ 통과 (table 59개, 컬럼 582개, 활성 unique 20개)
npm run gate                             → exit 0
  gate:docs      통과
  gate:backend   prisma:validate·verify(contracts 26·guards·schema·migration·forbidden·openapi 135라우트
                 ·typecheck:scripts)·lint·build·jest 162 suites / 1199 tests 통과
  gate:frontend  verify:tokens·a11y·api·routes(89⊆91)·build 통과
DB 연결·migration 적용·seed 실행           → 0건
```

`verify:api`(`backend/openapi.json` ↔ `frontend/src/lib/api/schema.d.ts`)는 openapi를 건드리지 않아 그대로 통과했다. 새 라우트·필드가 openapi에 반영되는 시점은 후속 백엔드 구현 스텝이다.

### 지시서와 달라진 점

- **migration·검증기 3개 파일을 산출물에 편입했다.** 부모 지시 목록에는 `schema.prisma`만 있었으나, `verify:migration`이 schema 컬럼 집합과 init migration을 정확히 일치시키고 총 컬럼 수를 상수로 고정하고 있어 schema만 고치면 `gate:backend`가 확정적으로 실패한다. 이 스텝의 완료 조건이 full gate 통과이므로 편입 없이는 완료할 수 없다. DB 명령은 여전히 0건이고 새 migration 파일도 만들지 않았다. 자세한 근거는 지시서의 "migration 수정 경계"에 적었다.
- **일괄 재배열 라우트의 권한을 `OrganizationScopeGuard(PRAISE)`가 아니라 JWT + lifecycle `ORG_MANAGE`로 적었다.** 아래 판단 항목에 근거를 적었다.

### 판단이 필요했던 지점

- **재배열 라우트 권한.** `OrganizationScopeGuard`는 `@RequireOrganizationScope(code, scope)`의 두 번째 인자로 **조직** route param 이름을 받는데, `/worship/praise-setlists/:id/items/reorder`의 `:id`는 콘티 ID라 조직을 가리키지 않는다. 기술스펙 §9.2가 같은 이유로 콘티 ID 라우트 전부를 JWT + lifecycle 판정으로 이미 고정해 두었고, 곡 추가(`POST /worship/praise-setlists/:id/items`)도 JWT다. 실효 권한(`ORG_MANAGE` GLOBAL 또는 해당 scope)은 같고 강제 계층만 다르다. 덧붙여 `verify:guards`는 문서 표에 Guard 이름이 적힌 행마다 구현된 라우트를 요구하므로, controller가 없는 이 스텝에서 Guard 이름을 적었다면 게이트가 실패한다.
- **409 오류 코드를 새로 만들지 않았다.** worship 도메인은 `WorshipConflictError` 하나가 `WORSHIP_CONFLICT`를 쓰고 메시지로 상황을 구분한다(연습방 `expected_change_count` 충돌, 활성 unique 충돌 모두 같은 코드). 재배열 충돌만 전용 코드를 만들면 이 도메인에서 혼자 튄다.
- **`status=ACTIVE | ARCHIVED`를 골랐다.** `include_archived` 불리언은 활성 곡과 보관 곡이 한 목록에 섞여 커서 페이지네이션 위에서 보관함 화면을 만들 수 없다. 한 페이지에 보관 곡이 0건이어도 `has_next`가 참이라 클라이언트가 걸러낼 방법이 없다. 반면 `status`는 배타 집합이라 커서가 정확하고, 실제로 구현된 목록 필터 관례(§6.3 주문 `status=`)와 모양이 같다. §2의 `include_deleted=true`는 감사 API 전용으로 못박혀 있고 아직 구현체가 없어 곡 목록의 선례로 쓰기 어렵다. `status`는 저장 컬럼이 아니라 `deleted_at` 조회 필터라는 점을 문서에 명시했다.
- **`last_scheduled_at`의 기준을 `PraiseSetlist.service_date`로 정했다.** `created_at`은 콘티를 작성한 시각이라 "언제 불렀는가"와 무관하고, `ServiceOccurrence.starts_at`은 `service_occurrence_id`가 nullable이라 회차를 연결하지 않은 콘티가 통째로 빠진다. `service_date`는 모든 콘티에 NOT NULL로 있고 Asia/Seoul 날짜로 정규화되어 있다. 이름의 `_at`은 시각이 아니라 날짜를 뜻하므로 응답 형식이 `service_date`와 같은 `YYYY-MM-DD`임을 문서에 적었다.
- **곡 사용 이력을 목록에도 넣었다.** 곡 라이브러리 화면의 주 용도가 "이 곡 언제 썼더라"라서 상세에만 두면 목록이 반쪽이 된다. 비용은 페이지당 집계 쿼리 1회로 한정되고 `limit` 상한이 100이라 유계다. 곡마다 쿼리를 돌리는 구현을 금지한다고 문서에 적었다.
- **태그는 단일 값부터 시작했다.** 다중 태그 AND/OR는 되돌리기 어려운 선택인데 태그 UI가 아직 없어 어느 쪽이 필요한지 알 수 없다. MySQL JSON에는 인덱스가 없어 조건이 늘수록 스캔 비용이 곱해지기도 한다. 다중 태그 요구가 실제로 생기면 정규화한 `SongTag` 테이블을 먼저 검토하도록 DEFER에 남겼다.
- **활성 유일 제약의 선언 위치를 데이터모델 §1에 적었다.** §1이 이미 생성 컬럼 방식을 설명하지만 "그래서 `schema.prisma`에는 나타나지 않는다"는 말이 없어, schema만 읽은 사람이 제약이 없다고 오해할 수 있었다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

1. schema에 컬럼을 더한 직후 `verify:migration`이 컬럼 수 불일치와 migration 컬럼 누락 3건으로 실패했다. init migration과 검증기 상수를 함께 올려 해소했다.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 확장 5건의 NestJS 구현(reorder controller·service, Song 파생 집계·필터, `songs/tags`, DTO 검증, openapi 재생성) | 후속 백엔드 구현 스텝 |
| init migration을 실제 DB에 적용해 `duration_seconds`와 기존 제약이 의도대로 동작하는지 확인 | 사용자 승인 + allowlist 통과 후 DB 스텝 |
| 다중 태그 AND/OR가 필요해지면 정규화한 `SongTag` 테이블 검토 | 태그 UI 요구 발생 시 |
| `ChoirSetlistPiece`는 `Song`을 참조하지 않아 성가곡의 사용 이력을 셀 수 없다 | 성가곡 카탈로그 요구 발생 시 |
| 콘티 상세 `total_duration_seconds`를 예배 시간 계획과 대조하는 화면 규칙 | P7 연동 |

### 판정

- 완료
