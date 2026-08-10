# P2-11 · Outbox dispatcher 공통 기반

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P2-10 완료 (`00ff424`) |
| 브랜치 | `codex/p2-11-outbox-dispatcher` |
| 상태 | 자체 검토 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

기존 `OutboxEvent` 모델에서 미발행 이벤트를 lease·CAS로 선점하고, 주입된 publisher가 성공한 뒤에만 `published_at`을 기록하는 at-least-once dispatcher와 poller 기반을 구현한다. 도메인별 event→room mapping은 후속 도메인·Gateway 단계로 남긴다.

### 입력

- `docs/현암교회-아키텍처결정.md` §13 Outbox·감사·멱등성
- `docs/현암교회-데이터모델.md` §9 공통·운영
- `docs/현암교회-흐름.md` §17 실시간 이벤트 전달
- P2-10 room·realtime event envelope 계약

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/.env.example`
- `backend/src/common/config/environment.schema.ts`
- `backend/src/common/config/environment.schema.spec.ts`
- `backend/src/common/outbox/outbox.types.ts`
- `backend/src/common/outbox/prisma-outbox.store.ts`
- `backend/src/common/outbox/prisma-outbox.store.spec.ts`
- `backend/src/common/outbox/outbox-dispatcher.service.ts`
- `backend/src/common/outbox/outbox-dispatcher.service.spec.ts`
- `backend/src/common/outbox/outbox-poller.service.ts`
- `backend/src/common/outbox/outbox-poller.service.spec.ts`
- `backend/src/common/outbox/outbox.module.ts`
- `backend/src/common/outbox/index.ts`
- `docs/작업지시/P2-11-outbox-dispatcher.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. 전달 보장은 at-least-once이며 소비자는 P2-10 `outboxEventId`로 중복을 제거한다.
2. 현재 문서 schema에 claim 컬럼을 추가하지 않고 `retry_count`·`updated_at` CAS와 30초 이상 lease를 사용한다.
3. claim 시 `retry_count`를 먼저 증가시키고, publisher 성공 뒤 동일 attempt CAS로 `published_at`을 기록한다.
4. 실패 이벤트는 lease 만료 뒤 재시도하며 `OUTBOX_MAX_RETRIES`에 도달하면 자동 재시도 대상에서 제외한다.
5. 기본 poll 1,000ms, max retry 10회, batch 50개, lease는 `max(30초, poll×5)`다.
6. 한 dispatcher instance의 poll은 겹치지 않는다. 다중 instance는 DB CAS로 같은 attempt 선점을 제한한다.
7. claim DB 오류는 호출자에 전달하고, 개별 publish·mark 오류는 결과에 기록한 뒤 다른 claimed event 처리를 계속한다.
8. publisher는 port로 주입하며 P2-11에서 Socket event 이름·room mapping을 임의로 만들지 않는다.

### 작업 내용

- [x] Outbox store·publisher port와 claimed event 계약을 작성한다.
- [x] 기존 컬럼만 사용하는 lease·CAS Prisma claim과 published mark를 구현한다.
- [x] 비중첩 `dispatchOnce`와 이벤트별 성공·실패·mark conflict 결과를 구현한다.
- [x] test 외 환경 poller 수명주기와 dynamic module 등록 기반을 작성한다.
- [x] poll interval·max retry 환경 계약과 예시를 추가한다.
- [x] 동시 claim·lease·retry ceiling·publish 실패·mark 실패·poller 종료 경계를 DB 비의존 테스트로 검증한다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- 실제 DB·Redis·Socket 연결
- DB transaction commit 전에 publisher 호출
- publish 성공 전에 `published_at` 기록
- exactly-once 전달 주장
- event type·payload에서 임의 room 추론
- 실패 하나로 나머지 claimed event를 버림
- BIGINT를 Number로 변환

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand common/outbox
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller·Gateway 변경 0건
DB·Redis·Socket 연결·generate 명령 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/.env.example`
- `backend/src/common/config/environment.schema.ts`
- `backend/src/common/config/environment.schema.spec.ts`
- `backend/src/common/outbox/outbox.types.ts`
- `backend/src/common/outbox/prisma-outbox.store.ts`
- `backend/src/common/outbox/prisma-outbox.store.spec.ts`
- `backend/src/common/outbox/outbox-dispatcher.service.ts`
- `backend/src/common/outbox/outbox-dispatcher.service.spec.ts`
- `backend/src/common/outbox/outbox-poller.service.ts`
- `backend/src/common/outbox/outbox-poller.service.spec.ts`
- `backend/src/common/outbox/outbox.module.ts`
- `backend/src/common/outbox/index.ts`
- `docs/작업지시/P2-11-outbox-dispatcher.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p2-11-outbox-dispatcher`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand common/outbox
통과: 3 suites, 15 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 41개·상대 링크 46개
- backend 전체 31 suites·226 tests, schema·migration·금지 식별자·lint·build 통과
- frontend tokens·a11y·build 통과

git diff --check
통과
```

schema·migration·seed·Controller·Gateway 변경과 DB·Redis·Socket 연결·generate 명령은 없었다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- 문서에 claim 컬럼이 없으므로 새 필드를 만들지 않고 `retry_count`·`updated_at`을 CAS attempt와 lease 시각으로 함께 사용했다.
- at-least-once 중복 가능성을 숨기지 않고 P2-10의 `outboxEventId` 소비자 중복 제거 계약을 전제로 했다.
- publish가 성공했더라도 mark DB 오류가 나면 lease 뒤 중복 발행될 수 있으며, 이는 이벤트 유실보다 중복을 허용하는 선택이다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- `published_at`은 poll 시작 시각이 아니라 publisher 성공 뒤의 실제 시각으로 기록하게 했다.
- 같은 dispatcher의 겹친 poll을 skip하고 다중 instance는 retry·updated_at CAS로 동일 attempt 선점을 제한했다.
- publish·mark 실패 하나가 같은 batch의 후속 이벤트 처리를 막지 않게 결과 단위로 격리했다.
- poller 로그에는 오류 class 이름만 남겨 DB credential 같은 message가 노출되지 않게 했다.
- test 환경은 timer를 시작하지 않아 routine gate가 DB에 연결하지 않는다.

#### DEFER

- 각 P3 업무 transaction이 event type·payload와 Outbox row를 함께 생성한다.
- event type→Socket event·room mapping publisher는 P4 Gateway 계약에서 등록한다.
- max retry 도달 이벤트의 운영 경보·수동 재처리는 P9 운영 준비에서 추가한다.
- lease보다 오래 걸린 publish는 중복될 수 있으므로 소비자 event ID dedup을 E2E에서 검증한다.

### 판정

- 완료
