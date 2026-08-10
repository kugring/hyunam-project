# P2-07 · Permission grant·조직 scope 조회 기반

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P2-06 완료 (`e4701f0`) |
| 브랜치 | `codex/p2-07-permission-grant-foundation` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

문서의 초기 permission code와 `GLOBAL`·개별 scope 포함 관계를 타입으로 고정하고, 활성 User의 활성 `UserPermissionGrant`를 조회하는 공통 service를 구현한다. route metadata·Guard는 다음 스텝으로 남긴다.

### 입력

- `docs/현암교회-아키텍처결정.md` §4 직책과 예외 권한
- `docs/현암교회-데이터모델.md` §2.5 UserPermissionGrant
- `docs/현암교회-계층구조.md` §4 Guard 계층
- 사용자 확정 결정: `ORG_MANAGE` GLOBAL·조직 scope 기반
- `backend/prisma/schema.prisma`의 `PermissionScopeType`·`UserPermissionGrant`

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/identity/auth/auth.module.ts`
- `backend/src/identity/auth/index.ts`
- `backend/src/identity/auth/permission.types.ts`
- `backend/src/identity/auth/permission-grant.service.ts`
- `backend/src/identity/auth/permission-grant.service.spec.ts`
- `docs/작업지시/P2-07-permission-scope-기반.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. permission code는 문서 초기 8개만 typed constant로 허용한다.
2. `GLOBAL` scope는 `scope_id=null`, 그 외 scope는 양의 BigInt ID를 반드시 가진 discriminated union으로 표현한다.
3. GLOBAL grant는 같은 permission의 모든 세부 scope를 포함한다. 세부 scope grant는 같은 type·ID에만 일치하며 GLOBAL 요구를 충족하지 못한다.
4. grant 조회는 `grantee_user_id`, `permission_code`, `deleted_at IS NULL`, 활성 grantee User를 항상 조건으로 둔다.
5. 위임 가능 조회는 위 조건에 `can_delegate=true`를 추가하며, 일반 작업 권한 조회는 `can_delegate` 값과 무관하다.
6. 조직 생성은 `ORG_MANAGE + GLOBAL`, 조직 관리는 `ORG_MANAGE + 해당 PRAISE|CHOIR|DEPARTMENT|OTHER ID` convenience method로 제공한다.
7. 권한 없음은 boolean 조회와 fail-closed Forbidden method를 모두 제공한다. DB 오류는 숨기지 않는다.

### 작업 내용

- [x] permission code·scope discriminated union과 생성 helper를 작성한다.
- [x] GLOBAL 포함·세부 scope exact-match Prisma query를 구현한다.
- [x] 일반 grant·delegable grant·조직 생성·조직 관리 convenience method를 구현한다.
- [x] 삭제 grant·삭제 User·scope 불일치·권한 없음·DB 오류 경계를 테스트한다.
- [x] AuthModule provider·export를 연결한다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- route metadata·Controller·PermissionGrantGuard·OrganizationScopeGuard 선행
- 직책 level을 실제 scope grant 대신 사용
- 리더 flag를 권한으로 간주
- 삭제 grant·삭제 User 승인
- GLOBAL 요구를 세부 scope grant로 승인

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand identity/auth/permission-grant.service.spec.ts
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
- `backend/src/identity/auth/permission.types.ts`
- `backend/src/identity/auth/permission-grant.service.ts`
- `backend/src/identity/auth/permission-grant.service.spec.ts`
- `docs/작업지시/P2-07-permission-scope-기반.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p2-07-permission-grant-foundation`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand identity/auth/permission-grant.service.spec.ts
통과: 1 suite, 13 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 37개·상대 링크 46개
- backend 전체 20 suites·150 tests, schema·migration·금지 식별자·lint·build 통과
- frontend tokens·a11y·build 통과

git diff --check
통과
```

schema·migration·seed·Controller 변경과 DB 연결·외부 호출·generate 명령은 없었다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- GLOBAL 요구 query와 세부 scope 요구 query를 별도로 구성해 포함 관계의 방향을 명시했다.
- 일반 grant 조회는 `can_delegate`와 무관하게 하고, 재위임 판단만 `can_delegate=true`를 추가하도록 API를 분리했다.
- 조직 생성과 조직 관리는 모두 직책 level이 아니라 실제 활성 `ORG_MANAGE` grant를 확인하게 했다.
- 활성 grant만이 아니라 grantee User의 `deleted_at=null`도 관계 필터로 재확인했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- typed scope helper를 우회한 runtime 객체도 GLOBAL-null·세부 scope 양수 ID 불변식을 service 내부에서 다시 검증하게 보완했다.
- 세부 scope grant가 GLOBAL 요구를 충족하지 못하고, GLOBAL grant만 세부 요구를 포함하도록 query 분기를 테스트로 고정했다.
- DB 오류를 권한 없음으로 바꾸지 않고 상위 공통 오류 계층에 전달하게 했다.

#### DEFER

- route permission metadata와 `PermissionGrantGuard`·`OrganizationScopeGuard`는 P2-08에서 이 service를 사용해 구현한다.
- 권한 부여·회수의 직책 상한·자기 부여 금지·감사 로그·MANUAL/ORG_LEADER 동기화는 P3 identity 도메인 transaction에서 구현한다.
- 짧은 TTL permission cache는 실제 부하 측정 전에는 도입하지 않는다.

### 판정

- 완료