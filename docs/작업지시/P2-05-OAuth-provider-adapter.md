# P2-05 · OAuth 3사 provider adapter

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P2-04 완료 (`707b225`) |
| 브랜치 | `codex/p2-05-oauth-provider-adapters` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

카카오·네이버·구글의 authorization code flow를 하나의 provider-agnostic 계약으로 구현한다. authorization URL, CSRF state, code 교환, profile 정규화까지만 담당하고 User/OAuthAccount 영속화와 Controller는 후속 스텝으로 남긴다.

### 입력

- `docs/현암교회-아키텍처결정.md` §3.2 OAuth 최초 로그인
- `docs/현암교회-기술스펙.md` §3.1 OAuth·세션, §13 환경 변수
- P2-01 OAuth 3사 환경 계약과 P2-03 provider slug 매핑
- [카카오 로그인 REST API 공식 문서](https://developers.kakao.com/docs/ko/kakaologin/rest-api)
- [네이버 로그인 API 공식 명세](https://developers.naver.com/docs/login/api/api.md)
- [네이버 회원 프로필 공식 명세](https://developers.naver.com/docs/login/profile/profile.md)
- [Google OpenID Connect 공식 문서](https://developers.google.com/identity/openid-connect/openid-connect)
- [Google OpenID Connect API 공식 레퍼런스](https://developers.google.com/identity/openid-connect/reference)

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/identity/auth/auth.module.ts`
- `backend/src/identity/auth/index.ts`
- `backend/src/identity/auth/oauth-state.ts`
- `backend/src/identity/auth/oauth-state.spec.ts`
- `backend/src/identity/auth/oauth-http-client.ts`
- `backend/src/identity/auth/oauth-http-client.spec.ts`
- `backend/src/identity/auth/oauth-adapter.types.ts`
- `backend/src/identity/auth/oauth-provider-adapter.service.ts`
- `backend/src/identity/auth/oauth-provider-adapter.service.spec.ts`
- `docs/작업지시/P2-05-OAuth-provider-adapter.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. OAuth state는 CSPRNG 32 byte base64url 값으로 만들고 형식·constant-time 비교 함수를 제공한다. 일회용 HttpOnly cookie 저장·소비는 Controller 스텝에서 연결한다.
2. authorization endpoint는 카카오 `https://kauth.kakao.com/oauth/authorize`, 네이버 `https://nid.naver.com/oauth2.0/authorize`, Google `https://accounts.google.com/o/oauth2/v2/auth`를 사용한다.
3. token endpoint는 카카오 `https://kauth.kakao.com/oauth/token`, 네이버 `https://nid.naver.com/oauth2.0/token`, Google `https://oauth2.googleapis.com/token`을 사용한다. code·secret은 form body로 전송하고 URL·log에 남기지 않는다.
4. profile endpoint는 카카오 `/v2/user/me`, 네이버 `/v1/nid/me`, Google OIDC `/v1/userinfo`를 Bearer header로 호출한다.
5. Google scope는 최소 `openid profile email`이다. 카카오·네이버 동의 항목은 provider console 설정을 따르며 임의 scope를 추가하지 않는다.
6. 외부 응답은 Zod로 검증해 provider account ID, name, nickname, email로 정규화한다. 필수 식별자 외 profile 필드는 nullable이다.
7. Google email은 `email_verified=true`, 카카오는 email 유효·인증 flag가 모두 true일 때만 초기 email 후보로 사용한다. 계정 연결 키로 email을 사용하지 않는다.
8. provider access/refresh token은 외부 profile 조회 동안만 메모리에 두고 반환·저장·log하지 않는다.
9. 외부 HTTP는 5초 timeout, redirect 거부, JSON 1 MiB 상한을 적용하고 실패 본문·credential을 내부 오류에 포함하지 않는다.

### 작업 내용

- [x] OAuth state 생성·검증·constant-time 비교를 구현한다.
- [x] 제한된 JSON OAuth HTTP client와 mock 단위 테스트를 작성한다.
- [x] 3사 authorization URL을 공식 계약대로 생성한다.
- [x] 3사 code 교환과 profile 조회 요청을 구현한다.
- [x] provider별 응답을 공통 nullable profile로 정규화한다.
- [x] 실패 status·손상 JSON·누락 ID·email 검증 경계를 테스트한다.
- [x] AuthModule export를 연결한다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- 실제 provider 네트워크 호출·실제 credential 사용
- User·UserOAuthAccount·UserSession 영속화 선행
- provider access/refresh token 반환·저장·log
- email 기반 사용자 자동 연결
- 임의 provider·scope·profile 필드 추가
- callback Controller·cookie·redirect UI 선행

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand identity/auth
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed 변경 0건
실제 OAuth 호출·DB 연결·generate 명령 0건
```

### 확인 필요

없음. provider console의 운영 credential·동의 항목 설정은 배포 준비 때 사용자 확인이 필요하다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/identity/auth/auth.module.ts`
- `backend/src/identity/auth/index.ts`
- `backend/src/identity/auth/oauth-state.ts`
- `backend/src/identity/auth/oauth-state.spec.ts`
- `backend/src/identity/auth/oauth-http-client.ts`
- `backend/src/identity/auth/oauth-http-client.spec.ts`
- `backend/src/identity/auth/oauth-adapter.types.ts`
- `backend/src/identity/auth/oauth-provider-adapter.service.ts`
- `backend/src/identity/auth/oauth-provider-adapter.service.spec.ts`
- `docs/작업지시/P2-05-OAuth-provider-adapter.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p2-05-oauth-provider-adapters`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand identity/auth
통과: 9 suites, 77 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 35개·상대 링크 46개
- backend 전체 17 suites·124 tests, schema·migration·금지 식별자·lint·build 통과
- frontend tokens·a11y·build 통과

git diff --check
통과
```

schema·migration·seed 변경과 DB 연결·실제 OAuth 호출·credential 사용·generate 명령은 없었다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- 세 공급자 모두 서버 authorization code flow를 사용하되 Google만 최소 OIDC scope `openid profile email`을 명시했다.
- provider account ID만 필수로 두고 name·nickname·email은 동의·계정 설정에 따라 nullable로 정규화했다.
- provider email은 계정 연결 키로 사용하지 않으며 Google·카카오는 공식 검증 flag를 통과한 값만 초기 email 후보로 반환한다.
- 외부 access token은 profile 요청의 Bearer header에서만 사용하고 공통 결과 타입에는 포함하지 않았다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- `response.text()` 이후 크기를 재는 방식은 큰 본문을 이미 메모리에 올리는 문제라 body stream을 chunk 단위로 읽고 1 MiB 초과 즉시 취소하게 고쳤다.
- 네이버 HTTP 200 응답도 공식 성공 코드 `resultcode=00`을 만족해야 profile로 승인하게 강화했다.
- authorization code와 client secret이 query URL이 아닌 form body에만 들어가는지 테스트로 고정했다.

#### DEFER

- state 일회용 HttpOnly cookie 발급·constant-time callback 비교·소비는 Auth Controller 스텝에서 연결한다.
- `UserOAuthAccount` 조회·최초 User 생성·삭제 계정 차단은 P3 identity 영속화에서 transaction으로 구현한다.
- provider가 name·nickname을 모두 제공하지 않을 때의 신규 User 표시 이름 정책은 User provisioning 지시서 전에 사용자 결정을 받는다.
- 실제 provider console credential·redirect URI·동의 항목은 배포 준비 시 사용자가 설정하고 실제 로그인 E2E로 검증한다.

### 판정

- 완료