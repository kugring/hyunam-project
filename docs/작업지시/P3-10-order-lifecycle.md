# P3-10 · 주문 완료·취소·환불 상태 전이

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-09 완료 (`dc43f27`) |
| 브랜치 | `codex/p3-10-order-lifecycle` |
| 상태 | 구현 중 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

활성 keeper User만 주문을 `WAITING → COMPLETED`, `WAITING → CANCELLED`, `COMPLETED → REFUNDED`로 전이하게 한다. 상태 CAS, 불변 이력, 포인트 반환 원장, Wallet CAS, 주간 무료 REVERSED, AuditLog, Outbox를 Serializable transaction 하나로 묶고 각 전이 command를 멱등 재생·충돌 판정한다.

### 입력

- `docs/현암교회-아키텍처결정.md` §9, §10.1
- `docs/현암교회-데이터모델.md` §6.2, §6.6, §6.7
- `docs/현암교회-정책.md` §1.3, §4.1, §4.4, §5, §6.1, §8
- `docs/현암교회-기술스펙.md` §6.1
- P3-07 transaction-client 불변 원장
- P3-09 포인트 주문·주간 무료 APPLIED 기반

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/orders/index.ts`
- `backend/src/jraum/orders/order.errors.ts`
- `backend/src/jraum/orders/order-lifecycle.service.ts`
- `backend/src/jraum/orders/order-lifecycle.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-ERD.md`
- `docs/작업지시/P3-10-order-lifecycle.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. `CafeOrderStatusHistory`에 nullable `idempotency_key VARCHAR(120) UNIQUE`와 nullable `idempotency_fingerprint CHAR(64)`를 추가한다. 최초 WAITING 이력은 둘 다 null이고 외부 상태 전이만 값을 가진다.
2. fingerprint는 action, order ID, actor User ID, 정규화한 reason을 canonical JSON SHA-256한다. occurredAt은 재시도마다 달라질 수 있으므로 포함하지 않는다.
3. 허용 전이는 COMPLETE: WAITING→COMPLETED, CANCEL: WAITING→CANCELLED, REFUND: COMPLETED→REFUNDED뿐이다. CANCELLED·REFUNDED는 최종이며 과거 상태로 되돌리지 않는다.
4. actor는 활성 User이면서 그 User 소유의 활성 USER CafeAccount `is_keeper=true`여야 한다. PIN CafeAccount 세션만으로는 전이할 수 없다.
5. 현재 주문과 기대 상태를 읽은 뒤 `updateMany(id, expected status, deleted_at=null)` CAS로 정확히 한 행만 갱신한다. 대상 시각 필드 하나만 occurredAt으로 설정하고 다른 상태 시각은 바꾸지 않는다.
6. POINT 주문 CANCEL은 `ORDER_CANCELLATION`, REFUND는 `ORDER_REFUND`로 주문 총액을 같은 Wallet에 반환한다. CUSTOMER_WALLET CREDIT·SALES_CLEARING DEBIT이며 원장 source는 CAFE_ORDER다.
7. CASH 또는 총액 0 주문은 반환 원장과 Wallet version 변경을 만들지 않는다. COMPLETE는 결제수단과 무관하게 원장을 만들지 않는다.
8. CANCEL·REFUND 대상 주문에 미보정 WEEKLY_FREE APPLIED가 있으면 같은 transaction에서 원 APPLIED를 가리키는 REVERSED 한 행을 같은 amount로 추가한다. COMPLETE에는 보정하지 않는다.
9. 같은 idempotency key·fingerprint는 StatusHistory의 최초 전이 결과를 재생하고 다른 fingerprint는 충돌이다. P2002 race도 commit된 이력을 다시 읽어 replay/conflict로 판정한다.
10. 모든 성공 전이는 changed_by_user_id·reason·occurred_at을 가진 불변 StatusHistory, AuditLog, `CAFE_ORDER_STATUS_CHANGED` Outbox를 기록한다.
11. 상태·원장·주간 무료·감사·Outbox 중 하나라도 실패하면 전체 transaction을 rollback한다. P2034와 CAS 0행은 재시도 가능한 동시성 충돌로 정규화한다.

### 작업 내용

- [x] 상태 이력 멱등성 필드와 schema·migration·문서·정적 verifier를 정합화한다.
- [x] keeper actor와 action별 허용 from/to 상태를 fail-closed 검증한다.
- [x] 상태 updateMany CAS와 대상 timestamp·불변 StatusHistory를 구현한다.
- [x] POINT 취소·환불 반환 원장과 CASH·0원 무분개를 구현한다.
- [x] WEEKLY_FREE APPLIED→REVERSED 보정 이력을 구현한다.
- [x] AuditLog·Outbox와 전체 원자 rollback 경계를 구현한다.
- [x] 멱등 replay/conflict·P2002·P2034·CAS 경쟁·DB 오류를 테스트한다.
- [x] backend migration verifier·generate·lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 상태 직접 되돌리기·이력 수정·삭제
- CANCELLED·REFUNDED 후속 전이
- 현금 요청·충전·Controller·Guard 선행
- WeeklyFreeUsage APPLIED 수정·삭제
- 0원 원장 분개
- transaction 밖 실시간 발송

### 완료 조건

```text
npm.cmd --prefix backend run prisma:generate
npm.cmd --prefix backend run verify:migration
npm.cmd --prefix backend test -- --runInBand ledger-posting order-lifecycle
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 상태별 반환 원장 유형, 주간 무료 REVERSED, keeper 재검증과 상태 이력 멱등성은 확정 정책을 구현하는 기술 기본값이다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/orders/index.ts`
- `backend/src/jraum/orders/order.errors.ts`
- `backend/src/jraum/orders/order-lifecycle.service.ts`
- `backend/src/jraum/orders/order-lifecycle.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-ERD.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-10-order-lifecycle.md`

### 게이트

```text
prisma:generate 통과 · DB 연결 없음
schema 계약 59 모델 · 573 필드 통과
migration 정적 검증 59 table · 573 컬럼 · CHECK 9 · 활성 unique 19 · 원장 unique 2 · 주문 unique 2 통과
P3-10 집중 Jest 2 suites · 26 tests 통과
backend lint · build 통과
root gate 통과 · backend 50 suites / 413 tests · frontend verify/build 통과
git diff --check 통과
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- 최초 WAITING 상태 이력은 외부 command가 아니므로 멱등 필드를 null로 유지하고 COMPLETE·CANCEL·REFUND만 key·fingerprint를 저장했다.
- 주간 무료 REVERSED는 APPLIED의 week_start·amount를 그대로 복제하고 원행을 수정하지 않았다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- COMPLETE replay가 이후 REFUND의 주간 무료 REVERSED를 잘못 반환하지 않도록 완료 이력은 보정 조회를 생략했다.
- COMPLETE가 미보정 APPLIED를 보존하는 회귀 테스트를 명시적으로 추가했다.
- 음수 주문 총액·중복 APPLIED·삭제 Wallet을 반환 전에 fail-closed했다.

#### DEFER

- 현금 요청 생성·수납 확인·만료 worker는 P3-11에서 구현한다.
- 충전 요청·직접 충전과 API Controller·Guard는 후속 스텝에서 구현한다.

### 판정

- 구현 완료 · Codex 자체 검토 통과
