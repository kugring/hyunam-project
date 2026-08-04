# P2-10 · Redis·Socket.IO 공통 기반

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P2-09 완료 (`558826e`) |
| 브랜치 | `codex/p2-10-realtime-infrastructure` |
| 상태 | 자체 검토 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

Socket.IO의 중앙 CORS 설정, 선택적 Redis Pub/Sub adapter 수명주기, 문서 확정 room 이름과 BIGINT-safe Outbox event envelope를 공통 기반으로 구현한다. Gateway·room 참가 권한·도메인 event 발행은 후속 단계로 남긴다.

### 입력

- `docs/현암교회-아키텍처결정.md` §13 Outbox
- `docs/현암교회-기술스펙.md` §11 Socket.IO
- `docs/현암교회-계층구조.md` §6 실시간 Room
- `docs/현암교회-흐름.md` §17 실시간 이벤트 전달
- Socket.IO 공식 Redis adapter 문서와 NestJS 공식 WebSocket adapter 문서

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/package.json`
- `backend/package-lock.json`
- `backend/src/main.ts`
- `backend/src/common/realtime/realtime-event.ts`
- `backend/src/common/realtime/realtime-event.spec.ts`
- `backend/src/common/realtime/realtime-rooms.ts`
- `backend/src/common/realtime/realtime-rooms.spec.ts`
- `backend/src/common/realtime/redis-io.adapter.ts`
- `backend/src/common/realtime/redis-io.adapter.spec.ts`
- `backend/src/common/realtime/realtime-app.setup.ts`
- `backend/src/common/realtime/realtime-app.setup.spec.ts`
- `backend/src/common/realtime/index.ts`
- `docs/작업지시/P2-10-redis-socket-공통기반.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. `REDIS_URL`이 없으면 단일 인스턴스 Socket.IO adapter로 동작하고 외부 연결을 만들지 않는다.
2. `REDIS_URL`이 있으면 startup에서 publisher·subscriber 연결을 모두 확인하고 실패 시 조용히 단일 인스턴스로 강등하지 않는다.
3. 공식 `@socket.io/redis-adapter`와 기존 `ioredis`를 사용하며 channel prefix를 현암교회 전용으로 격리한다.
4. Redis는 Pub/Sub 전달 수단일 뿐 업무 상태나 이벤트 전달 완료의 진실 원천이 아니다.
5. adapter `dispose`에서 Redis client를 종료하고 test는 client port를 주입해 실제 Redis에 연결하지 않는다.
6. Socket CORS는 `SOCKET_CORS_ORIGIN`을 우선하고 없으면 `CORS_ORIGINS` allowlist를 사용하며 credentials를 허용한다.
7. room ID는 양의 signed BIGINT를 10진 문자열로 유지하고, kiosk client ID는 제한된 opaque 식별자만 허용한다.
8. Outbox event envelope의 ID·payload BIGINT는 10진 문자열, 시각은 ISO 8601로 직렬화한다.

### 작업 내용

- [x] 공식 Redis adapter dependency를 고정한다.
- [x] 선택적 Redis 연결·adapter 적용·dispose 수명주기를 구현한다.
- [x] 중앙 Socket CORS setup을 bootstrap에 연결한다.
- [x] `kiosk:*`, `keeper:cafe`, `cafeAccount:*`, `practice:*` room helper를 구현한다.
- [x] Outbox 기반 realtime envelope와 재귀 BIGINT 문자열 직렬화를 구현한다.
- [x] Redis 없음·연결 실패·성공·dispose·CORS·room·event 경계를 DB/Redis 비의존 테스트로 검증한다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- 실제 Redis·Socket client 연결
- Redis를 주문·잔액·요청 상태의 진실 원천으로 사용
- Gateway·room 참가 인증·도메인 command 구현 선행
- Outbox row를 쓰지 않은 직접 업무 event 발행
- BIGINT를 Number로 변환
- Redis 연결 실패를 경고만 남기고 단일 인스턴스로 자동 강등

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand common/realtime
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller·Gateway 변경 0건
DB·실제 Redis·Socket client 연결·generate 명령 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/package.json`
- `backend/package-lock.json`
- `backend/src/main.ts`
- `backend/src/common/realtime/realtime-event.ts`
- `backend/src/common/realtime/realtime-event.spec.ts`
- `backend/src/common/realtime/realtime-rooms.ts`
- `backend/src/common/realtime/realtime-rooms.spec.ts`
- `backend/src/common/realtime/redis-io.adapter.ts`
- `backend/src/common/realtime/redis-io.adapter.spec.ts`
- `backend/src/common/realtime/realtime-app.setup.ts`
- `backend/src/common/realtime/realtime-app.setup.spec.ts`
- `backend/src/common/realtime/index.ts`
- `docs/작업지시/P2-10-redis-socket-공통기반.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p2-10-realtime-infrastructure`

### 공식 근거

- [Socket.IO Redis adapter](https://socket.io/docs/v4/redis-adapter/)
- [NestJS WebSocket adapter](https://docs.nestjs.com/websockets/adapter)

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand common/realtime
통과: 4 suites, 23 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 40개·상대 링크 46개
- backend 전체 28 suites·209 tests, schema·migration·금지 식별자·lint·build 통과
- frontend tokens·a11y·build 통과

git diff --check
통과
```

schema·migration·seed·Controller·Gateway 변경과 DB·실제 Redis·Socket client 연결·generate 명령은 없었다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- Redis 7 이상을 전제로 하는 sharded Pub/Sub 대신 현재 배포 Redis 버전과 무관한 표준 Pub/Sub adapter를 사용했다.
- Redis adapter channel key는 다른 서비스 packet 주입·혼선을 줄이도록 `hyunam:socket.io`로 격리했다.
- 별도 Socket origin이 없을 때만 HTTP `CORS_ORIGINS` 목록을 상속하게 했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- Redis URL이 설정된 상태의 연결 실패를 단일 인스턴스 자동 강등으로 숨기지 않고 startup 실패로 전달했다.
- 연결 도중 실패한 publisher·subscriber를 모두 강제 종료하고, 정상 종료는 quit 실패 시 disconnect로 회수하게 했다.
- 중첩 Socket payload의 BIGINT가 런타임뿐 아니라 TypeScript 반환 타입에서도 문자열로 추론되게 보강했다.
- room과 Outbox ID가 signed BIGINT 범위를 벗어나거나 kiosk ID에 구분자·경로 문자가 있으면 거부했다.

#### DEFER

- Gateway handshake 인증과 room 참가 시 현재 DB 권한 재검증은 P4 API·Gateway 단계에서 구현한다.
- 도메인 transaction의 Outbox row 생성은 각 P3 서비스가 소유한다.
- Outbox polling·재시도·published_at 확정과 Socket room 발행은 P2-11에서 구현한다.
- 다중 인스턴스 배포의 sticky session 또는 websocket-only 정책은 배포 단계에서 확정한다.

### 판정

- 완료
