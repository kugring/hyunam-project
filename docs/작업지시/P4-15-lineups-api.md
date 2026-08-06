# P4-15 · 편성 API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-14 완료 |
| 브랜치 | `codex/p4-15-lineups-api` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §9.2 편성 행을 채우고 Praise·Choir 편성·배정 HTTP를 올린다. lifecycle은 기존 lineup·assignment 서비스를 호출한다. 콘티와 동일하게 편성 ID 라우트는 JWT + lifecycle ORG_MANAGE다.

| Method | Path | Guard |
|---|---|---|
| GET | `/worship/praises/:id/lineups` | JWT + PraiseAccessGuard |
| POST | `/worship/praises/:id/lineups` | JWT + OrganizationScopeGuard(MANAGE PRAISE) |
| GET | `/worship/praise-lineups/:id` | JWT + 열람 판정 |
| PATCH | `/worship/praise-lineups/:id` | JWT (서비스 ORG_MANAGE, status 포함) |
| DELETE | `/worship/praise-lineups/:id` | JWT (서비스 ORG_MANAGE) |
| POST | `/worship/praise-lineups/:id/restore` | JWT (서비스 ORG_MANAGE) |
| POST | `/worship/praise-lineups/:id/assignments` | JWT (서비스 ORG_MANAGE) |
| PATCH | `/worship/praise-lineup-assignments/:id` | JWT (서비스 ORG_MANAGE) |
| DELETE | `/worship/praise-lineup-assignments/:id` | JWT (서비스 ORG_MANAGE) |
| POST | `/worship/praise-lineup-assignments/:id/restore` | JWT (서비스 ORG_MANAGE) |

Choir는 `/worship/choirs/:id/lineups`·`/worship/choir-lineups/:id`·`/worship/choir-lineup-assignments/:id`로 대칭(합계 20).

### 입력

- `docs/현암교회-기술스펙.md` §9.2
- `backend/src/worship/lineups/*`
- `backend/src/worship/setlists/*` (조회·컨트롤러 패턴)

### 산출물

- `backend/src/worship/lineups/worship-lineup-query.service.ts` (+spec)
- `backend/src/worship/lineups/praise-lineups.controller.ts` (+spec)
- `backend/src/worship/lineups/choir-lineups.controller.ts` (+spec)
- `backend/src/worship/lineups/dto/praise-lineups.dto.ts`
- `backend/src/worship/lineups/dto/choir-lineups.dto.ts`
- `backend/src/worship/lineups/index.ts`
- `backend/src/worship/worship.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§9.2 편성·Choir 편성 표)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-15-lineups-api.md`

### 기술 기본값

1. **목록.** 활성만, `service_date` desc·`id` desc, cursor=`[service_date, id]`.
2. **상세.** 배정 포함. Praise: `part`. Choir: `voice_part`.
3. **생성 본문.** `service_date`·`status?`(DRAFT 기본)·`service_occurrence_id?`·`note?`.
4. **배정 본문.** Praise: `user_id`·`part`. Choir: `user_id`·`voice_part`.
5. **열람.** 편성→조직 유도 후 `canAccessWorshipOrganization`.
6. **날짜·BIGINT.** `YYYY-MM-DD`·10진 문자열. nullable ID는 `ApiIdProperty`.
7. **게이트.** DB 비연결.

### 금지

- 콘티·연습방·곡/회차 HTTP
- DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/worship/lineups
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/worship/lineups/worship-lineup-query.service.ts` (+spec)
- `backend/src/worship/lineups/praise-lineups.controller.ts` (+spec)
- `backend/src/worship/lineups/choir-lineups.controller.ts` (+spec)
- `backend/src/worship/lineups/dto/praise-lineups.dto.ts`
- `backend/src/worship/lineups/dto/choir-lineups.dto.ts`
- `backend/src/worship/lineups/index.ts`
- `backend/src/worship/worship.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§9.2 편성)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-15-lineups-api.md`

### 게이트
- `npm run gate` 통과 (backend 1114 tests, openapi 79경로)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 편성·배정 ID 라우트는 콘티와 같이 JWT + lifecycle ORG_MANAGE로 문서화했다.

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 곡·회차 HTTP (P4-16)
