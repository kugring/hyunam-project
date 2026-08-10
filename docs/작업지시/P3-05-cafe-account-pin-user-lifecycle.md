# P3-05 · CafeAccount·PIN·User 연동 lifecycle

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-04 완료 (`5b0be43`) |
| 브랜치 | `codex/p3-05-cafe-account-pin` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

6자리 PIN의 HMAC lookup·Argon2id hash 기반과 USER/TEAM CafeAccount 생성·PIN 변경·재발급·소프트 삭제·복원을 구현하고, User 삭제·복원 시 개인 CafeAccount·세션·Outbox·AuditLog를 같은 transaction에서 연동한다.

### 입력

- `docs/현암교회-아키텍처결정.md` §2, §3.3~3.4, §6, §13
- `docs/현암교회-데이터모델.md` §4.1
- `docs/현암교회-정책.md` §2
- `docs/현암교회-기술스펙.md` §3.2, §4, §15
- 사용자 확정: PIN 6자리, 개인 초기 PIN=출생연도 뒤 2자리+전화번호 뒤 4자리
- node-argon2 공식 README: Argon2id 기본값과 hash/verify API

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/app.module.ts`
- `backend/src/identity/identity.module.ts`
- `backend/src/identity/users/index.ts`
- `backend/src/identity/users/user-account-lifecycle.errors.ts`
- `backend/src/identity/users/user-account-lifecycle.service.ts`
- `backend/src/identity/users/user-account-lifecycle.service.spec.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/index.ts`
- `backend/src/jraum/accounts/index.ts`
- `backend/src/jraum/accounts/pin-credential.service.ts`
- `backend/src/jraum/accounts/pin-credential.service.spec.ts`
- `backend/src/jraum/accounts/cafe-account.errors.ts`
- `backend/src/jraum/accounts/cafe-account-lifecycle.service.ts`
- `backend/src/jraum/accounts/cafe-account-lifecycle.service.spec.ts`
- `docs/작업지시/P3-05-cafe-account-pin-user-lifecycle.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. PIN 형식은 `^[0-9]{6}$`만 허용한다. lookup은 `PIN_LOOKUP_SECRET`을 키로 한 HMAC-SHA-256 64자 hex다.
2. hash는 node-argon2의 Argon2id와 해당 설치 버전의 보안 기본 비용을 사용한다. 평문 PIN은 DB·AuditLog·Outbox에 넣지 않는다.
3. 개인 초기 PIN은 2자리 출생연도 suffix와 저장 전화번호의 숫자 뒤 4자리다. 입력 suffix는 저장하지 않는다.
4. 초기 후보가 활성 lookup과 충돌하면 CSPRNG 6자리 후보를 최대 100회 검사한다. TEAM 초기 PIN과 재발급 PIN은 처음부터 CSPRNG다.
5. USER/TEAM 소유자는 정확히 하나이며 활성 계정 또는 삭제 이력이 있으면 신규 생성 대신 명시적 conflict/restore 경로를 사용한다.
6. 생성·재발급 PIN은 `pin_change_required=true`, 정상 PIN 변경은 false다. PIN 변경도 활성 전역 lookup 충돌을 거부한다.
7. CafeAccount 삭제·복원은 소유자 활성·PIN lookup·소유자 활성 유일성을 검사하고 AuditLog·Outbox를 같은 transaction에 기록한다.
8. User 삭제는 User·모든 활성 UserSession·당시 활성 개인 USER CafeAccount를 같은 시각에 삭제한다. TEAM 계정·Wallet·주문·원장은 변경하지 않는다.
9. User 복원은 User 삭제 시각과 `deleted_at`이 같은 개인 계정만 자동 복원한다. 과거에 별도로 중지된 개인 계정과 세션은 복원하지 않는다.
10. User 삭제·복원 actor는 transaction 시점의 활성 직책 레벨 100 이상이어야 한다.
11. P2002와 복원 고유성·CAS 경쟁은 conflict로 정규화한다.
12. PIN 인증 세션·실패 횟수·Redis rate limit은 다음 P3-06에서 이 credential/account 계약 위에 구현한다.

### 작업 내용

- [ ] PIN validate·lookup·hash·verify·초기 조합·CSPRNG 생성을 구현한다.
- [ ] USER/TEAM CafeAccount 생성과 충돌 fallback을 구현한다.
- [ ] PIN 변경·재발급과 `pin_change_required` 전이를 구현한다.
- [ ] CafeAccount 독립 삭제·복원과 AuditLog·Outbox를 구현한다.
- [ ] User 삭제·복원과 개인 CafeAccount·세션·AuditLog·Outbox 연동을 구현한다.
- [ ] 삭제 시각이 다른 개인 계정·TEAM 계정·Wallet·주문·원장 비변경을 테스트한다.
- [ ] JraumModule·IdentityModule·AppModule provider를 연결한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- PIN 평문 저장·로그·AuditLog·Outbox 기록
- User에 PIN·point·keeper 필드 추가
- TEAM 계정 또는 Wallet·주문·원장 연동 삭제
- User 복원 시 과거 session 복원
- PIN 인증·rate limit·Controller 선행

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand "(jraum/accounts|user-account-lifecycle)"
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller 변경 0건
DB 연결·generate 명령 0건
```

### 확인 필요

없음. 최초 카페지기 bootstrap 권한 경로는 P4 관리 API·Guard 지시서에서 별도로 다룬다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/app.module.ts`
- `backend/src/identity/identity.module.ts`
- `backend/src/identity/users/index.ts`
- `backend/src/identity/users/user-account-lifecycle.errors.ts`
- `backend/src/identity/users/user-account-lifecycle.service.ts`
- `backend/src/identity/users/user-account-lifecycle.service.spec.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/index.ts`
- `backend/src/jraum/accounts/index.ts`
- `backend/src/jraum/accounts/pin-credential.service.ts`
- `backend/src/jraum/accounts/pin-credential.service.spec.ts`
- `backend/src/jraum/accounts/cafe-account.errors.ts`
- `backend/src/jraum/accounts/cafe-account-lifecycle.service.ts`
- `backend/src/jraum/accounts/cafe-account-lifecycle.service.spec.ts`
- `docs/작업지시/P3-05-cafe-account-pin-user-lifecycle.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand jraum/accounts user-account-lifecycle
PASS 3 suites · 24 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
문서 46개·상대 링크 46개 검증 통과
backend 40 suites · 322 tests 통과
frontend token·a11y·build 통과

git diff --check
통과
```

### 지시서와 달라진 점

- 완료 조건의 정규식 command는 Windows shell에서 `|`를 파이프로 해석하므로 동일 대상 두 경로 인수를 전달하는 Jest command로 실행했다.

### 판단이 필요했던 지점

- node-argon2 공식 README가 Argon2id 기본값과 설치 버전의 보안 기본 비용 사용을 권장하므로 type만 명시하고 비용은 library 기본값을 유지했다.
- User 자동 복원은 User와 `deleted_at`이 정확히 같은 개인 계정만 대상으로 삼아 먼저 독립 중지된 계정이 의도치 않게 살아나지 않게 했다.
- 초기 개인 PIN이 충돌하면 두 번째 후보부터 CSPRNG를 사용하고, Team 초기·재발급은 첫 후보부터 CSPRNG를 사용했다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- 전화번호 부족 오류를 런타임 property 재정의 대신 `PhoneRequiredForInitialPinError` 명시 subtype으로 정리했다.
- Team PIN도 첫 후보 이후 충돌 fallback 여부가 결과에 반영되도록 attempt 기준으로 정정했다.

#### DEFER

- PIN 인증 세션, 계정 5회/5분 잠금, 키오스크 client 20회/5분 제한은 P3-06에서 구현한다.
- 최초 카페지기 bootstrap과 HTTP Guard·DTO는 P4 관리 API 단계에서 확정한다.

### 판정

- 완료
