# P6-25 · 키오스크 주문 UX 모션 + 잔액부족 충전 CTA

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-24 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 진행 |

---

## 지시서 (Codex, 2026-08-07)

### 목표

1. 키오스크 주문에서 **담기/빼기·수량·목록 등장·퇴장·뱃지·CTA·PIN 키**에 page-in/dialog-in과 톤이 맞는 액션감 모션을 넣는다.
2. 포인트 결제에서 **잔액 < 합계**이면 장바구니 하단 CTA를 **「충전하기」**로 바꾸고 `/jraum/charge` 충전 흐름으로 연결한다.
3. 장바구니 메뉴 카드(`CartLine`)를 Figma `161:18433`과 픽셀에 가깝게 맞춘다.

### 입력

- `docs/현암교회-키오스크디자인.md` · 화면목록 §6 · 흐름 §7
- Figma 장바구니 메뉴 카드: fileKey `SGdqoaGXZfEhV9wd2Ivg1O` node `161:18433`
- 기존 `cart-panel` · `order-screen` · `menu-grid` · `menu-option-dialog` · `pin-keypad` · `quantity-stepper` · `kiosk-header`
- 모션 토큰 `frontend/src/styles/tokens/motion.ts` · `theme.css` (framer-motion 없음 → CSS + React presence)

### 산출물

- `docs/작업지시/P6-25-kiosk-order-motion.md`
- `docs/현암교회-키오스크디자인.md` — 모션 원칙 + 잔액부족 CTA
- `docs/현암교회-화면목록.md` — `/jraum/charge`
- `docs/현암교회-구현진행.md`
- `frontend/src/styles/tokens/theme.css` — cart-line·badge 키프레임
- `frontend/src/components/kiosk/use-presence-list.ts` — 리스트 exit presence
- `frontend/src/components/kiosk/cart-panel.tsx`
- `frontend/src/components/kiosk/menu-grid.tsx`
- `frontend/src/components/kiosk/menu-option-dialog.tsx`
- `frontend/src/components/kiosk/kiosk-header.tsx`
- `frontend/src/components/kiosk/quantity-stepper.tsx`
- `frontend/src/components/kiosk/pin-keypad.tsx`
- `frontend/src/components/kiosk/order-screen.tsx` — 필요 시 props 전달
- `frontend/src/components/ui/button.tsx` — press scale
- `frontend/src/pages/jraum/charge-page.tsx` — fixture 충전 흐름
- `frontend/src/pages/jraum/menu-page.tsx` · `review-page.tsx`
- `frontend/src/app/routes.tsx`

### 완료 조건

**모션**
1. 메뉴 카드·옵션 모달·카트 행 enter/exit·수량·뱃지·카테고리·CTA·PIN 키에 200–350ms대 모션.
2. exit가 뚝 끊기지 않음. bounce/glow/이모지 금지.
3. `prefers-reduced-motion` → 1ms/`animate-none` 존중.

**충전 CTA**
4. 포인트 + `account.balance < total` → CTA 「충전하기」 → `/jraum/charge`.
5. 잔액 충분·현금 → 「결제하기」 유지.
6. 충전 페이지는 fixture(금액 선택·WAITING·5분·완료 시 잔액 반영 후 메뉴 복귀). API 계약 확장 금지.

7. `npm run gate:frontend` 통과. 커밋 금지.

### 금지

- GSAP 등 신규 모션 라이브러리 도입
- 임의 API/OpenAPI 필드 추가
- 커밋 · full gate · `_legacy-reference` 참고
- 산출물 밖 파일 수정(필요 시 지시서 먼저 갱신)

### 완료 명령

```bash
npm run gate:frontend
```

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `docs/작업지시/P6-25-kiosk-order-motion.md`
- `docs/현암교회-키오스크디자인.md` — 모션 원칙·잔액부족 CTA·Figma `161:18433`
- `docs/현암교회-화면목록.md` — `/jraum/charge`
- `docs/현암교회-구현진행.md`
- `frontend/src/styles/tokens/theme.css` — `cart-line-in/out`·`badge-pop`·`tally-tick`
- `frontend/src/components/kiosk/use-presence-list.ts`
- `frontend/src/components/kiosk/cart-panel.tsx` — Figma 행·enter/exit·충전 CTA
- `frontend/src/components/kiosk/temperature-badge.tsx` · `quantity-stepper.tsx`
- `frontend/src/components/kiosk/menu-grid.tsx` · `kiosk-header.tsx` · `menu-option-dialog.tsx` · `pin-keypad.tsx` · `order-screen.tsx`
- `frontend/src/components/ui/button.tsx` — press scale
- `frontend/src/pages/jraum/charge-page.tsx` · `menu-page.tsx` · `review-page.tsx`
- `frontend/src/app/routes.tsx`

### 게이트
- `npm run gate:frontend` 통과 (verify:tokens/a11y/api/routes + build)

### 지시서와 달라진 점
- Figma `161:18433` 장바구니 행 픽셀 맞춤 요구를 동일 스텝에 포함

### 판단이 필요했던 지점
- Figma 카드 가격 hex는 ember 주황이나, jraum 계약상 `text-price`(roast/600) 유지

### 자체 검토
- BLOCKER: 없음
- FIX: multiline `<img>`로 verify:a11y 실패 → 한 줄 `alt=""`로 수정
- DEFER: 충전 Outbox/Socket·실 API (P7)

### 시각 검수
- URL `/jraum/menu` · 뷰포트 1180×820 · jraum
- 잔액 3,000·합계 3,500 → 「충전하기」·`/jraum/charge` → 완료 후 13,000P·「결제하기」
- 장바구니 행 구조 Figma와 대응 (썸네일·COLD·이름·옵션·가격·수량 알약)
- 콘솔 오류 없음
