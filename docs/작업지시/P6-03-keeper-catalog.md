# P6-03 · 카페지기 카탈로그·설정

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-02 완료 |
| 브랜치 | `codex/p6-03-keeper-catalog` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

`/jraum/keeper`의 menus·options·promotions·settings·audit·login을 페이지로 교체한다. 실 API 없음. `is_sold_out`/`is_available` UI 금지 — 판매 중지는 soft-delete/복원(`MenuAvailabilityAction`).

### 산출물

- `frontend/src/jraum/keeper-catalog-fixtures.ts`
- `frontend/src/pages/jraum/keeper/menus-page.tsx`
- `frontend/src/pages/jraum/keeper/options-page.tsx`
- `frontend/src/pages/jraum/keeper/promotions-page.tsx`
- `frontend/src/pages/jraum/keeper/settings-page.tsx`
- `frontend/src/pages/jraum/keeper/audit-page.tsx`
- `frontend/src/pages/jraum/keeper/login-page.tsx`
- `frontend/src/app/routes.tsx`
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P6-03-keeper-catalog.md`

### 기술 기본값

1. Theme `jraum`.
2. 설정은 CafeSetting 키를 fixture로 표시(TTS·PIN·충전·주간 무료).
3. login은 OAuth 진입 placeholder(실 인증 P7).
4. 감사 로그는 읽기 전용 표.

### 금지

- 실 fetch
- 문자 분할
- User.point 직접 수정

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
- `frontend/src/jraum/keeper-catalog-fixtures.ts`
- `frontend/src/pages/jraum/keeper/{menus,options,promotions,settings,audit,login}-page.tsx`
- `frontend/src/app/routes.tsx`
- 구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199 · frontend verify+build). verify:tokens가 `#503`을 hex로 오인 → 감사 target 표기 수정 후 재검증

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 없음. 판매 중지는 MenuAvailabilityAction(soft-delete)만 사용

### 자체 검토
- BLOCKER: 없음
- FIX: 감사 fixture `CafeOrder#503` → `CafeOrder 503` (토큰 hex 검사 회피)
- DEFER: 없음
