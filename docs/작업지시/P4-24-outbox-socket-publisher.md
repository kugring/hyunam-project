# P4-24 · Outbox → Socket.IO 카페 이벤트 발행

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-23 완료 |
| 브랜치 | `codex/p4-24-outbox-socket-publisher` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

Outbox dispatcher에 Socket.IO publisher를 연결하고, 카페 도메인 Outbox `event_type`을 §11.2 소켓 이벤트·room으로 매핑한다. `tts:call`은 COMPLETED 전이 시 `TtsCallService`로 payload를 조립한다. practice 이벤트는 P4-25.

### 산출물

- `backend/src/common/realtime/realtime-emitter.ts` (+spec)
- `backend/src/common/realtime/cafe-outbox-event-map.ts` (+spec)
- `backend/src/common/realtime/socket-io-outbox.publisher.ts` (+spec)
- `backend/src/common/realtime/realtime-rooms.ts` (`kiosk:broadcast`)
- `backend/src/common/realtime/realtime-room-access.service.ts` (broadcast 참가)
- `backend/src/common/realtime/realtime.gateway.ts` (emitter 연결)
- `backend/src/common/realtime/realtime.module.ts` (OutboxModule 등록)
- `backend/src/common/realtime/realtime-emitter.module.ts`
- `backend/src/common/outbox/outbox.module.ts` (register imports 옵션)
- `backend/src/common/realtime/index.ts`
- `docs/현암교회-기술스펙.md` (§11.2 매핑 요약)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-24-outbox-socket-publisher.md`

### 기술 기본값

1. **Publisher.** `OutboxPublisher.publish` → `createRealtimeEvent` envelope → `server.to(room).emit(socketEvent, envelope)`.
2. **매핑.**

| Outbox event_type | Socket | Rooms |
|---|---|---|
| CASH_ORDER_REQUEST_CREATED | cashRequest:created | keeper:cafe (+ kiosk:{clientId} if payload) |
| CASH_ORDER_REQUEST_STATUS_CHANGED | cashRequest:confirmed\|cancelled\|expired | 동일 |
| CAFE_ORDER_CREATED | order:created | keeper:cafe (+ cafeAccount if id) |
| CAFE_ORDER_STATUS_CHANGED | order:updated | keeper:cafe (+ cafeAccount if 조회 가능) |
| CAFE_ORDER_STATUS_CHANGED + COMPLETED | tts:call | keeper:cafe (TtsCallService, disabled면 생략) |
| CAFE_WALLET_BALANCE_CHANGED | wallet:updated | cafeAccount:{id} (wallet→account 조회) |
| POINT_CHARGE_REQUEST_CREATED | pointCharge:created | keeper:cafe |
| POINT_CHARGE_REQUEST_STATUS_CHANGED | pointCharge:updated | cafeAccount:{id} |
| POINT_DIRECT_CHARGE_COMPLETED | pointCharge:updated | cafeAccount:{id} |
| CAFE_CATALOG_CHANGED | menu:updated | kiosk:broadcast |

3. **kiosk:broadcast.** 키오스크 principal만 참가. 메뉴 갱신 fan-out.
4. **미매핑 event_type.** publish no-op(성공 처리). practice·USER_* 등은 무시.
5. **cash clientId.** 현재 Outbox payload에 없으면 keeper만. client_key 배선은 DEFER.
6. **OutboxModule.** RealtimeModule에서 `register`해 poller를 켠다(test 환경은 기존처럼 poll 안 함).
7. **게이트.** DB 비연결.

### 금지

- practice:* 발행(P4-25)
- 충전·원장 HTTP(P4-22)
- Outbox payload 스키마 임의 확장(cash clientId 필드 추가 금지 — DEFER)
- DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/common/realtime src/common/outbox
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/common/realtime/realtime-emitter.ts` (+spec)
- `backend/src/common/realtime/realtime-emitter.module.ts`
- `backend/src/common/realtime/cafe-outbox-event-map.ts` (+spec)
- `backend/src/common/realtime/socket-io-outbox.publisher.ts` (+spec)
- `backend/src/common/realtime/realtime-rooms.ts` (`kiosk:broadcast`)
- `backend/src/common/realtime/realtime-room-access.service.ts` (+spec)
- `backend/src/common/realtime/realtime.gateway.ts`
- `backend/src/common/realtime/realtime.module.ts`
- `backend/src/common/outbox/outbox.module.ts` (register imports)
- `backend/src/common/realtime/index.ts`
- `docs/현암교회-기술스펙.md` (§11.2)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-24-outbox-socket-publisher.md`

### 게이트
- `npm run gate` 통과 (backend 1191 tests, openapi 126경로)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 현금 kiosk room fan-out은 payload에 clientId가 있을 때만. 생성 API에 client_key 배선은 DEFER.

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: cash Outbox client_key 배선, practice 이벤트(P4-25)
