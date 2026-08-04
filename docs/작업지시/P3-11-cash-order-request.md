# P3-11 · 현금 주문 요청·5분 가격 보장·수납 확인

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-10 완료 (`c6673f6`) |
| 브랜치 | `codex/p3-11-cash-order-request` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

익명 키오스크의 현금 주문 버튼은 5분 가격 보장 `CashOrderRequest(WAITING)`만 만들고 CafeOrder를 만들지 않는다. keeper가 실제 수납을 확인할 때 DB 현재 시각·판매 가능 상태·저장 스냅샷을 재검증해 `CafeOrder(CASH, WAITING)`와 CONFIRMED를 원자 기록한다. 취소·만료도 CAS·멱등·Outbox로 영속화한다.

### 입력

- `docs/현암교회-아키텍처결정.md` §8, §10
- `docs/현암교회-데이터모델.md` §6
- `docs/현암교회-정책.md` §1.3, §4.3, §4.6, §8
- `docs/현암교회-기술스펙.md` §6.2
- P3-08 서버 견적 기반
- P3-09 주문 스냅샷 기반

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/orders/index.ts`
- `backend/src/jraum/orders/order.errors.ts`
- `backend/src/jraum/orders/cash-order-request.service.ts`
- `backend/src/jraum/orders/cash-order-request.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-ERD.md`
- `docs/작업지시/P3-11-cash-order-request.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. CashOrderRequest에 생성 command용 `idempotency_fingerprint CHAR(64)`와 nullable 해결 command용 `resolution_idempotency_key VARCHAR(120) UNIQUE`, `resolution_idempotency_fingerprint CHAR(64)`를 추가한다.
2. 생성 fingerprint는 call name과 정규화한 line·menu·quantity·option IDs, 해결 fingerprint는 action·request ID·actor를 canonical SHA-256한다. 같은 key의 다른 command는 충돌이다.
3. request 번호는 `CR-` + UUID v4 39자다. `expires_at = createdAt + 5분`은 상수이며 client 입력·CafeSetting을 사용하지 않는다.
4. 생성 transaction은 CASH 서버 견적과 schema_version 1 cart snapshot, WAITING request, `CASH_ORDER_REQUEST_CREATED` Outbox만 기록한다. CafeOrder·원장·Wallet을 만들지 않는다.
5. cart snapshot은 선택 ID·수량과 이름·가격·line 합계·적용 Promotion·cart 합계를 BIGINT 10진 문자열로 저장한다. 확인 시 엄격 파싱하고 자체 합계 불변식을 재검사한다.
6. confirm은 활성 keeper를 확인하고 `SELECT CURRENT_TIMESTAMP(3)` DB 시각으로 만료를 판정한다. 만료면 CAS로 EXPIRED를 영속화하고 CafeOrder를 만들지 않는다.
7. 유효 WAITING 확인은 snapshot의 선택 ID로 transaction 내부 현재 견적을 호출해 메뉴·옵션 판매 가능성만 재검증하고 현재 가격은 채택하지 않는다. 가격·Promotion 변경이 있어도 5분 내에는 저장 snapshot 가격을 보장한다.
8. 판매 불가면 WAITING→CANCELLED를 영속화하고 주문을 만들지 않는다. 판매 가능하면 저장 snapshot으로 CASH CafeOrder·Item·Option·Adjustment·최초 WAITING 이력을 만들고 request를 CONFIRMED로 CAS한다.
9. CASH CafeOrder는 cafe_account_id null, call_name 필수, 원장·Wallet·WeeklyFreeUsage가 없다. 주문 idempotency key·fingerprint는 confirm 해결 command를 사용한다.
10. cancel은 WAITING만 CANCELLED로 CAS한다. confirm·cancel의 같은 resolution key·fingerprint는 최초 결과를 재생하고 다른 command는 충돌이다.
11. 모든 상태 변경은 AuditLog(keeper일 때)와 `CASH_ORDER_REQUEST_STATUS_CHANGED` Outbox를 같은 transaction에 기록한다. P2002·P2034·CAS 경쟁·DB 오류는 fail-closed한다.

### 작업 내용

- [x] CashOrderRequest 멱등성 필드와 schema·migration·문서·정적 verifier를 정합화한다.
- [x] schema_version 1 현금 cart snapshot 직렬화·엄격 파싱·합계 검증을 구현한다.
- [x] CASH 견적 기반 WAITING request 생성과 5분 만료·멱등 replay를 구현한다.
- [x] keeper·DB now·판매 가능성 재검증과 CONFIRMED CafeOrder 원자 생성을 구현한다.
- [x] EXPIRED·CANCELLED CAS와 해결 command 멱등성을 구현한다.
- [x] 확인 전 CafeOrder 0건·가격 보장·판매 불가·경쟁·DB 오류를 테스트한다.
- [x] backend migration verifier·generate·lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 확인 전 CafeOrder·원장·Wallet 변경
- client 가격·합계·expires_at 신뢰
- 현재 가격으로 보장 가격 덮어쓰기
- Redis를 요청 상태 진실 원천으로 사용
- 충전·Controller·Guard 선행

### 완료 조건

```text
npm.cmd --prefix backend run prisma:generate
npm.cmd --prefix backend run verify:migration
npm.cmd --prefix backend test -- --runInBand pricing-quote cash-order-request
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 5분·가격 보장·keeper 수납 확인·판매 불가 취소는 확정 정책이며 snapshot v1과 해결 멱등 필드는 이를 안전하게 구현하는 기술 기본값이다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/orders/index.ts`
- `backend/src/jraum/orders/cash-order-request.service.ts`
- `backend/src/jraum/orders/cash-order-request.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-ERD.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-11-cash-order-request.md`

### 게이트

```text
prisma:generate 통과 · DB 연결 없음
schema 계약 59 모델 · 576 필드 통과
migration 정적 검증 59 table · 576 컬럼 · CHECK 9 · 활성 unique 19 · 원장 unique 2 · 주문 unique 3 통과
P3-11 집중 Jest 2 suites · 22 tests 통과
backend lint · build 통과
root gate 통과 · backend 51 suites / 423 tests · frontend verify/build 통과
git diff --check 통과
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- 만료 worker의 resolution key는 요청 ID와 expires_at epoch를 조합해 재시도에도 같은 command가 되도록 했고, 한 번에 1~500건만 처리하도록 제한했다.
- snapshot v1은 알 수 없는 필드를 거부하고 selection-quote 1:1 대응, ID 범위, 옵션 집합, line·cart·프로모션 합계를 모두 재계산한다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 단순 cart 합계 비교만 하던 snapshot 파서를 엄격 Zod schema와 전 품목 산술 불변식 검증으로 강화했다.
- confirm 경로뿐 아니라 문서 계약의 만료 worker 진입점을 DB 현재 시각·CAS·Outbox 경계로 추가했다.
- snapshot의 메뉴·옵션·프로모션 ID가 MySQL signed BIGINT 범위를 넘는 경우 DB 호출 전에 거부한다.

#### DEFER

- 포인트 충전 요청·직접 충전은 P3-12에서 구현한다.
- CashOrderRequest Controller·Guard·OpenAPI 계약은 P4에서 구현한다.

### 판정

- 구현 완료 · Codex 자체 검토 통과
