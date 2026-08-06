# P4-22 · 충전·원장 API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-21 완료 · 원장 강화 권한 확정(2026-08-06) |
| 브랜치 | `codex/p4-22-charges-ledger` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §7의 충전·원장 HTTP. `PointChargeService`·`LedgerPostingService`·`LedgerReconciliationService`와 신설 조회 서비스를 호출한다.

| Method | Path | Guard |
|---|---|---|
| POST | `/jraum/point-charge-requests` | `JwtAuthGuard` |
| GET | `/jraum/point-charge-requests` | `JwtAuthGuard` (소유자 또는 카페지기 — 서비스 판정) |
| POST | `/jraum/point-charge-requests/:id/complete` | `CafeKeeperGuard` |
| POST | `/jraum/point-charge-requests/:id/cancel` | `JwtAuthGuard` (소유자/카페지기 — 서비스 판정) |
| POST | `/jraum/accounts/:id/direct-charges` | `CafeKeeperGuard` |
| POST | `/jraum/wallets/:id/manual-adjustments` | `CafeKeeperGuard` + `PermissionGrantGuard` + `@RequireGlobalPermission('LEDGER_ADJUST')` |
| GET | `/jraum/ledger/transactions` | `CafeKeeperGuard` |
| GET | `/jraum/ledger/transactions/:id` | `CafeKeeperGuard` |
| POST | `/jraum/ledger/transactions/:id/reverse` | `PermissionGrantGuard` + `@RequireGlobalPermission('LEDGER_ADJUST')` |
| GET | `/jraum/ledger/reconciliation` | `CafeKeeperGuard` |

### 확정 결정 (2026-08-06)

| 항목 | 결정 |
|---|---|
| Q1 | A — 새 permission code 추가 |
| Q3 | N1 — code 이름 `LEDGER_ADJUST` |
| Q4 | S1 — `manual-adjustments`와 `reverse` 둘 다 동일 기준(`LEDGER_ADJUST` GLOBAL grant) |
| 해석 | manual = 카페지기 + `LEDGER_ADJUST` · reverse = `LEDGER_ADJUST`(카페지기 불필요) |

반영: `PERMISSION_CODES`·부여 최소 레벨·아키텍처결정 초기 권한 코드·기술스펙 §7/§12·데이터모델 주석·OpenAPI enum.

### 기술 기본값

1. 직접 충전 경로는 §4와 맞춰 `/jraum/accounts/:id/direct-charges` (구 표기 `cafe-accounts` 정리).
2. `LEDGER_ADJUST` 부여 최소 직책 레벨 **100** (`MEDIA_PERMISSION_GRANT`와 동일 계열).
3. 수동 조정 `source_type=MANUAL_ADJUSTMENT`, `source_id`는 본문 `reference_id`(BIGINT 문자열).
4. 목록은 cursor·limit(기본 20·최대 100).
5. DB migrate/seed **실행** 금지. permission code는 코드 상수·문서만(grant seed 없음).
6. Socket.IO 발행은 P4-24 이후 계약에 맡긴다(본 스텝 HTTP만).

### 산출물

- `backend/src/identity/auth/permission.types.ts`
- `backend/src/identity/permission-grants/permission-grant-lifecycle.service.ts`
- `backend/src/jraum/charges/*` (HTTP·조회·오류 등록)
- `backend/src/jraum/ledger/*` (HTTP·조회·오류 등록)
- `backend/src/jraum/accounts/*` (direct-charges 라우트 또는 charges 컨트롤러)
- `backend/src/jraum/jraum.module.ts`
- `backend/openapi.json`
- `frontend/src/api/schema.d.ts` (재생성)
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-기술스펙.md` (§7·§12)
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-화면API연결표.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-22-charges-ledger-api.md`

### 금지

- DB migrate/seed 실행
- Socket.IO 이벤트 신규
- 레거시·금지 식별자
- 문자 분할 스텝

### 완료 조건

```text
npm --prefix backend run verify:guards
npm run gate
```

### 확인 필요

없음(해소됨).

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `PERMISSION_CODES` + `LEDGER_ADJUST`(부여 레벨 100·GLOBAL only)
- `backend/src/jraum/charges/*` HTTP·조회·오류 등록
- `backend/src/jraum/ledger/*` HTTP·조회·오류 등록·wallets manual-adjustments
- `backend/src/jraum/accounts/cafe-accounts.controller.ts` direct-charges
- `backend/openapi.json` · `frontend/src/api/schema.d.ts`
- 아키텍처결정·기술스펙 §7/§12·데이터모델·화면API연결표·구현계획·구현진행·본 지시서

### 게이트
- `npm --prefix backend run verify:guards` 통과
- `npm run gate` 통과 (backend 1199 tests · openapi 135 paths · Guard 라우트 96)

### 지시서와 달라진 점
- 직접 충전 경로를 `/jraum/accounts/:id/direct-charges`로 §4와 통일(구 `cafe-accounts` 표기 정리)

### 판단이 필요했던 지점
- 사용자 확정(Q1=A, Q3=N1, Q4=S1)을 그대로 코드·문서에 반영. 부여 최소 레벨 100은 기술 기본값

### 자체 검토
- BLOCKER: 없음
- FIX: accounts↔charges barrel 순환 → 구체 경로 import
- DEFER: 충전 Outbox→Socket 팬아웃(기존 P4-24 계열)
