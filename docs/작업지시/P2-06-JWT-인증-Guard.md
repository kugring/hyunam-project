# P2-06 · 활성 User·UserSession JWT 인증 Guard

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P2-05 완료 (`a4ad426`) |
| 브랜치 | `codex/p2-06-jwt-auth-guard` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

Bearer access JWT의 서명·유형·만료를 확인하고 현재 활성 User와 활성·미만료 UserSession을 DB에서 재검증하는 `JwtAuthGuard`를 구현한다. 검증된 최소 principal을 request에 안전하게 전달하되 role·permission·scope 판정은 후속 Guard로 남긴다.

### 입력

- `docs/현암교회-아키텍처결정.md` §3.3 JWT 세션
- `docs/현암교회-계층구조.md` §2 Guard 책임
- `docs/현암교회-기술스펙.md` §12 Guard 책임 요약
- `backend/prisma/schema.prisma`의 `User`·`UserSession`
- P2-03 `JwtTokenService`, P2-04 UserSession 활성·만료 계약

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/identity/auth/auth.module.ts`
- `backend/src/identity/auth/index.ts`
- `backend/src/identity/auth/auth-principal.ts`
- `backend/src/identity/auth/auth-principal.spec.ts`
- `backend/src/identity/auth/jwt-auth.guard.ts`
- `backend/src/identity/auth/jwt-auth.guard.spec.ts`
- `docs/작업지시/P2-06-JWT-인증-Guard.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. `Authorization` header는 단일 `Bearer <token>` 형식만 허용하고 access token 외 token 유형은 거부한다.
2. JWT 검증 뒤 base Prisma client에서 `UserSession.id=sid`, `user_id=sub`, `deleted_at IS NULL`, `expires_at > now`, 관계 User `deleted_at IS NULL`을 한 query로 확인한다.
3. JWT의 role·level·permission·scope는 신뢰하거나 추가하지 않는다. principal은 `userId`·`sessionId` BigInt만 소유한다.
4. request principal은 module-private unique symbol로 저장해 임의 문자열 property 충돌을 피하고 helper·parameter decorator를 통해서만 읽는다.
5. token 없음·형식 오류·서명/만료/유형 오류·삭제/만료 session·삭제 User는 동일한 Unauthorized 경계로 처리한다.
6. DB 오류는 인증 실패로 숨기지 않고 상위 공통 오류 계층에 전달한다.
7. 이 스텝에서는 실제 Controller에 Guard를 붙이지 않는다. route 연결 뒤 `verify:guards` live 대조를 활성화한다.

### 작업 내용

- [x] 최소 `AuthPrincipal`과 symbol 기반 request 저장·조회·parameter decorator를 구현한다.
- [x] 엄격한 Bearer access token 추출을 구현한다.
- [x] JWT access claim과 활성 User·UserSession DB 재검증을 구현한다.
- [x] 정상 principal 전달과 token/session/User 실패 경계를 단위 테스트한다.
- [x] AuthModule provider·export를 연결한다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- 실제 Controller·route decorator·Passport strategy 선행
- role·level·permission·scope를 JWT 또는 principal에 포함
- active Prisma extension만 믿고 관계 User 필터 생략
- refresh token을 access 인증에 허용
- token·header·claim을 log

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand identity/auth
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller 변경 0건
DB 연결·외부 호출·generate 명령 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/identity/auth/auth.module.ts`
- `backend/src/identity/auth/index.ts`
- `backend/src/identity/auth/auth-principal.ts`
- `backend/src/identity/auth/auth-principal.spec.ts`
- `backend/src/identity/auth/jwt-auth.guard.ts`
- `backend/src/identity/auth/jwt-auth.guard.spec.ts`
- `docs/작업지시/P2-06-JWT-인증-Guard.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p2-06-jwt-auth-guard`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand identity/auth
통과: 11 suites, 90 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 36개·상대 링크 46개
- backend 전체 19 suites·137 tests, schema·migration·금지 식별자·lint·build 통과
- frontend tokens·a11y·build 통과

git diff --check
통과
```

schema·migration·seed·Controller 변경과 DB 연결·외부 호출·generate 명령은 없었다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- Bearer scheme은 대소문자를 구분하지 않되 header 전체가 정확히 한 token만 포함할 때만 승인했다.
- session query에 `id`·`user_id`·session soft-delete·만료와 관계 User soft-delete를 모두 명시해 중첩 관계가 자동 필터된다고 가정하지 않았다.
- principal은 User·UserSession BigInt ID만 소유하고 runtime에서도 동결했다.
- DB 조회 오류는 자격 증명 오류와 구분해 공통 예외 계층이 처리하게 했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- `CurrentPrincipal` decorator가 Guard 없이 잘못 사용될 때 `undefined`를 조용히 전달하지 않고 Unauthorized로 fail-closed하게 보완했다.
- 일반 문자열 request property로 principal을 위조·충돌시키지 못하도록 module-private unique symbol 저장과 동결을 적용했다.
- access와 refresh Bearer 혼용, 만료 JWT, 복수 token header가 DB 조회 전에 차단되는지 테스트했다.

#### DEFER

- 실제 Controller에 `JwtAuthGuard`를 연결하고 `verify:guards` live 대조를 활성화하는 작업은 API route 스텝에서 수행한다.
- 직책·permission·조직 scope 재검증은 `PermissionGuard`·`OrgScopeGuard` 스텝으로 분리한다.
- Socket.IO handshake의 같은 principal 검증은 실시간 기반 스텝에서 재사용한다.

### 판정

- 완료