# P4-14 · 콘티 API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-13 완료 |
| 브랜치 | `codex/p4-14-setlists-api` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §9.2 Praise 콘티와 Choir 대칭 콘티·항목 HTTP를 올린다. lifecycle은 기존 setlist·item/piece 서비스를 호출한다.

| Method | Path | Guard |
|---|---|---|
| GET | `/worship/praises/:id/setlists` | JWT + PraiseAccessGuard |
| POST | `/worship/praises/:id/setlists` | JWT + OrganizationScopeGuard(MANAGE PRAISE) |
| GET | `/worship/praise-setlists/:id` | JWT + 열람 판정 |
| PATCH | `/worship/praise-setlists/:id` | JWT (서비스 ORG_MANAGE) |
| DELETE | `/worship/praise-setlists/:id` | JWT (서비스 ORG_MANAGE) |
| POST | `/worship/praise-setlists/:id/restore` | JWT (서비스 ORG_MANAGE) |
| POST | `/worship/praise-setlists/:id/items` | JWT (서비스 ORG_MANAGE) |
| PATCH | `/worship/praise-setlist-items/:id` | JWT (서비스 ORG_MANAGE) |
| DELETE | `/worship/praise-setlist-items/:id` | JWT (서비스 ORG_MANAGE) |
| POST | `/worship/praise-setlist-items/:id/restore` | JWT (서비스 ORG_MANAGE) |

Choir는 `/worship/choirs/:id/setlists`·`/worship/choir-setlists/:id`·`/worship/choir-setlist-pieces/:id`로 대칭(합계 20).

### 입력

- `docs/현암교회-기술스펙.md` §9.2·§9.3
- `backend/src/worship/setlists/*`
- `backend/src/worship/access/*`

### 산출물

- `backend/src/worship/setlists/worship-setlist-query.service.ts` (+spec)
- `backend/src/worship/setlists/praise-setlists.controller.ts` (+spec)
- `backend/src/worship/setlists/choir-setlists.controller.ts` (+spec)
- `backend/src/worship/setlists/dto/praise-setlists.dto.ts`
- `backend/src/worship/setlists/dto/choir-setlists.dto.ts`
- `backend/src/worship/setlists/worship-domain-errors.ts`
- `backend/src/worship/setlists/index.ts`
- `backend/src/worship/worship.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§9.2·Choir 콘티 표 보강)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-14-setlists-api.md`

### 기술 기본값

1. **콘티 ID 라우트.** `:id`는 콘티/항목 ID라 `OrganizationScopeGuard` route scope를 쓰지 않는다. lifecycle이 조직 유도 후 ORG_MANAGE를 판정한다.
2. **상세 열람.** 콘티→조직 유도 후 `canAccessWorshipOrganization`. 항목은 상세에 포함(sort_order asc).
3. **목록.** 활성 콘티만, `service_date` desc·`id` desc, cursor=`[service_date, id]`.
4. **날짜.** API는 `YYYY-MM-DD` 문자열. BIGINT는 10진 문자열.
5. **Worship* 오류** HTTP 매핑 등록.
6. **§9.2.** 항목·복원·Choir 콘티 Method 표를 채우고 `OrganizationScopeGuard`는 조직 ID가 있는 중첩 생성에만 표기한다.

### 금지

- 편성·연습방·곡/회차 HTTP
- DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/worship/setlists
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/worship/setlists/worship-setlist-query.service.ts` (+spec)
- `backend/src/worship/setlists/praise-setlists.controller.ts` (+spec)
- `backend/src/worship/setlists/choir-setlists.controller.ts` (+spec)
- `backend/src/worship/setlists/dto/praise-setlists.dto.ts`
- `backend/src/worship/setlists/dto/choir-setlists.dto.ts`
- `backend/src/worship/setlists/worship-domain-errors.ts`
- `backend/src/worship/setlists/index.ts`
- `backend/src/worship/worship.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§9.2)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-14-setlists-api.md`

### 게이트
- `npm run gate` 통과 (backend 1104 tests, openapi 67경로)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 콘티·항목 ID 라우트는 조직 ID가 없어 `OrganizationScopeGuard` 대신 JWT + lifecycle ORG_MANAGE로 문서·구현을 맞췄다.

### 자체 검토
- BLOCKER: 없음
- FIX: nullable BIGINT DTO를 `ApiIdProperty`로 교체해 openapi 검증 통과
- DEFER: 편성 HTTP (P4-15)
