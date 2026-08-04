# P3-22 · Choir 편성 lifecycle

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-21 완료 |
| 브랜치 | `codex/p3-22-choir-lineup` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-05)

### 범위

성가대 편성(`ChoirLineup`·`ChoirLineupAssignment`)의 서비스 계층을 구현한다. Worship 도메인의 마지막 콘티·편성 조각이다.

### Praise 편성과의 차이

| 항목 | Praise | Choir |
|---|---|---|
| 파트 | `part VARCHAR(80)` 자유 문자열 | `voice_part ChoirVoicePart` enum 7종 |
| 활성 유일 | `(편성, 사람, 파트)` 유일 | **없음** |
| 상태 | `LineupStatus` | 같음 |

`ChoirVoicePart`는 `SOPRANO | ALTO | TENOR | BASS | CONDUCTOR | ACCOMPANIST | OTHER`다.

### 목표

날짜별 성가대 편성의 생성·수정·확정·보관·복원과 성부 배정 추가·수정·보관·복원을 `ORG_MANAGE` CHOIR scope 권한으로 처리한다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/lineups/choir-lineup.service.ts`
- `backend/src/worship/lineups/choir-lineup.service.spec.ts`
- `backend/src/worship/lineups/choir-lineup-assignment.service.ts`
- `backend/src/worship/lineups/choir-lineup-assignment.service.spec.ts`
- `backend/src/worship/lineups/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-22-choir-lineup.md`

### 기술 기본값

1. 권한은 `requireOrganizationManageGrant(transaction, actorUserId, PermissionScopeType.CHOIR, choirId)`다.
2. `status`는 `DRAFT | CONFIRMED`이며 양방향 전이를 허용하고 확정은 잠금이 아니다. [정책 §9.9](../현암교회-정책.md)의 찬양팀 편성과 같은 판단이다. 두 편성이 다르게 동작할 근거가 문서에 없다.
3. `voice_part`는 `ChoirVoicePart` enum 값만 받는다. enum 밖 값은 거절한다.
4. 배정 대상은 활성 User면 된다. `ChoirMember` 소속을 요구하지 않는다. 찬양팀 편성과 같은 근거다.
5. `sort_order`가 없고 활성 유일 제약도 없어 같은 사람을 같은 성부로 두 번 배정할 수 있다. [데이터모델 §3.13](../현암교회-데이터모델.md)에 유일 서술이 없어 앱에서 막지 않는다. 원장 `확인 필요`에 이미 올려 두었다.
6. 참조하는 `Choir`, `ServiceOccurrence`는 활성이어야 한다. `service_occurrence_id`는 nullable이다.
7. 보관된 편성에는 배정을 추가·수정할 수 없다. 편성 보관은 배정을 건드리지 않는다.
8. `service_date`는 Asia/Seoul 날짜를 UTC 자정으로 정규화한다.
9. 보관·복원은 `deleted_at` 조건부 `updateMany` CAS이며 복원도 `ORG_MANAGE` CHOIR scope다.
10. AuditLog는 기록하지 않는다.

### 작업 내용

- [ ] 성가대 편성 생성·수정·확정·보관·복원을 구현한다.
- [ ] 성부 배정 추가·수정·보관·복원을 구현한다.
- [ ] CHOIR scope 권한, enum 검증, 상태 양방향 전이, 중복 배정 허용, CAS 충돌을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- 문서에 없는 `(편성, 사람, 성부)` 유일 제약 추가
- 연습방 선행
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

없음. 원장의 Choir 유일 제약 항목은 이 스텝을 막지 않는다.

---

## 구현 보고 (Claude, 2026-08-05)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/lineups/choir-lineup.service.ts` | 성가대 편성 생성·수정·확정·보관·복원, 배정 서비스가 쓰는 공통 조회 helper |
| `backend/src/worship/lineups/choir-lineup.service.spec.ts` | 편성 테스트 11개 |
| `backend/src/worship/lineups/choir-lineup-assignment.service.ts` | 성부 배정 추가·수정·보관·복원 |
| `backend/src/worship/lineups/choir-lineup-assignment.service.spec.ts` | 배정 테스트 16개 |
| `backend/src/worship/lineups/index.ts` | 배럴 |
| `backend/src/worship/worship.module.ts` | provider·export 등록 |
| `docs/현암교회-정책.md` | §9.11 성가대 편성 신설 |
| `docs/현암교회-구현계획.md` | P3-22 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장·Worship 묶음 완료 기록 |
| `docs/작업지시/P3-22-choir-lineup.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 9 suites / 132 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       72 suites / 742 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **상태 규칙을 찬양팀 편성과 같게 두었다.** 두 편성이 다르게 동작할 근거가 문서에 없다. 같은 `LineupStatus` enum을 쓰고 [기술스펙 §9.3](../현암교회-기술스펙.md)이 "Praise와 대칭인 API"라고 하므로 양방향 전이와 확정 비잠금을 그대로 적용했다.
- **`voice_part`를 enum으로 엄격 검증했다.** Prisma가 타입 수준에서 막지만 런타임에 문자열이 들어올 수 있어 `Object.values` 집합으로 확인한다. 찬양팀의 `part`는 자유 문자열이라 길이만 검사했던 것과 다르다.
- **중복 배정을 막지 않았다.** [데이터모델 §3.13](../현암교회-데이터모델.md)에 활성 유일 서술이 없고 migration에도 인덱스가 없다. 지금 구현에서는 같은 사람을 소프라노로 두 번 배정할 수 있다. 이것이 의도인지 누락인지는 원장 `확인 필요`에 올려 두었고, 중복이 통과하고 사전 조회조차 하지 않는 것을 테스트로 고정해 나중에 제약을 넣을 때 이 테스트가 먼저 실패하도록 했다.
- **복원 경로에 충돌 변환을 넣지 않았다.** 유일 제약이 없어 `P2002`가 날 수 없다. 없는 오류를 잡는 코드를 두지 않았다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| Choir 곡목·배정 활성 유일 제약 도입 여부. 원장 `확인 필요`에 등록됨 | 사용자 응답 후 별도 스텝 |
| 성가대 편성 목록 조회·날짜 필터·성부별 집계 | P4 REST 계약 |
| `ChoirAccessGuard` 등 라우트 Guard | P4 |

### 판정

- 완료
