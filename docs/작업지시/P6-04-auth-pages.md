# P6-04 · 인증·내 계정·공통 오류

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-03 완료 |
| 브랜치 | `codex/p6-04-auth-pages` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

`/login`·`/auth/callback`·`/me`·`/403`·`/error`·`/account-deleted`를 페이지로 교체한다. 실 OAuth/API 없음.

### 산출물

- `frontend/src/pages/auth/login-page.tsx`
- `frontend/src/pages/auth/callback-page.tsx`
- `frontend/src/pages/auth/me-page.tsx`
- `frontend/src/pages/auth/forbidden-page.tsx`
- `frontend/src/pages/auth/error-page.tsx`
- `frontend/src/pages/auth/account-deleted-page.tsx`
- `frontend/src/app/routes.tsx`
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P6-04-auth-pages.md`

### 기술 기본값

1. Theme `church`(공개·계정).
2. login은 카카오·네이버·구글 3사 버튼 UI만(링크는 `/auth/callback` 검수용).
3. me는 fixture 프로필 + RHF 편집 골격.
4. 403/error/account-deleted는 ForbiddenState·ErrorState 재사용.

### 금지

- 실 fetch/OAuth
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
- `frontend/src/pages/auth/{login,callback,me,forbidden,error,account-deleted}-page.tsx`
- `frontend/src/app/routes.tsx`
- 구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199, openapi 135, frontend verify+routes+build)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- login 3사 버튼은 callback 검수 경로로만 연결(P7 OAuth)

### 자체 검토
- BLOCKER/FIX/DEFER: 없음
