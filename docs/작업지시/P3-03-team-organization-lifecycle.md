# P3-03 · Team·특화 조직 단일 유형 lifecycle

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-02 완료 (`f65999d`) |
| 브랜치 | `codex/p3-03-organization-lifecycle` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

공통 `Team`과 Praise·Choir·Department·Other 중 정확히 하나인 특화 조직을 같은 Serializable transaction에서 생성·수정·소프트 삭제·복원하고, 활성 Team의 단일 유형 불변식을 점검하는 공통 조정 서비스를 구축한다.

### 입력

- `docs/현암교회-아키텍처결정.md` §2, §4.2, §5
- `docs/현암교회-데이터모델.md` §3.1~3.3, §3.10~3.15
- `docs/현암교회-정책.md` §10.1~10.3
- `docs/현암교회-기술스펙.md` §9, §14 4번, §15
- P2-07 `ORG_MANAGE` scope 계약, P3-02 권한 lifecycle

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/app.module.ts`
- `backend/src/church/church.module.ts`
- `backend/src/church/index.ts`
- `backend/src/church/teams/index.ts`
- `backend/src/church/teams/team-organization.errors.ts`
- `backend/src/church/teams/team-organization.service.ts`
- `backend/src/church/teams/team-organization.service.spec.ts`
- `docs/작업지시/P3-03-team-organization-lifecycle.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. `church/teams`는 Team과 네 특화 테이블을 가로지르는 불변식 조정 경계만 소유한다. Praise·Choir의 콘티·편성, 조직별 구성원 필드는 각 후속 도메인이 소유한다.
2. 생성은 활성 actor와 `ORG_MANAGE + GLOBAL`, 나머지 변경은 `ORG_MANAGE + GLOBAL` 또는 해당 조직 exact scope를 transaction 안에서 다시 확인한다.
3. Team과 특화 행 생성·삭제·복원은 항상 `Serializable` 한 transaction에서 처리한다.
4. 유형 변경 API는 두지 않는다. 변경은 기존 Team 삭제 후 새 Team 생성으로만 수행한다.
5. 조직 삭제는 Team과 특화 행의 `deleted_at`만 함께 설정한다. 구성원·하위 업무 데이터는 보존하고 삭제 부모를 통한 일반 조회에서 숨긴다.
6. 복원은 요청한 삭제 특화 행과 같은 삭제 Team만 되살린다. 같은 Team에 다른 활성 특화 행이 하나라도 있으면 전체를 실패시킨다.
7. 활성 Team 무결성 점검은 네 특화 테이블의 활성 행 수가 정확히 1이고 그 유형이 `team_type`과 일치해야 통과한다.
8. 이름·설명·연락처는 trim하고 빈 선택값은 null로 정규화한다. 이름은 1~150자, 연락처는 최대 200자, Department sort order는 signed 32-bit 정수로 제한한다.
9. 활성 unique 경쟁의 Prisma `P2002`는 명시적 conflict로 정규화하고 그 밖의 DB 오류는 숨기지 않는다.

### 작업 내용

- [ ] 네 조직 유형의 discriminated input과 공통 결과 계약을 구현한다.
- [ ] Team+특화 행 생성과 GLOBAL 조직 관리 권한 재검증을 한 transaction으로 구현한다.
- [ ] 특화 조직 수정과 exact/GLOBAL 권한 재검증을 구현한다.
- [ ] Team+특화 행 소프트 삭제·복원과 CAS·활성 충돌 경계를 구현한다.
- [ ] 활성 Team 단일 유형 무결성 검사를 구현한다.
- [ ] 잘못된 유형·삭제 actor·권한 없음·P2002·복원 충돌·불변식 위반을 테스트한다.
- [ ] ChurchModule을 AppModule에 연결한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- 공통 TeamMember 생성
- Team 유형 in-place 변경
- 물리 삭제·cascade delete
- 구성원·리더 grant lifecycle 선행
- Controller·API DTO 선행

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand church/teams
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller 변경 0건
DB 연결·generate 명령 0건
```

### 확인 필요

없음. 구성원·리더 동기화는 P3-04에서 이 서비스의 확정된 Team·scope 계약 위에 구현한다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/src/app.module.ts`
- `backend/src/church/church.module.ts`
- `backend/src/church/index.ts`
- `backend/src/church/teams/index.ts`
- `backend/src/church/teams/team-organization.errors.ts`
- `backend/src/church/teams/team-organization.service.ts`
- `backend/src/church/teams/team-organization.service.spec.ts`
- `docs/작업지시/P3-03-team-organization-lifecycle.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand church/teams
PASS 1 suite · 17 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
문서 44개·상대 링크 46개 검증 통과
backend 36 suites · 284 tests 통과
frontend token·a11y·build 통과

git diff --check
통과
```

### 지시서와 달라진 점

- 없음

### 판단이 필요했던 지점

- Team이 삭제될 때 구성원·하위 업무 행은 보존하고 Team·특화 행만 같은 시각에 소프트 삭제한다. 최우선 문서의 “삭제 부모를 통한 일반 관계 조회에서 자식 숨김” 원칙을 적용했다.
- 생성·수정·삭제·복원 서비스에서 API Guard와 별개로 현재 활성 actor와 ORG_MANAGE scope grant를 transaction 안에서 다시 확인해 권한 변경 경쟁을 차단했다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- 없음

#### DEFER

- 구성원 추가·제외·복귀와 리더 ORG_LEADER grant 동기화는 P3-04에서 처리한다.
- 주기적 전체 Team 무결성 실행기는 P8 운영 단계로 남기고, 이번 단계에서는 재사용 가능한 단건 검사 계약을 제공한다.
- Controller·HTTP DTO·route Guard 적용은 P4 API 단계에서 처리한다.

### 판정

- 완료
