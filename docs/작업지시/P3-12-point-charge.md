# P3-12 · 포인트 충전 요청·수납 완료·직접 충전

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-11 완료 (`55eea24`) |
| 브랜치 | `codex/p3-12-point-charge` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

사용자는 활성 개인 CafeAccount에 1,000~1,000,000원·100원 단위의 5분 충전 요청을 만들 수 있다. keeper가 실제 현금 수납을 확인하면 DB 현재 시각과 활성 계정·Wallet을 재검증하고 `POINT_CHARGE` 복식 원장, Wallet 투영, 요청 COMPLETED, AuditLog·Outbox를 원자 기록한다. 사용자·keeper 취소와 worker 만료는 잔액을 바꾸지 않으며, keeper 직접 충전도 같은 원장 규칙을 사용한다.

### 입력

- `docs/현암교회-아키텍처결정.md` §9
- `docs/현암교회-데이터모델.md` §4.6
- `docs/현암교회-정책.md` §5.3
- `docs/현암교회-기술스펙.md` §7
- `docs/현암교회-흐름.md` §7
- P3-07 불변 복식 원장 기반
- P3-11 5분 요청·DB 시각·CAS·해결 멱등 기반

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/charges/index.ts`
- `backend/src/jraum/charges/point-charge.errors.ts`
- `backend/src/jraum/charges/point-charge.service.ts`
- `backend/src/jraum/charges/point-charge.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-ERD.md`
- `docs/현암교회-흐름.md`
- `docs/작업지시/P3-12-point-charge.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. PointChargeRequest에 생성 `idempotency_fingerprint CHAR(64)`, nullable 해결 `resolution_idempotency_key VARCHAR(120) UNIQUE`·`resolution_idempotency_fingerprint CHAR(64)`, nullable `ledger_transaction_id BIGINT UNIQUE`를 추가한다.
2. 생성 fingerprint는 target CafeAccount·amount·requester·note, 해결 fingerprint는 action·request ID·actor를 canonical SHA-256한다. 같은 key의 다른 command는 충돌이다.
3. 생성은 활성 `USER` CafeAccount의 소유 User, PIN 변경 완료, 활성 Wallet을 확인한다. `expires_at=occurredAt+5분`은 도메인 상수이며 CafeSetting·client 만료값을 사용하지 않는다.
4. complete는 활성 keeper User와 keeper CafeAccount, 요청 대상 활성 CafeAccount·Wallet을 transaction 안에서 재확인한다. `SELECT CURRENT_TIMESTAMP(3)` DB 시각이 expires_at 이상이면 EXPIRED만 기록한다.
5. 유효 WAITING complete는 `POINT_CHARGE`, walletDelta=amount, sourceType=`POINT_CHARGE_REQUEST`, sourceId=request ID로 LedgerPostingService를 사용하고 요청·원장·Wallet·AuditLog·Outbox를 같은 Serializable transaction에 기록한다.
6. cancel은 requester 본인 또는 keeper만 가능하다. WAITING만 CANCELLED로 CAS하고 원장·Wallet을 만들거나 바꾸지 않는다.
7. worker는 DB 현재 시각 기준 만료 WAITING을 1~500건씩 EXPIRED로 CAS하고 Outbox를 기록한다. deterministic worker resolution key를 사용한다.
8. 직접 충전은 keeper가 활성 target CafeAccount·Wallet을 재확인하고 `POINT_CHARGE`, sourceType=`DIRECT_POINT_CHARGE`, sourceId=target CafeAccount ID로 같은 원장 서비스를 호출한다. note는 metadata와 AuditLog에 남긴다.
9. 직접 충전의 idempotency 진실 원천은 CafeLedgerTransaction key·fingerprint다. ledger replay이면 AuditLog·추가 Outbox를 중복 생성하지 않는다.
10. 금액은 모든 생성·완료·직접 충전 경계에서 1,000~1,000,000원과 100원 단위를 재검사한다. P2002·P2034·CAS·DB 오류는 fail-closed한다.

### 작업 내용

- [x] PointChargeRequest 생성·해결 멱등 필드와 완료 원장 링크를 schema·migration·문서·정적 verifier에 반영한다.
- [x] 개인 계정 소유권·PIN 변경·Wallet·금액 검증과 5분 WAITING 요청 생성을 구현한다.
- [x] keeper 수납 완료의 DB now·활성 대상 재검증·POINT_CHARGE 원자 처리를 구현한다.
- [x] requester/keeper 취소와 worker EXPIRED CAS를 구현한다.
- [x] keeper 직접 충전의 동일 원장·멱등 replay·감사 경계를 구현한다.
- [x] EXPIRED·CANCELLED 원장 0건, 완료·직접 충전 분개, replay/conflict, 경쟁·DB 오류를 테스트한다.
- [x] backend migration verifier·generate·lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- client 만료 시각·잔액 신뢰
- EXPIRED·CANCELLED 요청의 원장·Wallet 변경
- 실제 현금 수납 회계를 CafeLedger에 추가
- 원장·Wallet 직접 수정 또는 0원 분개
- Controller·Guard·TTS·교회 도메인 선행

### 완료 조건

```text
npm.cmd --prefix backend run prisma:generate
npm.cmd --prefix backend run verify:migration
npm.cmd --prefix backend test -- --runInBand ledger-posting point-charge
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 충전 범위·5분·keeper 수납 확인·복식 원장·직접 충전은 확정 정책이며 분리된 해결 멱등 필드와 직접 충전 source type은 이를 안전하게 구현하는 기술 기본값이다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/charges/index.ts`
- `backend/src/jraum/charges/point-charge.errors.ts`
- `backend/src/jraum/charges/point-charge.service.ts`
- `backend/src/jraum/charges/point-charge.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-ERD.md`
- `docs/현암교회-흐름.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-12-point-charge.md`

### 게이트

```text
prisma:format · prisma:generate 통과 · DB 연결 없음
schema 계약 59 모델 · 580 필드 통과
migration 정적 검증 59 table · 580 컬럼 · CHECK 10 · 활성 unique 19 · 원장 unique 2 · 주문 unique 2 · 요청 unique 3 통과
P3-12 집중 Jest 2 suites · 23 tests 통과
backend lint · build 통과
root gate 통과 · backend 52 suites / 435 tests · frontend verify/build 통과
git diff --check 통과
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- 사용자 요청은 활성 USER CafeAccount 소유자·PIN 변경 완료로 제한하고, keeper 직접 충전 대상은 활성 소유 User 또는 Team이 있는 모든 CafeAccount로 열었다.
- 직접 충전은 별도 요청 행 없이 DIRECT_POINT_CHARGE source와 target CafeAccount ID를 원장 source로 사용했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 충전 금액 범위와 100원 단위를 서비스 검증뿐 아니라 init migration CHECK로도 강제했다.
- 완료 시 대상 CafeAccount·Wallet과 실제 소유 User/Team의 활성 상태를 transaction 안에서 재검증한다.
- COMPLETED와 ledger_transaction_id 존재 여부가 불일치하는 replay를 성공으로 반환하지 않는다.
- 직접 충전 ledger replay에서는 AuditLog와 추가 Outbox를 중복 생성하지 않는다.

#### DEFER

- 충전 Controller·Guard·OpenAPI 계약은 P4에서 구현한다.
- 카페 운영 TTS와 조회 API 기반은 P3-13에서 구현한다.

### 판정

- 구현 완료 · Codex 자체 검토 통과
