# P6-30 · 곡 라이브러리 화면 UI

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-27(DataTable 확장) · P6-29(곡 API 클라이언트·검색 훅) |
| 브랜치 | (커밋 대기 묶음과 동일 작업 트리) |
| 상태 | 자체 검토 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

전역 곡 라이브러리 화면 `/worship/songs`를 만든다. P6-29 API·훅과 P6-27 DataTable 확장을 조립하며, 검색·태그·보관함 탭·컬럼 가시성·밀도·등록/수정/보관/복원 UI까지 포함한다. 내비 링크·문서 등재·Praise 리다이렉트는 P6-31.

### 입력

- `docs/작업지시/P6-29-songs-api-client.md` — 선행 API·훅 계약
- `docs/작업지시/P6-27-data-table-toolkit.md` — DataTable·ColumnVisibilityMenu·FilterChip
- `frontend/src/lib/api/resources/songs.ts` · `fixtures/songs.ts` · `features/worship/use-song-search.ts`
- `frontend/src/components/ui/data-table.tsx` · `column-visibility-menu.tsx` · `filter-chip.tsx` · `tabs.tsx` · `select.tsx` · `list-filters.tsx` · `form-dialog.tsx` · `confirm-dialog.tsx`
- `docs/현암교회-정책.md` §9.18 · `docs/현암교회-컴포넌트.md` · `docs/현암교회-디자인토큰.md` · `docs/현암교회-연출지시서.md` · `docs/현암교회-프론트용어.md`
- 기존 Worship 페이지 관례 (`worship-layout.tsx`의 `WorshipPage`는 `max-w-5xl`이라 이 화면에서는 쓰지 않음)

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P6-30-songs-library-page.md`
- `frontend/src/pages/worship/songs-page.tsx`
- `frontend/src/components/worship/songs/songs-table.tsx`
- `frontend/src/components/worship/songs/song-form-dialog.tsx`
- `frontend/src/components/worship/songs/song-tag-input.tsx`
- `frontend/src/components/worship/songs/song-key-input.tsx`
- `frontend/src/features/worship/use-song-list-url-state.ts`
- `frontend/src/app/routes.tsx` — `/worship/songs` 라우트 추가만

### 작업 내용

- [ ] URL 상태 훅: `q`·`status`(ARCHIVED만 기록)·`tag`·`hide`·`density`. `cursor` 금지. `hide`/`density`는 URL 우선·없으면 localStorage
- [ ] SongsPage 골격: 헤더·Tabs(활성|보관함)·ListFilters·FilterChip·DataTable·더 보기·다이얼로그·toast
- [ ] 컬럼·표기 규칙(미사용/미편성·태그 Badge 최대 3+N·note 행 확장·날짜 YYYY-MM-DD)
- [ ] 태그 Select 단일·Badge 클릭 교체·사전 `listSongTags` 1회(+CRUD 후 재요청)
- [ ] 검색 debounce 300ms + IME composition 중 확정값 미갱신
- [ ] ORG_MANAGE 없으면 등록·행 액션 숨김. 403은 오류 토스트. Idempotency-Key를 곡 API에 전달하지 않음
- [ ] `routes.tsx`에 `/worship/songs`만 추가
- [ ] `gate:frontend` · 브라우저 검수(라이트/다크·탭·컬럼·밀도·확장·태그·IME·키보드)

### 금지

- 정렬 UI · 클라이언트 정렬 · 페이지 번호 UI(`ui/pagination.tsx`) · `cmdk`/`command` · 새 의존성
- `frontend/src/components/ui/**` 수정
- `layouts/**` · `components-page.tsx` · `schema.d.ts` · `openapi.json` · `backend/**`
- `home-page.tsx` · `styles/tokens/**` · `verify-a11y.ts` · 디자인토큰·화면목록·화면API연결표·구현진행 수정
- Worship 내비 링크 · Praise `.../songs` 리다이렉트 · 문서 등재 (P6-31)
- DB 명령 · `npm run gate` full · 커밋
- 금지 식별자 · `text-area-*`를 작은 텍스트에 사용 · 표를 `max-w-5xl`로 강제

### 완료 조건

```bash
npm run gate:frontend
```

- `/worship/songs`에서 fixture로 목록·탭·필터·더 보기·CRUD(권한 시) 동작
- IME 조합 중 검색어가 깨지지 않고 확정값만 debounce 후 전달
- 브라우저 검수 항목 통과(스크린샷 경로 보고)

`verify:api`가 openapi/schema 재생성 중으로 실패하면 해당 파일은 수정하지 말고 보고한다.

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `docs/작업지시/P6-30-songs-library-page.md`
- `frontend/src/pages/worship/songs-page.tsx`
- `frontend/src/components/worship/songs/songs-table.tsx`
- `frontend/src/components/worship/songs/song-form-dialog.tsx`
- `frontend/src/components/worship/songs/song-tag-input.tsx`
- `frontend/src/components/worship/songs/song-key-input.tsx`
- `frontend/src/features/worship/use-song-list-url-state.ts`
- `frontend/src/app/routes.tsx` — `/worship/songs` 라우트만 추가

### 게이트

```text
npm run gate:frontend
verify:tokens 통과
verify:a11y 통과 (149파일, 규칙 4종)
verify:api 통과
verify:routes 통과 (화면목록 89 ⊆ 라우터 92)
build 통과 (tsc -b && vite build)
```

### 지시서와 달라진 점

- `WorshipPage`(max-w-5xl)를 쓰지 않고 페이지 자체 헤더를 둠 — 표 폭 강제 금지와 일치.
- `useSongSearch`에 `limit: 5`를 명시해 fixture(활성 7곡)에서도 「더 보기」를 검증 가능하게 함. 서버 미지정 기본(20)과 다름.
- `AUTH_ME_FIXTURE`에 `permissions`가 없어 live off에서는 ORG_MANAGE가 있는 것으로 간주해 쓰기 UI를 검수. live on은 `permissions`의 `ORG_MANAGE`만 인정.
- FormDialog/ConfirmDialog가 DialogTrigger 없이 제어형이라, 닫힌 뒤 포커스 복귀를 페이지에서 `focusReturnRef`로 직접 처리.

### 판단이 필요했던 지점

- 보관함 보조 정보는 `deleted_at`을 제목 셀 아래 `보관 YYYY-MM-DD`로 표시(컬럼 추가 없음).
- 권한 없을 때 `actions` 컬럼 자체를 렌더하지 않음(숨김이 아니라 미포함). ColumnVisibilityMenu에서도 제외.

### 브라우저 검수

- URL `http://localhost:8243/worship/songs` · 뷰포트 1440×1024 · church light/dark
- 통과: 활성/보관함 탭·URL `status=ARCHIVED`·미사용/미편성·note 있는 행만 확장·태그 Badge 교체 필터·컬럼 숨김(`hide=`)·밀도(`density=compact`, td padding 8px)·더 보기(5→7)·필터 0건 문구·IME(조합 중 URL 미갱신, end 후 1회 debounce)·Escape 후 「곡 등록」포커스 복귀
- 콘솔 error/warn 없음
- 스크린샷: MCP 세션 캡처(파일 경로 저장은 MCP allowlist로 거부됨). 라이트·다크·보관함·필터 빈 상태를 세션에서 확인

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- 제어형 Dialog Escape 후 포커스가 `body`로 떨어짐 → 페이지 `focusReturnRef`로 해소·재검수

#### DEFER

- Praise `.../songs` → `/worship/songs` 리다이렉트·내비 링크·화면목록/API연결표 등재 — P6-31
- `AUTH_ME_FIXTURE`를 `AuthMeResponseDto`(permissions 포함)에 맞추기 — auth fixture 스텝
- FormDialog/ConfirmDialog에 DialogTrigger·포커스 복귀 내장 — `components/ui` 수정 금지라 화면 측 수용
- DataTable 헤더 `text-xs` 등 UI 미세 조정 — ui 수정 금지

### 판정

- 완료(커밋 대기). `docs/현암교회-구현진행.md`는 이 스텝에서 수정하지 않음 — 최종 응답에 원장 추가 텍스트 제시.
