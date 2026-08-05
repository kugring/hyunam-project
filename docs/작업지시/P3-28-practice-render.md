# P3-28 · 합성 요청과 방 종료 FINAL

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-27 완료 |
| 브랜치 | `codex/p3-28-practice-render` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-05)

### 범위

`PracticeRender`와 연습방 종료를 구현한다. P3의 마지막 연습방 조각이다.

### 합성 파이프라인 경계

[기술스펙 §10.2](../현암교회-기술스펙.md)가 "연습방 종료 API는 방 상태 변경과 각 활성 곡의 FINAL render job·Outbox 생성을 같은 트랜잭션에서 기록한다"고 정한다. 이 스텝은 **요청 기록까지**이며 실제 파일 합성은 하지 않는다.

| 단계 | 담당 | 이 스텝 |
|---|---|---|
| 합성 요청을 Outbox에 기록 | 이 서비스 | **포함** |
| 악보 위에 주석을 그려 PDF 생성 | 합성 worker | 제외 |
| 결과 `FileObject` 업로드 | 합성 worker | 제외 |
| `PracticeRender` 행 등록 | 이 서비스의 `register` | **포함** |

`PracticeRender.file_id`가 NOT NULL이라 파일 없이 행을 만들 수 없다. 그래서 요청과 등록을 분리한다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/practice/practice-render.service.ts`
- `backend/src/worship/practice/practice-render.service.spec.ts`
- `backend/src/worship/practice/practice-room-close.service.ts`
- `backend/src/worship/practice/practice-room-close.service.spec.ts`
- `backend/src/worship/practice/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-28-practice-render.md`

### 기술 기본값

1. Outbox 이벤트는 기존 서비스와 같은 형태로 쓴다. `aggregate_type`은 `PRACTICE_ITEM_VERSION`, `event_type`은 `practiceRender.requested`, payload의 BIGINT는 10진 문자열이다.
2. `INTERMEDIATE` 요청은 참가자 권한이며 곡의 **현재 버전**·악보 있음·`OPEN` 방을 요구한다. P3-27 주석과 같은 조건이다. 한 버전에 여러 건 요청할 수 있다.
3. 방 종료는 `ORG_MANAGE` 권한이다. [기술스펙 §10.2](../현암교회-기술스펙.md)가 "팀 리더"라고 적고, 이 저장소에서 팀 리더 권한은 동기화된 `ORG_MANAGE` grant로 판정한다.
4. 방 종료는 `OPEN` 방만 대상이며 상태를 `CLOSED`로 바꾸고 `closed_at`을 기록한다. 상태 교체는 `updateMany` CAS로 하고 0건이면 충돌로 처리한다.
5. 방 종료 트랜잭션에서 각 활성 곡의 현재 버전마다 FINAL 요청 Outbox 이벤트를 만든다. 악보가 없는 곡은 합성할 수 없으므로 건너뛴다.
6. `register`는 worker가 파일을 만든 뒤 부르는 등록 경로다. 대상 버전이 활성이어야 하고 `file_id`는 활성 `FileObject`여야 한다.
7. 활성 `FINAL`은 버전당 하나다. DB에 제약이 없으므로 등록 트랜잭션에서 기존 활성 FINAL을 확인하고 있으면 거절한다. `INTERMEDIATE`는 여러 건을 허용한다.
8. `register`는 `FINAL`일 때 현재 버전·`OPEN` 방을 요구하지 않는다. 방을 닫은 뒤 worker가 뒤늦게 등록하기 때문이다. 이것이 요청과 등록을 나눈 이유다.
9. AuditLog는 기록하지 않는다.

### 작업 내용

- [ ] `INTERMEDIATE` 합성 요청을 구현한다.
- [ ] 합성 결과 등록과 버전당 활성 FINAL 하나 규칙을 구현한다.
- [ ] 방 종료와 활성 곡별 FINAL 요청 기록을 한 트랜잭션에서 구현한다.
- [ ] 참가자·관리자 권한, 현재 버전 아님, 악보 없음, 중복 FINAL, CAS 충돌을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- 실제 파일 합성·업로드 구현
- `FileObject` 생성
- Controller·Guard 배선, OpenAPI, 프론트 선행

### 완료 조건

```text
npm --prefix backend test -- --runInBand worship
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 합성 파이프라인 경계는 [기술스펙 §10.2](../현암교회-기술스펙.md)가 정한다.

---

## 구현 보고 (Claude, 2026-08-05)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/practice/practice-render.service.ts` | INTERMEDIATE 요청, 결과 등록, Outbox 기록 함수 |
| `backend/src/worship/practice/practice-render.service.spec.ts` | 서비스 테스트 13개 |
| `backend/src/worship/practice/practice-room-close.service.ts` | 방 종료와 활성 곡별 FINAL 요청 |
| `backend/src/worship/practice/practice-room-close.service.spec.ts` | 서비스 테스트 8개 |
| `backend/src/worship/practice/index.ts` | 배럴 |
| `backend/src/worship/worship.module.ts` | provider·export 등록 |
| `docs/현암교회-정책.md` | §9.17 합성과 연습방 종료 신설 |
| `docs/현암교회-구현계획.md` | P3-28 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장·연습방 묶음 완료 기록 |
| `docs/작업지시/P3-28-practice-render.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 19 suites / 267 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        69개 파일, 상대 링크 118개 통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       82 suites / 877 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **요청과 등록을 나눈 것이 이 스텝의 핵심이다.** `PracticeRender.file_id`가 NOT NULL이라 파일이 생기기 전에는 행을 만들 수 없다. [기술스펙 §10.2](../현암교회-기술스펙.md)가 종료 시 "FINAL render job·Outbox 생성"이라고 적은 것이 이 구조를 가리킨다. 요청은 Outbox에, 결과는 worker가 등록한다.
- **등록 경로는 현재 버전도 `OPEN` 방도 요구하지 않는다.** 방을 닫으면서 FINAL을 요청하므로 결과가 올라올 때 방은 이미 `CLOSED`다. 요청 경로의 조건을 등록에 그대로 적용하면 자기가 만든 요청을 자기가 거부한다.
- **상태 교체 실패 시 요청도 남기지 않는다.** CAS를 먼저 하고 0건이면 즉시 충돌로 끝낸다. 순서를 뒤집으면 두 번 닫으려 한 요청이 FINAL을 두 벌 만든다. CAS 실패 시 Outbox 기록이 없는 것을 테스트로 고정했다.
- **자동 FINAL에 요청자를 남기지 않았다.** `requested_by_user_id`가 nullable인 이유가 이것이라고 봤다. 방을 닫은 사람이 합성을 요청한 것은 아니다.
- **악보 없는 곡은 건너뛰되 방은 닫는다.** 합성할 바탕이 없다고 종료를 막으면 방이 영원히 열려 있게 된다. 건너뛴 수를 결과에 담아 호출자가 알 수 있게 했다.
- **버전당 활성 FINAL 하나를 앱에서 막았다.** DB에 제약이 없어 여기가 유일한 방어선이다. `INTERMEDIATE`는 조회조차 하지 않는다.
- **Outbox 기록을 함수로 뺐다.** 두 서비스가 같은 형식을 써야 하는데 각자 쓰면 `event_type`이나 payload 키가 갈라진다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 합성 worker 구현(악보 위 주석 렌더링·PDF 생성·업로드) | P4 이후 별도 스텝 |
| `practiceRender.requested` 이벤트를 실제로 소비하는 dispatcher 구독 | P4 |
| 합성 실패·재시도 기록 방식 | worker 스텝 |
| 종료된 방을 `ARCHIVED`로 넘기는 시점 | 운영 정책 결정 시 |

### 판정

- 완료
