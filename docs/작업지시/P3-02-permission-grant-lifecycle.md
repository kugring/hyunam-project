# P3-02 · 권한 부여·회수·감사 lifecycle

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-01 완료 (`8a82ad4`) |
| 브랜치 | `codex/p3-02-permission-lifecycle` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

활성 User·현재 직책·보유 권한·scope 실재를 같은 Serializable transaction에서 검증하고 `UserPermissionGrant` MANUAL 부여·회수와 `AuditLog`를 원자적으로 기록한다. ORG_LEADER 자동 동기화는 조직 리더 transaction 단계로 남긴다.

### 입력

- `docs/현암교회-아키텍처결정.md` §4.2 미디어 예외 권한, §13 감사
- `docs/현암교회-데이터모델.md` §2.5~2.6
- `docs/현암교회-정책.md` §9.3, §10.1
- `docs/현암교회-기술스펙.md` §3.3
- P2-07 permission code·scope 계약, P3-01 현재 직책 기반

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/identity/identity.module.ts`
- `backend/src/identity/index.ts`
- `backend/src/identity/permission-grants/permission-grant.errors.ts`
- `backend/src/identity/permission-grants/permission-grant-lifecycle.service.ts`
- `backend/src/identity/permission-grants/permission-grant-lifecycle.service.spec.ts`
- `backend/src/identity/permission-grants/index.ts`
- `docs/작업지시/P3-02-permission-grant-lifecycle.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. MANUAL 부여만 이 service가 소유하고 `grant_source=ORG_LEADER`는 직접 생성·회수하지 않는다.
2. 자기 부여는 금지하고 actor·grantee·직책·scope target이 모두 활성인지 transaction 안에서 확인한다.
3. 권한별 최소 부여 직책은 VIEW·UPLOAD·EDIT_OWN·ORG_MANAGE(scope) 80, EDIT_ANY·PUBLISH·ARCHIVE 90, MEDIA_PERMISSION_GRANT 100이다.
4. GLOBAL scope 또는 `can_delegate=true` 부여는 레벨 100만 가능하다.
5. 레벨 100은 최초 bootstrap 부여가 가능하다. 그 미만은 같은 scope를 포함하는 `MEDIA_PERMISSION_GRANT`와 대상 작업의 `can_delegate=true` grant를 모두 보유해야 한다.
6. scoped 요구는 actor의 GLOBAL grant 또는 exact scope grant로만 충족한다.
7. ORG_MANAGE는 GLOBAL·PRAISE·CHOIR·DEPARTMENT·OTHER scope만 허용한다.
8. 회수는 원 부여자 또는 현재 레벨 100만 가능하고 MANUAL grant의 `deleted_at`·`revoked_by_user_id`만 갱신한다.
9. 부여·회수 AuditLog metadata의 BIGINT는 10진 문자열로 기록한다.

### 작업 내용

- [ ] permission code별 직책 상한·GLOBAL·재위임·자기 부여 정책을 구현한다.
- [ ] scope 형식과 실제 활성 Team·조직·ResourceFile을 검증한다.
- [ ] MANUAL grant 생성과 AuditLog를 한 transaction으로 구현한다.
- [ ] 원 부여자·레벨 100 회수와 AuditLog를 한 transaction으로 구현한다.
- [ ] 활성 unique precheck·P2002·삭제 User·삭제 scope·보유권한 부족·ORG_LEADER 보호 경계를 테스트한다.
- [ ] IdentityModule provider·export를 연결한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- Controller·API DTO 선행
- 직책만으로 레벨 100 미만 bootstrap 부여
- 자기 부여
- 존재하지 않거나 삭제된 scope target에 부여
- ORG_LEADER grant를 MANUAL revoke 경로에서 변경
- 회수 시 row 물리 삭제
- 감사 로그를 transaction 밖에서 기록

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand identity/permission-grants
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller 변경 0건
DB 연결·generate 명령 0건
```

### 확인 필요

없음. 문서가 명시하지 않은 보유 권한 조합은 최소 권한 원칙의 보수적 기본값으로 고정한다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/identity/identity.module.ts`
- `backend/src/identity/index.ts`
- `backend/src/identity/permission-grants/permission-grant.errors.ts`
- `backend/src/identity/permission-grants/permission-grant-lifecycle.service.ts`
- `backend/src/identity/permission-grants/permission-grant-lifecycle.service.spec.ts`
- `backend/src/identity/permission-grants/index.ts`
- `docs/작업지시/P3-02-permission-grant-lifecycle.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand identity/permission-grants
PASS 1 suite · 18 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
문서 43개·상대 링크 46개 검증 통과
backend 35 suites · 267 tests 통과
frontend token·a11y·build 통과

git diff --check
통과
```

### 지시서와 달라진 점

- 없음

### 판단이 필요했던 지점

- 레벨 100 미만 actor의 부여 권한은 대상 작업 grant의 `can_delegate=true`와 같은 범위를 포함하는 `MEDIA_PERMISSION_GRANT`를 모두 요구하는 보수적 기본값으로 고정했다.
- 활성 unique 경쟁은 사전 조회와 Prisma `P2002` 정규화를 함께 사용하고, 회수 경쟁은 `updateMany` count 비교로 차단했다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- 최초 구현에서 P2-07 `PermissionScope` 계약의 실제 필드 `type`·`id` 대신 다른 이름을 사용한 빌드 오류를 발견해 기존 계약에 맞춰 수정했다.

#### DEFER

- `ORG_LEADER` 자동 grant 생성·회수는 P3-03 조직 리더 lifecycle transaction에서 처리한다.
- Controller·HTTP DTO·실제 route Guard 적용은 P4 API 단계에서 처리한다.

### 판정

- 완료
