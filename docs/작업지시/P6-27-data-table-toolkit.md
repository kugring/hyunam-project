# P6-27 · 표 인프라 확장과 공통 원자 2종

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-26 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

1. 콘티 워크스페이스와 곡 라이브러리가 공통으로 쓸 표 인프라를 `DataTable`에 **하위호환 확장**한다. 컬럼 가시성·밀도·sticky 헤더·행 확장.
2. 공통 원자 2종을 승격한다. `ColumnVisibilityMenu`(Popover+Checkbox)·`FilterChip`.
3. `/dev` 갤러리에 확장 데모를 추가하고 `docs/현암교회-컴포넌트.md`에 2종을 등재한다.
4. **기존 14개 사용처를 한 줄도 수정하지 않는다.** 이 스텝의 핵심 제약이다.

### 입력

- `docs/현암교회-컴포넌트.md` §0 Figma↔코드 매핑 · §1 공통 컴포넌트 · §10 접근성
- `docs/현암교회-디자인토큰.md` §2.5 상태 · §4.3 표 본문 최소 14px
- `frontend/src/components/ui/data-table.tsx` — 확장 대상 현재 계약
- `frontend/src/components/ui/popover.tsx` · `checkbox.tsx` · `badge.tsx` — 재사용 기반
- `frontend/scripts/verify-a11y.ts` · `verify-tokens.ts` — 게이트가 실제로 검사하는 규칙
- `frontend/src/pages/components-page.tsx` — 갤러리 구조·명명 관례

### 산출물

- `docs/작업지시/P6-27-data-table-toolkit.md`
- `frontend/src/components/ui/data-table.tsx` — `Column<T>`·`DataTableProps<T>` 확장
- `frontend/src/components/ui/column-visibility-menu.tsx` — 신규
- `frontend/src/components/ui/filter-chip.tsx` — 신규
- `frontend/src/pages/components-page.tsx` — `/dev` 갤러리 데모
- `docs/현암교회-컴포넌트.md` — 신규 2종 등재

### 설계 확정

#### 1. `Column<T>` — 추가 필드는 전부 optional

| 필드 | 뜻 |
|---|---|
| `visibilityLabel?: string` | 가시성 메뉴 표시 이름. 없으면 `header`. `header`가 sr-only일 때 쓴다 |
| `alwaysVisible?: boolean` | true면 가시성 메뉴에서 끌 수 없다. 기본 false |
| `widthClassName?: string` | `th`·`td`에 함께 적용할 폭 클래스 (예: `w-10`) |

#### 2. `DataTableProps<T>` — 추가 props는 전부 optional

`hiddenColumnKeys?` · `density?: DataTableDensity` · `stickyHeader?` · `renderExpanded?` · `expandedKeys?` · `onExpandedChange?` · `expandLabel?`

- `visibleColumns = columns.filter((c) => c.alwaysVisible || !hiddenColumnKeys?.includes(c.key))`
- `colSpan`은 `columns.length`가 아니라 `visibleColumns.length + (renderExpanded ? 1 : 0)`
- `renderExpanded`가 있으면 맨 앞에 40px 토글 셀을 자동 삽입한다. `renderExpanded(row)`가 `null`이면 그 행에는 토글 버튼을 그리지 않는다(빈 확장 영역 방지)
- 확장 행은 별도 `<tr>` + `<td colSpan>`. 토글 버튼에 `aria-expanded`·`aria-controls`, 확장 `<tr>`에 대응 `id`
- `expandedKeys` 미지정이면 내부 상태(uncontrolled), 지정되면 controlled. 두 경우 모두 `onExpandedChange`를 호출한다
- `stickyHeader`면 `thead`에 `sticky top-0 z-10` + `bg-muted`. 배경이 없으면 스크롤 시 본문이 비쳐 보인다

**밀도는 3상태다.** `undefined`일 때 현재 클래스 문자열을 글자 그대로 유지하는 것이 14개 화면 픽셀 회귀를 막는 핵심이다.

| `density` | `th` | `td` |
|---|---|---|
| `undefined` (기존) | `px-3 py-2.5` | `px-3 py-3` |
| `comfortable` | `px-3 py-2.5` | `px-3 py-3.5` (약 48px) |
| `compact` | `px-3 py-2` | `px-3 py-2` (약 40px) |

#### 3. 넣지 않는 것과 그 이유

| 기능 | 제외 이유 |
|---|---|
| 정렬(`sortable`) | 곡 목록 API에 정렬 파라미터가 없어 클라이언트 정렬은 현재 페이지만 정렬하는 거짓 UI가 된다 |
| 행 재배열 | 콘티 순서표는 이 컴포넌트를 쓰지 않고 별도 `role="grid"`로 구현한다 |
| 행 선택 · 가상 스크롤 · 셀 인라인 편집 · 서버 페이징 상태 소유 | 현재 화면 요구에 없다. 필요해지는 스텝에서 지시서로 올린다 |

#### 4. `ColumnVisibilityMenu`

`Popover` + `Checkbox` 조합이다. `DropdownMenu`를 쓰지 않는 이유는 Radix 메뉴가 항목 선택 시 닫히는 것이 기본이라 다중 토글에 맞지 않기 때문이다.

- `locked` 옵션은 체크된 채 `disabled`로 보여준다(끌 수 없어도 존재는 알려야 한다)
- 트리거는 아이콘 전용(`Columns3`)이므로 **여는 태그에 `aria-label=`을 직접 쓴다**. `verify-a11y.ts`가 attrs 문자열을 정규식으로 검사하므로 스프레드로 넘기면 잡히지 않는다
- Popover 내부는 `role="group"` + `aria-label`, 각 항목은 `<label>` + `Checkbox`

#### 5. `FilterChip`

`rounded-full border border-border bg-muted px-2.5 py-1 text-xs`. `Badge`와 시각 계열은 같되 인터랙티브하다는 점이 다르다(`Badge`는 `<span>` 고정). 제거 버튼은 `X` 아이콘 전용이라 `aria-label` 리터럴이 필수다.

#### 6. 접근성·토큰 규율

- 아이콘 전용 소문자 `<button>`은 여는 태그에 `aria-label=` 리터럴 필수
- `bg-destructive`·`bg-success-solid`·`bg-info-solid`·`bg-temp-*`를 `text-xs|sm|base`와 같은 줄에 쓰지 않는다
- `text-area-worship`을 작은 텍스트에 쓰지 않는다(다크 모드 대비 미달. 게이트가 잡지 못하므로 규율로 지킨다)
- 새 색 토큰을 만들지 않는다. hex·`rgb()`·`hsl()`·Primitive 직접 참조 금지

### 완료 조건

1. `Column<T>`·`DataTableProps<T>` 확장 필드가 전부 optional이고 기존 호출 시그니처가 그대로 유효하다.
2. `colSpan`이 `visibleColumns.length + (renderExpanded ? 1 : 0)`로 계산된다.
3. `density`가 `undefined`일 때 `th`/`td` 클래스 문자열이 변경 전과 글자 단위로 같다.
4. `/dev` 갤러리에서 컬럼 토글·밀도 전환·행 확장이 **키보드만으로** 조작 가능하고, 신규 2종의 기본·hover·focus·disabled 상태를 확인할 수 있다.
5. `npm run gate:frontend` 통과 후 `npm run gate` (full) 통과.
6. **회귀 증명**: 아래 14개 파일이 `git status --porcelain`·`git diff --name-only`에 나타나지 않는다.
   - `frontend/src/pages/worship/manage-pages.tsx`
   - `frontend/src/pages/jraum/keeper/promotions-page.tsx`
   - `frontend/src/pages/jraum/keeper/menus-page.tsx`
   - `frontend/src/pages/jraum/keeper/ledger-page.tsx`
   - `frontend/src/pages/jraum/keeper/audit-page.tsx`
   - `frontend/src/pages/jraum/keeper/accounts-page.tsx`
   - `frontend/src/pages/church/manage/users-pages.tsx`
   - `frontend/src/pages/church/manage/positions-page.tsx`
   - `frontend/src/pages/church/manage/permissions-page.tsx`
   - `frontend/src/pages/church/manage/org-pages.tsx`
   - `frontend/src/pages/church/manage/content-pages.tsx`
   - `frontend/src/pages/church/manage/audit-page.tsx`
   - `frontend/src/pages/forms-page.tsx`
   - `frontend/src/pages/components-page.tsx`는 산출물이므로 예외

### 금지

- `docs/현암교회-구현진행.md` 수정 — 원장 반영 텍스트는 최종 응답으로 넘긴다
- `backend/` 수정 · 산출물 목록 밖 파일 수정(필요 시 지시서 먼저 갱신)
- 새 npm 의존성 설치. 특히 `@tanstack/react-table`·`@dnd-kit/*`·모션 라이브러리·`cmdk`
- shadcn 컴포넌트 신규 추가
- 정렬·행 선택·행 재배열·가상 스크롤·인라인 편집 구현
- 금지 식별자(`is_active`·`is_available`·`is_sold_out`·`is_clergy`·`is_media_staff`·주문 `APPROVED`/`PENDING`·`User.point`·`User.pin_hash`·`User.role`·`User.position`)
- hex·`rgb()`·`rgba()`·`hsl()` 색 리터럴 · `var(--<primitive>-N)` 직접 참조
- `_legacy-reference/`·`backend/src-legacy/`·`backend/prisma-legacy/`·`backend/test-legacy/` 참고
- 커밋

### 완료 명령

```bash
cd frontend && npm run verify:tokens && npm run verify:a11y
npm run gate:frontend
npm run gate
```

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `docs/작업지시/P6-27-data-table-toolkit.md`
- `frontend/src/components/ui/data-table.tsx` — `Column<T>` 3필드·props 7개 확장, 토글 열 자동 삽입, `colSpan` 재계산, 밀도 3상태
- `frontend/src/components/ui/column-visibility-menu.tsx` — 신규. `Popover` + `Checkbox`, locked=checked+disabled
- `frontend/src/components/ui/filter-chip.tsx` — 신규. 이름·값 + 선택적 제거 버튼
- `frontend/src/pages/components-page.tsx` — `/dev` 공통 컴포넌트 탭에 확장 데모 · 고정 헤더 데모
- `docs/현암교회-컴포넌트.md` — §0 매핑·§1 표·§1.1 DataTable 확장 계약 신설

### 게이트
- `npm run verify:tokens` 통과 (색상 토큰 60개·radius 10개·대비 19쌍 × 4모드)
- `npm run verify:a11y` 통과 (141개 파일, 규칙 3종)
- `npm run gate:frontend` 통과 (verify:tokens·a11y·api·routes + build)
- `npm run gate` full 통과 (docs 141파일·링크 175개 / backend 162 suites·1199 tests / frontend)

### 회귀 검증
- `git status --porcelain`·`git diff --name-only`에 지정 13개 사용처 파일이 **한 건도 나타나지 않음**. `components-page.tsx`만 산출물로 변경
- `DataTable`을 import하는 화면은 정확히 14개(13개 + `components-page.tsx`)이며 그 밖의 사용처는 없다

### 브라우저 검수
- URL `http://localhost:8243/dev` → 공통 컴포넌트 탭 · jraum/light 및 church/dark
- 키보드: 트리거 Enter로 메뉴 열림 → 첫 포커스가 잠기지 않은 체크박스 → Space로 열 복귀(팝오버 유지) → Escape 닫힘 → 토글 Enter로 행 확장
- `aria-controls`로 찾은 확장 `<tr>`의 `colSpan` = 5 (가시 열 4 + 토글 1)
- `renderExpanded`가 `null`인 행(김민서)에는 토글 버튼이 없음(토글 수 2)
- 밀도 실측 (`td` padding / plain 14px 행 높이): 기본 `py-3` 12px/45px · comfortable `py-3.5` 14px/49px · compact `py-2` 8px/37px
- 고정 헤더: `thead` `position: sticky` `top 0` `z 10` + 배경, 스크롤 박스 `overflow-y: auto` `clientHeight 126 < scrollHeight 258`
- 콘솔: React 오류·경고 없음. 남은 issue 2건은 Radix가 만드는 `name` 없는 숨김 input으로 기존 Checkbox·Switch에서도 동일하게 발생하는 선행 항목

### 지시서와 달라진 점
- `stickyHeader`가 true일 때만 표 스크롤 박스에 `min-h-0 overflow-y-auto`를 함께 준다. `thead`에 sticky만 걸면 `overflow-x-auto` 박스의 높이가 콘텐츠와 같아(CSS는 한 축이 visible이면 auto로 계산한다) 고정이 전혀 드러나지 않는 죽은 prop이 된다. false일 때 클래스 문자열은 기존과 같다
- `expandLabel` 기본값을 `'행 상세 열기'`로 정했다(지시서에 기본값이 없었다)
- 토글 열 `th`에 `<span className="sr-only">행 상세</span>`를 넣었다. 빈 `th`는 스크린리더에서 이름 없는 열이 된다
- `ColumnVisibilityMenu`·`FilterChip`에 `className?`을 추가했다. 다른 `ui/` 원자와 같은 관례다
- `docs/현암교회-컴포넌트.md` §1의 "데이터 테이블 = shadcn `Table` + TanStack Table" 기술을 실제 구현(자체 `DataTable`, TanStack 미사용)으로 정합화했다. 이 스텝에서 TanStack을 쓰지 않기로 확정했으므로 문서에 남겨 두면 진실 원천이 어긋난다
- 실측 행 높이가 지시서의 "약 48px / 약 40px"과 1~3px 차이 난다(49px / 37px). padding 값은 지시서대로이며 차이는 14px 본문의 line-height에서 온다

### 판단이 필요했던 지점
- `FilterChip`에는 `disabled` prop이 없다(지시서 props 확정). 그래서 갤러리의 disabled 확인은 `ColumnVisibilityMenu`의 잠긴 열 체크박스가 담당하고, `FilterChip`은 `onRemove` 없는 정적 칩으로 비인터랙티브 상태를 보여준다. 칩 자체에 `disabled`를 추가하는 것은 요구 화면이 나올 때 판단한다
- 확장 상태를 uncontrolled로도 쓸 수 있게 하면서 `onExpandedChange`는 두 경우 모두 호출한다. controlled 여부와 상관없이 호출부가 "지금 몇 개가 열려 있는지"를 알아야 하는 화면이 있다

### 자체 검토
- BLOCKER: 없음
- FIX: `stickyHeader`가 실제로는 아무 효과가 없는 죽은 prop이었다 → 스크롤 박스 조건부 클래스로 해소하고 브라우저에서 스크롤·고정을 실측 확인
- DEFER:
  - 열 가시성 상태를 URL 쿼리·localStorage에 지속시키는 문제(콘티·곡 라이브러리 화면 스텝)
  - 서버 정렬 파라미터가 API에 생기면 `sortable` 재검토
  - `ColumnVisibilityMenu`·`FilterChip`의 Figma 컴포넌트 등록(§0 node id 미정)
  - `/dev` 갤러리 번들 500kB 경고(선행 항목, 코드 분할은 별도 스텝)
