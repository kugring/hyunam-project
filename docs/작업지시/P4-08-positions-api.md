# P4-08 · 직책·위임 API (`/church/positions`·`/church/permission-grants`)

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-07 완료 |
| 브랜치 | `codex/p4-08-positions-api` |
| 상태 | 완료 |

> 구 표기 `P4-06`. 순번 재정렬로 **P4-08**.

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §3.3 라우트 8개. `ChurchPosition` lifecycle 서비스를 신설하고, 위임은 기존 `PermissionGrantLifecycleService`를 호출한다.

| Method | Path | 권한 |
|---|---|---|
| GET | `/church/positions` | JWT |
| POST | `/church/positions` | JWT + 레벨 100 |
| PATCH | `/church/positions/:id` | JWT + 레벨 100 |
| DELETE | `/church/positions/:id` | JWT + 레벨 100 |
| POST | `/church/positions/:id/restore` | JWT + 레벨 100 |
| GET | `/church/permission-grants` | JWT + 레벨 80+ |
| POST | `/church/permission-grants` | JWT → lifecycle.grantManual |
| POST | `/church/permission-grants/:id/revoke` | JWT → lifecycle.revokeManual |

### 입력

- `docs/현암교회-기술스펙.md` §3.3
- `docs/작업지시/P4-00-계획.md` §B
- `backend/src/identity/permission-grants/permission-grant-lifecycle.service.ts`
- `backend/src/identity/auth/permission.types.ts`
- `backend/prisma/schema.prisma` `ChurchPosition`·`UserPermissionGrant`

### 산출물

- `backend/src/identity/positions/church-position-lifecycle.service.ts`
- `backend/src/identity/positions/church-position-lifecycle.service.spec.ts`
- `backend/src/identity/positions/church-position.errors.ts`
- `backend/src/identity/positions/church-positions.controller.ts`
- `backend/src/identity/positions/church-positions.controller.spec.ts`
- `backend/src/identity/positions/dto/church-positions.dto.ts`
- `backend/src/identity/positions/positions-domain-errors.ts`
- `backend/src/identity/positions/index.ts`
- `backend/src/identity/permission-grants/permission-grant-query.service.ts`
- `backend/src/identity/permission-grants/permission-grant-query.service.spec.ts`
- `backend/src/identity/permission-grants/permission-grants.controller.ts`
- `backend/src/identity/permission-grants/permission-grants.controller.spec.ts`
- `backend/src/identity/permission-grants/dto/permission-grants.dto.ts`
- `backend/src/identity/permission-grants/permission-grants-domain-errors.ts`
- `backend/src/identity/permission-grants/index.ts`
- `backend/src/identity/identity.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§3.3 해석)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-08-positions-api.md`

### 기술 기본값

1. **직책 목록.** 활성만, `display_order` 오름차순·`id` 오름차순. 필드 `id`·`code`·`name`·`authority_level`·`display_order`.
2. **직책 생성.** `code`(영문대문자·숫자·`_`, 1~50)·`name`·`authority_level`(1~100)·`display_order`(정수). code 중복 409.
3. **직책 PATCH.** `name`·`authority_level`·`display_order` 중 1개 이상. `code` 변경 불가.
4. **직책 삭제.** soft-delete. 활성 User가 참조 중이면 409. 복원은 `deleted_at` 해제. code 충돌 시 409.
5. **위임 목록.** 활성 MANUAL만. 선택 필터 `grantee_user_id`·`permission_code`. cursor·limit. “부여 가능 사용자”는 **레벨 80+**(lifecycle 최소 부여 레벨과 맞춤).
6. **위임 부여 본문.** `grantee_user_id`·`permission_code`·`scope_type`·`scope_id`(GLOBAL이면 null/생략)·`can_delegate`·`reason`.
7. **오류 HTTP.** position·grant 도메인 오류 등록.
8. **컨트롤러.** IdentityModule 등록. `@Controller('church/positions')` / `@Controller('church/permission-grants')`.
9. **테스트·OpenAPI·gate.** DB 비연결. 산출물 밖 수정 금지.

### 금지

- 공지·콘텐츠 API (P4-09+)
- DB migration·seed·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/identity/positions src/identity/permission-grants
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

- `backend/src/identity/positions/church-position-lifecycle.service.ts`
- `backend/src/identity/positions/church-position-lifecycle.service.spec.ts`
- `backend/src/identity/positions/church-position.errors.ts`
- `backend/src/identity/positions/church-positions.controller.ts`
- `backend/src/identity/positions/church-positions.controller.spec.ts`
- `backend/src/identity/positions/dto/church-positions.dto.ts`
- `backend/src/identity/positions/positions-domain-errors.ts`
- `backend/src/identity/positions/index.ts`
- `backend/src/identity/permission-grants/permission-grant-query.service.ts`
- `backend/src/identity/permission-grants/permission-grant-query.service.spec.ts`
- `backend/src/identity/permission-grants/permission-grants.controller.ts`
- `backend/src/identity/permission-grants/permission-grants.controller.spec.ts`
- `backend/src/identity/permission-grants/dto/permission-grants.dto.ts`
- `backend/src/identity/permission-grants/permission-grants-domain-errors.ts`
- `backend/src/identity/permission-grants/index.ts`
- `backend/src/identity/identity.module.ts`
- `backend/openapi.json` (라우트 15개)
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-08-positions-api.md`

### 게이트

| 명령 | 결과 |
|---|---|
| `npm --prefix backend test -- --runInBand src/identity/positions src/identity/permission-grants` | 44 tests 통과 |
| `npm --prefix backend run lint` | 통과 |
| `npm --prefix backend run build` | 통과 |
| `npm run gate` | 통과 (backend 전체 1052 tests, docs·frontend 포함) |
| `git diff --check` | 통과 |
| DB 연결·migration·seed | 0건 |

### 지시서와 달라진 점

- 없음(위임 목록 “부여 가능 사용자” = 레벨 80+로 고정).

### 판단이 필요했던 지점

- 컨트롤러는 IdentityModule에 두고 경로만 `church/*`로 맞춤(도메인 소유권).

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | query `grantee_user_id` OpenAPI BIGINT pattern | `ApiIdProperty` |
| DEFER | 공지·게시판 API | P4-09 |
