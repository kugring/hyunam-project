# P3-04 · 조직별 구성원·리더 권한 동기화

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-03 완료 (`fdc2efe`) |
| 브랜치 | `codex/p3-04-membership-leader-sync` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

PraiseMember·ChoirMember·DepartmentMember·OtherMember의 추가·제외·복귀를 각 테이블에 보존하고, `is_leader` 변경과 해당 조직 scope의 `ORG_MANAGE + ORG_LEADER` grant 부여·회수·AuditLog를 같은 Serializable transaction에서 동기화한다.

### 입력

- `docs/현암교회-아키텍처결정.md` §4.2, §5
- `docs/현암교회-데이터모델.md` §2.5~2.6, §3.3, §3.11, §3.14~3.15
- `docs/현암교회-정책.md` §10.1~10.6
- `docs/현암교회-기술스펙.md` §9
- P3-02 권한·감사 lifecycle, P3-03 Team·조직 lifecycle

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/church/church.module.ts`
- `backend/src/church/teams/index.ts`
- `backend/src/church/teams/organization-membership.errors.ts`
- `backend/src/church/teams/organization-membership.service.ts`
- `backend/src/church/teams/organization-membership.service.spec.ts`
- `docs/작업지시/P3-04-organization-membership-leader-sync.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. 공통 TeamMember를 만들지 않고 네 실제 구성원 delegate를 명시적으로 분기한다. 공통 service는 cross-table lifecycle·권한 원자성만 조정한다.
2. 모든 변경은 활성 조직·Team·actor·대상 User와 actor의 해당 exact/GLOBAL `ORG_MANAGE`를 transaction 안에서 확인한다.
3. 같은 조직·User의 활성 구성원은 하나다. 삭제 이력이 있으면 새 행을 만들지 않고 restore 경로를 요구한다.
4. 제외는 구성원 행 `deleted_at`, 복귀는 같은 행의 `deleted_at=null` CAS로 처리한다. 역할·파트·리더 표시는 보존한다.
5. `is_leader=true`가 되면 해당 조직 exact scope의 `ORG_MANAGE`, `grant_source=ORG_LEADER`, `can_delegate=false` grant를 하나 보장한다.
6. `is_leader=false` 또는 리더 구성원 제외 시 활성 ORG_LEADER grant만 soft-delete하고 MANUAL grant는 보존한다.
7. ORG_LEADER 부여·회수는 P3-02와 같은 AuditLog action·BIGINT 문자열 metadata를 사용한다.
8. DB CHECK의 부여자·수신자 불일치와 atomic 동기화를 지키기 위해 actor가 자기 자신을 새 리더로 지정하거나 리더 상태로 자기 복귀시키는 경로는 거부한다. 다른 조직 관리자가 지정해야 한다.
9. 복수 리더를 금지하는 문서·제약이 없으므로 임의의 단일 리더 제한은 추가하지 않는다.
10. P2002는 conflict로 정규화하고 MANUAL grant·다른 scope grant는 변경하지 않는다.

### 작업 내용

- [ ] 네 구성원 유형의 discriminated add input과 공통 identity 계약을 구현한다.
- [ ] 활성 조직·User·ORG_MANAGE 재검증과 구성원 신규 추가를 한 transaction으로 구현한다.
- [ ] 구성원 제외·복귀 CAS와 삭제 이력 재사용을 구현한다.
- [ ] 리더 지정·해제와 ORG_LEADER grant·AuditLog 원자 동기화를 구현한다.
- [ ] Praise part, Choir voice/지휘/반주, Department·Other role 필드 경계를 검증한다.
- [ ] 자기 리더 지정·중복 구성원·복귀 충돌·ORG_LEADER 경쟁·MANUAL 보존을 테스트한다.
- [ ] ChurchModule provider·export를 연결한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- 공통 TeamMember 생성
- 리더 필드만 바꾸고 grant를 transaction 밖에서 동기화
- MANUAL grant 회수
- 구성원 물리 삭제
- Controller·API DTO 선행

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand organization-membership
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller 변경 0건
DB 연결·generate 명령 0건
```

### 확인 필요

없음. 자기 리더 지정은 현재 DB CHECK와 원자 권한 동기화 계약으로 결정할 수 있는 기술 경계다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/church/church.module.ts`
- `backend/src/church/teams/index.ts`
- `backend/src/church/teams/organization-membership.errors.ts`
- `backend/src/church/teams/organization-membership.service.ts`
- `backend/src/church/teams/organization-membership.service.spec.ts`
- `docs/작업지시/P3-04-organization-membership-leader-sync.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand organization-membership
PASS 1 suite · 14 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
문서 45개·상대 링크 46개 검증 통과
backend 37 suites · 298 tests 통과
frontend token·a11y·build 통과

git diff --check
통과
```

### 지시서와 달라진 점

- 없음

### 판단이 필요했던 지점

- 삭제 구성원 이력이 있으면 새 행을 만들 수 있어도 만들지 않고 같은 행의 restore를 요구해 구성원 identity와 역할·리더 표시를 보존했다.
- 구성원 추가·복귀가 비리더여도 stale ORG_LEADER grant가 있으면 같은 transaction에서 회수하도록 동기화 함수를 멱등적으로 적용했다.
- grant 부여자와 수신자가 달라야 하는 DB CHECK 때문에 자기 리더 지정·리더 상태 자기 복귀를 거부하고 다른 조직 관리자가 수행하게 했다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- 없음

#### DEFER

- 구성원 목록·리더 변경 HTTP route의 최종 표현은 P4 API 계약 단계에서 기술스펙 경로와 함께 확정한다.
- 조직 삭제·복원에 따른 하위 구성원 표시와 ORG_LEADER 재대사 운영 검사는 P8 회복성 단계에서 다룬다.

### 판정

- 완료
