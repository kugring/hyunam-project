# P1-03 · 새 init migration·seed

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P1-02 완료 (`49b45f1`) |
| 브랜치 | `codex/p1-03-init-migration` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

현재 59모델 Prisma schema에서 새 MySQL init migration SQL을 정적으로 생성하고, Prisma로 표현할 수 없는 문서 CHECK·활성 행 유일성을 수동 보강한다. 이전 세대 migration·seed는 읽거나 삭제하지 않고 `backend/prisma-legacy/`에 그대로 이동 보존하며, 초기 직책·비밀이 아닌 카페 설정 seed를 새로 작성한다.

이번 스텝은 파일 생성과 정적 검증까지만 수행한다. DB 연결, migration 적용, seed 실행은 하지 않는다.

### 입력

- `docs/현암교회-아키텍처결정.md` §2, §3.2, §4, §5, §6, §8, §10.2, §12
- `docs/현암교회-데이터모델.md` §1~§10의 CHECK·활성 유일성·초기값
- `docs/현암교회-기술스펙.md` §13 환경설정, §14 구현 순서
- `docs/검증게이트.md`의 DB 비의존 routine gate와 승인된 테스트 DB 절차
- `backend/prisma/schema.prisma`

이전 `backend/prisma/migrations/`와 `backend/prisma/seed.ts`의 본문은 입력이 아니다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/prisma-legacy/migrations/**` — 이전 migration의 내용 변경 없는 Git 이동본
- `backend/prisma-legacy/seed.ts` — 이전 seed의 내용 변경 없는 Git 이동본
- `backend/prisma/migrations/migration_lock.toml`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/prisma/seed-data.json`
- `backend/prisma/seed.ts`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/package.json`
- `docs/검증게이트.md`
- `docs/작업지시/P1-03-init-migration-seed.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. 이전 migration 디렉터리와 seed는 삭제하지 않고 `prisma-legacy/`로 Git 이동한다. 본문을 읽거나 수정하지 않는다.
2. 새 init SQL의 기본 DDL은 `prisma migrate diff --from-empty --to-schema-datamodel ... --script`로 schema 파일끼리만 비교해 생성한다. 이 명령은 DB URL을 사용하거나 DB에 연결·적용하지 않는다.
3. 새 migration 식별자는 `20260804000000_init`, provider lock은 `mysql`이다.
4. 활성 행 유일성은 nullable 생성 컬럼 `active_unique_key = CASE WHEN deleted_at IS NULL THEN 1 ELSE NULL END`와 복합 unique index로 구현한다. 삭제 행은 key가 NULL이므로 같은 업무 키를 여러 번 보존할 수 있다.
5. `UserPermissionGrant`는 `scope_id`의 GLOBAL NULL을 0으로 정규화한 생성 컬럼과 활성 marker를 함께 사용한다.
6. 다음 활성 유일성을 migration에 둔다.
   - OAuth `(provider, provider_account_id)`
   - permission grant `(grantee_user_id, permission_code, scope_type, COALESCE(scope_id, 0), grant_source)`
   - Praise·Choir·Department·Other의 `team_id`
   - PraiseMember·ChoirMember·DepartmentMember·OtherMember의 조직+사용자
   - PraiseSetlistItem의 setlist+sort_order
   - PraiseLineupAssignment의 lineup+user+part
   - CafeAccount의 user, team, pin_lookup
   - CafeMenuOptionGroup의 menu+option_group
   - PracticeRoomItem의 room+praise source, room+choir source
7. 다음 문서 CHECK를 migration에 둔다.
   - permission scope와 scope_id nullability, 부여자≠수신자
   - CafeAccount USER/TEAM 소유자 배타성, keeper는 USER만
   - CafeLedgerEntry `amount > 0`
   - CafeOrder POINT/CASH 소유자·호출명 배타성
   - ChurchMedia source_type에 따른 URL/file 배타성
   - PracticeRoom의 Praise/Choir setlist 배타성
   - PracticeRoomItem의 Praise/Choir source 배타성
8. Team과 네 특화 테이블을 가로지르는 정확히 하나 불변식, 원장 거래의 차변=대변 합계, current_version 소유 일치는 행 단일 CHECK로 안전하게 표현할 수 없다. 문서대로 P3 애플리케이션 트랜잭션·무결성 검사 책임으로 남기고 migration이 거짓 보장을 하지 않는다.
9. seed는 사용자·계정·포인트·주문 같은 운영 데이터를 만들지 않는다.
10. ChurchPosition은 문서의 8개 code·authority_level을 seed한다. 일반 표시명은 `담임목사`, `목사`, `전도사`, `장로`, `권사`, `안수집사`, `집사`, `성도`, display_order는 삽입 여유를 둔 10 단위다.
11. CafeSetting은 문서에 기본값이 명시된 PIN 제한 4개, 충전 범위 3개, 주차 경계 1개만 seed한다. 기본값이 미확정인 TTS 3개는 만들지 않는다.
12. seed는 code/key 기준 upsert이며 기존 행을 재활성화한다. 사용자 비밀·credential은 포함하지 않는다.
13. routine gate에는 SQL·seed 내용을 읽는 정적 `verify:migration`만 추가한다. migration 적용·seed·generate 명령은 넣지 않는다.

### 작업 내용

- [x] P1-02 커밋 기준 전용 브랜치를 만든다.
- [x] 이전 migration·seed를 본문 확인 없이 `backend/prisma-legacy/`로 이동한다.
- [x] 현재 schema에서 DB 비연결 init SQL을 생성한다.
- [x] 활성 unique 생성 컬럼·index 18개와 CHECK 9개를 수동 보강한다.
- [x] 59개 table·공통 timestamps·FK와 금지 DDL을 검사하는 정적 verifier와 fixture test를 작성한다.
- [x] 직책 8개와 CafeSetting 기본값 8개의 seed data·upsert runner를 작성한다.
- [x] seed 허용 목록·값·비밀 부재를 정적 verifier로 검사한다.
- [x] routine backend gate에 `verify:migration`을 연결한다.
- [x] Prisma schema validate, migration 정적 검증, backend lint·build·Jest, root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- 이전 migration·seed 본문 읽기·복사·수정·삭제
- `backend/src-legacy/`·`backend/test-legacy/`·`_legacy-reference/` 읽기·복사
- DB URL을 source/target으로 쓰는 diff 또는 모든 DB 연결
- `prisma migrate dev`, `migrate deploy`, `db push`, `reset`, `seed`, `studio` 실행
- `prisma generate` 실행
- migration·seed를 실제 DB에 적용하거나 실행
- `DROP DATABASE`, `DROP TABLE`, `TRUNCATE`, 운영 데이터 `DELETE`를 새 init SQL에 추가
- 원장 합계·교차 테이블 불변식을 불완전한 trigger나 거짓 CHECK로 구현
- 미확정 TTS provider·voice·rate·credential seed
- P2 PrismaModule·config 또는 P3 도메인 구현 선행

### 완료 조건

```text
npm.cmd --prefix backend run prisma:validate
npm.cmd --prefix backend run test:contracts
npm.cmd --prefix backend run verify:migration
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
이전 migration·seed 삭제 0건(legacy 이동 보존)
DB 연결·적용·generate·seed 실행 0건
산출물 밖 변경 0건
```

### 확인 필요

없음.

### 판단이 필요했던 지점

- 문서가 실제 교회별 직책 표시명의 운영 세분화를 열어 두므로, seed는 code 의미에 맞는 가장 일반적인 한국어 표시명을 사용하고 관리 기능에서 변경 가능하게 둔다.
- TTS 기본값은 provider 결정 전이므로 seed하지 않는다. PIN·충전·주차의 문서 명시 기본값만 초기화한다.
- 교차 행·교차 테이블 합계 불변식은 MySQL CHECK로 완전 보장할 수 없어 P3 서비스와 통합 테스트 책임으로 남긴다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/prisma-legacy/migrations/20260721070338_init/migration.sql` — 이전 migration 내용 변경 없는 이동본
- `backend/prisma-legacy/migrations/migration_lock.toml` — 이전 lock 내용 변경 없는 이동본
- `backend/prisma-legacy/seed.ts` — 이전 seed 내용 변경 없는 이동본
- `backend/prisma/migrations/migration_lock.toml`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/prisma/seed-data.json`
- `backend/prisma/seed.ts`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/package.json`
- `docs/검증게이트.md`
- `docs/작업지시/P1-03-init-migration-seed.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p1-03-init-migration`

### 게이트

```text
DB 비연결 schema→SQL 정적 생성
prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script
성공: CREATE TABLE 59개, FK 104개

npm.cmd --prefix backend run prisma:validate
통과

npm.cmd --prefix backend run verify:migration
통과: table 59개, 물리 컬럼 568개, CHECK 9개, 활성 unique 18개

npm.cmd --prefix backend run test:contracts
통과: 15 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 30개·상대 링크 46개
- backend schema·migration·금지 식별자·lint·build 통과
- backend Jest 2 suites·28 tests 통과
- frontend tokens·a11y·build 통과

git diff --check
통과
```

정적 `migrate diff`는 `--from-empty`와 schema 파일만 사용했고 DB URL·DB 연결·적용이 없었다. `migrate dev`, `migrate deploy`, `db push`, `reset`, `seed`, `studio`, `generate`는 실행하지 않았다.

### 지시서와 달라진 점

- 정적 verifier를 table 이름 대조에서 끝내지 않고 59개 table의 물리 컬럼 568개까지 schema와 migration SQL로 전수 대조하도록 강화했다.
- Windows 샌드박스가 기존 파일용 패치 helper에서 반복 실패해, 패치 시도 후 정확 일치 UTF-8 치환으로 package·문서를 갱신하고 생성된 SQL 끝에 수동 제약을 추가했다.

### 판단이 필요했던 지점

- 삭제 행 중복 보존을 위해 각 대상 table에 nullable `active_unique_key` generated marker를 두고 업무 키와 복합 unique로 묶었다.
- GLOBAL permission의 NULL scope는 unique index에서 중복을 허용하므로 `active_grant_scope_id = COALESCE(scope_id, 0)` generated column으로 정규화했다.
- 직책 표시명은 code 의미의 일반 명칭을 사용하고 display_order는 향후 삽입 여유가 있는 10 단위로 정했다.
- TTS는 기본 provider·voice·rate가 미확정이므로 seed에서 제외했다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- migration verifier가 table 이름만 대조하던 초기 범위를 물리 컬럼 568개 전수 대조로 확대했다.
- package JSON 줄바꿈 치환 중 들어간 리터럴 escape를 즉시 복구하고 JSON parse·전체 gate를 다시 통과시켰다.

#### DEFER

- Team과 특화 table의 교차 테이블 정확히 하나 불변식은 P3 조직 생성 transaction·정기 무결성 검사에서 구현한다.
- 원장 차변·대변 합계와 지갑 투영 대사는 P3 원장 service·통합 테스트에서 구현한다.
- PracticeRoomItem.current_version 소유 일치는 P3 연습방 transaction·통합 테스트에서 구현한다.
- 새 migration 적용과 seed 실행은 사용자 승인과 테스트 DB allowlist가 필요한 별도 작업으로 남긴다.
- generated column은 Prisma schema 밖 수동 SQL이므로 이후 migration도 `verify:migration` registry를 유지한다.

### 판정

- 완료
