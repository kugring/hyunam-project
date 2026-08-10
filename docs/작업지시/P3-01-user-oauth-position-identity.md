# P3-01 · User·OAuth·직책 identity 기반

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P2-11 완료 (`9b79faa`) |
| 브랜치 | `codex/p3-01-identity-foundation` |
| 상태 | 자체 검토 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

OAuth provider profile을 활성 `UserOAuthAccount`·`User`에 연결하고, 최초 로그인에는 활성 `MEMBER` 직책 User를 원자적으로 생성한다. 현재 직책 레벨 조회와 `PositionLevelGuard` 기반을 구현하되 callback Controller·세션 발급은 P4 API 단계로 남긴다.

### 입력

- `docs/현암교회-아키텍처결정.md` §3 User·OAuth·JWT, §4 직책
- `docs/현암교회-데이터모델.md` §2 사용자·인증·권한
- `docs/현암교회-기술스펙.md` §3, §12 Guard 요약
- `docs/현암교회-흐름.md` §1 OAuth 로그인과 User 생성
- P2-05 `OAuthProviderProfile`, P2-06 `AuthPrincipal`

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/app.module.ts`
- `backend/src/identity/identity.module.ts`
- `backend/src/identity/index.ts`
- `backend/src/identity/users/user-identity.errors.ts`
- `backend/src/identity/users/user-oauth-account.service.ts`
- `backend/src/identity/users/user-oauth-account.service.spec.ts`
- `backend/src/identity/users/index.ts`
- `backend/src/identity/positions/position-level.metadata.ts`
- `backend/src/identity/positions/position-level.service.ts`
- `backend/src/identity/positions/position-level.service.spec.ts`
- `backend/src/identity/positions/position-level.guard.ts`
- `backend/src/identity/positions/position-level.guard.spec.ts`
- `backend/src/identity/positions/index.ts`
- `docs/작업지시/P3-01-user-oauth-position-identity.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. OAuth 조회는 soft-delete extension을 쓰지 않고 활성 연결과 삭제 이력을 명시적으로 구분한다.
2. 활성 OAuth 연결의 User가 삭제되었으면 `USER_DELETED`, 삭제 OAuth 이력만 있으면 `OAUTH_ACCOUNT_DELETED`로 새 User 생성을 차단한다.
3. 최초 User는 활성 `ChurchPosition.code=MEMBER`·레벨 10을 요구하며 없거나 값이 다르면 구성 오류로 실패한다.
4. 최초 `User.name`은 provider `name`→`nickname` 순으로 사용하고 둘 다 없으면 비고유 placeholder `이름 미입력`을 사용한다. 이후 프로필 API에서 수정 가능하다.
5. provider email은 최초 User email 초기값으로만 복사하고, 이후 로그인은 `provider_email`만 갱신한다.
6. 생성·OAuth 연결은 Serializable transaction 하나에서 수행하며 활성 OAuth unique race는 P2002 뒤 승자 연결을 재조회한다.
7. 직책 Guard는 JWT payload가 아니라 현재 활성 User와 활성 ChurchPosition을 매 요청 조회한다.
8. 최소 레벨 metadata 누락·삭제 직책·삭제 User는 fail-closed하고 DB 오류는 숨기지 않는다.

### 작업 내용

- [x] 활성·삭제 OAuth 연결과 User·직책 상태를 구분하는 identity service를 작성한다.
- [x] 최초 User+OAuth 연결·기본 MEMBER·동시 생성 race를 transaction으로 구현한다.
- [x] 현재 직책 조회와 최소 레벨 metadata·`PositionLevelGuard`를 구현한다.
- [x] identity module tree와 AppModule을 연결한다.
- [x] 삭제 연결·삭제 User·삭제 직책·기본 직책 오류·P2002 race·DB 오류·레벨 경계를 테스트한다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- Controller·OAuth callback route·JWT/session 발급 선행
- OAuth access·refresh token 저장
- 삭제 OAuth 연결이 있을 때 새 User 생성
- 후속 OAuth 로그인으로 User email·name 덮어쓰기
- 직책 level을 JWT에 저장하거나 token만 신뢰
- 기본 MEMBER가 없을 때 임의 position 생성

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand identity/users identity/positions
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller 변경 0건
DB·외부 OAuth 호출·generate 명령 0건
```

### 확인 필요

없음. provider가 이름을 제공하지 않는 드문 경우의 reversible placeholder는 기술 기본값으로 처리한다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/app.module.ts`
- `backend/src/identity/identity.module.ts`
- `backend/src/identity/index.ts`
- `backend/src/identity/users/user-identity.errors.ts`
- `backend/src/identity/users/user-oauth-account.service.ts`
- `backend/src/identity/users/user-oauth-account.service.spec.ts`
- `backend/src/identity/users/index.ts`
- `backend/src/identity/positions/position-level.metadata.ts`
- `backend/src/identity/positions/position-level.service.ts`
- `backend/src/identity/positions/position-level.service.spec.ts`
- `backend/src/identity/positions/position-level.guard.ts`
- `backend/src/identity/positions/position-level.guard.spec.ts`
- `backend/src/identity/positions/index.ts`
- `docs/작업지시/P3-01-user-oauth-position-identity.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p3-01-identity-foundation`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand identity/users identity/positions
통과: 3 suites, 23 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 42개·상대 링크 46개
- backend 전체 34 suites·249 tests, schema·migration·금지 식별자·lint·build 통과
- frontend tokens·a11y·build 통과

git diff --check
통과
```

schema·migration·seed·Controller 변경과 DB·외부 OAuth 호출·generate 명령은 없었다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- 문서의 즉시 자동 생성과 non-null User name을 함께 만족시키기 위해 provider name·nickname이 모두 없을 때 비고유 `이름 미입력`을 사용했다.
- OAuth profile email은 최초 User 생성 때만 복사하고 후속 로그인은 provider account의 현재 email·last login만 갱신했다.
- 활성 OAuth unique race는 전체 생성 transaction을 rollback한 P2002 loser가 winner 연결을 새 Serializable transaction에서 재조회하게 했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 삭제 OAuth 이력이 있으면 active User가 없어도 새 User를 만들지 않고 복원 오류로 분기했다.
- 활성 OAuth에 연결된 삭제 User와 삭제 ChurchPosition을 각각 fail-closed했다.
- MEMBER는 code뿐 아니라 활성·레벨 10을 함께 요구하고 없을 때 임의 생성하지 않았다.
- PositionLevel service 자체도 1~100 정수 범위를 재검증해 decorator 우회를 차단했다.
- 후속 OAuth login이 교회에서 수정한 User name·email을 덮어쓰지 않는 것을 테스트로 고정했다.

#### DEFER

- OAuth start/callback Controller, state cookie/session, JWT·UserSession 발급 조합은 P4 인증 API에서 구현한다.
- `이름 미입력` 사용자에게 프로필 보완을 안내하는 UI는 P6 내 계정 페이지에서 구현한다.
- User 삭제·복원은 CafeAccount 연동 규칙을 구현한 뒤 같은 transaction으로 완성한다.
- 직책 CRUD·복원과 활성 unique 충돌은 P3 후속 identity 관리 단계에서 구현한다.

### 판정

- 완료
