# P6-28 · 워크스페이스 3분할 레이아웃 템플릿과 공통 원자 2종

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-27 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

1. Worship 콘티 워크스페이스(후속 스텝)가 올라탈 **도메인 무지** 3분할 레이아웃 템플릿 `T-WorkspaceTriPane`을 만든다.
2. 워크스페이스에서 쓸 공통 원자 2종을 승격한다. `SaveIndicator` · `ReadOnlyNotice`.
3. 보조 훅 `useMediaQuery` · `usePersistentState`, Tabs `size="sm"`, `row-flash` keyframe, Worship 헤더 `workspace` variant를 준비한다.
4. **이번 스텝에는 콘티·praise·choir·song 도메인 코드를 일절 넣지 않는다.** 어떤 라우트에도 `handle: RouteChrome`을 붙이지 않는다.

### 입력

- `docs/현암교회-프론트용어.md` — `T-*` 템플릿 관례
- `docs/현암교회-컴포넌트.md` — 공통 컴포넌트 인벤토리 · §10 접근성
- `docs/현암교회-디자인토큰.md` — Semantic 토큰 계약
- `docs/현암교회-연출지시서.md` — Worship 셸 연출·금지 패턴
- `frontend/src/layouts/kiosk-stage.tsx` — `data-template` 관례
- `frontend/src/layouts/worship-layout.tsx` — 채널 셸 · workspace variant 대상
- `frontend/src/components/ui/tabs.tsx` · `sheet.tsx` — size·Sheet 활용
- `frontend/src/styles/tokens/theme.css` — keyframe 추가 위치
- `frontend/scripts/verify-a11y.ts` · `verify-tokens.ts` · `verify-routes.ts`
- `frontend/src/app/routes.tsx` — `RouteChrome` 타입 export만
- `docs/작업지시/P6-27-data-table-toolkit.md` — 지시서·구현 보고 형식

### 산출물

- `docs/작업지시/P6-28-workspace-tri-pane.md`
- `frontend/src/layouts/workspace-layout.tsx` — 신규 · `T-WorkspaceTriPane`
- `frontend/src/lib/use-media-query.ts` — 신규
- `frontend/src/lib/use-persistent-state.ts` — 신규
- `frontend/src/components/ui/save-indicator.tsx` — 신규
- `frontend/src/components/ui/read-only-notice.tsx` — 신규
- `frontend/src/components/ui/tabs.tsx` — `size?: 'md' | 'sm'`, 기본 `'md'` 클래스 불변
- `frontend/src/styles/tokens/theme.css` — `row-flash` keyframe
- `frontend/src/layouts/worship-layout.tsx` — `workspace` 헤더 variant
- `frontend/src/app/routes.tsx` — `RouteChrome` 타입 export만 (라우트 추가·삭제·handle 부착 금지)
- `frontend/src/pages/components-page.tsx` — `/dev` 갤러리 신규 2종 · Tabs sm 데모
- `docs/현암교회-컴포넌트.md` — 신규 2종 등재
- `docs/현암교회-프론트용어.md` — 템플릿 표에 `T-WorkspaceTriPane` 행

### 설계 확정

#### 1. `T-WorkspaceTriPane` (`layouts/workspace-layout.tsx`)

| 항목 | 계약 |
|---|---|
| `data-template` | `T-WorkspaceTriPane` |
| 도메인 어휘 | 파일에 `setlist`·`praise`·`choir`·`song` 금지 |
| 루트 높이 | `h-[calc(100dvh-3.5rem)]` — 채널 헤더 56px와 맞춤. `dvh`는 모바일 주소창 |
| lg 그리드 | `[16rem_minmax(0,1fr)_24rem]` · 접힘 시 첫 트랙 `3rem` · inspector null이면 3열 제거 |
| pane 스크롤 | 각 pane `min-h-0 overflow-y-auto`. 그림자 0 · radius none |
| 경계 | 메타 `border-r border-border` · 인스펙터 `border-l border-border` |
| Sheet 분기 | `useMediaQuery('(min-width: 1024px)')` — lg는 pane, 미만은 Sheet **한쪽만 마운트** |
| Sheet side | md(`min-width: 768px`)~lg 미만=`right` · base=`bottom` + `h-[85dvh]` |
| 포커스 복귀 | `onCloseAutoFocus`에서 `inspectorReturnFocusRef`가 있으면 preventDefault 후 focus |
| 접기 버튼 | 레이아웃 소유. `aria-label` 리터럴 attrs · `aria-expanded={!metaCollapsed}` |
| rail 라벨 | `[writing-mode:vertical-rl]` + `text-xs text-muted-foreground` |
| landmark | 좌·우 `<aside aria-label>` · 중앙은 채널 `<main>`이 있으므로 `<section aria-label>` |
| 상태 슬롯 | loading/empty/error 모름 — 호출측 pane 책임 |

#### 2. 훅

- `useMediaQuery(query)` — SSR 없음. `matchMedia` + `change` 정리. 초기값이 첫 렌더에서 정확.
- `usePersistentState(key, fallback, parse)` — parse 실패·손상 → fallback. 저장 실패 무시.

#### 3. `SaveIndicator` · `ReadOnlyNotice`

- Save: `role="status" aria-live="polite"`. 색만으로 전달 금지. 오류=`bg-destructive-bg`+`text-destructive-text`(**solid `bg-destructive` 금지**). saved→idle 타이머는 호출측.
- ReadOnly: `role="note"`. `strip`|`block`. `bg-muted`+`border-border`+아이콘. 상태색 금지.

#### 4. Tabs `size`

- 기본 `'md'` = 현재 클래스 문자열 글자 그대로(키오스크 회귀 방지).
- `'sm'`: Trigger `h-8 px-3 text-sm`, List `gap-0.5 p-0.5`.

#### 5. Worship `workspace` variant

- `useMatches()`로 `(handle as RouteChrome)?.chrome === 'workspace'` 판정.
- workspace: `max-w-5xl` 제거 · `h-14` 1줄 · SECONDARY는 `DropdownMenu`(MoreHorizontal, `aria-label="부가 메뉴"`).
- **이번 스텝에서 어떤 라우트에도 handle을 붙이지 않는다.** default 클래스 문자열 불변.

#### 6. `/dev` 갤러리 · 레이아웃 데모 판단

- 필수: SaveIndicator 4상태 · ReadOnlyNotice 2 variant · Tabs size sm/md 비교. 4모드(jraum/church × light/dark).
- 레이아웃: 갤러리가 채널 셸 안이라 `100dvh-3.5rem`이 어긋날 수 있다. **고정 높이 래퍼 + `className="h-full"`로 데모**해 독립 스크롤·접기·Sheet를 `/dev`에서 검수한다(본 제품 라우트에는 아직 붙이지 않음).

### 완료 조건

1. `data-template="T-WorkspaceTriPane"` · 도메인 어휘 0건.
2. lg 3분할 / inspector null 시 2분할 / metaCollapsed 시 첫 트랙 3rem.
3. 세 pane 독립 스크롤 · body 스크롤 0(데모 컨테이너 기준).
4. lg 미만 Sheet 한쪽만 마운트 · md=right · base=bottom 85dvh · 닫힘 후 포커스 복귀.
5. Tabs 기본 md 클래스가 변경 전과 글자 단위로 같다. 키오스크 옵션 Dialog 탭 시각 회귀 없음.
6. Worship default 헤더가 시각·클래스 문자열 기준으로 회귀 없음(handle 미부착).
7. `npm run verify:tokens` · `verify:a11y` · `gate:frontend` · `gate:docs` 통과. **full `npm run gate`는 실행하지 않는다**(백엔드 동시 변경).
8. 산출물 목록 밖 파일 미변경. 특히 이 스텝이 `backend/**`·`frontend/src/lib/api/schema.d.ts`를 건드리지 않음.

### 금지

- `docs/현암교회-구현진행.md` 수정 — 원장 반영 텍스트는 최종 응답으로 넘긴다
- `backend/` 전체 수정 · `frontend/src/lib/api/schema.d.ts` 수정
- 산출물 목록 밖 파일 수정
- 새 npm 의존성. 특히 `@dnd-kit/*`·framer-motion/motion·`react-resizable-panels`·`cmdk`·`@tanstack/*`
- shadcn 컴포넌트 신규 추가
- 콘티 도메인 코드 · 라우트에 `handle` 부착
- hex·`rgb()`·`rgba()`·`hsl()` · Primitive `var(--*-N)` 직접 참조
- `text-area-worship`을 `text-xs`/`sm`/`base`에 사용
- 금지 식별자(`is_active`·`is_available`·`is_sold_out`·`is_clergy`·`is_media_staff`·주문 `APPROVED`/`PENDING`·`User.point`·`User.pin_hash`·`User.role`·`User.position`)
- `_legacy-reference/`·`backend/src-legacy/`·`backend/prisma-legacy/`·`backend/test-legacy/` 참고
- full `npm run gate` · 커밋

### 완료 명령

```bash
cd frontend && npm run verify:tokens && npm run verify:a11y
npm run gate:frontend
npm run gate:docs
```

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `docs/작업지시/P6-28-workspace-tri-pane.md`
- `frontend/src/layouts/workspace-layout.tsx` — `T-WorkspaceTriPane` 신규. 도메인 어휘 0건
- `frontend/src/lib/use-media-query.ts` · `use-persistent-state.ts` — 신규
- `frontend/src/components/ui/save-indicator.tsx` · `read-only-notice.tsx` — 신규
- `frontend/src/components/ui/tabs.tsx` — `size?: 'md'|'sm'`, 기본 md 클래스 문자열 유지
- `frontend/src/styles/tokens/theme.css` — `@keyframes row-flash` (`var(--accent)`만)
- `frontend/src/layouts/worship-layout.tsx` — `workspace` variant · `useMatches`+`RouteChrome`
- `frontend/src/app/routes.tsx` — `export type RouteChrome`만 추가(라우트 handle 미부착)
- `frontend/src/pages/components-page.tsx` — SaveIndicator 4상태 · ReadOnlyNotice 2 variant · Tabs sm · 고정높이 워크스페이스 데모
- `docs/현암교회-컴포넌트.md` · `docs/현암교회-프론트용어.md` — 등재

### 게이트
- `npm run verify:tokens` 통과
- `npm run verify:a11y` 통과 (144파일)
- `npm run verify:routes` 통과
- `npm run build` 통과
- `npm run gate:docs` 통과 (144파일 · 링크 178개)
- `npm run gate:frontend` — `verify:api`만 실패: `schema.d.ts`↔`openapi.json` 드리프트(백엔드 동시 작업). 이 스텝은 해당 파일을 수정하지 않음. full `npm run gate`는 지시대로 미실행

### 브라우저 검수
- URL `http://localhost:8243/dev` → 공통 컴포넌트
- lg(1440): 그리드 `256px / 1fr / 384px`. 세 pane 독립 스크롤(`scrollTop` 분리) · 루트 `overflow:hidden` · 강제 스크롤 불가
- meta 접힘 → rail 48px + 세로 라벨「메타」
- md(900): Sheet `side=right` 1개만 마운트 · 닫힘 후 포커스「인스펙터」복귀
- base(375): Sheet `side=bottom` 높이 ≈85dvh(690/812) · 1개만 마운트
- SaveIndicator error=`bg-destructive-bg`+아이콘+텍스트 · ReadOnlyNotice strip/block 중립색
- church/dark · jraum/light 갤러리 확인
- Worship `/worship` default 헤더: `max-w-5xl` 2줄 · 부가 내비 노출 · `부가 메뉴` 없음(회귀 없음)
- 키오스크 옵션 Dialog Tabs: `data-size="md"` · 치수 유지
- 스크린샷: `tmp/p6-28-qa/01`~`08`

### 지시서와 달라진 점
- `/dev`에 `T-WorkspaceTriPane` 데모를 **고정 높이 래퍼(`h-[32rem]`) + `className="h-full"`** 로 넣었다. 갤러리 채널 셸 안에서는 `100dvh-3.5rem`이 어긋나 독립 스크롤·Sheet 검수가 불가능하기 때문이다
- Sheet side 분기에 `useMediaQuery('(min-width: 768px)')`를 추가했다. 지시서의 md=right / base=bottom을 CSS 없이 한쪽만 마운트하려면 lg 쿼리만으로는 부족하다
- 메타 접기 버튼은 pane 상단 sticky로 두어 스크롤 중에도 도달 가능하게 했다

### 판단이 필요했던 지점
- `usePersistentState`는 이 스텝에서 호출처가 없다. 후속 콘티 워크스페이스의 meta 접힘·열 가시성 지속용으로 훅만 준비했다
- 라우트에 `handle: { chrome: 'workspace' }`를 붙이지 않아 workspace 헤더는 제품 경로에서 아직 보이지 않는다(의도된 범위)

### 자체 검토
- BLOCKER: 없음
- FIX: 메타 pane이 처음엔 내부 div만 `overflow-y-auto`라 aside 실측이 `visible`이었다 → pane 루트에 `min-h-0 overflow-y-auto`를 옮겨 세 pane 독립 스크롤을 브라우저에서 재실측
- DEFER:
  - `gate:frontend`의 `verify:api` 드리프트 — 백엔드 OpenAPI 동시 작업이 정리된 뒤 부모가 full gate로 통합
  - 제품 라우트에 `RouteChrome` handle 부착·콘티 도메인 슬롯 조립(후속 스텝)
  - `/dev` 갤러리 번들 500kB 경고(선행 항목)
