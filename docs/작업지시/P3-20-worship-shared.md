# P3-20 · worship 공용 모듈 정리

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-19 완료 |
| 브랜치 | `codex/p3-20-choir-setlist` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-05)

### 범위

동작 변경 없는 구조 정리다. P3-18·P3-19가 남긴 두 부채를 Choir가 들어오기 전에 갚는다.

1. 공용 권한·검증 모듈이 `worship/setlists/praise-scope.authorization.ts`에 있어 `lineups/`가 형제 폴더를 import한다. 콘티에 의존하지 않는 코드가 콘티 폴더에 있다.
2. 오류 클래스 이름이 `WorshipSetlist*`인데 이미 편성에서 쓰고 있고 Choir까지 쓰게 된다. 이름이 실제 범위와 맞지 않는다.

원래 P3-20은 "Choir 콘티·편성"이었으나 [데이터모델 §3.12~§3.13](../현암교회-데이터모델.md)의 4개 모델에 이 정리까지 얹으면 diff 500줄을 크게 넘는다. 다음처럼 나누고 이후 번호를 밀었다.

| 스텝 | 범위 |
|---|---|
| P3-20 | worship 공용 모듈 정리 — 이 스텝 |
| P3-21 | Choir 콘티 (`ChoirSetlist`·`ChoirSetlistPiece`) |
| P3-22 | Choir 편성 (`ChoirLineup`·`ChoirLineupAssignment`) |
| P3-23 | 연습방·`PracticeItemVersion`·주석 |
| P3-24 | `Song`·`ServiceOccurrence` 관리 (확인 대기) |

### 목표

`worship/shared/`를 만들어 권한·참조 검증·입력 정규화를 옮기고, 오류 클래스를 `Worship*`로 바꾸고, 조직 관리 권한 판정을 `PRAISE | CHOIR` scope 모두에 쓸 수 있게 일반화한다. 기존 동작과 테스트 결과는 그대로여야 한다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/shared/index.ts`
- `backend/src/worship/shared/worship.errors.ts`
- `backend/src/worship/shared/worship-authorization.ts`
- `backend/src/worship/shared/worship-authorization.spec.ts`
- `backend/src/worship/setlists/index.ts`
- `backend/src/worship/setlists/praise-setlist.service.ts`
- `backend/src/worship/setlists/praise-setlist.service.spec.ts`
- `backend/src/worship/setlists/praise-setlist-item.service.ts`
- `backend/src/worship/setlists/praise-setlist-item.service.spec.ts`
- `backend/src/worship/lineups/praise-lineup.service.ts`
- `backend/src/worship/lineups/praise-lineup.service.spec.ts`
- `backend/src/worship/lineups/praise-lineup-assignment.service.ts`
- `backend/src/worship/lineups/praise-lineup-assignment.service.spec.ts`
- `backend/src/worship/index.ts`
- 삭제: `backend/src/worship/setlists/worship-setlist.errors.ts`
- 삭제: `backend/src/worship/setlists/praise-scope.authorization.ts`
- 삭제: `backend/src/worship/setlists/praise-scope.authorization.spec.ts`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-20-worship-shared.md`

### 기술 기본값

1. 오류 클래스 이름을 바꾼다. 코드 문자열도 함께 바꾼다. 아직 API로 노출된 적이 없어 외부 계약을 깨지 않는다.

   | 이전 | 이후 | code |
   |---|---|---|
   | `WorshipSetlistError` | `WorshipError` | (추상) |
   | `WorshipSetlistInputError` | `WorshipInputError` | `WORSHIP_INPUT_INVALID` |
   | `WorshipSetlistForbiddenError` | `WorshipForbiddenError` | `WORSHIP_FORBIDDEN` |
   | `WorshipSetlistNotFoundError` | `WorshipNotFoundError` | `WORSHIP_NOT_FOUND` |
   | `WorshipSetlistConflictError` | `WorshipConflictError` | `WORSHIP_CONFLICT` |

2. `requirePraiseManageGrant(transaction, actorUserId, praiseId)`를 `requireOrganizationManageGrant(transaction, actorUserId, scopeType, organizationId)`로 일반화한다. `scopeType`은 `PRAISE | CHOIR`만 받는다. GLOBAL grant는 계속 모든 조직을 포함한다.
3. `requireActivePraise`는 유지하고 `requireActiveChoir`를 함께 둔다. 두 모델이 서로 다른 테이블이라 하나의 함수로 합치지 않는다.
4. 나머지 helper(`requireActiveServiceOccurrence`, `requireActiveSong`, `requireActiveScoreFile`, 입력 정규화, `isUniqueViolation`)는 이름과 동작을 그대로 옮긴다.
5. `worship/setlists/index.ts`는 공용 모듈을 재수출하지 않는다. `lineups/`와 이후 Choir 서비스는 `../shared`에서 직접 가져온다.
6. 서비스 동작과 오류 발생 조건은 하나도 바꾸지 않는다. 테스트 개수와 통과 결과가 이전과 같아야 한다.

### 작업 내용

- [ ] `worship/shared/`에 오류·권한·검증 모듈을 만든다.
- [ ] 조직 관리 권한 판정을 `PRAISE | CHOIR`로 일반화하고 `requireActiveChoir`를 추가한다.
- [ ] setlists·lineups의 import와 오류 이름을 갱신한다.
- [ ] 옛 파일 3개를 삭제한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다. worship 테스트 74개가 그대로 통과해야 한다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 서비스 동작·오류 조건·권한 규칙 변경
- Choir 서비스 선행
- 새 permission code·테이블·필드·enum 추가
- Controller·Guard 배선, OpenAPI, 프론트 선행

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
| Choir 콘티 곡·편성 배정에 활성 유일 제약이 없다. Praise는 활성 `(콘티, sort_order)`·`(편성, 사람, 파트)` 유일을 [데이터모델](../현암교회-데이터모델.md)과 migration이 모두 가지는데 Choir §3.12·§3.13에는 그런 서술이 없다. 의도한 비대칭인지, 누락이라 Choir에도 같은 제약을 넣을지 확인이 필요하다. 넣는다면 migration 변경이 따른다 | **미응답** |

이 스텝은 구조 정리라 위 항목과 무관하게 진행할 수 있다. P3-21·P3-22는 현재 문서대로 유일 제약 없이 구현하고, 답이 오면 별도 스텝에서 반영한다.

---

## 구현 보고 (Claude, 2026-08-05)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/shared/worship.errors.ts` | `Worship*` 오류 4종과 추상 기반 클래스 |
| `backend/src/worship/shared/worship-authorization.ts` | `PRAISE \| CHOIR` 일반화 권한 판정, 활성 참조 검증, 입력 정규화, `isUniqueViolation` |
| `backend/src/worship/shared/worship-authorization.spec.ts` | 공용 모듈 테스트 13개 |
| `backend/src/worship/shared/index.ts` | 배럴 |
| `backend/src/worship/setlists/*.ts`·`*.spec.ts` | import 경로·오류 이름·권한 helper 호출 갱신 |
| `backend/src/worship/lineups/*.ts`·`*.spec.ts` | 같은 갱신. 배정의 사설 `requireActiveUser`를 공용 `requireActiveWorshipUser`로 대체 |
| `backend/src/worship/setlists/index.ts`·`worship/index.ts` | 배럴에서 공용 모듈 재수출 정리 |
| 삭제 | `setlists/praise-scope.authorization.ts`·`.spec.ts`·`worship-setlist.errors.ts` |
| `docs/현암교회-구현계획.md` | P3-20 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 재분할·확인 필요 2건 |
| `docs/작업지시/P3-20-worship-shared.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 5 suites / 75 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       68 suites / 685 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- worship 테스트가 74개에서 **75개**가 됐다. 지시서는 "74개가 그대로"라고 적었으나 이 스텝에서 `requireActiveChoir`와 CHOIR scope 판정이 새로 생겼고 그 테스트를 함께 넣었다. 기존 74개는 이름만 바뀌고 전부 그대로 통과한다.
- 배정 서비스의 사설 `requireActiveUser`를 공용 `requireActiveWorshipUser`로 대체했다. 지시서에 명시하지 않았으나 같은 구현이 중복돼 있었고 산출물 목록 안의 파일이다. 동작은 같다.

### 판단이 필요했던 지점

- **오류 코드 문자열까지 바꿨다.** `WORSHIP_SETLIST_*` → `WORSHIP_*`. 아직 Controller가 없어 이 코드가 API 응답으로 나간 적이 없으므로 외부 계약을 깨지 않는다. Controller가 붙은 뒤였다면 코드는 유지하고 클래스 이름만 바꿨어야 한다.
- **`requireActivePraise`와 `requireActiveChoir`를 합치지 않았다.** 두 모델은 별개 테이블이라 하나의 함수로 만들면 테이블 이름을 문자열로 넘기거나 분기가 생긴다. 각각 두는 편이 타입 안전하고 읽기 쉽다.
- **`worship/setlists/index.ts`가 공용 모듈을 재수출하지 않게 했다.** 이전에는 `lineups/`가 `../setlists`에서 오류 클래스를 가져왔다. 재수출을 남겨두면 같은 심볼을 두 경로로 가져올 수 있어 다시 뒤섞인다.
- **일괄 치환을 스크립트로 했다.** 8개 파일의 오류 이름·import 경로·호출 인자를 손으로 고치면 누락이 생긴다. 치환 후 prettier로 형식을 맞추고 lint·build·테스트로 검증했다.
- **Choir 유일 제약 비대칭을 발견했다.** `choir_setlist_pieces`·`choir_lineup_assignments`에는 활성 유일 인덱스가 없고 데이터모델 §3.12·§3.13에도 서술이 없다. Praise 쪽은 문서와 migration이 모두 갖고 있다. 임의로 앱 검증을 넣으면 문서에 없는 규칙을 만드는 셈이라 넣지 않고 `확인 필요`에 올렸다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| `normalizeServiceDate`가 `church/content`에 있어 worship이 church를 import한다 | 공통 정리 스텝 |
| `WorshipConflictError` 등이 HTTP 상태로 어떻게 매핑되는지 | P4 API 계약 |

### 판정

- 완료
