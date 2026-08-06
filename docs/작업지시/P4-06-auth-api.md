# P4-06 · 인증·세션 API (`/auth/*`)

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-05 완료 |
| 브랜치 | `codex/p4-06-auth-api` |
| 상태 | 지시서 작성됨 |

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
- `backend/src/identity/auth/auth-me.service.ts` (또는 동등한 얇은 me 조회)
- `backend/src/identity/auth/auth-me.service.spec.ts`
- `backend/src/identity/auth/dto/*` (provider param·refresh body·응답 타입)
- `backend/src/identity/auth/auth.module.ts`
- `backend/src/identity/identity.module.ts` (필요 시)
- `backend/src/identity/auth/index.ts`
- OAuth/identity 도메인 오류 → HTTP 등록(해당 registry 파일)
- `docs/openapi.json` (컨트롤러 추가로 문서가 바뀌면 재생성)
- `docs/현암교회-기술스펙.md` (해석 보강이 필요할 때만)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-06-auth-api.md`

### 기술 기본값

1. **경로.** `@Controller('auth')`. 전역 prefix `api`는 `configureHttpApp`가 붙인다.
2. **snake_case JSON.** 토큰 응답은 `access_token`·`refresh_token`·`expires_in`(또는 문서에 맞게)·`token_type`. BIGINT ID는 문자열.
3. **provider.** `:provider`는 `kakao|naver|google`만. 그 외 400.
4. **OAuth start.** state는 기존 `createOAuthState`를 쓰고, 응답은 **302 redirect** to provider URL(브라우저 시작). JSON으로 URL만 주는 방식은 쓰지 않는다. (프론트가 직접 열 거면 기술스펙 보강 후 변경 — 기본은 redirect)
5. **OAuth callback.** code·state 검증 후 세션 발급. 성공 시 프론트 콜백 URL로 **302** + 토큰 전달 방식은 환경 변수(`OAUTH_SUCCESS_REDIRECT` 등)가 있으면 쓰고, 없으면 JSON 토큰 응답으로 둔다. **없으면 JSON을 기본값으로 잡고** 기술스펙에 한 줄 보강한다. (쿠키 HttpOnly 전환은 DEFER)
6. **refresh.** body `{ "refresh_token": "..." }`. 헤더가 아니다.
7. **logout / logout-all.** `JwtAuthGuard`. 응답은 `{ revoked: true }` / `{ revoked_count: N }` 형태(snake_case).
8. **me.** `id`(string)·`name`·`nickname`·`email`·`phone`·`position`·`permissions[]`. phone이 User에 있으면 포함. 권한은 활성 grant의 code·scope_type·scope_id(string|null).
9. **오류 매핑.** `UserDeletedError`·`OAuthAccountDeletedError` 등을 P4-01b registry에 등록. 컨트롤러는 try/catch로 상태 코드를 고르지 않는다.
10. **테스트.** 서비스 mock. DB 비연결. DTO·Guard metadata·응답 모양만 본다.
11. **OpenAPI.** 라우트 추가 후 `openapi.json` 재생성·어긋남 테스트 통과.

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

없음. OAuth 성공 전달 방식(JSON vs redirect)은 위 기술 기본값 5로 진행한다.
