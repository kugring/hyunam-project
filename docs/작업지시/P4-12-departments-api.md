# P4-12 · Department·Other API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-11 완료 |
| 브랜치 | `codex/p4-12-departments-api` |
| 상태 | 완료 |

> 구 표기 `P4-10`. 순번 재정렬로 **P4-12**.

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §9.4 경로에 Method 표를 채우고, Praise 조직 10라우트와 대칭인 Department·Other HTTP를 올린다(콘티·편성 제외). lifecycle은 기존 `TeamOrganizationService`·`OrganizationMembershipService`를 호출한다.

| Method | Path | Guard |
|---|---|---|
| GET | `/church/departments` | JWT |
| POST | `/church/departments` | JWT + OrganizationScopeGuard(CREATE) |
| GET | `/church/departments/:id` | JWT + 접근 판정 |
| PATCH | `/church/departments/:id` | JWT + OrganizationScopeGuard(MANAGE DEPARTMENT) |
| DELETE | `/church/departments/:id` | JWT + OrganizationScopeGuard(MANAGE) |
| POST | `/church/departments/:id/restore` | JWT + OrganizationScopeGuard(MANAGE) |
| GET | `/church/departments/:id/members` | JWT + 접근 판정 |
| POST | `/church/departments/:id/members` | JWT + OrganizationScopeGuard(MANAGE) |
| DELETE | `/church/departments/:id/members/:memberId` | JWT + OrganizationScopeGuard(MANAGE) |
| POST | `/church/departments/:id/members/:memberId/restore` | JWT + OrganizationScopeGuard(MANAGE) |

`/church/others`·`/church/others/:id/members`는 OTHER scope로 동일(10라우트). 합계 20.

### 입력

- `docs/현암교회-기술스펙.md` §9.1·§9.4
- `docs/작업지시/P4-00-계획.md` §D·문서 갭 3
- `backend/src/church/teams/*`
- `backend/src/identity/auth/organization-scope.guard.ts`

### 산출물

- `backend/src/church/teams/church-organization-query.service.ts` (+spec)
- `backend/src/church/teams/departments.controller.ts` (+spec)
- `backend/src/church/teams/others.controller.ts` (+spec)
- `backend/src/church/teams/dto/departments.dto.ts`
- `backend/src/church/teams/dto/others.dto.ts`
- `backend/src/church/teams/church-teams-domain-errors.ts`
- `backend/src/church/teams/index.ts`
- `backend/src/church/church.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§9.4 Method 표)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-12-departments-api.md`

### 기술 기본값

1. **목록·상세 접근.** 활성 조직만. `ORG_MANAGE` GLOBAL, 해당 조직 scope, 또는 활성 구성원이면 통과. 그 외 403.
2. **목록 정렬.** Department: `sort_order` asc·`id` asc. Other: `id` desc. cursor=`id`(Department는 `[sort_order, id]`).
3. **생성 본문.** Department: `name`·`category`·`description?`·`contact?`·`sort_order`. Other: `name`·`description?`.
4. **구성원 본문.** `user_id`·`role?`·`is_leader?`.
5. **응답.** 조직: `id`·`team_id`·`name`·… . 구성원: `id`·`user_id`·`role`·`is_leader`.
6. **오류 등록.** TeamOrganization*·OrganizationMembership* HTTP 매핑.
7. **테스트·OpenAPI·gate.** DB 비연결.

### 금지

- Praise·Choir HTTP (P4-13)
- setLeader 전용 라우트(필요 시 DEFER)
- DB migration·seed·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/church/teams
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
- `backend/src/church/teams/church-organization-query.service.ts` (+spec)
- `backend/src/church/teams/departments.controller.ts` (+spec)
- `backend/src/church/teams/others.controller.ts` (+spec)
- `backend/src/church/teams/dto/departments.dto.ts`
- `backend/src/church/teams/dto/others.dto.ts`
- `backend/src/church/teams/church-teams-domain-errors.ts`
- `backend/src/church/teams/index.ts`
- `backend/src/church/church.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§9.4 Method 표)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-12-departments-api.md`

### 게이트
- `npm run gate` 통과 (backend 1085 tests, openapi 43경로, Guard 명시 라우트 39개)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- §9.4 Method 표의 OrganizationScopeGuard는 괄호 인자 없이 표기해 `verify:guards`의 `RequireOrganizationScope` 인자 대조와 충돌하지 않게 했다. CREATE/MANAGE는 코드의 `@RequireOrganizationCreation`·`@RequireOrganizationManagement`로 구분한다.

### 자체 검토
- BLOCKER: 없음
- FIX: DTO `page_info`를 공통 `has_next`·`limit` 계약에 맞춤
- DEFER: setLeader 전용 라우트(Praise 대칭 유지)
