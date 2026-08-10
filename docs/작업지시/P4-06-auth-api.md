# P4-06 · 인증·세션 API (`/auth/*`)

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-05 완료 |
| 브랜치 | `codex/p4-06-auth-api` |
| 상태 | 완료 |

> 구 표기 `P4-04`. 2026-08-06 순번 재정렬로 **P4-06**.

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §3.1의 인증 라우트 6개를 첫 Controller로 올린다. 조회·조립은 최소로 두고, 세션·OAuth 서비스는 기존 P2·P3를 호출만 한다.

| Method | Path | Guard | 서비스 |
|---|---|---|---|
| GET | `/auth/:provider/start` | 공개 | `OAuthProviderAdapterService.buildAuthorizationUrl` + state 발급 |
| GET | `/auth/:provider/callback` | 공개 | adapter profile → `UserOAuthAccountService.resolveOrCreate` → `UserSessionService.createSession` |
| POST | `/auth/refresh` | 본문 refresh | `UserSessionService.rotateRefreshToken` |
| POST | `/auth/logout` | JWT | `UserSessionService.revokeSession` |
| POST | `/auth/logout-all` | JWT | `UserSessionService.revokeAllSessions` |
| GET | `/auth/me` | JWT | User·직책·활성 grant 요약 조회(이 스텝에서 얇은 read helper) |

### 입력

- `docs/현암교회-기술스펙.md` §2·§3.1·§12
- `docs/작업지시/P4-00-계획.md` §3 공통 규약
- `backend/src/identity/auth/*` (JWT·OAuth·session·Guard)
- `backend/src/identity/users/user-oauth-account.service.ts`
- `backend/src/common/http/*` (envelope·오류 매핑·ValidationPipe)
- `backend/src/jraum/accounts/cafe-keeper.guard.ts` (Guard·principal 규약 참고)

### 산출물

**여기 없는 파일은 수정하지 않는다.** 구현 중 필요하면 이 목록을 먼저 고친다.

- `backend/src/identity/auth/auth.controller.ts`
- `backend/src/identity/auth/auth.controller.spec.ts`
- `backend/src/identity/auth/auth-me.service.ts`
- `backend/src/identity/auth/auth-me.service.spec.ts`
- `backend/src/identity/auth/oauth-state-cookie.ts`
- `backend/src/identity/auth/oauth-state-cookie.spec.ts`
- `backend/src/identity/auth/identity-domain-errors.ts`
- `backend/src/identity/auth/dto/auth.dto.ts`
- `backend/src/identity/auth/auth.module.ts`
- `backend/src/identity/identity.module.ts`
- `backend/src/identity/auth/index.ts`
- `backend/src/common/config/environment.schema.ts` (`OAUTH_SUCCESS_REDIRECT` 선택)
- `backend/src/common/config/environment.schema.spec.ts` (필요 시)
- `backend/.env.example` (선택 변수 안내)
- `backend/openapi.json` (재생성)
- `docs/현암교회-기술스펙.md` (OAuth callback JSON 기본값 보강)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-06-auth-api.md`

### 기술 기본값

1. **경로.** `@Controller('auth')`. 전역 prefix `api`는 `configureHttpApp`가 붙인다.
2. **snake_case JSON.** 토큰 응답은 `access_token`·`refresh_token`·`expires_in`·`token_type`. BIGINT ID는 문자열.
3. **provider.** `:provider`는 `kakao|naver|google`만. 그 외 400.
4. **OAuth start.** state는 `createOAuthState` + httpOnly 쿠키 `hyunam_oauth_state`. 응답은 **302 redirect** to provider URL.
5. **OAuth callback.** 쿠키 state 검증 후 세션 발급. `OAUTH_SUCCESS_REDIRECT`가 있으면 토큰 query로 302, 없으면 JSON envelope. (`@Res()`로 interceptor 우회해 envelope를 직접 씀)
6. **refresh.** body `{ "refresh_token": "..." }`.
7. **logout / logout-all.** `JwtAuthGuard`. `{ revoked }` / `{ revoked_count }`.
8. **me.** `id`·`name`·`nickname`·`email`·`phone`·`position`·`permissions[]`.
9. **오류 매핑.** identity 도메인 오류를 `IdentityDomainErrorRegistration`이 등록.
10. **테스트.** 서비스 mock. DB 비연결.
11. **OpenAPI.** 라우트 추가 후 `openapi.json` 재생성.

### 금지

- User CRUD·직책 API (P4-07·P4-08)
- Socket Gateway
- DB migration·seed
- 레거시 경로·금지 식별자
- 컨트롤러에서 도메인 규칙 재계산

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/identity/auth
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-06)

### 산출물

- `backend/src/identity/auth/auth.controller.ts`
- `backend/src/identity/auth/auth.controller.spec.ts`
- `backend/src/identity/auth/auth-me.service.ts`
- `backend/src/identity/auth/auth-me.service.spec.ts`
- `backend/src/identity/auth/oauth-state-cookie.ts`
- `backend/src/identity/auth/oauth-state-cookie.spec.ts`
- `backend/src/identity/auth/identity-domain-errors.ts`
- `backend/src/identity/auth/dto/auth.dto.ts`
- `backend/src/identity/auth/auth.module.ts`
- `backend/src/identity/identity.module.ts` (`AuthController` 등록)
- `backend/src/identity/auth/index.ts`
- `backend/src/common/config/environment.schema.ts`
- `backend/.env.example`
- `backend/openapi.json` (라우트 6개)
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-06-auth-api.md`

### 게이트

| 명령 | 결과 |
|---|---|
| `npm --prefix backend test -- --runInBand src/identity/auth` | 16 suites / 126 tests 통과 |
| `npm --prefix backend run lint` | 통과 |
| `npm --prefix backend run build` | 통과 |
| `npm run gate` | 통과 (backend 전체 1021 tests, docs·frontend 포함) |
| `git diff --check` | 통과 |
| DB 연결·migration·seed | 0건 |

### 지시서와 달라진 점

- OAuth state CSRF를 Redis 없이 httpOnly 쿠키로 고정했다.
- callback은 `@Res()`로 redirect/JSON envelope를 직접 보낸다(글로벌 interceptor와 충돌 방지).
- `OAUTH_SUCCESS_REDIRECT`를 환경 스키마 선택 필드로 추가했다.

### 판단이 필요했던 지점

- **AuthController는 IdentityModule에 둔다.** `UserOAuthAccountService`가 AuthModule 밖에 있어 순환 import를 피했다.
- **쿠키 path를 `/api/auth`로 좁혔다.** start·callback만 보면 된다.

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | `scope_id` OpenAPI BIGINT pattern 누락 | `ApiIdProperty({ nullable: true })`로 해소 |
| DEFER | OAuth 성공 토큰을 HttpOnly 쿠키로 전환 | 프론트 연동 시 |
| DEFER | User 검색·CRUD API | P4-07 |
