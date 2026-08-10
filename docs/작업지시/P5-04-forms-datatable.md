# P5-04 · RHF+Zod 폼·DataTable/필터 패턴

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P5-03 완료 |
| 브랜치 | `codex/p5-04-forms-datatable` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

관리·등록 화면용 RHF+Zod 폼 슬롯과 DataTable·목록 필터 패턴을 고정한다. 실 API·P6 페이지 조립은 하지 않는다. Popover/Calendar 전체는 DEFER(필터는 Select·Tabs·Input으로 충분).

### 산출물

- `frontend/src/components/ui/form.tsx`
- `frontend/src/components/ui/label.tsx`
- `frontend/src/components/ui/textarea.tsx`
- `frontend/src/components/ui/list-filters.tsx`
- `frontend/src/components/ui/data-table.tsx` (toolbar·footer 슬롯)
- `frontend/src/pages/forms-page.tsx` (검수용 샘플 폼)
- `frontend/src/pages/dev/design-gallery-page.tsx` (폼 탭)
- `frontend/package.json` · `package-lock.json`
- `docs/현암교회-컴포넌트.md`
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P5-04-forms-datatable.md`

### 기술 기본값

1. `react-hook-form` + `zod` + `@hookform/resolvers/zod`.
2. 필드 오류는 색만으로 전달하지 않고 `FormMessage`·`aria-invalid`를 함께 쓴다.
3. DataTable은 기존 loading/empty/error 계약을 유지하고 toolbar(필터)·footer(페이지네이션)만 추가한다.
4. FormDialog는 기존 Idempotency 껍데기를 유지. RHF는 페이지/검수에서 Form으로 연결하는 패턴을 보여 준다.

### 금지

- 실 fetch/API client(P5-05)
- 문자 분할
- Popover/Calendar 전체 도입(필요 시 DEFER)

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
- `frontend/src/components/ui/form.tsx` · `label.tsx` · `textarea.tsx` · `list-filters.tsx`
- `frontend/src/components/ui/data-table.tsx` (toolbar·footer)
- `frontend/src/pages/forms-page.tsx` · `design-gallery-page.tsx` 폼·표 탭
- `frontend/package.json` · `package-lock.json` (rhf·zod·resolvers·label)
- `docs/현암교회-컴포넌트.md` · 구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199 tests, openapi 135 paths, frontend verify+build)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- Popover/Calendar는 DEFER. 필터는 Select·Input으로 고정

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: Popover·Calendar 목록 필터
