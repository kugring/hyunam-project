# P6-20 · jraum 키오스크 갈색 foreground·price 시맨틱

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-19 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

밝은 배경 위 jraum 키오스크 본문 글자의 주황 느낌을 제거하고, 시안과 같은 **다크 브라운 메뉴명 + 테라코타 브라운 가격**을 시맨틱 토큰으로 고정한다.

- 메뉴명·기본 글자 → `foreground` (진한 브라운)
- 가격 → 신규 시맨틱 `price` (밝은 적갈/테라코타)
- `primary`/`cta`/`area-jraum`는 CTA·보더·선택 강조용으로 유지. 본문·가격 글자에 오용하지 않는다.
- Church 등 다른 채널 토큰을 깨지 않는다.

### 입력

- 시안: 메뉴명 다크브라운 · 가격 미디엄 브라운 (첨부 PNG 2장)
- 목표 hex(대략): title `#462D1E` / `#4E342E`, price `#A05F41` / `#C06C38`
- Figma `CamxHcSJI0doCSLoc5kCxK` node `11:162` — 조회 시 유의미한 변수 없음 → 시안 hex를 roast 스케일에 편입
- `docs/현암교회-디자인토큰.md` · `frontend/src/styles/tokens/*`
- `hyunam-frontend` 스킬

### 확정값

| 항목 | 값 |
|---|---|
| title 시맨틱 | jraum `--foreground` 등 전경 계열 → `roast/800` (`#462d1e`) |
| price 시맨틱 | 신규 `--price` → jraum `roast/600` (`#a05f41`), church `warmgray/11` |
| CTA | `--cta` coral 유지 · 헤더/버튼/선택 강조만 |
| primary | `--primary` roast/500 유지 (솔리드·링) |
| 일상 검증 | `npm run gate:frontend` |

### 산출물

- `docs/작업지시/P6-20-jraum-brown-foreground.md`
- `docs/현암교회-디자인토큰.md` (§2.3 `price` · jraum foreground alias)
- `docs/현암교회-구현진행.md` (짧게)
- `frontend/src/styles/tokens/palette.css` (`roast-600`·`roast-800` + `.dark` 뒤집기)
- `frontend/src/styles/tokens/semantic.css` (jraum 전경 · 양 테마 `--price`)
- `frontend/src/styles/tokens/theme.css` (`--color-price`)
- `frontend/scripts/verify-tokens.ts` (`price` 대비 쌍, 필요 시)
- 키오스크 UI 클래스 정리:
  - `frontend/src/components/kiosk/menu-grid.tsx`
  - `frontend/src/components/kiosk/cart-panel.tsx`
  - `frontend/src/components/kiosk/menu-option-dialog.tsx`
  - `frontend/src/components/kiosk/pricing-summary.tsx`
  - `frontend/src/components/kiosk/order-result-panel.tsx`
  - `frontend/src/pages/jraum/review-page.tsx`

### 금지

- Church 시맨틱 전경을 roast로 바꾸지 않는다
- `text-orange-*` 등 Primitive/하드코딩 색 추가 금지
- 가격에 `text-cta` / `text-primary` 유지 금지
- 커밋·DB 명령·full `gate` 금지
- 산출물 밖 파일 수정 금지

### 완료 명령

```bash
npm run gate:frontend
```

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `docs/작업지시/P6-20-jraum-brown-foreground.md`
- `docs/현암교회-디자인토큰.md`
- `docs/현암교회-구현진행.md`
- `frontend/src/styles/tokens/palette.css` — `roast-600`/`roast-800`(+`.dark` 뒤집기)
- `frontend/src/styles/tokens/semantic.css` — jraum 전경·`price`, church `--price`
- `frontend/src/styles/tokens/theme.css` — `--color-price`
- `frontend/scripts/verify-tokens.ts` — `price` 대비 쌍
- `frontend/src/components/kiosk/menu-grid.tsx`
- `frontend/src/components/kiosk/cart-panel.tsx`
- `frontend/src/components/kiosk/menu-option-dialog.tsx`
- `frontend/src/components/kiosk/pricing-summary.tsx`
- `frontend/src/components/kiosk/order-result-panel.tsx`
- `frontend/src/pages/jraum/review-page.tsx`

### 게이트
- `npm run gate:frontend` — 통과 (verify:tokens·a11y·api·routes + build)

### 지시서와 달라진 점
- 없음. Figma `11:162`는 변수 없이 빈 Vector라 시안 hex를 roast 스케일에 편입.

### 판단이 필요했던 지점
- 가격을 기존 `muted-foreground`에 넣지 않고 신규 시맨틱 `price`로 분리(보조 문구와 의미 충돌 방지).
- `second-foreground`도 jraum에서 `roast/700`으로 워밍해 옵션 요약 등이 쿨 그레이로 남지 않게 함.

### 자체 검토
- BLOCKER: 없음
- FIX: 가격 `text-cta` 오용 → `text-price`로 정리
- DEFER: 카테고리 알약(`bg-foreground`)·시작 화면 `text-area-jraum` 브랜드 라인은 roast/500 유지(CTA·영역 강조). 시각 QA는 후속.
