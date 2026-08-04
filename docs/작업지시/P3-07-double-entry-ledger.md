# P3-07 · CafeWallet·불변 복식 원장·멱등성·대사

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-06 완료 (`a62266b`) |
| 브랜치 | `codex/p3-07-double-entry-ledger` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

CafeAccount 생성 transaction에서 0원 CafeWallet과 CUSTOMER_WALLET 원장 계정을 함께 만들고, 모든 포인트 증감을 불변 복식 분개·낙관적 wallet version·전역 idempotency key로 처리한다. 회계 오류 REVERSAL과 원장 기준 대사를 제공하되 불일치를 자동 덮어쓰지 않는다.

### 입력

- `docs/현암교회-아키텍처결정.md` §9, §13
- `docs/현암교회-데이터모델.md` §4.2~§4.5, §10
- `docs/현암교회-정책.md` §1.3, §5
- `docs/현암교회-기술스펙.md` §2, §7
- P1-03 init migration·seed 정적 검증 계약
- P3-05 CafeAccount lifecycle

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/prisma/seed-data.json`
- `backend/prisma/seed.ts`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/index.ts`
- `backend/src/jraum/accounts/index.ts`
- `backend/src/jraum/accounts/cafe-account-lifecycle.service.ts`
- `backend/src/jraum/accounts/cafe-account-lifecycle.service.spec.ts`
- `backend/src/jraum/ledger/index.ts`
- `backend/src/jraum/ledger/ledger.errors.ts`
- `backend/src/jraum/ledger/ledger-posting.service.ts`
- `backend/src/jraum/ledger/ledger-posting.service.spec.ts`
- `backend/src/jraum/ledger/ledger-reconciliation.service.ts`
- `backend/src/jraum/ledger/ledger-reconciliation.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-ERD.md`
- `docs/작업지시/P3-07-double-entry-ledger.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. `POINT_ISSUANCE`, `SALES_CLEARING`, `ADJUSTMENT`는 전역 시스템 계정이며 유형별 활성 행을 정확히 하나 둔다. init seed가 세 행을 idempotent하게 보장하고 수동 migration의 활성 unique가 동시 중복을 차단한다. `CUSTOMER_WALLET`은 이 단일성 대상이 아니다.
2. 고객 지갑 원장 계정은 credit-normal이다. `CafeWallet.balance = CUSTOMER_WALLET credit 합계 - debit 합계`로 대사한다.
3. CafeAccount 생성 transaction 안에서 CUSTOMER_WALLET 계정 생성 → 0원 Wallet 생성 → 원장 계정의 `cafe_wallet_id` 연결 순으로 순환 FK를 완성한다. 중간 실패는 계정까지 전부 롤백한다.
4. 계정 삭제·복원은 과거 Wallet·원장을 삭제·복원하지 않는다. 활성 CafeAccount 경계를 통해 접근을 차단하고 복원 시 기존 Wallet을 그대로 재사용한다.
5. 거래별 wallet 변화와 상대 계정은 다음으로 고정한다.
   - `POINT_CHARGE`: wallet 증가, POINT_ISSUANCE
   - `ORDER_PAYMENT`: wallet 감소, SALES_CLEARING
   - `ORDER_CANCELLATION`·`ORDER_REFUND`: wallet 증가, SALES_CLEARING
   - `MANUAL_ADJUSTMENT`: 0이 아닌 양·음 변화, ADJUSTMENT
   - `REVERSAL`: 원거래 분개 방향을 전부 반대로 기록
6. wallet 증가 시 CUSTOMER_WALLET credit, 감소 시 debit으로 기록하고 상대 분개는 반대 방향이다. 거래별 debit·credit 합계가 다르면 생성하지 않는다.
7. Wallet은 `id + version + deleted_at` CAS update를 사용한다. 결과 잔액이 음수면 거부하며 원장·wallet·Outbox를 하나의 Serializable transaction에 둔다.
8. idempotency key는 trim 후 1~120자다. 최초 command의 의미 fingerprint를 metadata에 저장하고 같은 key·같은 command는 최초 결과를 반환하며, 같은 key·다른 command는 conflict다.
9. 원장 transaction·entry는 update·delete 경로를 만들지 않는다. REVERSAL은 원거래당 최대 한 건이며 DB unique와 application 검증을 함께 사용하고 주문 상태는 변경하지 않는다.
10. 대사는 활성 CUSTOMER_WALLET 분개의 credit-debit 합계와 Wallet.balance를 비교한다. 불일치는 AuditLog·Outbox 알림을 남기되 Wallet을 자동 수정하지 않는다.
11. 시스템 계정 seed와 수동 migration은 파일만 정적 검증한다. 이번 스텝에서 DB 연결·migration 적용·seed 실행은 하지 않는다.

### 작업 내용

- [x] 원장 방향·시스템 계정 단일성·REVERSAL 단일성 문서를 정합화한다.
- [x] init migration 활성 unique와 system ledger seed 3종의 정적 verifier를 확장한다.
- [x] CafeAccount 생성에 Wallet·CUSTOMER_WALLET 원자 provisioning을 연결한다.
- [x] 거래 유형·방향·잔액·복식 합·actor·source 입력을 fail-closed 검증한다.
- [x] version CAS·불변 분개·Outbox·멱등 replay/conflict를 구현한다.
- [x] 원거래 방향 반전과 중복 REVERSAL 차단을 구현한다.
- [x] 대사 일치·불일치·감사 알림·무수정 경계를 구현한다.
- [x] backend migration verifier·lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, Prisma generate, migration 적용·삭제, seed 실행, db push, reset
- 원장 transaction·entry update 또는 soft-delete API
- Wallet.balance 직접 변경 API
- 부동소수점·JavaScript Number 금액 계산
- idempotency 충돌을 최초 결과로 가장
- 대사 불일치 자동 수정
- 주문·충전 요청·Controller·Guard 선행

### 완료 조건

```text
npm.cmd --prefix backend run verify:migration
npm.cmd --prefix backend test -- --runInBand cafe-account-lifecycle ledger-posting ledger-reconciliation
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
DB 연결·generate·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 시스템 원장 계정 단일성, credit-normal 지갑, 낙관적 version, idempotency fingerprint는 문서의 복식 원장·단일 진실 원천을 구현하기 위한 기술 기본값이다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/prisma/seed-data.json`
- `backend/prisma/seed.ts`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/index.ts`
- `backend/src/jraum/accounts/index.ts`
- `backend/src/jraum/accounts/cafe-account-lifecycle.service.ts`
- `backend/src/jraum/accounts/cafe-account-lifecycle.service.spec.ts`
- `backend/src/jraum/ledger/index.ts`
- `backend/src/jraum/ledger/ledger.errors.ts`
- `backend/src/jraum/ledger/ledger-posting.service.ts`
- `backend/src/jraum/ledger/ledger-posting.service.spec.ts`
- `backend/src/jraum/ledger/ledger-reconciliation.service.ts`
- `backend/src/jraum/ledger/ledger-reconciliation.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-ERD.md`
- `docs/작업지시/P3-07-double-entry-ledger.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 게이트

```text
npm.cmd --prefix backend run verify:migration
PASS: table 59, 컬럼 568, CHECK 9, 활성 unique 19, 원장 unique 2

npm.cmd exec -- tsc --noEmit --target ES2022 --module commonjs --esModuleInterop --resolveJsonModule --skipLibCheck prisma/seed.ts (cwd: backend/)
PASS

npm.cmd --prefix backend test -- --runInBand cafe-account-lifecycle ledger-posting ledger-reconciliation
PASS 3 suites, 26 tests

npm.cmd --prefix backend run lint
PASS

npm.cmd --prefix backend run build
PASS

npm.cmd run gate
문서 링크: 48 files, 46 relative links
backend: PASS 45 suites, 356 tests
frontend verify:tokens: PASS
frontend verify:a11y: PASS (기존 보류 대비 7쌍 유지)
frontend build: PASS

git diff --check
PASS
```

### 지시서와 달라진 점

- 없음

### 판단이 필요했던 지점

- 문서에는 거래에 필수인 시스템 원장 계정의 생성 경로와 활성 단일성이 없었다. 운영 선택이 아닌 복식 원장 불변식으로 판단해 POINT_ISSUANCE·SALES_CLEARING·ADJUSTMENT 3종을 init seed에 추가하고 generated active unique로 중복을 차단했다.
- CUSTOMER_WALLET을 credit-normal로 고정해 Wallet.balance를 credit-debit로 대사하고, 충전·결제·취소·환불·조정의 방향을 거래 유형별로 검증했다.
- 순환 FK는 CUSTOMER_WALLET 계정 → Wallet → 원장 계정 역참조 순으로 같은 transaction에서 완성했다. nullable `cafe_wallet_id`에도 unique를 추가해 역방향 일대일을 DB가 강제한다.
- idempotency fingerprint에는 command 의미를 포함하고 처리 시각은 제외했다. 재시도 시각이 달라도 같은 command는 최초 결과를 반환하지만 금액·source·actor·metadata가 달라지면 conflict다.
- 대사 불일치는 AuditLog·Outbox만 추가하고 Wallet.balance를 변경하지 않는다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- Wallet–CUSTOMER_WALLET 역방향 FK에 nullable unique가 빠진 점을 보강하고 migration verifier가 이를 직접 검사하게 했다.
- 거래 후 balance와 version의 signed BIGINT 상한을 추가 검증하고 경계 테스트를 보강했다.
- JSON seed의 문자열 account_type을 Prisma enum으로 명시 변환하고 seed 파일 단독 TypeScript 검사를 통과시켰다.

#### DEFER

- PointChargeRequest·CafeOrder가 LedgerPostingService를 호출하는 업무 transaction 조합은 각 후속 도메인 스텝에서 구현한다.
- 원장·대사 Controller, 강화 권한 Guard, 목록·상세 pagination은 P4 API 계약 스텝에서 구현한다.
- 전체 Wallet batch 대사 scheduler와 알림 소비자는 후속 worker·회복성 스텝에서 연결한다.
- init migration 적용과 seed 실행은 사용자 승인·테스트 DB allowlist가 있는 별도 작업으로 유지한다.

### 판정

- 완료
