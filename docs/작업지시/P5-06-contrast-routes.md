# P5-06 · 대비 보류·라우트 검증·P5 완료 판정

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P5-05 완료 |
| 브랜치 | `codex/p5-06-contrast-routes` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

1. 토큰 대비 보류 7쌍을 해소하거나 문서 기준으로 재확정하고 `verify:tokens`에서 보류(watch)를 없앤다.
2. 화면목록 경로 ↔ `routes.tsx` 대조 스크립트를 gate에 연결한다.
3. P5 완료 조건을 원장에 판정한다.

### 산출물

- `docs/현암교회-디자인토큰.md` (대비 기준 재확정 또는 값 변경)
- `frontend/src/styles/tokens/semantic.css` (값 변경 시)
- `frontend/scripts/verify-tokens.ts`
- `frontend/scripts/verify-routes.ts`
- `frontend/package.json` (`verify:routes` → `verify`)
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md` · `docs/작업지시/P5-00-계획.md`(완료 체크)
- `docs/작업지시/P5-06-contrast-routes.md`

### 기술 기본값

1. Soft 상태(`*-text` on `*-bg`)·`secondary-foreground` on `secondary`는 Badge·secondary 버튼용이다. 색만으로 의미를 전달하지 않으며 solid와 같이 UI/대형 텍스트 기준 **3.0:1**로 재확정한다(문서에 명시). `watch` 플래그를 제거한다.
2. 라우트 검증은 화면목록 표의 `` `/path` ``를 파싱하고, `/:id/edit`처럼 축약된 상대 경로는 직전 absolute prefix로 해석한다. `/dev`는 검수용이라 문서 필수에서 제외한다.
3. 누락 경로가 있으면 스크립트가 실패한다.

### 금지

- P6 페이지 실구현 선행
- 실 API live on
- migrate/seed
- 문자 분할

### 완료 조건

```text
npm --prefix frontend run verify
npm run gate
```

P5-00 완료 조건 체크리스트를 모두 채운다.

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `docs/현암교회-디자인토큰.md` §2.5 soft/secondary 3.0 재확정
- `frontend/scripts/verify-tokens.ts` (watch 제거, soft min 3)
- `frontend/scripts/verify-routes.ts` · `package.json` verify 연결
- `frontend/src/app/routes.tsx` (`collectAbsolutePaths` 헬퍼)
- 구현진행·구현계획·P5-00 체크리스트 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199 tests, openapi 135, frontend verify+routes+build)

### 지시서와 달라진 점
- 없음. 색 값을 바꾸지 않고 문서 기준으로 재확정

### 판단이 필요했던 지점
- soft 상태 4.5를 강제하면 Radix soft step을 깨야 해서 3.0 UI 기준으로 고정

### 자체 검토
- BLOCKER: 없음
- FIX: `.../` 경로를 섹션 루트 기준으로 해석
- DEFER: 없음

### P5 완료 판정
P5-00 체크리스트 전부 충족. 다음은 P6.
