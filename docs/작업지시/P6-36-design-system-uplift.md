# P6-36 · 디자인 시스템 격상과 완성도 패스

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-33 등 토큰·a11y 계약 확정 |
| 브랜치 | 현재 작업 브랜치 |
| 상태 | 구현 완료(게이트: verify 통과 · build는 동시 Worship 픽스처 TS로 차단) |
| 일상 검증 | `npm run gate:frontend` (full `gate` 금지 — 동시 작업) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

승인된 브랜드·연출 계약을 **갈아엎지 않고**, 상태·피드백·레이아웃 안정·모션 일관성·타이포 리듬을 올려 **프로토타입이 아닌 실제 서비스**처럼 보이게 한다.

본체는 개별 페이지 장식이 아니라 **시스템 층(토큰·공통 컴포넌트)** 격상과 Church·키오스크 적용이다.

### 해석

- 브랜드 색·서체·확정 플로우 변경 금지. 필요 시 `확인 필요`만.
- “진짜 서비스” = 빈틈 없음(상태·시프트·피드백·모션·리듬·데이터 밀도·다크 동등성).
- Worship 화면은 공통 층으로만 간접 개선. Worship 전용 파일 수정 금지.

### 1단계 감사 결과 (브라우저 실측, 2026-08-07)

환경: `http://localhost:8243` · Chrome DevTools MCP · Church 1440×1024 · 키오스크 1180×820.

| 화면 | 기준 | 부족 |
|---|---|---|
| `/church` 홈 | 모션·타이포 | `duration-1000`·비토큰 easing. 퀵링크 `duration-300`. 포커스 링 약함. 로딩/빈 상태 없음(픽스처 동기 — 시스템 층 데모로 보완). |
| `/church` 환영 섹션 | 카드 금지 | 퀵링크가 `border` 사각형 벽으로 읽힘. hover만 있고 pressed/focus 빈약. |
| `/church/notices` | 상태·리듬 | 목록 행은 양호. 메타 날짜 `tabular-nums` 없음. 고정 배지=평문. 필터 바가 과도하게 성김. 로딩 스켈레톤 미적용. |
| `/church/galleries` 상세 | Banned | `rounded-lg border` + `hover:bg-muted` 타일 — 연출 금지 패턴. |
| `/church/bulletins`·`others`·manage | 밀도 | dashed 박스·border 카드 통계가 프로토타입 톤. |
| 상태 컴포넌트 (`Empty`/`Error`/`Forbidden`/`Skeleton`) | 완성도 | dashed 카드 박스형. 아이콘·톤 구분 약함. 기본 스켈레톤이 목록 밀도와 불일치. |
| `Button`/`Input`/`Textarea` | 피드백 | Input 포커스 링·전환 부재. disabled 이유 문구는 호출부 책임이나 갤러리 안내 부족. |
| 키오스크 시작→메뉴 | 상호작용 | 결제 CTA·장바구니 결제 버튼 focus-visible 불완전. 처리중 `animate-ping`은 glow 인접. |
| 키오스크 장바구니 빈 상태 | 상태 | 문구만 있고 시각 계층 약함(치수 유지하며 보강). |
| 다크 모드 | 동등성 | Church 라이트 위주 다듬음 — 동일 경로 다크 재검수 필요. |
| `prefers-reduced-motion` | 모션 | 전역 1ms 있음. 컴포넌트 단 `motion-reduce:` 누락 구간 있음. |
| Worship | DEFER | 소유권 밖. 공통 층 전파만. 화면별 패스는 DEFER. |

### 입력

- `docs/현암교회-연출지시서.md`
- `docs/현암교회-디자인토큰.md`
- `docs/현암교회-키오스크디자인.md`
- `docs/현암교회-컴포넌트.md`
- `hyunam-visual-qa` 스킬

### 확정값 (이번 스텝)

| 항목 | 값 |
|---|---|
| 브랜드 색·서체 | 변경 없음 |
| 모션 추가 | `duration-reveal` = 640ms — 랜딩 히어로·스크롤 Reveal 전용. 일반 UI는 fast/base/slow |
| 상태 UI | dashed 카드 폐기 → 좌측 액센트 바 + 면 muted. 아이콘+문구(색만 전달 금지) |
| 키오스크 치수 | 터치 목표·확정 치수 유지. 플로우 변경 없음 |
| 일상 게이트 | `npm run gate:frontend` only |

### 금지

- Worship 소유 경로 수정 (`pages/worship/**`, `components/worship/**`, `features/worship/**`, `layouts/worship-layout.tsx`, `app/routes.tsx`, 화면목록·화면API연결표)
- `backend/**`, OpenAPI/`schema.d.ts`, `구현진행.md`, full `npm run gate`
- Primitive 직접 사용, 브랜드 값 임의 변경, 새 의존성
- 키오스크 계정검색·승인/거절/환불취소·PIN 중간확인 UI
- bounce·glow, `text-area-*` 텍스트 오용
- 커밋

### 산출물

**여기 없는 파일은 수정하지 않는다.** 필요 시 이 목록을 먼저 갱신.

#### 문서
- `docs/작업지시/P6-36-design-system-uplift.md`
- `docs/현암교회-디자인토큰.md`
- `docs/현암교회-연출지시서.md`
- `docs/현암교회-컴포넌트.md`
- `docs/현암교회-키오스크디자인.md` — 처리중 모션·빈 장바구니 문구 정합 시만

#### 코드 — 시스템 층
- `frontend/src/styles/tokens/theme.css`
- `frontend/src/styles/tokens/motion.ts`
- `frontend/src/components/ui/empty-state.tsx`
- `frontend/src/components/ui/error-state.tsx`
- `frontend/src/components/ui/forbidden-state.tsx`
- `frontend/src/components/ui/skeleton.tsx`
- `frontend/src/components/feedback/page-status.tsx`
- `frontend/src/components/ui/button.tsx`
- `frontend/src/components/ui/input.tsx`
- `frontend/src/components/ui/textarea.tsx`
- `frontend/src/pages/components-page.tsx`
- `frontend/src/pages/feedback-page.tsx`

#### 코드 — Church / 키오스크
- `frontend/src/pages/church/home-page.tsx`
- `frontend/src/pages/church/content-layout.tsx`
- `frontend/src/pages/church/galleries-pages.tsx`
- `frontend/src/pages/church/bulletins-pages.tsx`
- `frontend/src/pages/church/others-pages.tsx`
- `frontend/src/pages/church/manage/dashboard-page.tsx`
- `frontend/src/components/ui/list-filters.tsx`
- `frontend/src/components/kiosk/cart-panel.tsx`
- `frontend/src/components/kiosk/checkout-flow-dialog.tsx`
- `frontend/src/components/kiosk/payment-method-card.tsx`

### 완료 조건

1. 감사 목록이 지시서에 기록됨
2. 시스템 층 격상 + Church·키오스크 적용
3. 토큰 변경 시 `verify:tokens` 문서 대비 통과
4. `npm run gate:frontend` 통과 — **verify 전부 통과. build는 동시 작업 `setlists.ts` TS로 차단(소유권 밖)**
5. 브라우저 전·후 검수(라이트·다크, 키오스크 플로우, 상태, focus-visible, reduced-motion)
6. 구현 보고 + BLOCKER/FIX/DEFER
7. 커밋하지 않음

### 확인 필요 (구현 전 차단 아님)

브랜드 값·서체·플로우를 바꾸지 않으므로 구현 차단 확인은 없음. 제안만 최종 응답에 올린다.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `docs/작업지시/P6-36-design-system-uplift.md`
- `docs/현암교회-디자인토큰.md` — `duration-reveal` 등재
- `docs/현암교회-연출지시서.md` — 완성도·상태 절, reveal/soft-pulse
- `docs/현암교회-컴포넌트.md` — SkeletonStack·상태 면 규칙
- `docs/현암교회-키오스크디자인.md` — 처리중·빈 장바구니·focus
- `frontend/src/styles/tokens/theme.css` — `--duration-reveal`, `soft-pulse`
- `frontend/src/styles/tokens/motion.ts` — `duration.reveal`
- `frontend/src/components/ui/empty-state.tsx` · `error-state.tsx` · `forbidden-state.tsx` · `skeleton.tsx`
- `frontend/src/components/feedback/page-status.tsx`
- `frontend/src/components/ui/button.tsx` · `input.tsx` · `textarea.tsx` · `list-filters.tsx`
- `frontend/src/pages/components-page.tsx` · `feedback-page.tsx`
- `frontend/src/pages/church/home-page.tsx` · `content-layout.tsx` · `galleries-pages.tsx` · `bulletins-pages.tsx` · `others-pages.tsx` · `manage/dashboard-page.tsx`
- `frontend/src/components/kiosk/cart-panel.tsx` · `checkout-flow-dialog.tsx` · `payment-method-card.tsx`

### 게이트
- `npm run gate:frontend`
  - `verify:tokens` 통과 (문서 색상 63개·radius 10개 대조, 대비 22쌍×4모드)
  - `verify:a11y` 통과 (149파일)
  - `verify:api` · `verify:routes` 통과
  - `tsc -b` **실패** — `frontend/src/lib/api/fixtures/setlists.ts` `deleted_at` 타입 (Worship 동시 작업). P6-36 소유 경로에는 TS 오류 없음

### 지시서와 달라진 점
- `notices-pages`·`order-screen`·`menu-grid`는 직접 수정하지 않음. 공지 목록 개선은 `content-layout`/`PostListItem`·상태 컴포넌트 전파로 충족
- `feedback-page.tsx`를 산출물에 포함(SkeletonStack 갤러리)

### 판단이 필요했던 지점
- Church 랜딩 1s 하드코딩 → 브랜드 계약 유지하며 `duration-reveal`(640ms) 토큰 추가. 1초 유지가 필요하면 확인 필요
- full `gate`·`setlists.ts` 수정은 소유권·동시 작업 규칙상 손대지 않음

### 자체 검토
- **BLOCKER**: `gate:frontend` build가 동시 Worship `setlists.ts` TS로 실패 — P6-36 범위 밖. 해당 픽스처 정리 후 재실행 필요
- **FIX**: 상태 면 dashed 카드 → 좌측 액센트+아이콘 / 홈 비토큰 duration / 갤러리·구성원·관리 대시보드 카드벽 / 키오스크 ping·빈 장바구니 이유 문구 / Input·Button focus-visible — 해소
- **DEFER**:
  - Worship 화면별 상태·밀도 패스(소유권)
  - Church 홈 설교|예배 패널 내부 밀도 재균형
  - ListFilters를 공개 Church에서 더 가벼운 인라인 검색으로 분리
  - 실제 API 연동 후 로딩·부분실패 시나리오 E2E
  - 기존 대비 보류 7쌍(기존 DEFER)
