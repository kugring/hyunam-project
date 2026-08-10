# P6-31 · 곡 라이브러리 라우트·내비·문서 등재 및 구 경로 제거

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-30(곡 라이브러리 화면 UI) · P6-29(곡 API 클라이언트) |
| 브랜치 | (커밋 대기 묶음과 동일 작업 트리) |
| 상태 | 자체 검토 완료(커밋 대기) |

---

## 합침 안내

원래 **P6-31**(내비·문서 등재)과 **P6-32**(구 경로 제거·리다이렉트)로 나뉘어 있었다.  
아직 커밋 전이고 배포된 적이 없어 **한 스텝(P6-31)으로 합친다.** P6-32는 별도 스텝으로 남기지 않는다.

이 스텝에서 P6-30 선행 결함 2건(`limit: 5` 검수용 하드코딩, 권한 fail-open)도 함께 고친다.

---

## 지시서 (Codex, 2026-08-07)

### 목표

전역 곡 라이브러리 `/worship/songs`를 Worship 내비·화면목록 §4.1·화면API연결표에 등재하고, 조직 하위 `.../songs`·`PraiseSongsPage`를 제거한 뒤 `/worship/praises/:id/songs`는 `/worship/songs`로 `replace` 리다이렉트한다. P6-30 결함 2건을 제품 코드에서 제거한다.

### 입력

- `docs/작업지시/P6-30-songs-library-page.md` — 선행·결함 기록
- `docs/작업지시/P6-29-songs-api-client.md`
- `frontend/src/app/routes.tsx` · `frontend/src/layouts/worship-layout.tsx`
- `frontend/src/pages/worship/songs-page.tsx` · `components/worship/songs/**`
- `frontend/src/pages/worship/praise-pages.tsx` · `pages/worship/worship-layout.tsx`(OrgSubNav)
- `frontend/scripts/verify-routes.ts` — `sectionBase`/`.../` 해석 함정
- `docs/현암교회-화면목록.md` §4.1·§4.2 · `docs/현암교회-화면API연결표.md` §3
- `frontend/src/lib/api/fixtures/index.ts` · `fixtures/songs.ts`

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P6-31-songs-route-nav-docs.md`
- `frontend/src/pages/worship/songs-page.tsx` — `limit` 제거 · 권한 fail-closed
- `frontend/src/lib/api/fixtures/index.ts` — `AUTH_ME_FIXTURE.permissions` 명시
- `frontend/src/lib/api/fixtures/songs.ts` — 「더 보기」검수용 활성 곡 >20
- `frontend/src/layouts/worship-layout.tsx` — PRIMARY에 곡 라이브러리
- `frontend/src/app/routes.tsx` — `praises/:id/songs` → Navigate redirect · PraiseSongsPage import 제거
- `frontend/src/pages/worship/praise-pages.tsx` — `PraiseSongsPage` 삭제 · 미사용 import 정리
- `frontend/src/pages/worship/worship-layout.tsx` — OrgSubNav 곡 링크 → `/worship/songs`
- `docs/현암교회-화면목록.md` — §4.1 등재 · §4.2 `.../songs` 삭제
- `docs/현암교회-화면API연결표.md` — 곡 경로 `/worship/songs` 정합

### 작업 내용

#### 작업 1 · P6-30 결함

- [ ] `useSongSearch`에 `limit`를 넘기지 않음(서버 기본 20). 제품 코드에 검수용 limit 금지
- [ ] fixture 활성 곡을 20개 초과로 늘려 「더 보기」는 fixture로만 검증
- [ ] `AUTH_ME_FIXTURE`에 `permissions`(ORG_MANAGE GLOBAL) 명시
- [ ] 권한 정보 없으면 fail-closed(`false`). 공통 유틸이 있으면 재사용, 없으면 화면 범위 최소 처리 + DEFER

#### 작업 2 · verify:routes 함정

- [ ] `/worship/songs`는 **§4.1 절대경로**에만 등재. §4.2 중간에 넣지 않음(`sectionBase` 오염 방지)
- [ ] §4.2의 `.../songs` 행 삭제
- [ ] `verify:routes`로 문서 ⊆ 라우터 확인. **스크립트 수정 금지**

#### 작업 3 · 내비·리다이렉트·구 경로

- [ ] `worship-layout.tsx` PRIMARY에 곡 링크(라벨 관례 따름). workspace/non-workspace 공용 배열 한 곳만
- [ ] `routes.tsx`의 `/worship/songs`는 이미 있음 — 중복 추가 금지
- [ ] `praises/:id/songs` → `<Navigate to="/worship/songs" replace />`
- [ ] `PraiseSongsPage` 삭제 · 참조 전수 검색
- [ ] OrgSubNav 「곡」→ `/worship/songs`
- [ ] 화면API연결표 경로 정합

### 금지

- `_legacy-reference/` · `backend/src-legacy/` · `backend/prisma-legacy/` · `backend/test-legacy/` 참고
- `backend/**` · DB 명령 · `openapi.json` · `schema.d.ts` 수정
- `frontend/src/components/ui/**` · `styles/tokens/**` · `verify-a11y.ts` · **`verify-routes.ts`** 수정
- **`docs/현암교회-구현진행.md` 수정** — 원장 텍스트는 최종 응답에만 제시
- 정렬 UI·클라이언트 정렬·페이지 번호 UI · 곡 API에 `Idempotency-Key` · 새 의존성
- `text-area-*`를 텍스트 색으로 사용 · 범위 밖 리팩터 · 커밋

### 완료 조건

```bash
npm run gate:frontend
npm run gate
```

- Worship 헤더 곡 링크 → `/worship/songs`
- `/worship/praises/:id/songs` → `/worship/songs` (`replace`, 뒤로가기 무한 루프 없음)
- `limit` 제거 후 목록 정상 · fixture >20으로 「더 보기」검증
- fail-closed + fixture permissions로 등록·수정·보관 UI 유지
- 브라우저 검수(라이트·다크) · `hyunam-visual-qa` 스킬

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `docs/작업지시/P6-31-songs-route-nav-docs.md`
- `frontend/src/pages/worship/songs-page.tsx` — `limit` 제거 · 권한 fail-closed
- `frontend/src/lib/api/fixtures/index.ts` — `AUTH_ME_FIXTURE.permissions` (ORG_MANAGE GLOBAL)
- `frontend/src/lib/api/fixtures/songs.ts` — 활성 곡 21개(기본 limit 20에서 「더 보기」검증)
- `frontend/src/layouts/worship-layout.tsx` — PRIMARY에 `곡` → `/worship/songs`
- `frontend/src/app/routes.tsx` — `praises/:id/songs` → `<Navigate to="/worship/songs" replace />` · `PraiseSongsPage` import 제거
- `frontend/src/pages/worship/praise-pages.tsx` — `PraiseSongsPage`·`SONGS` import 삭제
- `frontend/src/pages/worship/worship-layout.tsx` — OrgSubNav 곡 → `/worship/songs`
- `docs/현암교회-화면목록.md` — §4.1 `/worship/songs` 등재 · §4.2 `.../songs` 삭제
- `docs/현암교회-화면API연결표.md` — 곡 경로 `/worship/songs` 정합

### 게이트

```text
npm run gate:frontend — 통과
  verify:tokens / verify:a11y(149) / verify:api / verify:routes(화면목록 89 ⊆ 라우터 92) / build

npm run gate — 통과
  gate:docs · gate:backend(prisma validate · verify · lint · build · Jest 1220) · gate:frontend
```

### 지시서와 달라진 점

- 없음. (P6-32 흡수·선행 결함 2건을 지시서에 명시한 대로 수행)

### 판단이 필요했던 지점

- 공통 권한 유틸/훅이 없어 `songs-page`의 `resolveCanManage`만 fail-closed로 고치고, 공유 유틸 추출은 DEFER.
- `AUTH_ME_FIXTURE`는 기존 flat `position_name`/`position_level`을 유지한 채 `permissions`만 추가(me-page·api-boundary 회귀 없음).
- 「더 보기」검증을 위해 fixture 활성 곡을 21개로 확장(제품 `limit` 하드코딩 금지).

### 브라우저 검수

- URL `http://localhost:8243` · 뷰포트 1440×1024 · church light/dark
- 통과:
  - Worship 헤더 `곡` → `/worship/songs`
  - OrgSubNav `곡` → `/worship/songs`
  - `/worship/praises/p1/songs` → `/worship/songs`(replace). 뒤로가기 → `/worship/praises/p1`(무한 루프 없음)
  - `20곡 표시 · 더 있음` · 「더 보기」→ `21곡 표시`
  - fixture ORG_MANAGE로 곡 등록·수정·보관 UI 유지
  - `/me` 프로필 폼 정상(permissions 추가 영향 없음)
- 콘솔: code-inspector 안내·autocomplete issue만(앱 오류 없음)
- 스크린샷: MCP 세션 캡처(라이트·다크)

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- P6-30 `limit: 5` · 권한 fail-open — 이 스텝에서 해소

#### DEFER

- 공통 `hasPermission`/`useAuthMe` 유틸 — auth/fixture 정합 스텝
- `AUTH_ME_FIXTURE`를 nested `position`(AuthMeResponseDto)으로 완전 정합
- FormDialog/ConfirmDialog 포커스 복귀 내장 — `components/ui` 수정 금지

### 판정

- 완료(커밋 대기). `docs/현암교회-구현진행.md`는 이 스텝에서 수정하지 않음 — 최종 응답에 원장 추가 텍스트 제시.
