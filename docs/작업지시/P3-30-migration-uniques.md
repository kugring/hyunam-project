# P3-30 · migration 유일 제약 보강

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-29 완료 |
| 브랜치 | `codex/p3-30-migration-uniques` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

2026-08-05 사용자 결정 2건을 schema·migration에 넣고 관련 서비스에 충돌 처리를 더한다. P3의 마지막 스텝이며 **데이터베이스 설계 파일을 처음 수정**한다.

| 결정 | 제약 | 형태 |
|---|---|---|
| 성가대 배정 유일 | 활성 `(choir_lineup_id, user_id, voice_part)` | 활성 unique. `active_unique_key` 생성 컬럼 방식 |
| 버전 번호 유일 | `(practice_room_item_id, version_number)` | 일반 unique. 버전 행은 삭제하지 않아 활성 조건이 필요 없다 |

성가대 곡목 `sort_order` 중복은 사용자 결정대로 **계속 허용**한다. 앵콜처럼 같은 곡을 다시 부르는 운영을 막지 않는다.

### migration 수정 경계

`20260804000000_init`은 **한 번도 적용된 적이 없다**. 이 저장소는 지금까지 DB 명령을 0건 실행했다. 그래서 새 migration을 덧붙이지 않고 init을 제자리에서 고친다. 적용 이력이 있었다면 새 migration 파일을 만들어야 한다.

이 스텝은 설계 파일만 고치며 **DB에 적용하지 않는다.** 적용은 [검증 게이트](../검증게이트.md)의 allowlist와 별도 사용자 승인이 있어야 한다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/worship/lineups/choir-lineup-assignment.service.ts`
- `backend/src/worship/lineups/choir-lineup-assignment.service.spec.ts`
- `backend/src/worship/practice/practice-item-version.service.ts`
- `backend/src/worship/practice/practice-item-version.service.spec.ts`
- `backend/src/worship/practice/practice-setlist-sync.service.ts`
- `backend/src/worship/practice/practice-setlist-sync.service.spec.ts`
- `backend/src/worship/practice/practice-room.service.ts`
- `backend/src/worship/practice/practice-room.service.spec.ts`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-30-migration-uniques.md`

### 기술 기본값

1. 성가대 배정 활성 unique는 기존 18개와 같은 형태다. `active_unique_key TINYINT GENERATED ALWAYS AS (CASE WHEN deleted_at IS NULL THEN 1 ELSE NULL END) STORED`를 더하고 `uq_choir_lineup_assignments_active_user_voice_part`를 만든다. Prisma는 생성 컬럼을 표현하지 못하므로 schema는 건드리지 않는다. 다른 활성 unique와 같다.
2. 버전 번호 unique는 일반 unique라 Prisma로 표현할 수 있다. 기존 `@@index([practice_room_item_id, version_number])`를 `@@unique`로 바꾸고 `map`으로 이름을 `uq_practice_item_versions_number`로 고정한다. 같은 컬럼에 index와 unique를 둘 다 두지 않는다.
3. `verify:migration`의 `REQUIRED_ACTIVE_UNIQUES`에 성가대 항목을 더하고, 버전 번호 unique 존재 검사를 추가한다. 검증기 자체 테스트도 함께 갱신한다.
4. 서비스 충돌 처리를 더한다. 두 제약 모두 앱이 사전 조회로 막지 않고 `P2002`를 도메인 충돌로 옮긴다. 사전 조회는 경쟁 구간을 남기고 DB가 유일한 진실이기 때문이다.

   | 서비스 | 경로 |
   |---|---|
   | `ChoirLineupAssignmentService` | 추가·수정·복원 |
   | `PracticeItemVersionService` | `MANUAL_EDIT` 생성 |
   | `PracticeSetlistSyncService` | `SETLIST_SYNC` 생성 |
   | `PracticeRoomService` | 방 생성 시 v1 생성 |

5. 데이터모델 §3.13에 성가대 배정 유일 서술을 더한다. §8.3의 버전 번호 유일 서술은 이미 있으므로 그대로 둔다.
6. 기존 테스트 결과는 바뀌지 않아야 한다. 충돌 경로 테스트만 늘어난다.

### 작업 내용

- [ ] migration에 두 제약을 더한다.
- [ ] schema의 버전 번호 index를 unique로 바꾼다.
- [ ] 검증기와 검증기 테스트를 갱신한다.
- [ ] 네 서비스에 `P2002` 충돌 변환을 더한다.
- [ ] 충돌 경로를 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- **DB 연결, migration 적용, seed 실행, db push, reset, migrate dev**
- 새 migration 파일 추가
- 성가대 곡목 `sort_order` 유일 제약 추가
- 사전 조회로 중복을 막는 방식
- 새 permission code·테이블·필드·enum 추가
- Controller·Guard 배선, OpenAPI, 프론트 선행

### 완료 조건

```text
npm --prefix backend run verify
npm --prefix backend test -- --runInBand worship
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 두 제약은 2026-08-05 사용자 결정으로 확정됐다.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/prisma/migrations/20260804000000_init/migration.sql` | 성가대 배정 활성 unique 블록 추가, 버전 번호 index를 unique로 교체 |
| `backend/prisma/schema.prisma` | `PracticeItemVersion`의 `@@index`를 `@@unique`로 교체 |
| `backend/scripts/verify-migration.mjs` | `REQUIRED_PLAIN_UNIQUES` 신설, 활성 unique 목록에 성가대 항목 추가 |
| `backend/scripts/verify-migration.test.mjs` | 검증기 기대값에 `plainUniques` 추가 |
| `backend/src/worship/lineups/choir-lineup-assignment.service.*` | 추가·수정·복원에 `P2002` 충돌 변환, 클래스 주석 정정 |
| `backend/src/worship/practice/practice-item-version.service.*` | `MANUAL_EDIT` 생성에 충돌 변환 |
| `backend/src/worship/practice/practice-setlist-sync.service.*` | `SETLIST_SYNC` 생성에 충돌 변환 |
| `backend/src/worship/practice/practice-room.service.*` | 방 생성 v1에 충돌 변환 |
| `docs/현암교회-데이터모델.md` | §3.13에 성가대 배정 유일과 곡목 순서 비유일 서술 추가 |
| `docs/현암교회-정책.md` | §9.11·§9.10·§9.13 서술 정정 |
| `docs/현암교회-구현계획.md`·`docs/현암교회-구현진행.md` | P3-30 완료와 P3 종료 기록 |
| `docs/작업지시/P3-30-migration-uniques.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend run verify                   → 통과
  migration 정적 검증: 활성 unique 20개, 일반 unique 1개
npm --prefix backend test -- --runInBand worship  → 21 suites / 309 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  backend jest       84 suites / 919 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **init migration을 제자리에서 고쳤다.** 이 저장소는 DB 명령을 0건 실행했고 init은 한 번도 적용된 적이 없다. 적용 이력이 있었다면 덧붙이는 migration을 만들어야 하지만, 없는 이력에 맞춘 보정 migration은 나중에 읽는 사람을 혼란스럽게 한다.
- **버전 번호는 활성 조건 없는 일반 unique로 두었다.** 다른 18개와 달리 `active_unique_key`를 쓰지 않는다. [데이터모델 §8.3](../현암교회-데이터모델.md)이 "버전 행은 수정·삭제하지 않는 스냅샷"이라고 정해 소프트 삭제가 없으므로 활성 조건이 의미가 없다. 검증기에 `REQUIRED_PLAIN_UNIQUES`를 따로 만들어 두 종류를 구분했다.
- **같은 컬럼에 index와 unique를 함께 두지 않았다.** unique index가 조회 인덱스 역할을 겸한다. 기존 `@@index`를 지우지 않고 unique만 더하면 중복 인덱스가 남는다.
- **사전 조회로 막지 않았다.** 네 서비스 모두 삽입 전에 중복을 조회하지 않고 `P2002`를 잡는다. 사전 조회는 조회와 삽입 사이에 경쟁 구간을 남기고, DB 제약이 유일한 진실이다. 유일 제약이 아닌 오류는 그대로 올려 DB 장애를 중복으로 오해하지 않게 했다.
- **성가대 곡목 `sort_order`는 그대로 두었다.** 사용자가 "앵콜곡으로 후반부에 다시 넣을 수 있다"는 이유로 열어두기를 택했다. 찬양팀과 다른 이 비대칭이 실수가 아니라 의도임을 데이터모델과 정책에 적었다.
- **뒤집힌 테스트를 지우지 않고 바꿨다.** P3-22의 "중복을 막지 않는다" 테스트는 이제 틀렸다. 지우는 대신 "충돌로 처리한다"로 바꾸고, 사전 조회를 하지 않는다는 별도 테스트를 남겼다. 두 성질이 다르기 때문이다.
- **검증기 자체 테스트가 먼저 실패했다.** `plainUniques`를 결과에 더하자 기대값 비교가 깨졌다. 검증기를 검증하는 층이 실제로 동작한다는 뜻이라 그대로 두고 기대값을 갱신했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

1. `ChoirLineupAssignmentService`의 클래스 주석이 "활성 유일 서술이 없어 중복을 막지 않는다"로 남아 있었다. 이제 사실과 반대라 정정했다.
2. P3-22의 중복 허용 테스트가 새 제약과 모순됐다. 충돌 처리 테스트로 바꾸고 사전 조회 부재 테스트를 분리했다.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| migration을 실제 DB에 적용하고 제약이 의도대로 동작하는지 확인 | 사용자 승인 + allowlist 통과 후 DB 스텝 |
| `active_unique_key` 생성 컬럼이 Prisma schema에 표현되지 않아 schema만 보면 활성 unique를 알 수 없다 | P4 이후 문서화 방식 재검토 |

### 판정

- 완료
