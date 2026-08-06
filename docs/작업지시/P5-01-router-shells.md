# P5-01 · 라우터·화면목록 경로·셸 5종·`/dev` 갤러리

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P5-00 완료 |
| 브랜치 | `codex/p5-01-router-shells` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

화면목록·계층구조의 제품 경로를 `react-router`에 등록하고, 셸 5종(공개 교회·Worship·교회 관리·키오스크·카페지기) 골격과 placeholder 페이지를 둔다. 기존 디자인 검수 갤러리는 `/dev`로 옮긴다. 실 API·개별 화면 디자인은 하지 않는다.

### 산출물

- `frontend/package.json` · `package-lock.json` (`react-router-dom`)
- `frontend/src/main.tsx` · `frontend/src/App.tsx`
- `frontend/src/app/routes.tsx` (또는 동등 경로 등록)
- `frontend/src/shells/*` (5종)
- `frontend/src/pages/placeholder-page.tsx`
- `frontend/src/pages/dev/design-gallery-page.tsx` (기존 갤러리 이동)
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P5-01-router-shells.md`

### 기술 기본값

1. `react-router-dom` v7, `createBrowserRouter` + `RouterProvider`.
2. `/` → `/church` 리다이렉트.
3. 셸은 `Outlet` + 최소 내비. Theme: 키오스크·카페지기=`jraum`, 나머지=`church`.
4. 미구현 화면은 공통 Placeholder(경로·제목·셸명만).
5. 실 `fetch`/백엔드 호출 금지.

### 금지

- P6 수준의 화면 디자인·Figma 이식
- P5-02 이후 컴포넌트(Sonner·Sidebar 등) 선행
- P4-22 API 구현
- 문자 분할 스텝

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
- `frontend/package.json` · `package-lock.json` (`react-router-dom`)
- `frontend/src/App.tsx` (`RouterProvider`)
- `frontend/src/app/routes.tsx` (화면목록 경로·placeholder)
- `frontend/src/shells/*` (교회·Worship·관리·키오스크·카페지기)
- `frontend/src/pages/placeholder-page.tsx`
- `frontend/src/pages/dev/design-gallery-page.tsx`
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P5-01-router-shells.md`

### 게이트
- `npm run gate` 통과 (backend 1199 tests · openapi 135 · frontend verify+build)

### 지시서와 달라진 점
- 없음 (`main.tsx`는 기존 App 마운트 유지)

### 판단이 필요했던 지점
- 없음

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 개별 화면 조립(P6)·실 API(P7)
