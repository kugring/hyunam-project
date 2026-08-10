# P6-07 · 교회 관리자

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-06 완료 |
| 브랜치 | `codex/p6-07-church-manage` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

`/church/manage/*` 관리자 경로를 fixture 페이지로 교체한다. Worship manage는 P6-08. 실 API 없음.

### 산출물

- `frontend/src/church/manage-fixtures.ts`
- `frontend/src/pages/church/manage/*.tsx` (대시보드·users·positions·permissions·콘텐츠·조직·감사)
- `frontend/src/app/routes.tsx`
- `frontend/src/shells/manage-shell.tsx` (내비 보강)
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P6-07-church-manage.md`

### 기술 기본값

1. Theme `church`, ManageShell Sidebar.
2. 목록은 DataTable·ListFilters. 사용자 상세는 직책·소속·삭제/복원 toast 골격.
3. deleted_at 기준만(활성 플래그 금지).
4. 콘텐츠 관리는 공개 fixture와 동일 id를 재사용해도 된다.

### 금지

- 실 fetch
- Worship manage(P6-08)
- 문자 분할
- `is_active` 등 폐기 식별자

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
- `frontend/src/church/manage-fixtures.ts`
- `frontend/src/pages/church/manage/*`
- `frontend/src/app/routes.tsx` · `frontend/src/shells/manage-shell.tsx`
- 구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199, openapi 135, frontend verify+routes+build)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 없음

### 자체 검토
- BLOCKER/FIX/DEFER: 없음
