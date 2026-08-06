# P4-25 · 연습 이벤트 Gateway

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-24 완료 |
| 브랜치 | `codex/p4-25-practice-gateway` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §11.3 연습방 Socket 이벤트. `practice:{id}` room 참가 권한을 열고, 휘발성 이벤트와 주석 소켓 명령(DB 저장 후 발행)을 올린다.

| 이벤트 | 동작 |
|---|---|
| `practice:join` | JWT user + 참가 권한 → room join → `practice:joined` |
| `practice:leave` | leave + broadcast |
| `practice:presence` / `cursor` / `strokeDraft` | 같은 room에 중계(휘발) |
| `practice:annotationCreate/Update/Delete` | AnnotationService 호출 후 `annotationCreated/Updated/Deleted` |
| roomItem·itemVersion·setlistChanges | HTTP 경로 유지. 소켓 발행은 DEFER(Outbox 미배선) |

### 산출물

- `backend/src/common/realtime/realtime-room-access.service.ts` (practice 참가)
- `backend/src/common/realtime/practice-realtime.gateway.ts` (+spec)
- `backend/src/common/realtime/realtime.module.ts`
- `backend/src/common/realtime/index.ts`
- `docs/현암교회-기술스펙.md` (§11.1·§11.3)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-25-practice-gateway.md`

### 기술 기본값

1. **참가.** JWT user principal만. `canAccessWorshipOrganization`와 동일 판정(구성원·MEDIA_VIEW/ORG_MANAGE·레벨 90+).
2. **join body.** `{ practice_room_id }`. 성공 시 `practice:joined` `{ practice_room_id, user_id }`.
3. **휘발성.** cursor/strokeDraft/presence는 서버가 DB에 쓰지 않고 room broadcast. 보낸 소켓 제외(`socket.to(room)`).
4. **주석.** create/update/delete는 기존 `PracticeAnnotationService` 호출. 응답·broadcast payload는 id·version·type 등 문자열 BIGINT.
5. **게이트.** DB 비연결.

### 금지

- 충전·원장 HTTP(P4-22)
- verify:guards live·클라이언트 타입(P4-26)
- DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/common/realtime
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/common/realtime/realtime-room-access.service.ts` (+spec)
- `backend/src/common/realtime/practice-realtime.gateway.ts` (+spec)
- `backend/src/common/realtime/realtime.module.ts`
- `backend/src/common/realtime/index.ts`
- `docs/현암교회-기술스펙.md` (§11.1·§11.3)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-25-practice-gateway.md`

### 게이트
- `npm run gate` 통과 (backend 1194 tests, openapi 126경로)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- roomItem·itemVersion·setlistChanges 소켓 발행은 HTTP/Outbox 미배선으로 DEFER.

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: practice roomItem/itemVersion/setlistChanges 소켓 발행, P4-26
