# P4-23 · Socket.IO Gateway 인증·room 참가

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-21 완료 · P4-22 스킵(확인 필요) |
| 브랜치 | `codex/p4-23-socket-gateway` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §11.1의 Socket.IO handshake 인증과 room 참가 시 DB 재검증을 올린다. Outbox→발행(P4-24)·연습 이벤트(P4-25)는 하지 않는다.

| 항목 | 내용 |
|---|---|
| handshake | `auth.access_token` · `auth.pin_session` · `auth.kiosk_token` 중 최대 하나 |
| kiosk 발급 | 소켓 이벤트 `kiosk:issue` { client_key } → 서버 HMAC `kiosk_token` |
| room 참가 | `room:join` / `room:leave` |
| 허용 room | `keeper:cafe`, `kiosk:{clientKey}`, `cafeAccount:{id}` |
| 보류 room | `practice:{id}` → P4-25 (참가 거부) |

### 산출물

- `backend/src/common/realtime/kiosk-client-token.service.ts` (+spec)
- `backend/src/common/realtime/realtime-auth.service.ts` (+spec)
- `backend/src/common/realtime/realtime-room-access.service.ts` (+spec)
- `backend/src/common/realtime/realtime.gateway.ts` (+spec)
- `backend/src/common/realtime/realtime.module.ts`
- `backend/src/common/realtime/index.ts`
- `backend/src/app.module.ts`
- `docs/현암교회-기술스펙.md` (§11.1)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-22-charges-ledger-api.md` (스킵 고정)
- `docs/작업지시/P4-23-socket-gateway.md`

### 기술 기본값

1. **연결.** 미인증 연결 허용. 인증 정보는 handshake `auth` 또는 이후 `kiosk:issue`로 붙인다.
2. **JWT.** access token 검증 + 활성 UserSession·User 재조회. principal `user`.
3. **PIN.** `PinSessionTokenService` point_order|pin_setup + 활성 CafeAccount. principal `pin`.
4. **키오스크.** `KioskClientTokenService`(HMAC JWT, aud `hyunam:kiosk`, client_key 8~128). `kiosk:issue`가 발급. principal `kiosk`.
5. **room:join 재검증.**
   - `keeper:cafe`: user + 활성 개인 CafeAccount `is_keeper`
   - `kiosk:X`: kiosk principal의 client_key === X
   - `cafeAccount:Y`: pin의 cafeAccountId === Y, 또는 user가 해당 계정 소유, 또는 keeper
   - `practice:*`: 거부(P4-25)
6. **게이트.** DB 비연결. OpenAPI 경로 수는 변하지 않을 수 있다.

### 금지

- Outbox publisher·이벤트 room 매핑(P4-24)
- practice:* 명령·presence(P4-25)
- 충전·원장 HTTP(P4-22)
- DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/common/realtime
npm run gate
```

### 확인 필요

없음(P4-22와 무관).

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/common/realtime/kiosk-client-token.service.ts` (+spec)
- `backend/src/common/realtime/realtime-auth.service.ts` (+spec)
- `backend/src/common/realtime/realtime-room-access.service.ts` (+spec)
- `backend/src/common/realtime/realtime.gateway.ts` (+spec)
- `backend/src/common/realtime/realtime.module.ts`
- `backend/src/common/realtime/realtime-principal.ts`
- `backend/src/common/realtime/index.ts`
- `backend/src/app.module.ts`
- `docs/현암교회-기술스펙.md` (§11.1)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-23-socket-gateway.md`

### 게이트
- `npm run gate` 통과 (backend 1180 tests, openapi 126경로)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 키오스크 토큰 발급을 REST가 아니라 소켓 `kiosk:issue`로 두어 §11 범위 안에 유지했다.

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: Outbox→Socket 발행(P4-24), practice room(P4-25)
