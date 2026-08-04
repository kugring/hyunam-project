# P3-06 · PIN 인증 session·계정/키오스크 제한

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-05 완료 (`acf948a`) |
| 브랜치 | `codex/p3-06-pin-auth-rate-limit` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

PIN 단독 입력으로 활성 CafeAccount를 조회·Argon2id 검증하고, CafeSetting의 계정 5회/5분·키오스크 client 20회/5분 정책을 Redis 원자 카운터에 적용하며, PIN 변경 전용 또는 포인트 주문 전용 짧은 서명 session을 발급한다.

### 입력

- `docs/현암교회-아키텍처결정.md` §6
- `docs/현암교회-데이터모델.md` §4.1, §5.5
- `docs/현암교회-정책.md` §2.2
- `docs/현암교회-기술스펙.md` §4, §12, §13
- P3-05 PinCredential·CafeAccount lifecycle

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/accounts/index.ts`
- `backend/src/jraum/accounts/pin-attempt.store.ts`
- `backend/src/jraum/accounts/pin-attempt.store.spec.ts`
- `backend/src/jraum/accounts/pin-session-token.service.ts`
- `backend/src/jraum/accounts/pin-session-token.service.spec.ts`
- `backend/src/jraum/accounts/pin-authentication.errors.ts`
- `backend/src/jraum/accounts/pin-authentication.service.ts`
- `backend/src/jraum/accounts/pin-authentication.service.spec.ts`
- `docs/작업지시/P3-06-pin-auth-rate-limit.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. verify 입력은 PIN과 kiosk `clientId`뿐이며 account ID·계정 목록·검색을 노출하지 않는다.
2. PIN lookup 미일치와 잠금은 모두 `INVALID_PIN`으로 정규화해 계정 존재 여부를 숨긴다.
3. account ID 없는 PIN 단독 계약상 lookup 미일치 PIN은 의도 계정을 알 수 없으므로 kiosk client 실패만 증가시킨다. lookup이 활성 계정을 찾았지만 hash가 실패한 경우에만 account와 client를 함께 증가시킨다.
4. 실패 한도 N번째 실패부터 blocked로 판단한다. account 성공 시 account counter만 지우고 client counter는 window 만료까지 유지한다.
5. CafeSetting 네 키는 매 인증에서 활성 행을 읽고 양의 정수로 검증하며, 없으면 문서 기본값 5·300·20·300을 사용한다.
6. Redis URL이 있으면 Lua `INCR+EXPIRE` 원자 고정 window를 사용한다. Redis 미설정 단일 인스턴스 개발은 process-local 동일 계약을 사용하고, Redis 설정 후 장애는 fail-open하지 않는다.
7. Redis key의 clientId는 SHA-256 digest로 변환해 원문을 저장하지 않는다.
8. PIN session은 JWT access secret에서 HMAC으로 분리 파생한 key, HS256, 별도 audience와 `pin_setup | point_order` type, CafeAccount ID만 담는다.
9. PIN session TTL은 짧은 기술 기본값 10분이다. 다른 API access/refresh token과 교차 검증하지 않는다.
10. `pin_change_required=true`면 `pin_setup`, false면 `point_order` session을 반환한다.
11. 활성 CafeWallet이 없는 계정은 인증 성공 결과를 만들지 않는다. P3-07 계정 생성 transaction에서 Wallet·원장 계정을 연결한다.

### 작업 내용

- [x] PinAttemptStore port와 in-memory·Redis 원자 구현을 만든다.
- [x] 설정 네 키의 기본값·타입·양수 검증을 구현한다.
- [x] kiosk 선차단·lookup·account 차단·Argon2 verify·counter 전이를 구현한다.
- [x] 계정 존재·잠금·hash 실패를 동일 INVALID_PIN으로 처리한다.
- [x] pin_setup·point_order JWT 발급·검증·교차 type 차단을 구현한다.
- [x] 성공 결과의 account type·display name·BIGINT balance·session을 검증한다.
- [x] JraumModule provider를 연결한다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- PIN·clientId 원문을 Redis key·로그·응답에 기록
- 계정 목록·검색 fallback
- Redis 설정 장애 시 in-memory로 silent fallback
- PIN session에 keeper·role·permission 부여
- Controller·Guard 선행

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand pin-attempt pin-session-token pin-authentication
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller 변경 0건
DB 연결·generate 명령 0건
```

### 확인 필요

없음. PIN-only 계약에서 account 실패 카운터를 적용할 수 있는 범위는 입력 정보로 결정되는 기술적 한계다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/accounts/index.ts`
- `backend/src/jraum/accounts/pin-attempt.store.ts`
- `backend/src/jraum/accounts/pin-attempt.store.spec.ts`
- `backend/src/jraum/accounts/pin-session-token.service.ts`
- `backend/src/jraum/accounts/pin-session-token.service.spec.ts`
- `backend/src/jraum/accounts/pin-authentication.errors.ts`
- `backend/src/jraum/accounts/pin-authentication.service.ts`
- `backend/src/jraum/accounts/pin-authentication.service.spec.ts`
- `docs/작업지시/P3-06-pin-auth-rate-limit.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand pin-attempt pin-session-token pin-authentication
PASS 3 suites, 19 tests

npm.cmd --prefix backend run lint
PASS

npm.cmd --prefix backend run build
PASS

npm.cmd run gate
문서 링크: 47 files, 46 relative links
backend: PASS 43 suites, 341 tests
frontend verify:tokens: PASS
frontend verify:a11y: PASS (기존 보류 대비 7쌍 유지)
frontend build: PASS

git diff --check
PASS
```

### 지시서와 달라진 점

- 없음

### 판단이 필요했던 지점

- PIN 단독 입력은 lookup 실패 시 의도 계정을 식별할 수 없으므로 kiosk client 실패만 증가시켰다. 활성 계정이 lookup된 뒤 Argon2 검증이 실패한 경우에만 account와 client를 함께 증가시킨다.
- 고정 window의 한도 N번째 실패부터 차단하고, 성공 시 account counter만 제거하며 client counter는 만료까지 유지했다.
- PIN session은 access secret에서 HMAC으로 분리 파생한 key와 별도 audience를 사용하고 10분 TTL로 고정했다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- ConfigService 테스트 helper가 `undefined` secret을 기본값으로 치환하던 문제를 수정해 설정 누락 경계를 실제로 검증했다.
- Redis client 생성을 dependency factory로 주입 가능하게 해 Lua 원자 계약과 연결 오류 전파를 네트워크 없이 검증했다.
- accounts barrel export 경계의 줄바꿈과 모듈 파일 EOF를 정리했다.

#### DEFER

- PIN 인증 Controller·DTO·Guard와 HTTP 오류 매핑은 P4 API 계약 스텝에서 처리한다.
- CafeAccount 생성 시 CafeWallet·고객 원장 계정의 원자 연결은 P3-07에서 처리한다.

### 판정

- 완료
