# P6-08 · Worship 조직·콘티·편성

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-07 완료 |
| 브랜치 | `codex/p6-08-worship-pages` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

`/worship` 홈·manage·praises/*·choirs/* 중 조직·콘티·편성·구성원·곡 라이브러리 페이지를 fixture로 교체한다. 연습방(`.../practice/:id`)은 P6-09.

### 산출물

- `frontend/src/worship/worship-fixtures.ts`
- `frontend/src/pages/worship/*.tsx`
- `frontend/src/app/routes.tsx`
- `frontend/src/shells/worship-shell.tsx`
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P6-08-worship-pages.md`

### 기술 기본값

1. Theme `church`.
2. Praise/Choir 상세에 하위 내비(콘티·편성·구성원·곡).
3. 콘티 편집·편성 작성은 RHF 골격 또는 목록 편집 toast.
4. `TeamMember`·`ServiceLineup` 명칭 금지.

### 금지

- 실 fetch·실시간
- 연습방 UI 본구현(P6-09)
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
- `frontend/src/worship/worship-fixtures.ts`
- `frontend/src/pages/worship/{home,manage,praise,choir,worship-layout}*`
- `frontend/src/app/routes.tsx` · `frontend/src/shells/worship-shell.tsx`
- 구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199, openapi 135, frontend verify+routes+build)

### 지시서와 달라진 점
- 연습방 경로는 placeholder 유지(P6-09)

### 판단이 필요했던 지점
- 없음

### 자체 검토
- BLOCKER/FIX/DEFER: 없음
