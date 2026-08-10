# P6-19 · 페이지 UI 패스 (키오스크 우선)

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-18 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 구현 중 |

---

## 지시서 (Codex, 2026-08-07)

### 목표

1. **최우선:** 키오스크 시작 = 결제수단 선택 한 화면으로 통합. 구석 톱니 설정 팝오버(유튜브 음악·카페지기·채널).
2. 이어서 `/jraum` 키오스크 단계 UI를 서비스 톤으로 끌어올린다.

Design read: 교회 카페 키오스크 단계 UI. Theme `jraum`. 시작 화면이 곧 결제수단 선택. 마케팅 랜딩·AI 대시보드 금지.

### 입력

- 디자인 스킬·연출지시서·화면목록·흐름·화면조립계획·화면API연결표
- 페이지 구조 계획 canvas — T-KioskStage
- `hyunam-shadcn` — Popover

### 확정값

| 항목 | 값 |
|---|---|
| 통합 화면 | `/jraum/start` — 시작·결제수단 선택 |
| 폐기 경로 | `/jraum/payment` → `/jraum/start` 리다이렉트 |
| 설정 진입 | 시작 화면 구석 톱니 → Popover (결제수단 제외) |
| 팝오버 | 유튜브 음악 · 카페지기 · 다른 채널 |
| DomainFloat | 비프로덕션 검수 유지. 시작 화면에서는 톱니가 정식 채널 진입점. 겹침 시 위치 조정 |
| 일상 검증 | `npm run gate:frontend` |

### 산출물

**여기 없는 파일은 수정하지 않는다.**

#### 문서
- `docs/작업지시/P6-19-page-ui-pass.md`
- `docs/현암교회-구현진행.md`
- `docs/현암교회-화면목록.md`
- `docs/현암교회-흐름.md`
- `docs/현암교회-화면조립계획.md`
- `docs/현암교회-화면API연결표.md`
- `docs/현암교회-연출지시서.md`
- `docs/현암교회-아키텍처결정.md` — §7 흐름 문구
- `docs/현암교회-계층구조.md`
- `docs/현암교회-정책.md` — 결제수단 진입 문구
- `docs/현암교회-설명.md` — §3.1
- `docs/현암교회-컴포넌트.md` — PaymentMethodCard 배치
- `docs/현암교회-디자인UX검토.md`
- `docs/현암교회-프론트용어.md` — 해당 시 한 줄

#### 코드
- `frontend/src/pages/jraum/start-page.tsx` — 통합 시작·결제수단
- `frontend/src/pages/jraum/payment-page.tsx` — start 리다이렉트만
- `frontend/src/components/kiosk/kiosk-start-settings.tsx` — 톱니 Popover
- `frontend/src/components/ui/popover.tsx` — shadcn 추가
- `frontend/src/components/kiosk/payment-method-card.tsx`
- `frontend/src/app/routes.tsx`
- `frontend/src/layouts/kiosk-layout.tsx`
- `frontend/src/layouts/domain-float.tsx` — 시작 화면 겹침 최소 조정
- `frontend/src/pages/jraum/pin-page.tsx`
- `frontend/src/pages/jraum/menu-page.tsx`
- `frontend/src/pages/jraum/review-page.tsx`
- `frontend/src/pages/jraum/processing-page.tsx`
- `frontend/src/pages/jraum/cash-request-page.tsx`
- `frontend/src/pages/jraum/complete-page.tsx`
- `frontend/src/components/kiosk/pin-keypad.tsx`
- `frontend/src/components/kiosk/point-account-summary.tsx`
- `frontend/src/components/kiosk/order-result-panel.tsx`
- `frontend/src/components/kiosk/cash-request-countdown.tsx`
- `frontend/src/components/kiosk/menu-grid.tsx`
- `frontend/src/components/kiosk/cart-panel.tsx`
- `frontend/src/components/kiosk/kiosk-header.tsx`
- `frontend/src/components/kiosk/pricing-summary.tsx`
- `frontend/src/pages/kiosk-page.tsx` — 갤러리 문구
- `frontend/public/fonts/ONE-Mobile-POP.woff` · `frontend/src/styles/fonts.css` — 키오스크 폰트
- `frontend/src/components/ui/dialog.tsx` · `alert-dialog.tsx` · `sheet.tsx` · `popover.tsx` · `tabs.tsx` — 모션
- `frontend/src/styles/tokens/theme.css` — 키프레임
- `docs/현암교회-디자인토큰.md` — 폰트 파일 경로

### 작업 내용

- [ ] 문서: 대기+결제수단 → `/jraum/start` 단일 화면. `/jraum/payment` 폐기·리다이렉트
- [ ] `start-page`: 대형 포인트|현금 선택 + 구석 톱니 설정
- [ ] `payment` 라우트 → `Navigate` to start
- [ ] 세션·내비·리다이렉트 전부 `/jraum/start`로 정합
- [ ] Popover: 유튜브 음악 · 카페지기 · 채널 (결제수단 제외)
- [ ] DomainFloat와 톱니 시각 겹침 해소
- [ ] 키오스크 UI 패스(PIN·메뉴·확인·완료 등)
- [ ] `npm run gate:frontend`

### 완료 조건

1. 시작 = 결제수단 한 화면. payment는 리다이렉트만
2. 톱니 팝오버에 음악·카페지기·채널. 결제수단 없음
3. 문서·코드 경로 일치
4. gate:frontend 통과

### 금지

- DomainFloat 제거(비프로덕션 검수 유지) · 디렉토리 대이동 · full gate
- Primitive hex · home-page 불필요 뜯기 · 커밋/push · `_legacy-reference`

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `frontend/src/pages/jraum/pin-page.tsx` — PIN 성공 시 즉시 `/jraum/menu` (계정 확인 UI 폐기)
- `frontend/src/components/kiosk/cart-panel.tsx` · `menu-grid.tsx` — Semantic 토큰·a11y 정합
- `frontend/src/pages/jraum/start-page.tsx` — img alt 동일 줄(a11y)
- 문서: 화면목록·흐름·조립·API연결·연출·설명·컴포넌트

### 게이트
- `npm run gate:frontend` 통과

### 지시서와 달라진 점
- PIN 후 「안녕하세요/보유 포인트/메뉴 고르기」 중간 화면을 플로우에서 제거(사용자 요구)

### 판단이 필요했던 지점
- 없음. `PointAccountSummary` 컴포넌트 파일은 미사용으로 남김(장바구니 패널이 잔액 표시). 삭제 DEFER.

### 자체 검토
- BLOCKER: 없음
- FIX: verify 토큰 hex·img-alt 라인 규칙 해소
- DEFER: 미사용 `point-account-summary.tsx` 삭제
