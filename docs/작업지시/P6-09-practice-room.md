# P6-09 · 연습방 UI 골격

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-08 완료 |
| 브랜치 | `codex/p6-09-practice-room` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

Praise·Choir 연습방 경로를 fixture UI 골격으로 교체한다. Socket 실시간은 P8. 합성·가져오기·종료는 toast/버튼 골격만.

### 산출물

- `frontend/src/worship/practice-fixtures.ts`
- `frontend/src/pages/worship/practice-room-page.tsx`
- `frontend/src/app/routes.tsx`
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P6-09-practice-room.md`

### 기술 기본값

1. Theme `church`.
2. 레이아웃: 곡 목록 · 버전 · 캔버스 자리 · 참가자 · 도구(펜/메모) 패널.
3. 원본 변경 diff·가져오기·중간 합성·방 종료 버튼 골격.
4. Praise/Choir 동일 컴포넌트, org kind로 분기.

### 금지

- Socket.IO 실연결(P8)
- 실 fetch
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
- `frontend/src/worship/practice-fixtures.ts`
- `frontend/src/pages/worship/practice-room-page.tsx`
- `frontend/src/app/routes.tsx`
- 구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199, openapi 135, frontend verify+routes+build)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 없음

### 자체 검토
- BLOCKER/FIX/DEFER: 없음
