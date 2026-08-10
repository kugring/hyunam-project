# P6-24 · 키오스크 메뉴 카테고리 스크롤 UX

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-23 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 진행 |

> 참고: P6-23은 키오스크 디자인 합의 문서화(다른 에이전트)에 배정됨. 본 UX 구현은 P6-24.

---

## 지시서 (Codex, 2026-08-07)

### 목표

메뉴 목록을 카테고리 **필터 전환**이 아니라, 왼쪽 패널 안에서 **세로로 이어진 섹션 + 내부 스크롤**로 보여 준다. 상단 카테고리 뱃지 클릭 시 해당 섹션으로 스크롤 이동하고, 스크롤 위치에 맞춰 활성 뱃지를 갱신한다(scroll-spy).

### 입력

- Figma 메뉴+장바구니 `232:1433` 구조·스타일 유지
- 기존 `OrderScreen` / `KioskHeader` / `MenuGrid` / `JraumMenuPage`
- `docs/현암교회-키오스크디자인.md` — 스크롤 UX 한 줄 追記만(문서 본문은 P6-23 소유)

### 산출물

- `docs/작업지시/P6-24-kiosk-menu-category-scroll.md`
- `docs/현암교회-구현진행.md`
- `docs/현암교회-키오스크디자인.md` — 메뉴 카테고리 스크롤 UX 한 줄
- `frontend/src/components/kiosk/order-screen.tsx`
- `frontend/src/pages/jraum/menu-page.tsx`
- `frontend/src/features/jraum/kiosk-fixtures.ts` — 스크롤 검증용 메뉴 fixture 보강

### 완료 조건

1. 카테고리별 `<section data-category=…>`(또는 `id`)가 한 스크롤 패널에 스택된다.
2. 뱃지 클릭 → 패널 `scrollTo`(페이지 전체 스크롤 아님). `smooth` + `prefers-reduced-motion` 시 즉시 이동.
3. 스크롤 위치에 따라 활성 뱃지 하이라이트(scroll-spy).
4. 메뉴 클릭 → 옵션 모달 유지. ONE Mobile POP · roast foreground · price · 주황+흰 CTA 유지.
5. `npm run gate:frontend` 통과.
6. 커밋하지 않는다.

### 금지

- `semantic.css` 대규모 수정
- 카테고리 클릭 시 목록 필터 교체 UX 유지
- 커밋 · full gate · `_legacy-reference` 참고
- 산출물 밖 파일 수정(필요 시 지시서 먼저 갱신)

### 완료 명령

```bash
npm run gate:frontend
```

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `docs/작업지시/P6-24-kiosk-menu-category-scroll.md`
- `docs/현암교회-구현진행.md`
- `docs/현암교회-키오스크디자인.md` — 메뉴 카테고리 스크롤 UX 한 줄
- `frontend/src/components/kiosk/order-screen.tsx` — 섹션 스택·패널 scrollTo·scroll-spy
- `frontend/src/pages/jraum/menu-page.tsx` — `menusByCategory` 전달
- `frontend/src/features/jraum/kiosk-fixtures.ts` — 스크롤 검증용 메뉴 보강

### 게이트
- `npm run gate:frontend` 통과 (verify:tokens/a11y/api/routes + build)

### 지시서와 달라진 점
- P6-23이 디자인 문서화에 선점되어 스텝 번호를 **P6-24**로 배정

### 판단이 필요했던 지점
- 없음 (필터→스택 스크롤은 요구사항 확정)

### 자체 검토
- BLOCKER: 없음
- FIX: 마지막 짧은 섹션이 패널 상단에 못 붙을 때 scroll-spy가 이전 카테고리를 유지하던 문제 → 바닥 근처에서 마지막 뱃지 선택
- DEFER: 없음

### 시각 검수
- URL / 뷰포트: `http://localhost:8243/jraum/menu` · 1180×820
- 테마: jraum light
- 통과: 4개 섹션 스택 · 뱃지 클릭 시 패널 내부 스크롤 · 활성 뱃지 spy · 옵션 모달 경로 유지
- 콘솔: 에러 없음
