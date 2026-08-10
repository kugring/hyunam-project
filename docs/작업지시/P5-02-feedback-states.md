# P5-02 · Skeleton·Empty/Error·Sonner·권한없음 패턴

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P5-01 완료 |
| 브랜치 | `codex/p5-02-feedback-states` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

페이지 공통 피드백 패턴을 만든다. Skeleton·EmptyState·ErrorState·권한없음·Sonner와, 이를 묶는 페이지 상태 슬롯을 둔다. Sheet·Sidebar 등 P5-03 범위는 만들지 않는다.

### 산출물

- `frontend/src/components/ui/skeleton.tsx`
- `frontend/src/components/ui/empty-state.tsx`
- `frontend/src/components/ui/error-state.tsx`
- `frontend/src/components/ui/forbidden-state.tsx`
- `frontend/src/components/ui/sonner.tsx`
- `frontend/src/components/feedback/page-status.tsx`
- `frontend/src/App.tsx` (Toaster 마운트)
- `frontend/src/pages/dev/design-gallery-page.tsx` (검수 탭/섹션)
- `frontend/package.json` · `package-lock.json` (`sonner`)
- `docs/현암교회-컴포넌트.md` (§0 매핑)
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P5-02-feedback-states.md`

### 기술 기본값

1. Semantic 토큰만. Primitive hex 금지.
2. Empty/Error/Forbidden은 제목·설명·선택 CTA(Button) 슬롯.
3. `PageStatus`는 `status: loading|empty|error|forbidden|ready`로 children 또는 상태 UI를 고른다.
4. Sonner는 `sonner` 패키지 + Semantic 토큰 래퍼. `Toaster`는 App 루트에 1회.
5. 실 API·라우트 Guard 연동 금지(시각 패턴만).

### 금지

- P5-03 shadcn(Sheet·Sidebar 등) 선행
- P6 화면 조립
- 실 fetch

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
- `frontend/src/components/ui/skeleton.tsx` · `empty-state.tsx` · `error-state.tsx` · `forbidden-state.tsx` · `sonner.tsx`
- `frontend/src/components/feedback/page-status.tsx`
- `frontend/src/pages/feedback-page.tsx` · `pages/dev/design-gallery-page.tsx`
- `frontend/src/App.tsx` (Toaster)
- `frontend/package.json` · `package-lock.json` (`sonner`)
- `docs/현암교회-컴포넌트.md` · 구현진행 · 구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199 tests · openapi 135 · frontend verify+build)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 없음

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 실 API 오류 매핑은 P7
