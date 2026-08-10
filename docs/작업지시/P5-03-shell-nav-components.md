# P5-03 · Sheet·Sidebar·AlertDialog 등 셸·관리 shadcn

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P5-02 완료 |
| 브랜치 | `codex/p5-03-shell-nav-components` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

셸·관리 화면에 필요한 UI: Sheet·Sidebar·AlertDialog·DropdownMenu·RadioGroup·Pagination·Switch·Progress. Semantic 토큰·기존 Dialog/Button 패턴을 유지한다. RHF 폼(P5-04)은 하지 않는다.

### 산출물

- `frontend/src/components/ui/sheet.tsx`
- `frontend/src/components/ui/sidebar.tsx`
- `frontend/src/components/ui/alert-dialog.tsx`
- `frontend/src/components/ui/dropdown-menu.tsx`
- `frontend/src/components/ui/radio-group.tsx`
- `frontend/src/components/ui/pagination.tsx`
- `frontend/src/components/ui/switch.tsx`
- `frontend/src/components/ui/progress.tsx`
- `frontend/package.json` · `package-lock.json` (필요 Radix)
- `frontend/src/pages/dev/design-gallery-page.tsx` 또는 components 검수 보강
- `docs/현암교회-컴포넌트.md`
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P5-03-shell-nav-components.md`

### 기술 기본값

1. Radix primitive + Semantic 토큰. Primitive hex 금지.
2. ConfirmDialog가 이미 있으면 AlertDialog는 표준 확인 패턴으로 두고 ConfirmDialog와 역할을 문서에 구분.
3. Sidebar는 관리/카페지기 셸용 단순 레이아웃(접힘 최소). 과도한 shadcn cookie/provider는 넣지 않는다.
4. ManageShell·KeeperShell에 Sidebar를 연결해도 되지만, 과도한 리디자인은 DEFER.

### 금지

- P5-04 RHF+Zod 선행
- 실 API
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
- `frontend/src/components/ui/sheet.tsx`
- `frontend/src/components/ui/sidebar.tsx`
- `frontend/src/components/ui/alert-dialog.tsx`
- `frontend/src/components/ui/dropdown-menu.tsx`
- `frontend/src/components/ui/radio-group.tsx`
- `frontend/src/components/ui/pagination.tsx`
- `frontend/src/components/ui/switch.tsx`
- `frontend/src/components/ui/progress.tsx`
- `frontend/src/shells/manage-shell.tsx` · `keeper-shell.tsx` (Sidebar 연결)
- `frontend/src/pages/components-page.tsx` 검수 보강
- `frontend/package.json` · `package-lock.json` (Radix)
- `docs/현암교회-컴포넌트.md` · `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P5-03-shell-nav-components.md`

### 게이트
- `npm run gate` 통과 (backend 1199 tests, openapi 135 paths, frontend verify+build)

### 지시서와 달라진 점
- 없음. Sidebar는 cookie/provider 전체 세트 없이 접힘·모바일 Sheet만 구현

### 판단이 필요했던 지점
- ConfirmDialog 유지, AlertDialog는 단순 확인 UI로 역할 분리(문서 기록)

### 자체 검토
- BLOCKER: 없음
- FIX: SidebarTrigger의 ButtonProps 유니온 타입 오류 수정
- DEFER: Command·Popover/Calendar·전체 Sidebar cookie 상태는 이후 스텝
