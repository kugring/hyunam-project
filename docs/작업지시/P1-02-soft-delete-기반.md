# P1-02 · timestamps·soft-delete repository/extension

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P1-01 완료 (`b59dfbf`) |
| 브랜치 | `codex/p1-02-soft-delete` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

모든 모델에 이미 반영된 공통 timestamps를 전제로, 일반 최상위 활성 조회를 보조하는 명시적 Prisma query extension과 도메인 repository가 재사용할 soft-delete 기반을 구현한다. 삭제·복원은 물리 삭제 없이 `deleted_at`만 변경하며, 중첩 관계·권한·복원 충돌·연관 트랜잭션은 이후 도메인 서비스 책임으로 남긴다.

### 입력

- `docs/현암교회-아키텍처결정.md` §2 공통 영속성·삭제·복원
- `docs/현암교회-기술스펙.md` §2 API 공통 계약, §14 구현 순서, §15 복원 구현 기준
- `docs/현암교회-구현계획.md` §P1 데이터 기반
- `backend/prisma/schema.prisma`의 공통 `created_at`, `updated_at`, `deleted_at` 계약

`backend/src-legacy/`, `backend/test-legacy/`, `_legacy-reference/`, 기존 migration·seed는 입력이 아니다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/common/persistence/soft-delete.types.ts`
- `backend/src/common/persistence/soft-delete.query.ts`
- `backend/src/common/persistence/soft-delete.extension.ts`
- `backend/src/common/persistence/soft-delete.repository.ts`
- `backend/src/common/persistence/soft-delete.spec.ts`
- `backend/src/common/persistence/index.ts`
- `docs/작업지시/P1-02-soft-delete-기반.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. 활성 조건은 오직 `deleted_at = null`, 삭제 조건은 `deleted_at != null`이다.
2. 일반 조건 결합은 기존 `where`를 변경하지 않고 `AND`로 감싸 호출자가 전달한 `OR`·`NOT` 의미를 보존한다. `findUnique*`는 Prisma의 고유 키 최상위 제약을 지키기 위해 기존 unique 조건을 최상위에 보존하고 `deleted_at = null`을 같은 레벨에 추가한다.
3. query extension은 `$allModels`의 최상위 read operation만 보조한다. raw query·mutation·중첩 relation에는 개입하지 않는다.
4. extension은 명시적으로 `$extends`한 client에서만 활성화한다. 감사 조회·복원용 base client까지 전역 오염시키지 않는다.
5. 공통 repository는 모든 모델의 `BigInt id` 계약을 사용해 단일 행 활성 조회·소프트 삭제·복원을 제공한다.
6. 삭제·복원 mutation은 `updateMany`와 현재 삭제 상태 조건을 함께 사용해 멱등적으로 0건 또는 1건을 반환한다.
7. 삭제 시각은 테스트 가능한 `Clock`을 주입하고 기본값은 현재 시각이다. 복원은 `deleted_at = null`만 설정한다.
8. repository delegate는 구조적 포트로 정의한다. 이후 도메인 repository가 일반 Prisma client 또는 서비스가 연 트랜잭션 client를 어댑트한다.
9. 연관 행 삭제·복원, 활성 고유성 충돌 검사, 권한 검사, Outbox 기록은 공통 repository가 숨기지 않고 이후 도메인 서비스가 하나의 트랜잭션에서 수행한다.
10. query extension은 `findUnique`, `findUniqueOrThrow`, `findFirst`, `findFirstOrThrow`, `findMany`, `count`, `aggregate`, `groupBy`만 활성 조회로 분류한다. write와 raw operation은 원본 인자를 그대로 전달한다.
11. Prisma client 생성과 애플리케이션 DI 연결은 이번 스텝에서 하지 않는다. extension 정의와 repository 포트만 제공한다.

### 작업 내용

- [x] 활성·삭제 조건을 불변 방식으로 합치는 순수 함수를 작성한다.
- [x] 최상위 read operation에만 활성 조건을 추가하는 Prisma query extension을 작성한다.
- [x] BigInt id 기반 활성 조회·삭제·복원 repository와 delegate 포트를 작성한다.
- [x] 입력 조건 불변성, `AND` 결합, read/write 분리, 삭제 시각, 멱등 삭제·복원을 단위 테스트한다.
- [x] 공통 persistence 공개 API를 `index.ts`로 제한한다.
- [x] backend lint·build·Jest와 루트 DB 비의존 gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- `backend/src-legacy/`·`backend/test-legacy/`·`_legacy-reference/` 읽기·복사
- 기존 migration·seed·migration_lock 삭제·수정·이동
- `prisma migrate`, `migrate deploy`, `db push`, `reset`, `seed`, `studio` 및 모든 DB 연결 명령 실행
- `prisma generate` 실행
- 물리 `delete`·`deleteMany` 호출 또는 DB cascade 구현
- query extension으로 mutation·raw query·중첩 relation을 자동 변경
- 복원 충돌·연관 트랜잭션·권한·Outbox를 공통 repository 안에 임의 구현
- P1-03 migration·seed 또는 P2 PrismaModule·config 선행 구현
- 문서에 없는 필드·테이블·enum·API 추가

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand soft-delete.spec.ts
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
migration·seed 변경 0건
산출물 밖 변경 0건
```

모든 검증은 DB 비의존이어야 하며 Prisma client 생성·DB 연결을 하지 않는다.

### 확인 필요

없음.

### 판단이 필요했던 지점

- 자동 전역 필터는 감사 조회·복원을 가리고 중첩 relation까지 안전하게 보장하지 못하므로, 일반 read 전용 확장과 명시적 repository를 분리한다.
- 연관 삭제·복원 트랜잭션과 활성 고유성 충돌은 도메인마다 다르므로 공통 기반에서 추상화하지 않는다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/common/persistence/soft-delete.types.ts`
- `backend/src/common/persistence/soft-delete.query.ts`
- `backend/src/common/persistence/soft-delete.extension.ts`
- `backend/src/common/persistence/soft-delete.repository.ts`
- `backend/src/common/persistence/soft-delete.spec.ts`
- `backend/src/common/persistence/index.ts`
- `docs/작업지시/P1-02-soft-delete-기반.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p1-02-soft-delete`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand soft-delete.spec.ts
통과: 1 suite, 27 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 29개·상대 링크 46개
- backend prisma 정적 validate·계약 12개·schema 59모델/568필드·금지 식별자·lint·build 통과
- backend Jest 2 suites·28 tests 통과
- frontend tokens·a11y·build 통과

git diff --check
통과

기존 migration·seed·migration_lock 변경
0건
```

`prisma validate`는 schema 정적 검증만 수행했다. Prisma client 생성, DB 연결, migration·deploy·push·reset·seed·studio 명령은 실행하지 않았다.

### 지시서와 달라진 점

- 최초 구현 자체 검토에서 Prisma `findUnique*`의 unique 키는 boolean operator 밖 최상위에 있어야 함을 확인했다. 일반 조회는 `AND` 결합을 유지하고 `findUnique*`만 unique 키와 `deleted_at = null`을 같은 최상위에 두도록 지시서와 구현을 함께 보정했다.
- Windows 샌드박스가 기존 파일용 패치 helper에서 반복 실패해, 패치 시도 후 정확 일치 UTF-8 치환으로 기존 문서를 갱신했다.

### 판단이 필요했던 지점

- extension은 `$extends`를 명시적으로 적용한 client에서만 동작하게 정의했다. 이후 P2 Prisma service가 일반 활성 조회 client와 감사·복원용 base client의 경계를 노출한다.
- `findUnique*`는 Prisma 5의 extended unique where 계약을 사용해 unique 키를 최상위에 유지하고 비고유 `deleted_at` 조건을 함께 둔다.
- repository mutation은 PK와 현재 삭제 상태를 조건으로 `updateMany`를 사용해 반복 요청을 오류가 아닌 `false`로 반환한다. PK 조건인데 2건 이상 변경되면 불변식 오류로 중단한다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- `findUnique*` 조건에서 unique 키가 `AND` 내부로 이동하던 초기 구현을 최상위 보존 방식으로 수정하고 회귀 테스트를 추가했다.

#### DEFER

- 중첩 relation의 활성 조건은 각 도메인 repository에서 명시한다.
- 연관 삭제·복원, 권한, 활성 고유성 충돌, Outbox는 각 도메인 서비스 트랜잭션에서 구현한다.
- base/active Prisma client의 Nest DI 연결은 P2 공통 인프라에서 구현한다.

### 판정

- 완료
