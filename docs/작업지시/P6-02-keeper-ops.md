# P6-02 · 카페지기 운영 페이지

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-01 완료 |
| 브랜치 | `codex/p6-02-keeper-ops` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

카페지기 운영 경로를 placeholder에서 페이지로 교체한다: 대시보드·주문 목록/상세·현금 요청·CafeAccount·충전 요청·원장. 메뉴·옵션·프로모션·설정·audit·login은 P6-03. 실 API 없음(fixture).

### 산출물

- `frontend/src/jraum/keeper-fixtures.ts`
- `frontend/src/pages/jraum/keeper/dashboard-page.tsx`
- `frontend/src/pages/jraum/keeper/orders-page.tsx`
- `frontend/src/pages/jraum/keeper/order-detail-page.tsx`
- `frontend/src/pages/jraum/keeper/cash-requests-page.tsx`
- `frontend/src/pages/jraum/keeper/accounts-page.tsx`
- `frontend/src/pages/jraum/keeper/point-charges-page.tsx`
- `frontend/src/pages/jraum/keeper/ledger-page.tsx`
- `frontend/src/app/routes.tsx`
- `frontend/src/shells/keeper-shell.tsx` (내비 필요 시)
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P6-02-keeper-ops.md`

### 기술 기본값

1. 주문 상태 WAITING·COMPLETED·CANCELLED·REFUNDED만. 승인·거절 UI 없음.
2. 기존 `OrderCard`·`OrderStatusBadge`·`CafeAccountForm`·`LedgerAmount`·`ListFilters`·`DataTable`·`PageStatus` 재사용.
3. 금액은 fixture 표시값. 화면에서 잔액 재계산·User.point 수정 UI 금지.
4. 현금 요청 5분 타이머는 `CashRequestCountdown` 재사용.
5. Theme `jraum`.

### 금지

- 실 fetch
- P6-03 카탈로그 페이지 선행
- 문자 분할
- `APPROVED`/`PENDING`(주문)

### 완료 조건

```text
npm --prefix frontend run verify
npm --prefix frontend run build
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `frontend/src/jraum/keeper-fixtures.ts`
- `frontend/src/pages/jraum/keeper/{dashboard,orders,order-detail,cash-requests,accounts,point-charges,ledger}-page.tsx`
- `frontend/src/app/routes.tsx` · `shells/keeper-shell.tsx`
- 구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199, openapi 135, frontend verify+routes+build)

### 지시서와 달라진 점
- 없음. menus/options/promotions/settings/audit/login은 P6-03 유지

### 판단이 필요했던 지점
- 상태 변경·충전 완료는 toast + 로컬 fixture 갱신(P7 연동)

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 없음
