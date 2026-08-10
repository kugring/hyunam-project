# P3-13 · 카페 호출 TTS 계약

| | |
|---|---|
| 지시서 초안 | Codex |
| 재검토·구현 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-12 완료 (`d208652`) |
| 브랜치 | `codex/p3-13-cafe-operations` |
| 상태 | 구현 중 |

---

## 지시서 (Codex 초안 2026-08-04, Claude 재검토 2026-08-04)

### 범위

이 스텝은 **TTS 호출 계약만** 다룬다. 진행 원장의 이전 항목명 "카페 운영 TTS·조회 기반"에서 조회 기반을 분리한 근거는 다음과 같다.

- [기술스펙 §14](../현암교회-기술스펙.md) 항목 10 "카페지기용 충전·TTS·Outbox·Socket.IO 백엔드 계약" 중 충전은 P3-12, Outbox·Socket.IO 기반은 P2-10·P2-11에서 완료했다. 남은 것은 TTS뿐이다.
- 운영 조회 기반은 REST 응답·페이지네이션 계약에 의존하므로 [구현계획](../현암교회-구현계획.md) P4의 산출물이다. P3-14를 새로 만들지 않고 P4로 넘긴다.

### 재검토로 바뀐 것

Claude가 초안을 문서 계약과 대조해 다음 5건을 수정했다.

| 분류 | 초안 | 수정 |
|---|---|---|
| BLOCKER | `tts_voice` 기본값 `ko-KR`, `tts_rate` 1.0을 확정하고 `확인 필요: 없음` | 미확정 운영값을 확정하지 않는다. 코드 fallback만 정의하고 `CafeSetting` 기본값·seed는 계속 보류 |
| BLOCKER | `ko-KR`을 voice 기본값으로 사용 | `ko-KR`은 Web Speech API의 `lang`이지 voice 이름이 아니다. payload에서 `lang`과 `voice`를 분리 |
| FIX | payload `provider`의 출처 미정의 | `TTS_PROVIDER` 환경 변수를 읽고 미설정이면 `browser-event`, 미지원 값이면 fail-closed |
| FIX | 범위 축소 근거 없음 | 위 `범위` 절에 기록 |
| FIX | 담당 표기 | 지시서 초안 Codex, 재검토·구현 Claude로 분리 표기 |

### 목표

완료된 주문의 호출명을 안전한 한국어 발화 문장으로 조립하고, CafeSetting의 TTS 사용 여부·음성·속도를 엄격하게 해석하는 provider-agnostic 계약을 만든다. P4 Outbox·Socket publisher와 프론트 speaker가 같은 payload를 사용하며, 외부 TTS 공급자 선택 전에도 browser-event 기본 adapter로 연결할 수 있게 한다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/tts/index.ts`
- `backend/src/jraum/tts/tts-call.errors.ts`
- `backend/src/jraum/tts/tts-call-policy.ts`
- `backend/src/jraum/tts/tts-call-policy.spec.ts`
- `backend/src/jraum/tts/tts-call.service.ts`
- `backend/src/jraum/tts/tts-call.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-흐름.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-13-cafe-tts.md`

### 기술 기본값

1. 실제 audio provider 선택은 배포 결정으로 남긴다. `provider`는 `TTS_PROVIDER` 환경 변수에서 읽고, 미설정·빈 문자열이면 `browser-event`를 사용한다. 그 밖의 값은 P3에 adapter가 없으므로 fail-closed한다. 서비스는 합성 audio가 아니라 검증된 `tts:call` payload를 반환한다.
2. `tts_voice`·`tts_rate`는 [데이터모델 §5.5](../현암교회-데이터모델.md)에서 `DEFAULT`가 없는 미확정 운영값이다. [P1-03](./P1-03-init-migration-seed.md) 판정과 [검증게이트](../검증게이트.md)의 seed 금지를 유지하고, 이 스텝은 **설정 행이 없을 때만 쓰는 코드 fallback**만 정의한다. 문서의 허용 키 표와 seed 대상은 바꾸지 않는다.

   | 키 | 행이 없을 때 fallback | 근거 |
   |---|---|---|
   | `tts_enabled` | `false` | fail-closed. 미확정 운영값이 아니라 안전 기본값이다 |
   | `tts_voice` | `null` | 서버가 voice 이름을 강제하지 않고 기기 기본 음성에 위임한다 |
   | `tts_rate` | `1.0` | 배속 없음이라는 항등값이다 |

3. 설정 행이 존재하면 엄격 검증한다. `tts_enabled`는 boolean, `tts_voice`는 1~80자 문자열, `tts_rate`는 0.5~2.0 유한 수여야 하고, 어긋나면 [PinAuthenticationConfigurationError](../../backend/src/jraum/accounts/pin-authentication.errors.ts) 선례에 맞춰 전용 설정 오류로 fail-closed한다.
4. 호출 대상은 활성 COMPLETED CafeOrder만 허용한다. CASH는 call_name, POINT는 활성 CafeAccount display_name을 사용한다.
5. 호출명은 C0·C1 제어문자와 DEL을 제거하고 연속 공백을 하나로 접은 뒤 1~100자로 제한한다. 발화 문장은 `{호출명}님, 주문하신 음료가 준비되었습니다.`로 고정한다.
6. payload는 schemaVersion 1, provider, orderId 10진 문자열, text, lang, voice, rate를 가진다. `lang`은 발화 문장이 한국어로 고정이므로 도메인 상수 `ko-KR`이며 운영 설정이 아니다. `voice`는 nullable이다. BIGINT나 임의 SSML은 노출하지 않는다.
7. 읽기 전용 서비스이며 DB·Outbox·AuditLog를 변경하지 않는다. 실제 발행·room routing·재시도는 P4 공통 publisher에서 구현한다.

### 작업 내용

- [ ] TTS 설정 엄격 parser와 호출명 정규화·payload v1을 구현한다.
- [ ] COMPLETED 주문·CASH/POINT 호출 주체 조회 서비스를 구현한다.
- [ ] `TTS_PROVIDER` 미설정·미지원 값 처리를 구현한다.
- [ ] disabled·잘못된 설정·상태·삭제 계정·제어문자·DB 오류를 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 외부 TTS provider·credential 임의 확정
- `tts_voice`·`tts_rate` 운영 기본값 확정, 데이터모델 허용 키 표 수정, TTS 값 seed 추가
- client가 보낸 SSML·voice·rate 신뢰
- WAITING·CANCELLED·REFUNDED 주문 호출
- Controller·Socket publisher·프론트 선행

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand tts-call
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

| 항목 | 상태 |
|---|---|
| `tts_voice`·`tts_rate` 운영 기본값 확정 | 2026-08-04 사용자 응답 — **계속 보류**. 코드 fallback만 정의하고 `CafeSetting` 기본값·seed는 provider 선정 이후로 미룬다 |
| 실제 audio provider·credential | 계속 보류. adapter 경계 뒤로 연기하고 `browser-event` payload를 사용한다 |

미응답 항목은 없다.

---

## 구현 보고 (Claude, 2026-08-04)

### 산출물

변경한 파일은 다음과 같다.

| 파일 | 내용 |
|---|---|
| `backend/src/jraum/tts/tts-call.errors.ts` | 설정·입력·상태·가용성 4개 도메인 오류 |
| `backend/src/jraum/tts/tts-call-policy.ts` | provider 해석, `CafeSetting` 엄격 parser, 호출명 정규화, payload v1 |
| `backend/src/jraum/tts/tts-call-policy.spec.ts` | 정책 테스트 20개 |
| `backend/src/jraum/tts/tts-call.service.ts` | 활성 COMPLETED 주문·CASH/POINT 호출 주체 조회 |
| `backend/src/jraum/tts/tts-call.service.spec.ts` | 서비스 테스트 19개 |
| `backend/src/jraum/tts/index.ts` | 배럴 |
| `backend/src/jraum/jraum.module.ts` | `TtsCallService` provider·export 등록 |
| `docs/현암교회-기술스펙.md` | §11.2.1 `tts:call` payload 계약 신설 |
| `docs/현암교회-정책.md` | §13.2 TTS 호출 정책 신설 |
| `docs/현암교회-구현계획.md` | P3-13 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·확정 결정·스텝 원장·DEFER 백로그 |
| `docs/작업지시/P3-13-cafe-tts.md` | 지시서 재검토와 이 보고 |

산출물 목록에 있었으나 바꾸지 않은 파일: `docs/현암교회-아키텍처결정.md`, `docs/현암교회-흐름.md`. 두 문서의 TTS 서술은 기능 범위 수준이고 이번 스텝이 만든 payload 계약과 충돌하지 않아 수정할 내용이 없었다.

### 게이트

```text
npm --prefix backend test -- --runInBand tts-call  → 2 suites / 39 tests 통과
npm --prefix backend run lint                      → 통과
npm --prefix backend run build                     → 통과
npm run gate (저장소 루트)                           → exit 0
  verify:docs        54개 파일, 상대 링크 52개 통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   table 59개, 컬럼 580개 통과
  verify:forbidden   통과
  backend jest       54 suites / 474 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                   → 통과
DB 연결·migration 적용·seed 실행                     → 0건
```

`git status`로 변경 파일이 산출물 목록 안에만 있는지 확인했다. 목록 밖 변경은 없다.

### 지시서와 달라진 점

- 지시서 초안의 기술 기본값 2·5를 재검토 단계에서 먼저 고쳤다. 근거는 위 `재검토로 바뀐 것` 표에 있다.
- `backend/src/jraum/index.ts`는 배럴에서 `./tts`를 내보내지 않았다. 산출물 목록 밖 파일이고 `app.module.ts`가 배럴에서 쓰는 것은 `JraumModule`뿐이라 수정하지 않았다.

### 판단이 필요했던 지점

- **비활성일 때의 단락 순서.** `tts_enabled`가 false면 주문 조회와 `TTS_PROVIDER` 해석을 모두 건너뛴다. 비활성 상태에서 부수효과와 불필요한 질의를 0으로 두는 편이 낫다고 봤다. 다만 `CafeSetting` 값 자체가 계약을 벗어나면 비활성이어도 fail-closed한다. 두 동작 모두 테스트로 고정했다.
- **호출명 길이 초과 처리.** POINT 주문의 호출명은 `CafeAccount.display_name VARCHAR(150)`에서 오므로 100자를 넘을 수 있다. 잘라서 엉뚱한 이름을 부르는 대신 거절하도록 했다. 근거는 `tts-call-policy.ts`의 `enforceCallNameLength` 주석에 남겼다.
- **제어문자 제거 방식.** 삭제가 아니라 공백 치환 뒤 접기로 했다. 삭제하면 `김\n영희`가 `김영희`로 붙어 다른 이름이 된다.
- **길이 계산 단위.** MySQL utf8mb4 `VARCHAR`가 코드 포인트를 세므로 UTF-16 길이 대신 코드 포인트로 센다. 서로게이트 쌍 테스트로 고정했다.
- **`tts_voice`의 JSON null 허용 여부.** 문서 계약이 `STRING`이므로 문자열만 허용하고 null은 설정 오류로 처리했다. 기기 기본 음성을 쓰려면 설정 행을 두지 않거나 `deleted_at`으로 비활성화한다.

### 자체 검토

#### BLOCKER

지시서 초안에서 2건을 찾아 구현 전에 해소했다.

1. 미확정 운영값 `tts_voice`·`tts_rate`를 `확인 필요` 없이 확정하려 했다. 데이터모델 §5.5는 이 3개 키에만 `DEFAULT`를 두지 않았고 P1-03·검증게이트가 seed를 금지한다. 사용자 확인 후 코드 fallback만 정의하고 문서 계약은 그대로 뒀다.
2. `ko-KR`을 voice 기본값으로 썼다. Web Speech API에서 `ko-KR`은 `lang`이고 voice는 기기마다 다른 이름이라, 서버가 고정하면 매칭 실패로 무음이 된다. payload에서 `lang`과 `voice`를 분리하고 `voice` 기본값을 null로 바꿨다.

구현 후 남은 BLOCKER는 없다.

#### FIX

1. payload `provider`의 출처가 없었다. `TTS_PROVIDER`를 읽고 미설정이면 `browser-event`, 미지원 값이면 fail-closed로 고정했다.
2. 원장의 "카페 운영 TTS·조회 기반"에서 조회 기반이 빠진 근거가 없었다. 지시서 `범위` 절과 DEFER 백로그에 기록했다.
3. 진행 원장의 현재 브랜치·P3-13 상태·항목명이 실제와 달랐다. 정정했다.
4. 정규식 리터럴에 제어문자를 직접 넣어 소스가 오염됐다(`grep`이 바이너리로 판정). 코드 포인트 판정으로 바꾸고 제어문자 0개를 확인했다.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| `backend/src/jraum/index.ts`가 `./charges`(P3-12)와 `./tts`를 내보내지 않는다. 현재는 `JraumModule`만 소비해 무해하다 | 배럴을 쓰는 스텝 |
| `tts:call` 실제 발행·room routing·재시도 | P4 publisher |
| 카페 운영 조회 기반 | P4 REST 계약 |
| `tts_voice`·`tts_rate` 운영 기본값 확정과 seed | provider 선정 시 |

### 판정

- 완료
