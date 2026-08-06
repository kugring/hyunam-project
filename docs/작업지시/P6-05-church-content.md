# P6-05 · 공개 교회 콘텐츠

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-04 완료 |
| 브랜치 | `codex/p6-05-church-content` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

공개 교회 `/church` 콘텐츠 경로를 페이지로 교체한다: 홈·about*·notices·community(+write/edit)·bulletins·sermons·special-events·resources·galleries. 부서·기타 조직은 P6-06. 실 API 없음.

### 산출물

- `frontend/src/church/content-fixtures.ts`
- `frontend/src/pages/church/home-page.tsx`
- `frontend/src/pages/church/about-*.tsx` (about·pastor·services·people·location) 또는 통합 about 모듈
- `frontend/src/pages/church/notices-*.tsx` (목록·상세)
- `frontend/src/pages/church/community-*.tsx` (목록·상세·작성·수정)
- `frontend/src/pages/church/bulletins-*.tsx`
- `frontend/src/pages/church/media-*.tsx` (sermons·special-events)
- `frontend/src/pages/church/resources-*.tsx`
- `frontend/src/pages/church/galleries-*.tsx`
- `frontend/src/app/routes.tsx`
- `frontend/src/shells/church-shell.tsx` (내비 보강)
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P6-05-church-content.md`

### 기술 기본값

1. Theme `church`.
2. 목록은 ListFilters·PageStatus·카드/리스트. 상세는 본문·메타 fixture.
3. 설교/특별집회는 ChurchMedia 유형으로 구분(같은 컴포넌트·다른 fixture 필터).
4. 주보 뷰어는 ViewerDialog 또는 인페이지 뷰어 골격.
5. community write/edit은 RHF+Zod 골격(실 저장 toast).

### 금지

- 실 fetch
- departments/others(P6-06)
- 문자 분할
- `#hex`로 오인될 audit-style id 표기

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
- `frontend/src/church/content-fixtures.ts`
- `frontend/src/pages/church/content-layout.tsx`
- `frontend/src/pages/church/{home,about,notices,community,bulletins,media,resources,galleries}-*.tsx`
- `frontend/src/app/routes.tsx` · `frontend/src/shells/church-shell.tsx`
- 구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199, openapi 135, frontend verify+routes+build)

### 지시서와 달라진 점
- about는 하위 NavLink 레이아웃(`ChurchAboutLayout`)으로 묶음. departments/others는 P6-06 유지

### 판단이 필요했던 지점
- 없음

### 자체 검토
- BLOCKER/FIX/DEFER: 없음
