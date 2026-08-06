# P6-01 · 키오스크 주문 흐름 페이지

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-00 완료 |
| 브랜치 | `codex/p6-01-kiosk-flow` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

`/jraum/*` 키오스크 경로를 placeholder에서 실제 페이지로 교체한다. 기존 kiosk 컴포넌트·fixture로 결제수단→PIN/현금→메뉴→확인→처리/수납대기→완료 흐름을 잇는다. 실 API·Socket 없음.

### 산출물

- `frontend/src/jraum/kiosk-session.tsx`
- `frontend/src/jraum/kiosk-fixtures.ts`
- `frontend/src/pages/jraum/*.tsx` (start·payment·pin·menu·cart·review·processing·cash-request·complete)
- `frontend/src/components/kiosk/point-account-summary.tsx`
- `frontend/src/components/kiosk/cash-call-name-field.tsx`
- `frontend/src/components/kiosk/cash-request-countdown.tsx`
- `frontend/src/app/routes.tsx`
- `frontend/src/shells/kiosk-shell.tsx` (필요 시)
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P6-01-kiosk-flow.md`

### 기술 기본값

1. PIN 6자리. 주문자 유형·CafeAccount 검색 UI 없음.
2. 합계는 fixture에 둔 서버 견적값을 표시(화면 재합산은 데모 메뉴에 한해 허용하되 review는 fixture quote 사용).
3. 세션은 `sessionStorage` + Context. 새로고침 시 흐름 유지.
4. `/jraum/cart`는 메뉴와 동일 화면(장바구니 패널)으로 둔다.

### 금지

- 실 fetch
- PENDING/APPROVED 주문 상태
- 문자 분할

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
- `frontend/src/jraum/kiosk-session.tsx` · `kiosk-fixtures.ts`
- `frontend/src/pages/jraum/*` 9페이지
- `frontend/src/components/kiosk/point-account-summary.tsx` · `cash-call-name-field.tsx` · `cash-request-countdown.tsx`
- `frontend/src/app/routes.tsx` · `shells/kiosk-shell.tsx`
- 컴포넌트·구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199, openapi 135, frontend verify+routes+build)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 검수용 PIN `000000`, 현금 수납 확인은 버튼으로 시뮬레이션(P7 연동)

### 자체 검토
- BLOCKER: 없음
- FIX: PricingSummary props 맞춤
- DEFER: MenuOptionDialog 연결·IdleTimeout·QueueCounter 전용 컴포넌트
