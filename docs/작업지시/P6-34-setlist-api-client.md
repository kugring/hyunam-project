# P6-34 · 콘티(Setlist) API 클라이언트·fixture·status 잔재 제거

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P4-27·P4-28(콘티 duration·reorder) · P6-28(T-WorkspaceTriPane) · P6-29(곡 API 선례) |
| 브랜치 | (커밋 대기 묶음과 동일 작업 트리) |
| 상태 | 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

Praise·Choir 콘티 REST 계약의 프론트 API 클라이언트·fixture·소요시간 표기 유틸을 만든다. `WorshipSetlist.status` 잔재를 제거하고, 목록·홈 소비처를 계약에 맞춘다. **워크스페이스 UI는 P6-35.**

### 입력

- `backend/src/worship/setlists/**` — 서버 동작이 진실
- `backend/openapi.json` · `frontend/src/lib/api/schema.d.ts` — setlist DTO·경로
- `docs/작업지시/P4-27-worship-contract-extension.md` · `P4-28-*.md` — duration·reorder·409
- `docs/작업지시/P6-29-songs-api-client.md` — resource·fixture 패턴
- `frontend/src/lib/api/resources/songs.ts` · `fixtures/songs.ts`
- `frontend/src/features/worship/worship-fixtures.ts` — **잘못된 `status` 제거 대상**
- `docs/현암교회-아키텍처결정.md` §5 · 데이터모델·정책·흐름의 콘티 절

### 확정 범위 (API·문서 대조 후)

| 포함 | 제외(DEFER / P6-35) |
|---|---|
| Praise/Choir setlist list·get·create·patch·delete·restore | 워크스페이스 UI |
| items/pieces add·patch·delete·restore | RouteChrome workspace 부착 |
| `POST .../items\|pieces/reorder` (`ordered_ids` + `expected_item_count`) | lineup REST resource |
| fixture 가변 스토어·409 시뮬 | 악보 파일·연습방 |
| `formatSetlistDuration` 유틸 | `service_occurrence` 피커 |
| `WorshipSetlist.status` 제거 + 홈·목록 StatusBadge 제거 | OpenAPI에 409 스키마 추가 |

**Setlist에는 `status`가 없다.** `status`는 Lineup만 가진다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P6-34-setlist-api-client.md`
- `frontend/src/lib/api/resources/praise-setlists.ts`
- `frontend/src/lib/api/resources/choir-setlists.ts`
- `frontend/src/lib/api/fixtures/setlists.ts`
- `frontend/src/lib/api/fixtures/index.ts` — setlists re-export
- `frontend/src/lib/api/index.ts` — setlist resource export
- `frontend/src/features/worship/format-setlist-duration.ts`
- `frontend/src/features/worship/worship-fixtures.ts` — Setlist `status` 제거
- `frontend/src/pages/worship/home-page.tsx` — setlist StatusBadge·status 필터 제거
- `frontend/src/pages/worship/praise-pages.tsx` — 목록·상세의 setlist StatusBadge 제거(워크스페이스 교체는 P6-35)
- `frontend/src/pages/worship/choir-pages.tsx` — 동일

### 작업 내용

- [ ] OpenAPI 타입 별칭만 사용 (`components['schemas']['…Dto']`)
- [ ] live off=fixture · live on=`apiRequest`
- [ ] reorder body는 활성 전체 id + `expected_item_count`. 개별 `sort_order` PATCH로 맞바꾸지 않음
- [ ] fixture reorder가 count·집합 불일치·`forceNextReorderConflict` 시 `ApiClientError` 409 `WORSHIP_CONFLICT`
- [ ] BIGINT id는 string 유지. `duration_seconds`는 number|null
- [ ] 상세 fixture에 `total_duration_seconds`·`duration_unknown_count`·items/pieces 포함. 목록에는 제외
- [ ] `WorshipSetlist.status` 삭제. 홈 다가오는 콘티는 `service_date` 기준

### 금지

- `frontend/src/components/ui/**` · `styles/**` · `components-page.tsx` · `components/kiosk/**` · `pages/church/**` · `pages/jraum/**`
- `backend/**` · `openapi.json` · `schema.d.ts` · `frontend/scripts/**`
- `docs/현암교회-구현진행.md` · 연출지시서·디자인토큰·컴포넌트.md·키오스크디자인
- 워크스페이스 UI·새 npm 의존성·DB 명령·`npm run gate` full·커밋
- 금지 식별자 · `_legacy-reference`·`*-legacy/` 참고

### 완료 조건

```bash
npm run gate:frontend
```

`verify:api`가 동시 작업으로 실패하면 해당 파일은 수정하지 말고 보고한다.

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `docs/작업지시/P6-34-setlist-api-client.md`
- `frontend/src/lib/api/resources/praise-setlists.ts`
- `frontend/src/lib/api/resources/choir-setlists.ts`
- `frontend/src/lib/api/fixtures/setlists.ts` — 가변 스토어·reorder 409·`forceNextSetlistReorderConflict`
- `frontend/src/lib/api/fixtures/index.ts` · `frontend/src/lib/api/index.ts` — export
- `frontend/src/features/worship/format-setlist-duration.ts`
- `frontend/src/features/worship/worship-fixtures.ts` — `WorshipSetlist.status` 제거
- `frontend/src/pages/worship/home-page.tsx` — setlist StatusBadge·status 필터 제거, `service_date` 정렬
- `frontend/src/pages/worship/praise-pages.tsx` · `choir-pages.tsx` — 목록 setlist StatusBadge 제거

### 게이트
```text
npm run gate:frontend — 통과
verify:tokens · verify:a11y(155) · verify:api · verify:routes(89⊆92) · build 통과
```

### 지시서와 달라진 점
- 없음 (워크스페이스 UI는 P6-35)

### 판단이 필요했던 지점
- 홈 다가오는 콘티: Setlist에 status가 없으므로 `service_date` 오름차순 상위 3건으로 대체

### 자체 검토
- BLOCKER: 없음
- FIX: fixture 스토어 타입을 DTO 교집합이 아닌 전용 Stored 타입으로 분리(TS `deleted_at` 소실)
- DEFER: lineup REST resource · OpenAPI 409 response 스키마 · 악보/연습방
