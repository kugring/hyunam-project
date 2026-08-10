# P4-03 · 카페 Guard (CafeKeeperGuard·CafePinGuard)

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-02b 완료 |
| 브랜치 | `codex/p4-03-cafe-guards` |
| 상태 | 완료 |

> 역사적 표기: 지시서 초안·WIP는 `P4-03a`였다. 2026-08-06 넘버링 재정렬로 **P4-03**이 됐다.
> 매핑: 구 P4-03a→P4-03, 구 P4-03b→P4-04, 구 P4-03c→P4-05, 구 P4-04~P4-24→P4-06~P4-26(+2).

---

## 지시서 (Claude, 2026-08-06)

### 범위

[P4-00 계획](P4-00-계획.md) §4의 Guard를 순번 스텝으로 나눈다. 하나에 6종을 넣으면 diff가 1000줄을 넘어 **P4-03(카페)·P4-04(worship)·P4-05(파일)** 로 삽입한다. 이 스텝은 제이라움 두 개다.

| Guard | 기술스펙 §12 | 이 스텝의 해석 |
|---|---|---|
| `CafeKeeperGuard` | JWT + 개인 `CafeAccount.is_keeper` | JWT principal의 User가 소유한 활성 개인 계정이 카페지기인지 |
| `CafePinGuard` | PIN·시도 제한·`CafeAccount` 활성 | verify-pin이 발급한 PIN session token이 유효하고 라우트가 요구하는 종류이며 계정이 지금도 활성인지 |

### 입력

- `docs/현암교회-기술스펙.md` §4 카페 계정·PIN API, §12 Guard 요약
- `backend/src/identity/auth/jwt-auth.guard.ts`·`auth-principal.ts` (기존 Guard·principal 규약)
- `backend/src/jraum/accounts/pin-session-token.service.ts`
- `backend/prisma/schema.prisma` `CafeAccount`

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/jraum/accounts/cafe-principal.ts`
- `backend/src/jraum/accounts/cafe-principal.spec.ts`
- `backend/src/jraum/accounts/pin-session.metadata.ts`
- `backend/src/jraum/accounts/cafe-keeper.guard.ts`
- `backend/src/jraum/accounts/cafe-pin.guard.ts`
- `backend/src/jraum/accounts/cafe-guards.spec.ts`
- `backend/src/jraum/accounts/index.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/tsconfig.json`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-03-cafe-guards.md`
- `docs/작업지시/P4-00-계획.md` (넘버링 재정렬 시)

### 기술 기본값

1. **`CafePinGuard`는 PIN을 검증하지 않는다.** PIN은 `POST /jraum/accounts/verify-pin`의 **본문**이고, Guard가 본문을 소비하는 것은 Nest 구조에 맞지 않는다. 시도 제한도 P3-06 `PinAuthenticationService`가 이미 Redis Lua로 원자 처리한다. Guard는 그 결과로 발급된 **session token**을 지킨다. §12의 "PIN·시도 제한"은 이 흐름 전체를 가리키는 요약으로 읽는다.
2. **PIN session은 `X-Pin-Session` 헤더로 받는다.** `Authorization: Bearer`는 JWT access token 자리이고, 한 요청이 둘을 동시에 실을 수 있다(카페지기가 자기 계정으로 주문하는 경우). 자리를 나눈다.
3. **라우트가 session 종류를 명시한다.** `@RequirePinSession('point_order')`·`@RequirePinSession('pin_setup')`. metadata가 없으면 통과시키지 않고 거부한다. fail-closed는 P2-08 Guard와 같은 규약이다.
4. **Guard가 DB에서 계정을 다시 본다.** token은 10분 살아 있다. 그 사이 계정이 삭제될 수 있다. token 유효성만으로 통과시키지 않는다.
5. **`CafeKeeperGuard`는 개인 계정만 본다.** `account_type = USER`이고 `user_id`가 principal과 같으며 `deleted_at`이 null이고 `is_keeper`가 true인 행 하나. Team 계정은 카페지기가 될 수 없다.
6. **`CafeKeeperGuard`는 JWT principal을 요구하되 스스로 JWT를 해석하지 않는다.** `JwtAuthGuard`가 먼저 돌아 principal을 붙인다. principal이 없으면 401이다. 두 Guard가 같은 토큰을 두 번 검증하지 않는다.
7. **실패 응답은 존재를 알리지 않는다.** 카페지기가 아닌 것과 계정이 없는 것을 같은 403으로 낸다. PIN session 실패는 모두 401이다.
8. **principal은 symbol 키로 request에 붙인다.** `auth-principal.ts`와 같은 방식이라 다른 미들웨어가 덮어쓸 수 없다.
9. **Guard는 route ID를 읽지 않는다.** 소유자 판정(`GET /jraum/accounts/:id`가 자기 계정인지)은 컨트롤러·서비스 몫이다. Guard는 "누구인가"까지만 정한다.

### 작업 내용

- [x] 카페지기·PIN session principal과 접근 helper를 만든다.
- [x] `@RequirePinSession` metadata를 만든다.
- [x] `CafeKeeperGuard`를 만든다.
- [x] `CafePinGuard`를 만든다.
- [x] 경계(principal 없음, 헤더 없음, 종류 불일치, metadata 누락, 삭제된 계정, keeper 아님, Team 계정)를 테스트한다.
- [x] 기술스펙 §4에 `X-Pin-Session` 헤더와 Guard 해석을 적는다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- 컨트롤러·DTO 선행 구현
- worship·파일 Guard (P4-04·P4-05)
- `verify:guards` live 활성화 (P4-26)
- PIN 검증·시도 제한 재구현
- DB 연결, migration 적용·seed 실행
- legacy 경로 읽기·복사

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/jraum/accounts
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

- `backend/src/jraum/accounts/cafe-principal.ts`
- `backend/src/jraum/accounts/cafe-principal.spec.ts`
- `backend/src/jraum/accounts/pin-session.metadata.ts`
- `backend/src/jraum/accounts/cafe-keeper.guard.ts`
- `backend/src/jraum/accounts/cafe-pin.guard.ts`
- `backend/src/jraum/accounts/cafe-guards.spec.ts`
- `backend/src/jraum/accounts/index.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/tsconfig.json` (`types: ["node", "jest"]` — Nest jest 전역 타입)
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-03-cafe-guards.md` (구 `P4-03a-cafe-guards.md`)
- `docs/작업지시/P4-00-계획.md` (순번 재정렬)

### 게이트

| 명령 | 결과 |
|---|---|
| `npm --prefix backend test -- --runInBand src/jraum/accounts` | 7 suites / 49 tests 통과 |
| `npm --prefix backend run lint` | 통과 |
| `npm --prefix backend run build` | 통과 |
| `npm run gate` | 통과 (backend 전체 984 tests, docs·frontend 포함) |
| `git diff --check` | 통과 |
| DB 연결·migration·seed | 0건 |

### 지시서와 달라진 점

- 스텝 ID를 `P4-03a`에서 `P4-03`으로 정리하고, 이후 Guard·API 스텝 번호를 순번으로 밀어 문서·원장을 맞췄다.
- WIP로 남아 있던 Guard·principal·metadata를 이어 받아 export·모듈 등록·§4/§12 문서·원장을 마무리했다.

### 판단이 필요했던 지점

없음. 기술 기본값 1~9를 그대로 따랐다. §12의 "PIN·시도 제한"은 verify-pin 흐름 전체의 요약으로 읽고 Guard는 session token만 지킨다.

### 넘버링 매핑 (구 → 신)

| 구 | 신 |
|---|---|
| P4-03a | P4-03 |
| P4-03b | P4-04 |
| P4-03c | P4-05 |
| P4-04 ~ P4-24 | P4-06 ~ P4-26 (+2) |

이미 완료된 역사적 `P4-01a`·`P4-01b`·`P4-02a`·`P4-02b`는 유지한다. 앞으로 문자 분할(`a`/`b`/`c`)은 쓰지 않고, 스텝을 삽입한 뒤 뒤 번호를 민다.

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | `index.ts`·`jraum.module.ts` 미등록 WIP | export·providers/exports 등록으로 해소 |
| FIX | 기술스펙 §4에 `X-Pin-Session`/Guard 해석 누락 | §4 불릿·§12 표 문구 보강으로 해소 |
| DEFER | worship·파일 Guard | P4-04·P4-05 |
| DEFER | `verify:guards` live | P4-26 |
| DEFER | 컨트롤러에 Guard 적용 | P4-18 등 API 스텝 |
