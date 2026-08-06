# P4-22 · 충전·원장 API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-21 완료 · **확인 필요 응답** |
| 브랜치 | (응답 후 개설) |
| 상태 | 대기 · 확인 필요(스킵) |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §7의 충전·원장 HTTP 10라우트. `PointChargeService`·`LedgerPostingService`·`LedgerReconciliationService`를 호출한다.

| Method | Path | Guard(잠정) |
|---|---|---|
| POST | `/jraum/point-charge-requests` | JWT(소유자) |
| GET | `/jraum/point-charge-requests` | 소유자 / CafeKeeperGuard |
| POST | `/jraum/point-charge-requests/:id/complete` | CafeKeeperGuard |
| POST | `/jraum/point-charge-requests/:id/cancel` | 소유자 / CafeKeeperGuard |
| POST | `/jraum/cafe-accounts/:id/direct-charges` | CafeKeeperGuard |
| POST | `/jraum/wallets/:id/manual-adjustments` | **확인 필요(강화 권한)** |
| GET | `/jraum/ledger/transactions` | CafeKeeperGuard |
| GET | `/jraum/ledger/transactions/:id` | CafeKeeperGuard |
| POST | `/jraum/ledger/transactions/:id/reverse` | **확인 필요(강화 권한)** |
| GET | `/jraum/ledger/reconciliation` | CafeKeeperGuard |

### 확인 필요 (블로킹)

| 항목 | 선택지 |
|---|---|
| 원장 강화 권한 | (a) 새 permission code · (b) 카페지기 + 직책 레벨 100 · (c) 카페지기 중 별도 지정 |

응답 전까지 이 스텝의 코드 구현을 시작하지 않는다. 2026-08-06 원장 정책에 따라 **P4-22를 스킵하고 P4-23으로 진행**한다. 응답이 오면 이 지시서를 갱신한 뒤 구현한다.

### 산출물 (응답 후)

- `backend/src/jraum/charges/*` HTTP·조회
- `backend/src/jraum/ledger/*` HTTP·조회
- 강화 권한 Guard(결정에 따름)
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§7·§12)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-22-charges-ledger-api.md`

### 금지

- 확인 필요 미응답 상태에서 강화 권한·permission code를 임의 확정
- Socket.IO 발행(P4-24)
- DB·레거시·금지 식별자
