# P3-18 · Praise 콘티 lifecycle과 worship 모듈 신설

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-17 완료 |
| 브랜치 | `codex/p3-18-worship-setlist` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-04)

### 범위

`worship` 모듈을 신설하고 Praise 콘티(`PraiseSetlist`·`PraiseSetlistItem`)의 서비스 계층을 구현한다.

원장의 P3-18은 "Praise·Choir Setlist·Lineup"이었으나 데이터모델 §3.6~§3.13의 8개 모델이 걸려 diff 500줄 규칙을 크게 넘긴다. 다음처럼 나누고 이후 번호를 밀었다.

| 스텝 | 범위 |
|---|---|
| P3-18 | Praise 콘티 (`PraiseSetlist`·`PraiseSetlistItem`) — 이 스텝 |
| P3-19 | Praise 편성 (`PraiseLineup`·`PraiseLineupAssignment`) |
| P3-20 | Choir 콘티·편성 |
| P3-21 | 연습방·`PracticeItemVersion`·주석 |

`Song`과 `ServiceOccurrence`의 관리 API는 [기술스펙 §9](../현암교회-기술스펙.md)에 행이 없어 이 스텝에서 만들지 않는다. 콘티는 두 모델을 **참조만** 하며 활성 여부만 검증한다. 관리 주체는 `확인 필요`에 올린다.

### 목표

찬양팀 콘티와 콘티 곡의 생성·수정·보관·복원을 `ORG_MANAGE` PRAISE scope 권한으로 처리하고, 활성 콘티 안에서 `sort_order`가 중복되지 않게 한다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/index.ts`
- `backend/src/worship/worship.module.ts`
- `backend/src/worship/setlists/index.ts`
- `backend/src/worship/setlists/worship-setlist.errors.ts`
- `backend/src/worship/setlists/praise-scope.authorization.ts`
- `backend/src/worship/setlists/praise-scope.authorization.spec.ts`
- `backend/src/worship/setlists/praise-setlist.service.ts`
- `backend/src/worship/setlists/praise-setlist.service.spec.ts`
- `backend/src/worship/setlists/praise-setlist-item.service.ts`
- `backend/src/worship/setlists/praise-setlist-item.service.spec.ts`
- `backend/src/app.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-18-praise-setlist.md`

### 기술 기본값

1. 권한은 [기술스펙 §9.2](../현암교회-기술스펙.md)대로 `OrganizationScopeGuard(ORG_MANAGE, PRAISE)`다. 서비스 계층에서는 활성 actor와 `ORG_MANAGE` grant를 GLOBAL 또는 해당 `PRAISE + scope_id` 조합으로 확인한다. [team-organization.service.ts](../../backend/src/church/teams/team-organization.service.ts)의 조회 방식을 따른다.
2. 조회 권한 `PraiseAccessGuard`는 이 스텝에서 만들지 않는다. 라우트 Guard는 P4 산출물이다.
3. 콘티가 참조하는 `Praise`, `Song`, `ServiceOccurrence`, `FileObject`는 모두 활성이어야 한다. `service_occurrence_id`와 `source_score_file_id`는 nullable이며 null이면 검증하지 않는다.
4. 활성 `(praise_setlist_id, sort_order)` 유일은 migration의 `uq_praise_setlist_items_active_sort`가 강제한다. 서비스는 Prisma `P2002`를 도메인 충돌 오류로 옮겨 DB 오류가 그대로 새지 않게 한다.
5. `sort_order`는 INT32 범위 정수다. 활성 유일 제약이 있으므로 중복은 DB가 막는다.
6. 보관된 콘티에는 곡을 추가·수정할 수 없다. 콘티 보관은 곡을 건드리지 않는다. [데이터모델](../현암교회-데이터모델.md)이 연동 삭제를 정하지 않았고 P3-17 갤러리와 같은 판단이다.
7. `service_date`는 P3-15와 같이 Asia/Seoul 날짜를 UTC 자정으로 정규화한다. `church/content`의 `normalizeServiceDate`를 재사용한다.
8. 제목은 1~200자다. `scripture_reference` 1~150자, `theme` 1~200자, `performance_key` 1~20자, `tempo_note` 1~100자, `repeat_note` 1~200자이며 모두 null 허용이다. `leader_note`는 null 또는 1자 이상이다.
9. 보관·복원은 `deleted_at` 조건부 `updateMany` CAS다. 복원 권한도 `ORG_MANAGE` PRAISE scope다. 미디어 콘텐츠와 달리 직책 레벨 100을 요구하지 않는다. [기술스펙 §9.1](../현암교회-기술스펙.md)이 Praise 복원에 같은 scope guard를 쓰기 때문이다.
10. AuditLog는 기록하지 않는다. 앞선 도메인 스텝과 같은 근거다.

### 작업 내용

- [ ] `worship` 모듈과 `ORG_MANAGE` PRAISE scope 권한 helper를 만든다.
- [ ] 콘티 생성·수정·보관·복원을 구현한다.
- [ ] 콘티 곡 추가·수정·보관·복원과 `sort_order` 충돌 처리를 구현한다.
- [ ] GLOBAL·scoped grant, 비활성 참조, sort_order 충돌, 보관 콘티 수정, CAS 충돌을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- `Song`·`ServiceOccurrence` 관리 API 선행
- Praise 편성·Choir·연습방 선행
- Controller·Guard 배선, OpenAPI, 프론트 선행
- 콘티 보관 시 곡 연동 삭제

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

| 항목 | 상태 |
|---|---|
| `Song`·`ServiceOccurrence`의 관리 주체와 권한 | **미응답**. 기술스펙 §9에 API 행이 없다. 이 스텝은 참조·검증만 하므로 막히지 않는다. 두 모델의 CRUD 스텝을 시작하기 전에 답이 필요하다 |

이 스텝 자체를 막는 미응답 항목은 없다.

---

## 구현 보고 (Claude, 2026-08-04)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/index.ts`·`worship.module.ts` | worship 모듈 신설 |
| `backend/src/worship/setlists/worship-setlist.errors.ts` | 입력·권한·미발견·충돌 4개 도메인 오류 |
| `backend/src/worship/setlists/praise-scope.authorization.ts` | `ORG_MANAGE` PRAISE scope 판정, 활성 참조 검증, 입력 정규화, P2002 판별 |
| `backend/src/worship/setlists/praise-scope.authorization.spec.ts` | 공통 모듈 테스트 12개 |
| `backend/src/worship/setlists/praise-setlist.service.ts` | 콘티 생성·수정·보관·복원 |
| `backend/src/worship/setlists/praise-setlist.service.spec.ts` | 콘티 테스트 12개 |
| `backend/src/worship/setlists/praise-setlist-item.service.ts` | 콘티 곡 추가·수정·보관·복원 |
| `backend/src/worship/setlists/praise-setlist-item.service.spec.ts` | 콘티 곡 테스트 17개 |
| `backend/src/worship/setlists/index.ts` | 배럴 |
| `backend/src/app.module.ts` | `WorshipModule` 등록 |
| `docs/현암교회-정책.md` | §9.8 찬양팀 콘티 신설 |
| `docs/현암교회-구현계획.md` | P3-18 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 재분할·확인 필요 |
| `docs/작업지시/P3-18-praise-setlist.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 3 suites / 41 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       66 suites / 651 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **복원에 직책 레벨 100을 요구하지 않았다.** 미디어 콘텐츠(P3-14~P3-17)는 [정책 §9.3](../현암교회-정책.md)에 따라 복원을 레벨 100으로 막지만, 콘티는 [기술스펙 §9.1](../현암교회-기술스펙.md)이 Praise 복원에 `OrganizationScopeGuard(ORG_MANAGE, PRAISE)`를 쓴다. 같은 조직 도메인이므로 콘티 복원도 같은 scope guard로 맞췄다.
- **`sort_order` 유일 위반을 앱에서 선점하지 않았다.** 사전 조회로 중복을 확인하면 조회와 삽입 사이에 경쟁이 남는다. migration의 `uq_praise_setlist_items_active_sort`가 유일한 진실이고 서비스는 `P2002`를 도메인 충돌로 옮긴다. 유일 제약이 아닌 오류는 그대로 올려 DB 장애를 충돌로 오해하지 않게 했고, 두 경우를 각각 테스트로 고정했다.
- **복원도 유일 제약에 걸릴 수 있다.** 곡을 보관한 사이 같은 `sort_order`가 다시 쓰이면 복원이 실패한다. 복원 경로에도 같은 충돌 변환을 걸었다.
- **nullable 참조는 null이면 조회하지 않는다.** `service_occurrence_id`·`source_score_file_id`를 null로 지울 때 불필요한 질의가 나가지 않는 것을 테스트로 고정했다.
- **`Song`·`ServiceOccurrence` 관리 API를 만들지 않았다.** 기술스펙 §9에 행이 없어 관리 주체가 미정이다. 콘티는 참조·검증만 하므로 이 스텝은 막히지 않는다. 원장의 `확인 필요`에 올리고 P3-22를 `확인 대기`로 등록했다.
- **`normalizeServiceDate`를 `church/content`에서 가져왔다.** 같은 DATE 정규화 규칙을 두 번 구현하면 서울 기준이 어긋날 수 있다. worship이 church 모듈의 순수 함수를 import하는 방향 의존이 생겼고, 공통 위치로 옮길지는 DEFER로 올렸다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

1. `praise-scope.authorization.ts` 초안에서 `WorshipSetlistNotFoundError`를 import하지 않고 잘못된 이름으로 던졌다. build 전에 잡아 수정했다.
2. `docs/현암교회-정책.md`의 새 절을 `## 9.8`로 넣어 §9의 하위가 아니라 최상위 절이 됐고 구분선 위치도 어긋났다. `### 9.8`로 고치고 §10 앞 구분선을 원래대로 되돌렸다.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| `normalizeServiceDate`가 `church/content`에 있어 worship이 church를 import한다. 공통 위치 이동 검토 | 공통 정리 스텝 |
| 콘티 목록 조회·`(sort_order, id)` 정렬·페이지네이션 | P4 REST 계약 |
| `PraiseAccessGuard` 등 라우트 Guard | P4 |
| 곡 일괄 재정렬 API | P4 REST 계약 |

### 판정

- 완료
