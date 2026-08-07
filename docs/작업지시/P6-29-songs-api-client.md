# P6-29 · 곡 API 클라이언트·검색 훅·fixture

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P4-16(곡 API) · P4-29(nullable string 생성 타입) · P5-05(API client 스켈레톤) |
| 브랜치 | (커밋 대기 묶음과 동일 작업 트리) |
| 상태 | 자체 검토 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

곡 카탈로그의 순수 프론트 모듈만 만든다. `resources/songs`·fixture·`useSongSearch` 훅까지이며 **화면 UI는 P6-30**이다.

### 입력

- `docs/현암교회-기술스펙.md` §9.5 Song·ServiceOccurrence
- `backend/src/worship/catalog/` — controller·service·dto (서버 동작이 진실)
- `backend/openapi.json` — `/worship/songs*` 경로·`SongDto` 스키마
- `frontend/src/lib/api/schema.d.ts` — 생성 타입 (`SongDto`의 `artist`/`default_key`/`note`는 `string | null`)
- `frontend/src/lib/api/resources/orders.ts` — resource 패턴 모범
- `frontend/src/lib/api/fixtures/` · `client.ts` · `envelope.ts` · `config.ts`
- `frontend/src/features/worship/worship-fixtures.ts` — 기존 화면용 단순 곡 fixture(이 스텝에서 UI 교체 금지)

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P6-29-songs-api-client.md`
- `frontend/src/lib/api/resources/songs.ts`
- `frontend/src/lib/api/fixtures/songs.ts` — SongDto 형태 fixture·필터·커서·CRUD 스텁
- `frontend/src/lib/api/fixtures/index.ts` — songs fixture re-export
- `frontend/src/features/worship/use-song-search.ts`
- `frontend/src/lib/api/index.ts` — songs resource export

### 작업 내용

- [ ] OpenAPI·catalog로 계약 재확인 (`q`/`status`/`tag` AND, `sort` 없음, `get`은 활성만, tags 사전)
- [ ] `Song` 등 타입은 `components['schemas']['SongDto']` 등 생성 타입 별칭만 사용
- [ ] `listSongs`·`listSongTags`·`getSong`·`createSong`·`patchSong`·`archiveSong`·`restoreSong` 구현 (live off=fixture)
- [ ] fixture는 `id desc` 정렬·커서 페이지·필터 AND·CRUD 가변 스토어
- [ ] `useSongSearch` — 필터 변경 시 즉시 리셋·AbortController·요청 세대(seq)·loadMore 중복 방지·URL 비의존
- [ ] `Idempotency-Key` 미사용, 클라이언트 정렬 금지, `@tanstack/*` 미추가

### API 계약 (재확인용)

| Method | Path | 비고 |
|---|---|---|
| GET | `/worship/songs` | `q`, `status`(ACTIVE\|ARCHIVED), `tag`, `cursor`, `limit`(서버 기본 `normalizeLimit`=20, 최대 100). 정렬 `id desc` 고정 |
| GET | `/worship/songs/tags` | 활성 곡 태그 `string[]` |
| GET | `/worship/songs/{id}` | `deleted_at: null`만. 보관 곡 404 |
| POST | `/worship/songs` | CreateSongBodyDto |
| PATCH | `/worship/songs/{id}` | PatchSongBodyDto |
| DELETE | `/worship/songs/{id}` | `{ deleted: true }` |
| POST | `/worship/songs/{id}/restore` | SongDto |

### `useSongSearch` 계약

```ts
export type UseSongSearchOptions = {
  q: string;
  status: SongListStatus; // 기본 ACTIVE
  tag: string | null;
  limit?: number;
  enabled?: boolean;
};

export type UseSongSearchResult = {
  items: Song[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasNext: boolean;
  loadMore: () => void;
  reload: () => void;
};
```

### 금지

- 화면·페이지·`components/worship/songs/`·`routes.tsx`·`layouts/**`·`components/ui/**`·`components-page.tsx`
- `schema.d.ts`·`backend/openapi.json`·`backend/**` 수정
- `docs/현암교회-구현진행.md`·화면목록·화면API연결표·디자인토큰·`verify-a11y.ts` 수정
- DB 명령 · 커밋 · 새 npm 의존성 · Idempotency-Key · 클라이언트 정렬 · `useSearchParams`
- `full npm run gate` 실행

### 완료 조건

```bash
npm run gate:frontend
```

- live off에서 fixture로 목록·태그·CRUD 스텁 동작
- `useSongSearch`가 `q`/`status`/`tag` 변경 시 리셋·abort하고 경쟁 상태에서 결과가 뒤섞이지 않음
- 생성 타입 기반

`verify:api`가 openapi/schema 재생성 중으로 실패하면 해당 파일은 수정하지 말고 보고한다. 나머지 verify·build는 통과해야 한다.

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `docs/작업지시/P6-29-songs-api-client.md`
- `frontend/src/lib/api/resources/songs.ts`
- `frontend/src/lib/api/fixtures/songs.ts`
- `frontend/src/lib/api/fixtures/index.ts` — songs fixture re-export
- `frontend/src/features/worship/use-song-search.ts`
- `frontend/src/lib/api/index.ts` — songs resource export

### 게이트

```text
npm run gate:frontend
verify:tokens 통과
verify:a11y 통과
verify:api 통과
verify:routes 통과
build 통과 (tsc -b && vite build)
```

### 지시서와 달라진 점

- 사용자 프롬프트의 `limit` 기본 30과 달리, 서버 `normalizeLimit` 기본은 **20**이다. 클라이언트는 limit 미지정 시 query를 생략해 서버 기본을 따르고, fixture도 20으로 맞췄다.
- `worship-fixtures.ts`의 화면용 `SONGS`/`WorshipSong`은 건드리지 않았다. API 계약 fixture는 `lib/api/fixtures/songs.ts`에 분리했다(PraiseSongsPage 단순 타입 회귀 방지).

### 판단이 필요했던 지점

- 생성 타입 `SongDto`의 `artist`·`default_key`·`note`는 `string | null`로 정상이다. 우회 타입 불필요.
- fixture 커서는 서버 base64url 형식을 흉내 내지 않고 **마지막 항목 id 문자열**을 opaque cursor로 쓴다. live 모드에서는 서버 커서를 그대로 왕복한다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- 없음 (게이트 1회 통과)

#### DEFER

- Praise 곡 라이브러리 페이지(`PraiseSongsPage`)를 `useSongSearch`로 교체 — P6-30
- fixture 커서 인코딩을 서버 `encodeCursor([id])`와 동일 포맷으로 맞추기 — live off에서만 의미가 있어 보류
- `useSongSearch`의 debounce·URL 동기화 — 훅 계약상 호출자/화면 책임(P6-30)

### 판정

- 완료(커밋 대기). `docs/현암교회-구현진행.md`는 이 스텝에서 수정하지 않음 — 최종 응답에 원장 추가 텍스트 제시.
