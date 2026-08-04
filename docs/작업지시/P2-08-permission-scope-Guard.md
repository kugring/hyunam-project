# P2-08 · Permission·조직 scope route metadata와 Guard

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P2-07 완료 (`d6e352d`) |
| 브랜치 | `codex/p2-08-permission-scope-guards` |
| 상태 | 자체 검토 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

P2-07 권한 조회 service를 route metadata에 연결하는 `PermissionGrantGuard`와 `OrganizationScopeGuard`를 구현한다. 실제 Controller 연결은 API 스텝으로 남긴다.

### 입력

- `docs/현암교회-아키텍처결정.md` §4.2 미디어 예외 권한
- `docs/현암교회-계층구조.md` §4 Guard 계층
- `docs/현암교회-기술스펙.md` §12 Guard 요약
- P2-06 `AuthPrincipal`, P2-07 `PermissionGrantService`

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/identity/auth/auth.module.ts`
- `backend/src/identity/auth/index.ts`
- `backend/src/identity/auth/permission.metadata.ts`
- `backend/src/identity/auth/permission-grant.guard.ts`
- `backend/src/identity/auth/organization-scope.guard.ts`
- `backend/src/identity/auth/permission-guards.spec.ts`
- `docs/작업지시/P2-08-permission-scope-Guard.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. generic permission metadata는 GLOBAL 또는 route param 기반 세부 scope를 명시한다.
2. 조직 metadata는 `ORG_MANAGE` GLOBAL 생성 권한 또는 PRAISE·CHOIR·DEPARTMENT·OTHER route param을 명시한다.
3. route ID는 선행 DTO와 무관하게 Guard에서 양의 10진 BigInt로 다시 검증한다.
4. metadata 또는 principal이 없으면 fail-closed한다. 권한 없음은 Forbidden, route ID 오류는 BadRequest, DB 오류는 그대로 전달한다.
5. Guard는 JWT role·직책 level·리더 flag를 추론하지 않고 P2-07 활성 grant 조회만 사용한다.
6. Controller·`@UseGuards` 연결과 live `verify:guards`는 P4 API 구현 시 적용한다.

### 작업 내용

- [x] GLOBAL·route scope permission metadata decorator를 구현한다.
- [x] `PermissionGrantGuard`에서 principal·route scope·활성 grant를 연결한다.
- [x] 조직 생성·조직 관리 metadata와 `OrganizationScopeGuard`를 구현한다.
- [x] metadata 누락·잘못된 ID·권한 없음·DB 오류 경계를 테스트한다.
- [x] AuthModule provider·export를 연결한다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- Controller·route 구현 선행
- 직책 level·리더 flag를 scope grant 대신 사용
- route param을 Number로 변환
- metadata 누락 시 승인

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand identity/auth/permission-guards.spec.ts
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller 변경 0건
DB 연결·외부 호출·generate 명령 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/identity/auth/auth.module.ts`
- `backend/src/identity/auth/index.ts`
- `backend/src/identity/auth/permission.metadata.ts`
- `backend/src/identity/auth/permission-grant.guard.ts`
- `backend/src/identity/auth/organization-scope.guard.ts`
- `backend/src/identity/auth/permission-guards.spec.ts`
- `docs/작업지시/P2-08-permission-scope-Guard.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p2-08-permission-scope-guards`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand identity/auth/permission-guards.spec.ts
통과: 1 suite, 13 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 38개·상대 링크 46개
- backend 전체 21 suites·163 tests, schema·migration·금지 식별자·lint·build 통과
- frontend tokens·a11y·build 통과

git diff --check
통과
```

schema·migration·seed·Controller 변경과 DB 연결·외부 호출·generate 명령은 없었다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- metadata가 없는 Guard 사용은 구성 오류이므로 일반 승인하지 않고 명시적 오류로 fail-closed했다.
- route ID는 양의 10진수뿐 아니라 MySQL signed BIGINT 최댓값 이하인지 DB 조회 전에 검증한다.
- 조직 생성은 `ORG_MANAGE` GLOBAL만, 조직 관리는 GLOBAL 또는 해당 조직 exact scope만 승인하는 P2-07 계약을 그대로 사용했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 외부 route param을 `Number`로 변환하지 않고 `BigInt`로 유지하며 signed BIGINT 초과값도 BadRequest 처리했다.
- 권한 없음은 Forbidden, 잘못된 ID는 BadRequest, DB 오류는 원본 오류 전파로 경계를 테스트했다.
- generic permission과 조직 전용 metadata가 누락되면 모두 fail-closed하도록 검증했다.

#### DEFER

- 실제 Controller `@UseGuards`·scope metadata 연결과 live `verify:guards` 대조는 P4 API 구현에서 수행한다.
- 권한 부여·회수 transaction과 감사 로그는 P3 identity 도메인에서 구현한다.

### 판정

- 완료
