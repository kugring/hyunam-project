# P4-16 · 곡·예배 회차 API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-15 완료 |
| 브랜치 | `codex/p4-16-songs-api` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §9.5를 신설하고 `/worship/songs`·`/worship/service-occurrences` HTTP를 올린다. lifecycle은 기존 `SongService`·`ServiceOccurrenceService`를 호출한다.

| Method | Path | Guard |
|---|---|---|
| GET | `/worship/songs` | JWT |
| POST | `/worship/songs` | JWT (서비스: 임의의 ORG_MANAGE) |
| GET | `/worship/songs/:id` | JWT |
| PATCH | `/worship/songs/:id` | JWT (서비스 ORG_MANAGE) |
| DELETE | `/worship/songs/:id` | JWT (서비스 ORG_MANAGE) |
| POST | `/worship/songs/:id/restore` | JWT (서비스 ORG_MANAGE) |
| GET | `/worship/service-occurrences` | JWT |
| POST | `/worship/service-occurrences` | JWT + PositionLevelGuard(80) |
| GET | `/worship/service-occurrences/:id` | JWT |
| PATCH | `/worship/service-occurrences/:id` | JWT + PositionLevelGuard(80) |
| DELETE | `/worship/service-occurrences/:id` | JWT + PositionLevelGuard(80) |
| POST | `/worship/service-occurrences/:id/restore` | JWT + PositionLevelGuard(80) |

### 입력

- `docs/현암교회-정책.md` (Song·ServiceOccurrence)
- `docs/작업지시/P4-00-계획.md` 문서 갭 2
- `backend/src/worship/catalog/*`

### 산출물

- `backend/src/worship/catalog/song-query.service.ts` (+spec)
- `backend/src/worship/catalog/service-occurrence-query.service.ts` (+spec)
- `backend/src/worship/catalog/songs.controller.ts` (+spec)
- `backend/src/worship/catalog/service-occurrences.controller.ts` (+spec)
- `backend/src/worship/catalog/dto/songs.dto.ts`
- `backend/src/worship/catalog/dto/service-occurrences.dto.ts`
- `backend/src/worship/catalog/index.ts`
- `backend/src/worship/worship.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§9.5)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-16-songs-api.md`

### 기술 기본값

1. **Song 목록.** 활성만, `id` desc, optional `q`(title·artist contains), cursor=`id`.
2. **ServiceOccurrence 목록.** 활성만, `starts_at` desc·`id` desc, cursor=`[starts_at ISO, id]`.
3. **Song 쓰기.** HTTP는 JWT만. lifecycle `requireAnyOrganizationManageGrant`.
4. **회차 쓰기.** `PositionLevelGuard` + `@RequirePositionLevel(80)`.
5. **starts_at.** API는 ISO-8601 문자열. 날짜 정규화 없음.
6. **tags.** 문자열 배열 또는 null.

### 금지

- 연습방·카페 HTTP
- DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/worship/catalog
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/worship/catalog/song-query.service.ts` (+spec)
- `backend/src/worship/catalog/service-occurrence-query.service.ts` (+spec)
- `backend/src/worship/catalog/songs.controller.ts` (+spec)
- `backend/src/worship/catalog/service-occurrences.controller.ts` (+spec)
- `backend/src/worship/catalog/dto/songs.dto.ts`
- `backend/src/worship/catalog/dto/service-occurrences.dto.ts`
- `backend/src/worship/catalog/index.ts`
- `backend/src/worship/worship.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§9.5)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-16-songs-api.md`

### 게이트
- `npm run gate` 통과 (backend 1122 tests, openapi 85경로)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 없음

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 연습방 HTTP (P4-17)
