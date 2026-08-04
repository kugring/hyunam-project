# P3-19 · Praise 편성 lifecycle

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-18 완료 |
| 브랜치 | `codex/p3-19-praise-lineup` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-05)

### 범위

찬양팀 편성(`PraiseLineup`·`PraiseLineupAssignment`)의 서비스 계층을 구현한다. P3-18에서 나눈 두 번째 조각이다.

### 목표

날짜별 편성의 생성·수정·확정·보관·복원과 참여자 배정 추가·수정·보관·복원을 `ORG_MANAGE` PRAISE scope 권한으로 처리하고, 한 편성 안에서 같은 사람이 같은 파트로 중복 배정되지 않게 한다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/lineups/index.ts`
- `backend/src/worship/lineups/praise-lineup.service.ts`
- `backend/src/worship/lineups/praise-lineup.service.spec.ts`
- `backend/src/worship/lineups/praise-lineup-assignment.service.ts`
- `backend/src/worship/lineups/praise-lineup-assignment.service.spec.ts`
- `backend/src/worship/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-19-praise-lineup.md`

### 기술 기본값

1. 권한·참조 검증·입력 정규화는 P3-18의 `worship/setlists/praise-scope.authorization.ts`를 재사용한다. 새 규칙을 만들지 않는다. 이 모듈이 `setlists/` 아래에 있어 `lineups/`가 형제 폴더를 import하는 형태가 되는데, Choir까지 들어오는 P3-20에서 공용 위치가 확정되므로 그때 한 번에 옮긴다. 이 스텝에서는 옮기지 않는다.
2. `status`는 `DRAFT | CONFIRMED`이며 양방향 전이를 허용한다. [기술스펙 §9.2](../현암교회-기술스펙.md)가 `PATCH /worship/praise-lineups/:id`를 "편성 수정·확정" 하나로 두어 `status`를 일반 수정 필드로 다루기 때문이다. 주문처럼 되돌리기를 금지하는 서술은 편성에 없다.
3. `CONFIRMED` 편성도 배정을 바꿀 수 있다. 확정이 잠금이라는 근거가 문서에 없다. 확정 후 잠금 여부는 DEFER로 올린다.
4. 배정 대상은 **활성 User**면 된다. `PraiseMember` 소속은 요구하지 않는다. 스키마 FK가 `User.id`이고 [정책 §10.4](../현암교회-정책.md)가 "날짜별 실제 참여자"라고 해서 객원 참여를 배제하지 않는다.
5. `part`는 1~80자 자유 문자열이다. Choir와 달리 enum이 아니다.
6. 활성 `(praise_lineup_id, user_id, part)` 유일은 migration의 `uq_praise_lineup_assignments_active_user_part`가 강제한다. 서비스는 `P2002`를 도메인 충돌로 옮긴다. P3-18과 같은 규약이다.
7. 편성이 참조하는 `Praise`, `ServiceOccurrence`는 활성이어야 한다. `service_occurrence_id`는 nullable이며 null이면 검증하지 않는다.
8. 보관된 편성에는 배정을 추가·수정할 수 없다. 편성 보관은 배정을 건드리지 않는다. P3-17·P3-18과 같은 판단이다.
9. `service_date`는 Asia/Seoul 날짜를 UTC 자정으로 정규화한다.
10. 보관·복원은 `deleted_at` 조건부 `updateMany` CAS이며 복원도 `ORG_MANAGE` PRAISE scope다.
11. AuditLog는 기록하지 않는다. 앞선 도메인 스텝과 같은 근거다.

### 작업 내용

- [ ] 편성 생성·수정·확정·보관·복원을 구현한다.
- [ ] 배정 추가·수정·보관·복원과 중복 배정 충돌 처리를 구현한다.
- [ ] 상태 전이 양방향, 비활성 참조, 중복 배정, 보관 편성 배정, CAS 충돌을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- `praise-scope.authorization.ts` 이동·리네임
- `Song`·`ServiceOccurrence` 관리 API 선행
- Choir·연습방 선행
- Controller·Guard 배선, OpenAPI, 프론트 선행
- 편성 보관 시 배정 연동 삭제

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

없음. 권한은 P3-18과 같고 상태 전이·배정 대상 기본값은 [기술스펙 §9.2](../현암교회-기술스펙.md)와 [정책 §10.4](../현암교회-정책.md)에서 도출했다.

---

## 구현 보고 (Claude, 2026-08-05)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/lineups/praise-lineup.service.ts` | 편성 생성·수정·확정·보관·복원, 배정 서비스가 쓰는 공통 조회 helper |
| `backend/src/worship/lineups/praise-lineup.service.spec.ts` | 편성 테스트 15개 |
| `backend/src/worship/lineups/praise-lineup-assignment.service.ts` | 배정 추가·수정·보관·복원 |
| `backend/src/worship/lineups/praise-lineup-assignment.service.spec.ts` | 배정 테스트 18개 |
| `backend/src/worship/lineups/index.ts` | 배럴 |
| `backend/src/worship/index.ts`·`worship.module.ts` | 두 서비스 provider·export 등록 |
| `docs/현암교회-정책.md` | §9.9 찬양팀 편성 신설 |
| `docs/현암교회-구현계획.md` | P3-19 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 |
| `docs/작업지시/P3-19-praise-lineup.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 5 suites / 74 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       68 suites / 684 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **상태 전이를 양방향으로 열었다.** [기술스펙 §9.2](../현암교회-기술스펙.md)가 `PATCH /worship/praise-lineups/:id`를 "편성 수정·확정" 하나로 두어 `status`를 일반 수정 필드로 다룬다. 주문에는 "기존 주문의 상태를 과거로 되돌리지 않는다"는 명시 규칙이 있지만 편성에는 없다. 실무에서도 확정 후 참여자가 빠지는 일이 잦아 되돌리기를 막으면 편성을 지우고 다시 만들어야 한다. `CONFIRMED -> DRAFT`를 테스트로 고정했다.
- **확정을 잠금으로 보지 않았다.** 같은 이유로 `CONFIRMED` 편성에도 배정을 추가·수정·보관할 수 있게 했다. 확정 후 잠금이 필요하면 문서를 먼저 고쳐야 하므로 DEFER로 올렸다.
- **배정 대상에 `PraiseMember`를 요구하지 않았다.** 스키마 FK가 `User.id`이고 [정책 §10.4](../현암교회-정책.md)가 "날짜별 실제 참여자"라고만 한다. 소속을 강제하면 객원 반주자·객원 보컬을 배정할 수 없다. 활성 User 검증만 한다.
- **`part`를 자유 문자열로 두었다.** Choir는 `voice_part` enum이지만 Praise의 `part`는 `VARCHAR(80)`이다. 밴드 파트는 교회마다 다르므로 스키마의 선택을 그대로 따랐다.
- **공용 권한 모듈을 옮기지 않았다.** `praise-scope.authorization.ts`가 `setlists/` 아래 있어 `lineups/`가 형제 폴더를 import한다. 지금 옮기면 P3-20에서 Choir용 표면이 드러날 때 또 옮기게 된다. 공용 위치는 P3-20에서 한 번에 확정한다.
- **배정 수정도 유일 제약에 걸린다.** 파트를 이미 존재하는 조합으로 바꾸거나, 보관 사이에 같은 조합이 다시 배정된 뒤 복원하면 `P2002`가 난다. 세 경로 모두 같은 충돌 변환을 걸고 테스트로 고정했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| `CONFIRMED` 편성 잠금 여부. 필요하면 정책 문서를 먼저 고친다 | 운영 정책 결정 시 |
| `praise-scope.authorization.ts`를 worship 공용 위치로 이동 | P3-20 |
| 편성 목록 조회·날짜 필터·배정 일괄 등록 | P4 REST 계약 |
| `PraiseAccessGuard` 등 라우트 Guard | P4 |

### 판정

- 완료
