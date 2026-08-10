# P6-06 · 공개 조직 조회

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-05 완료 |
| 브랜치 | `codex/p6-06-church-orgs` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

공개 교회 `/church/departments`·`/church/others` 목록·상세를 fixture 페이지로 교체한다. 실 API 없음. 관리자 경로는 P6-07.

### 산출물

- `frontend/src/church/org-fixtures.ts`
- `frontend/src/pages/church/departments-pages.tsx`
- `frontend/src/pages/church/others-pages.tsx`
- `frontend/src/app/routes.tsx`
- `frontend/src/shells/church-shell.tsx` (내비에 부서·기타 추가)
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P6-06-church-orgs.md`

### 기술 기본값

1. Theme `church`.
2. 부서 목록은 카테고리 필터. 상세는 소개·담당·연락처 fixture.
3. 기타 조직은 Other·OtherMember 기반 목록/상세.
4. 기존 `content-layout` 재사용.

### 금지

- 실 fetch
- `/church/manage/*`(P6-07)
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
- `frontend/src/church/org-fixtures.ts`
- `frontend/src/pages/church/departments-pages.tsx`
- `frontend/src/pages/church/others-pages.tsx`
- `frontend/src/app/routes.tsx` · `frontend/src/shells/church-shell.tsx`
- 구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199, openapi 135, frontend verify+routes+build)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 없음

### 자체 검토
- BLOCKER/FIX/DEFER: 없음
