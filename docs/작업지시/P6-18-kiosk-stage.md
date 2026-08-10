# P6-18 · T-KioskStage 키오스크 단계 템플릿

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-17 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-07)

### 목표

페이지 구조 계획 우선순위 1에 맞춰 **T-KioskStage** 레이아웃·템플릿 골격을 코드에 고정하고, `/jraum` 키오스크 단계 페이지를 그 슬롯에 연결한다. UI 전면 재디자인 없이 기존 동작을 유지한 채 래핑한다. `PlaceholderPage`의 `shell` prop을 사이트·채널 용어(`channel`)로 정리한다.

### 입력

- `docs/현암교회-프론트용어.md` — 사이트·채널 vs 레이아웃·템플릿
- `docs/현암교회-화면조립계획.md` §4·§5 — 키오스크 최우선
- 페이지 구조 계획(canvas) — T-KioskStage 슬롯·단계 표
- `frontend/src/layouts/kiosk-layout.tsx` — 채널 chrome
- `frontend/src/pages/jraum/*` — 기존 단계 페이지

### 확정값

| 항목 | 값 |
|---|---|
| 템플릿 ID | `T-KioskStage` (연출/구조 계약 문자열 유지) |
| 컴포넌트명 | `KioskStage` |
| 경로 | `frontend/src/layouts/kiosk-stage.tsx` |
| 채널 chrome | `KioskLayout` (변경 최소화) |
| 슬롯 | `children`(stage) · `stickyBar?` · `overlay?` |
| variant | `default`(min-h-dvh 컬럼) · `fill`(h-dvh, 메뉴·IDLE) |
| PlaceholderPage | prop `shell` → `channel` |

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P6-18-kiosk-stage.md`
- `docs/현암교회-구현진행.md`
- `docs/현암교회-프론트용어.md` — T-KioskStage·`layouts/kiosk-stage` 매핑 한 줄
- `frontend/src/layouts/kiosk-stage.tsx`
- `frontend/src/pages/jraum/start-page.tsx`
- `frontend/src/pages/jraum/payment-page.tsx`
- `frontend/src/pages/jraum/pin-page.tsx`
- `frontend/src/pages/jraum/menu-page.tsx`
- `frontend/src/pages/jraum/review-page.tsx`
- `frontend/src/pages/jraum/processing-page.tsx`
- `frontend/src/pages/jraum/cash-request-page.tsx`
- `frontend/src/pages/jraum/complete-page.tsx`
- `frontend/src/pages/placeholder-page.tsx`

### 작업 내용

- [x] `KioskStage` 골격: `data-template="T-KioskStage"`, stage/stickyBar/overlay, default|fill
- [x] 키오스크 8페이지를 `KioskStage`로 래핑(동작·카피·시각 동일 유지)
- [x] `PlaceholderPage` prop `shell` → `channel`
- [x] 프론트용어·구현진행 원장 갱신
- [x] `npm run gate` 통과

### 금지

- 키오스크 UI 전면 재디자인·팔레트 재설계
- keeper Ops / Church L-* / OAuth 페이지 선행 구현
- P6-15 도메인 플로팅
- 문서에 없는 API·필드·enum
- `_legacy-reference`·legacy 트리
- migration·DB 명령
- 커밋(사용자 요청 전)

### 완료 조건

```bash
npm run gate
```

### 확인 필요

- 없음

### 기술 기본값 (Codex)

| 항목 | 값 | 근거 |
|---|---|---|
| stickyBar 스타일 | 최소 wrapper만(배경·border는 호출측) | 기존 메뉴 CartPanel이 sticky를 자체 처리 가능 |
| overlay | portal 강제 없음, 형제 슬롯 | Dialog는 페이지/컴포넌트가 소유 |
| P6-15 순서 | 구조 스텝을 P6-18로 두고 플로팅은 대기 유지 | 사용자·구조 계획 교차 우선순위 |

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `frontend/src/layouts/kiosk-stage.tsx` — `KioskStage` · `data-template="T-KioskStage"` · stickyBar/overlay · default|fill
- `frontend/src/pages/jraum/start-page.tsx` · `payment-page.tsx` · `pin-page.tsx` · `menu-page.tsx` · `review-page.tsx` · `processing-page.tsx` · `cash-request-page.tsx` · `complete-page.tsx` — Stage 래핑
- `frontend/src/pages/placeholder-page.tsx` — prop `channel`
- `docs/현암교회-프론트용어.md` — T-KioskStage 매핑
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P6-18-kiosk-stage.md`

### 게이트

```text
npm run gate
→ verify:docs 통과
→ backend gate 통과 (1199 tests)
→ frontend verify:tokens · a11y · api · routes 통과
→ frontend build 통과
```

### 지시서와 달라진 점

- 없음

### 판단이 필요했던 지점

- P6-15(플로팅)보다 구조 계획 우선순위 1(T-KioskStage)을 P6-18로 착수. 팔레트 재설계는 P6-19+로 유지
- 메뉴 sticky 카트는 OrderScreen 내부 유지 — Stage의 stickyBar 슬롯은 후속 이관용으로 비워 둠

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- `verify:a11y` img-alt: `<img`와 `alt=""`를 같은 줄에 두어 통과

#### DEFER

- stickyBar로 CartPanel 하단바 이관
- keeper T-Ops* · Church L-IndexList 등 후속 템플릿
- P6-15 도메인 플로팅

### 판정

- 완료
