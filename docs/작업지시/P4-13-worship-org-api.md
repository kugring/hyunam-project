# P4-13 · Praise·Choir 조직 API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-12 완료 |
| 브랜치 | `codex/p4-13-worship-org-api` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §9.1 Praise 10라우트와 §9.3 Choir 대칭 10라우트를 올린다(콘티·편성 제외). lifecycle은 `TeamOrganizationService`·`OrganizationMembershipService`를 호출한다. 조회 가드는 `PraiseAccessGuard`·`ChoirAccessGuard`다.

| Method | Path | Guard |
|---|---|---|
| GET | `/worship/praises` | JWT |
| POST | `/worship/praises` | JWT + OrganizationScopeGuard(CREATE) |
| GET | `/worship/praises/:id` | JWT + PraiseAccessGuard |
| PATCH | `/worship/praises/:id` | JWT + OrganizationScopeGuard(MANAGE PRAISE) |
| DELETE | `/worship/praises/:id` | JWT + OrganizationScopeGuard(MANAGE) |
| POST | `/worship/praises/:id/restore` | JWT + OrganizationScopeGuard(MANAGE) |
| GET | `/worship/praises/:id/members` | JWT + PraiseAccessGuard |
| POST | `/worship/praises/:id/members` | JWT + OrganizationScopeGuard(MANAGE) |
| DELETE | `/worship/praises/:id/members/:memberId` | JWT + OrganizationScopeGuard(MANAGE) |
| POST | `/worship/praises/:id/members/:memberId/restore` | JWT + OrganizationScopeGuard(MANAGE) |

`/worship/choirs`는 CHOIR·`ChoirAccessGuard`로 동일(합계 20).

### 입력

- `docs/현암교회-기술스펙.md` §9.1·§9.3
- `docs/작업지시/P4-00-계획.md` §D·문서 갭 4
- `backend/src/church/teams/*`
- `backend/src/worship/access/*`

### 산출물

- `backend/src/worship/organizations/worship-organization-query.service.ts` (+spec)
- `backend/src/worship/organizations/praises.controller.ts` (+spec)
- `backend/src/worship/organizations/choirs.controller.ts` (+spec)
- `backend/src/worship/organizations/dto/praises.dto.ts`
- `backend/src/worship/organizations/dto/choirs.dto.ts`
- `backend/src/worship/organizations/index.ts`
- `backend/src/worship/worship.module.ts`
- `backend/src/worship/index.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§9.1 권한 표기 정리·§9.3 Method 표)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-13-worship-org-api.md`

### 기술 기본값

1. **목록 접근.** `canAccessWorshipOrganization`과 동일 기준(구성원·MEDIA_VIEW/ORG_MANAGE·레벨 90+·GLOBAL 해당 grant). GLOBAL 또는 레벨 90+면 전체 활성 목록.
2. **목록 정렬.** `id` desc, cursor=`id`.
3. **Praise 생성.** `name`·`description?`. 구성원: `user_id`·`part?`·`is_leader?`·`joined_at?`.
4. **Choir 생성.** `name`·`description?`. 구성원: `user_id`·`voice_part`(필수)·`is_conductor?`·`is_accompanist?`·`is_leader?`·`joined_at?`.
5. **상세·구성원 GET.** Guard가 접근을 판정한 뒤 조회만 수행. 없으면 404.
6. **§9.1·§9.3.** `OrganizationScopeGuard`는 괄호 인자 없이 표기(실제 CREATE/MANAGE는 `@RequireOrganization*` metadata). §9.3에 Method 표를 채운다.
7. **테스트·OpenAPI·gate.** DB 비연결. ChurchModule을 WorshipModule에 import.

### 금지

- 콘티·편성·연습방 HTTP (P4-14+)
- setLeader 전용 라우트
- DB migration·seed·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/worship/organizations
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/worship/organizations/*` (query·praises/choirs controller·dto·spec)
- `backend/src/worship/worship.module.ts`
- `backend/src/worship/index.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§9.1 정리·§9.3 Method 표)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-13-worship-org-api.md`

### 게이트
- `npm run gate` 통과 (backend 1094 tests, openapi 55경로, Guard 명시 라우트 48개)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- §9.1·§9.3의 `OrganizationScopeGuard`는 괄호 인자 없이 표기해 CREATE/MANAGE metadata와 `verify:guards` 인자 대조를 분리했다.

### 자체 검토
- BLOCKER: 없음
- FIX: Prisma where 공용 타입을 분리해 praise/choir·member 커서 타입 오류 해소
- DEFER: 콘티·편성 HTTP (P4-14·P4-15), setLeader 전용 라우트
