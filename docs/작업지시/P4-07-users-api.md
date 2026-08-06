# P4-07 · User 조회·수정 API (`/users/*`)

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-06 완료 |
| 브랜치 | `codex/p4-07-users-api` |
| 상태 | 완료 |

> 구 표기 `P4-05`. 순번 재정렬로 **P4-07**.

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §3.2 User 라우트 6개. 목록·상세·소속 조회 서비스를 신설하고, 삭제·복원은 기존 `UserAccountLifecycleService`를 호출한다.

| Method | Path | 권한 해석 |
|---|---|---|
| GET | `/users` | `JwtAuthGuard` + `PositionLevelGuard(80)` |
| GET | `/users/:id` | JWT + (본인 **또는** 레벨 80+) |
| PATCH | `/users/:id` | JWT + 필드별(아래) |
| DELETE | `/users/:id` | JWT + `PositionLevelGuard(100)` → lifecycle.deleteUser |
| POST | `/users/:id/restore` | JWT + `PositionLevelGuard(100)` → lifecycle.restoreUser |
| GET | `/users/:id/memberships` | JWT + (본인 **또는** 레벨 80+) |

### 입력

- `docs/현암교회-기술스펙.md` §3.2
- `docs/작업지시/P4-00-계획.md` §3
- `backend/src/identity/users/user-account-lifecycle.service.ts`
- `backend/src/identity/auth/*` (P4-06 컨트롤러 규약)
- `backend/src/common/http/pagination.ts`·`bigint-string.ts`
- `backend/src/identity/positions/position-level.*`

### 산출물

- `backend/src/identity/users/user-query.service.ts`
- `backend/src/identity/users/user-query.service.spec.ts`
- `backend/src/identity/users/user-profile.service.ts` (PATCH)
- `backend/src/identity/users/user-profile.service.spec.ts`
- `backend/src/identity/users/users.controller.ts`
- `backend/src/identity/users/users.controller.spec.ts`
- `backend/src/identity/users/dto/users.dto.ts`
- `backend/src/identity/users/users-domain-errors.ts` (lifecycle 오류 등록)
- `backend/src/identity/users/index.ts`
- `backend/src/identity/identity.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (필드별 권한 해석)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-07-users-api.md`

### 기술 기본값

1. **목록.** `q`(선택, trim 후 1~100자)·`cursor`·`limit`. 검색은 활성 User의 `name`·`nickname`·`email`·`phone_number` 부분일치(대소문자 무시). 정렬 `id` 내림차순. 커서 조각은 `id` 하나.
2. **상세·목록 항목.** `id`·`name`·`nickname`·`email`·`phone`·`position{id,code,name,authority_level}`. 삭제 사용자는 기본 제외(restore는 id로만).
3. **PATCH 본문.** 선택 필드: `name`·`nickname`·`phone`·`position_id`(문자열). 빈 객체면 400. `nickname`·`phone`은 null로 비울 수 있다.
4. **필드별 권한.**
   - 본인: `name`·`nickname`·`phone`만. `position_id` 불가.
   - 레벨 80+: 타인(및 본인)의 `name`·`nickname`·`phone`.
   - 레벨 100: `position_id` 추가 가능. 활성 ChurchPosition만.
5. **memberships.** Praise/Choir/Department/Other 활성 멤버십을 `{ kind, organization_id, organization_name, member_id, role_or_part }` 형태로. 이름은 Team.name 또는 특화 테이블 name.
6. **Guard.** 목록·삭제·복원은 데코레이터 Guard. 상세·PATCH·memberships의 “본인 또는 레벨”은 서비스에서 판정(fail-closed 403).
7. **오류 등록.** lifecycle 오류 4종을 HTTP에 연결(400/403/404/409).
8. **테스트·OpenAPI·gate.** P4-06과 동일 기준.

### 금지

- 직책·위임 CRUD (P4-08)
- DB migration·seed·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/identity/users
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
```

### 확인 필요

없음. §3.2 “또는 위임”은 USER 검색용 permission code가 없어 **레벨 80+**로 좁힌다.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물

- `backend/src/identity/users/user-query.service.ts`
- `backend/src/identity/users/user-query.service.spec.ts`
- `backend/src/identity/users/user-profile.service.ts`
- `backend/src/identity/users/user-profile.service.spec.ts`
- `backend/src/identity/users/users.controller.ts`
- `backend/src/identity/users/users.controller.spec.ts`
- `backend/src/identity/users/dto/users.dto.ts`
- `backend/src/identity/users/users-domain-errors.ts`
- `backend/src/identity/users/index.ts`
- `backend/src/identity/identity.module.ts`
- `backend/openapi.json` (라우트 10개)
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-07-users-api.md`

### 게이트

| 명령 | 결과 |
|---|---|
| `npm --prefix backend test -- --runInBand src/identity/users` | 통과 |
| `npm --prefix backend run lint` | 통과 |
| `npm --prefix backend run build` | 통과 |
| `npm run gate` | 통과 (backend 전체 1040 tests, docs·frontend 포함) |
| `git diff --check` | 통과 |
| DB 연결·migration·seed | 0건 |

### 지시서와 달라진 점

- memberships에 `is_leader`를 포함했다(역할 표시에 필요).
- 조직 이름은 Team이 아니라 Praise/Choir/Department/Other의 `name`을 쓴다(Team에 name 컬럼 없음).
- `UsersController`는 users barrel에 넣지 않고 IdentityModule이 직접 import한다(auth↔positions 순환 방지).

### 판단이 필요했던 지점

- “또는 위임”은 USER 검색 permission이 없어 레벨 80+로 고정(지시서와 동일).

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | `RequirePositionLevel` 순환 import로 undefined | 메타데이터·guard 직접 import + controller barrel 제외 |
| DEFER | 직책·위임 API | P4-08 |
