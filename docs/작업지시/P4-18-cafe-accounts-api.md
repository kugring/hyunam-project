# P4-18 · 카페 계정·PIN API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-17 완료 |
| 브랜치 | `codex/p4-18-cafe-accounts-api` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §4의 카페 계정·PIN HTTP 9라우트를 올린다. 조회 OR 접근을 위해 `CafeAccountReadGuard`를 §12에 추가한다. lifecycle에 표시명·카페지기 PATCH를 보강한다.

| Method | Path | Guard |
|---|---|---|
| GET | `/jraum/accounts` | JWT + CafeKeeperGuard |
| POST | `/jraum/accounts` | JWT + CafeKeeperGuard |
| POST | `/jraum/accounts/verify-pin` | 없음(키오스크) |
| POST | `/jraum/accounts/change-pin` | CafePinGuard(`pin_setup`) |
| GET | `/jraum/accounts/:id` | CafeAccountReadGuard |
| PATCH | `/jraum/accounts/:id` | JWT + CafeKeeperGuard |
| DELETE | `/jraum/accounts/:id` | JWT + CafeKeeperGuard |
| POST | `/jraum/accounts/:id/restore` | JWT + CafeKeeperGuard |
| GET | `/jraum/accounts/:id/wallet` | CafeAccountReadGuard |

### 입력

- `docs/현암교회-기술스펙.md` §4·§12
- `backend/src/jraum/accounts/*`

### 산출물

- `backend/src/jraum/accounts/cafe-account-query.service.ts` (+spec)
- `backend/src/jraum/accounts/cafe-accounts.controller.ts` (+spec)
- `backend/src/jraum/accounts/cafe-account-read.guard.ts` (+spec)
- `backend/src/jraum/accounts/cafe-account-lifecycle.service.ts` (update 보강 +spec)
- `backend/src/jraum/accounts/dto/cafe-accounts.dto.ts`
- `backend/src/jraum/accounts/jraum-accounts-domain-errors.ts`
- `backend/src/jraum/accounts/index.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§4 Method Guard·§12)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-18-cafe-accounts-api.md`

### 기술 기본값

1. **목록.** 활성만, optional `q`(display_name contains), `id` desc 커서.
2. **생성.** `account_type=USER|TEAM` 분기. USER는 `user_id`+`birth_year_suffix`(2자리). 응답에 `temporary_pin` 포함(생성·재발급만).
3. **PATCH.** `display_name?`·`is_keeper?`(USER만)·`pin?`(6자리 changePin)·`reissue_pin?`(true면 reissuePin).
4. **CafeAccountReadGuard.** `X-Pin-Session` point_order가 경로 id와 일치하거나, JWT+카페지기면 통과.
5. **verify-pin.** `pin`·`client_key`(키오스크 식별자. `_id` BIGINT 계약 회피). 세션 토큰·account_type·display_name·balance·pin_change_required.
6. **change-pin.** `new_pin`. 성공 후 point_order 세션 재발급.
7. **도메인 오류 등록.** CafeAccount*·InvalidPin·PhoneRequired·Pin* 관련.
8. **게이트.** DB 비연결.

### 금지

- 메뉴·주문·원장 HTTP
- DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/jraum/accounts
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/jraum/accounts/cafe-account-query.service.ts` (+spec)
- `backend/src/jraum/accounts/cafe-accounts.controller.ts` (+spec)
- `backend/src/jraum/accounts/cafe-account-read.guard.ts` (+spec)
- `backend/src/jraum/accounts/cafe-account-lifecycle.service.ts` (updateAccount)
- `backend/src/jraum/accounts/dto/cafe-accounts.dto.ts`
- `backend/src/jraum/accounts/jraum-accounts-domain-errors.ts`
- `backend/src/jraum/accounts/index.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§4·§12)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-18-cafe-accounts-api.md`

### 게이트
- `npm run gate` 통과 (backend 1142 tests, openapi 100경로, Guard 11개)

### 지시서와 달라진 점
- verify-pin 본문 필드를 `client_id` 대신 `client_key`로 했다. `_id` BIGINT OpenAPI 계약과 충돌한다.

### 판단이 필요했던 지점
- 상세·지갑 OR 접근을 `CafeAccountReadGuard`로 §12에 추가했다.

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 메뉴·옵션 HTTP (P4-19)
