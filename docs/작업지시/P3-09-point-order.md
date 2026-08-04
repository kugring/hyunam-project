# P3-09 · 포인트 주문·스냅샷·원장 결제

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-08 완료 (`a9ef6f0`) |
| 브랜치 | `codex/p3-09-point-order` |
| 상태 | 구현 중 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

포인트 주문 세션에서 확정된 CafeAccount ID와 메뉴·수량·옵션 ID만 받아 현재 카탈로그·Promotion·주간 무료를 Serializable transaction 안에서 다시 계산한다. 주문·품목·옵션·할인·최초 상태·주간 무료 APPLIED·복식 원장 결제·Wallet CAS·Outbox를 원자적으로 기록하고, 동일 idempotency key는 같은 command에만 최초 결과를 재생한다.

### 입력

- `docs/현암교회-아키텍처결정.md` §10
- `docs/현암교회-데이터모델.md` §4.6, §6.2~§6.7
- `docs/현암교회-정책.md` §1.3, §4, §5, §6
- `docs/현암교회-기술스펙.md` §6.1
- P3-06 point order session 기반
- P3-07 불변 복식 원장·Wallet CAS 기반
- P3-08 서버 견적·주간 무료 가능성 기반

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/index.ts`
- `backend/src/jraum/catalog/pricing-quote.service.ts`
- `backend/src/jraum/catalog/pricing-quote.service.spec.ts`
- `backend/src/jraum/ledger/ledger-posting.service.ts`
- `backend/src/jraum/ledger/ledger-posting.service.spec.ts`
- `backend/src/jraum/orders/index.ts`
- `backend/src/jraum/orders/order.errors.ts`
- `backend/src/jraum/orders/point-order.service.ts`
- `backend/src/jraum/orders/point-order.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-ERD.md`
- `docs/작업지시/P3-09-point-order.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. `CafeOrder`에 `idempotency_key VARCHAR(120) UNIQUE`와 `idempotency_fingerprint CHAR(64)`를 추가한다. 원장 key만으로는 총액 0 주문을 표현하거나 주문 command 충돌을 판정할 수 없으므로 주문이 자체 멱등성의 진실 원천이다.
2. fingerprint는 정규화된 CafeAccount ID, line 순서·client line ID·menu ID·수량·정렬된 option ID, 선택적 재주문 원본 ID를 canonical JSON으로 SHA-256한다. 같은 key·같은 fingerprint는 최초 주문을 재생하고 다른 fingerprint는 충돌이다.
3. 주문 번호는 `PO-` + UUID v4의 39자 불투명 값으로 생성한다. 의미 있는 시간·순번을 인코딩하지 않으며 충돌은 transaction 전체를 실패시킨다.
4. `PricingQuoteService`와 `LedgerPostingService`에 기존 독립 호출을 보존하는 명시적 transaction-client 경계를 추가한다. 주문 서비스가 연 트랜잭션 안에서만 견적 재계산과 원장 결제를 호출하며 nested transaction을 만들지 않는다.
5. 활성 CafeAccount와 Wallet을 확인하고 `pin_change_required=false`여야 한다. 포인트 주문은 `payment_method=POINT`, `cafe_account_id` 필수, `call_name`·`created_by_user_id`는 null이다.
6. 주문 요청은 가격·합계를 받지 않는다. P3-08 입력과 같이 client line ID, menu ID, quantity, option ID만 받고 transaction 내부의 활성 메뉴·옵션·Promotion·주간 이력으로 다시 계산한다.
7. CafeOrder·Item·ItemOption·Adjustment·StatusHistory의 이름·가격·조건·할인 배분을 견적 결과로 스냅샷한다. 최초 상태 이력은 `from_status=null`, `to_status=WAITING`, 변경 User 없음이다.
8. 적용된 WEEKLY_FREE가 있으면 같은 transaction에서 미보정 APPLIED를 다시 확인한 견적 결과를 바탕으로 `WeeklyFreeUsage(APPLIED)` 한 행을 기록한다. 같은 계정·서울 일요일 주차의 동시 요청은 Serializable 충돌로 하나만 성공한다.
9. `total_amount > 0`이면 ORDER_PAYMENT로 Wallet을 차감하고 CUSTOMER_WALLET DEBIT·SALES_CLEARING CREDIT을 기록한다. `total_amount=0`이면 0원 분개와 Wallet version 변경을 만들지 않으며 주문 자체 idempotency로 재생한다.
10. 주문 Outbox `CAFE_ORDER_CREATED`는 주문 ID·상태·결제수단·총액·발생 시각을 담는다. 원장 결제가 있으면 기존 `CAFE_WALLET_BALANCE_CHANGED`도 같은 commit 뒤 전달된다.
11. 선택적 `reorderedFromOrderId`는 같은 CafeAccount 소유의 활성 REFUNDED 포인트 주문만 허용한다. 현재 메뉴 ID·옵션 ID·수량은 요청에서 다시 받고 현재 가격으로 계산한다.
12. P2002는 기존 idempotency 결과가 있으면 fingerprint를 비교해 replay/conflict로 정규화하고, P2034는 재시도 가능한 주문 동시성 충돌로 반환한다. DB 오류는 성공으로 바꾸지 않는다.

### 작업 내용

- [x] CafeOrder 멱등성 필드와 schema·init migration·문서·정적 verifier를 정합화한다.
- [x] PricingQuoteService와 LedgerPostingService의 transaction-client 합성 경계를 추가한다.
- [x] 포인트 주문 입력 정규화·fingerprint·replay/conflict를 구현한다.
- [x] 활성 계정·PIN 변경 완료·Wallet·재주문 원본 경계를 검증한다.
- [x] transaction 내부 서버 견적과 주문·품목·옵션·할인·상태 스냅샷을 구현한다.
- [x] 주간 무료 APPLIED와 원장 결제·Wallet CAS·Outbox를 같은 transaction에 묶는다.
- [x] 0원 주문·잔액 부족·동시성·고유성·DB 장애를 fail-closed 테스트한다.
- [x] backend migration verifier·generate·lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- client 가격·합계·할인·주차 신뢰
- nested transaction
- 0원 원장 분개
- 주문 상태 완료·취소·환불 선행
- 현금 요청·충전·Controller·Guard 선행
- WeeklyFreeUsage 삭제·갱신

### 완료 조건

```text
npm.cmd --prefix backend run prisma:generate
npm.cmd --prefix backend run verify:migration
npm.cmd --prefix backend test -- --runInBand ledger-posting pricing-quote point-order
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 총액 0 주문의 무분개 처리, 주문 자체 멱등 key·fingerprint, UUID 주문 번호는 기존 불변 원장·멱등 정책을 만족시키는 기술 기본값이다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/index.ts`
- `backend/src/jraum/catalog/pricing-quote.service.ts`
- `backend/src/jraum/catalog/pricing-quote.service.spec.ts`
- `backend/src/jraum/ledger/ledger-posting.service.ts`
- `backend/src/jraum/ledger/ledger-posting.service.spec.ts`
- `backend/src/jraum/orders/index.ts`
- `backend/src/jraum/orders/order.errors.ts`
- `backend/src/jraum/orders/point-order.service.ts`
- `backend/src/jraum/orders/point-order.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-ERD.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-09-point-order.md`

### 게이트

```text
prisma:generate 통과 · DB 연결 없음
schema 계약 59 모델 · 571 필드 통과
migration 정적 검증 59 table · 571 컬럼 · CHECK 9 · 활성 unique 19 · 원장 unique 2 · 주문 unique 1 통과
P3-09 집중 Jest 3 suites · 32 tests 통과
backend lint · build 통과
root gate 통과 · backend 49 suites / 398 tests · frontend verify/build 통과
git diff --check 통과
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- 총액 0 포인트 주문은 CafeOrder 멱등 key·fingerprint로 재생하고 0원 원장·Wallet version 증가는 만들지 않는 기본값을 적용했다.
- 주간 무료 동시 확정은 MySQL Serializable의 indexed range 충돌과 P2034 정규화로 한 요청만 성공하게 했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 기존 견적·원장 서비스에 외부 transaction client 경계를 추가하고 독립 호출은 그대로 유지해 nested transaction을 제거했다.
- option ID를 정렬한 canonical fingerprint로 의미가 같은 주문의 배열 순서 차이를 정규화했다.
- CafeOrder 자체 idempotency key·fingerprint와 migration unique 정적 검증을 추가해 원장 없는 0원 주문도 재생하도록 했다.

#### DEFER

- WAITING 이후 완료·취소·환불, 반환 원장과 주간 무료 REVERSED는 P3-10에서 구현한다.
- 현금 요청·충전과 API Controller·Guard는 후속 스텝에서 구현한다.

### 판정

- 구현 완료 · Codex 자체 검토 통과
