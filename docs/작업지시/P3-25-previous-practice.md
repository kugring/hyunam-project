# P3-25 · PREVIOUS_PRACTICE 이전 연습 복제

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-26 완료 |
| 브랜치 | `codex/p3-25-previous-practice` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-05)

### 범위

연습방을 열 때 곡별로 "지난번 연습 그대로 가져오기"를 선택할 수 있게 한다. 2026-08-05 사용자 결정으로 계열 판정이 확정돼 진행한다.

### 목표

같은 Team의 이전 연습에서 이 곡의 버전을 골라 새 연습방의 v1으로 복제한다. 콘티가 정한 것은 현재 콘티를 따르고, 연습하며 정한 것은 이전 연습을 이어받는다.

### 계열 판정

원장 `확정된 결정`의 2026-08-05 `이전 연습 계열` 항목을 따른다.

| 영역 | 같은 곡 판정 |
|---|---|
| 찬양팀 | 후보 버전이 붙은 콘티 곡의 `song_id`가 새 콘티 곡의 `song_id`와 같다 |
| 성가대 | 후보 버전이 붙은 곡목의 `title`이 새 곡목의 `title`과 정확히 같다 |

두 경우 모두 후보가 속한 연습방의 `team_id`가 새 연습방의 `team_id`와 같아야 한다.

### 필드 출처

복제의 의미를 "콘티가 정한 것은 새 콘티, 연습하며 정한 것은 이전 연습"으로 고정한다.

| 필드 | 출처 | 이유 |
|---|---|---|
| `title_snapshot`·`artist_snapshot` | 현재 원본 | 곡 이름은 콘티가 정한다 |
| `sort_order` | 현재 원본 | 순서는 이번 콘티가 정한다 |
| `performance_key`·`tempo_note`·`repeat_note`·`item_note` | 이전 버전 | 연습하며 정한 값이다 |
| `source_file_id` | 이전 버전 | 연습 중 악보를 교체했다면 그 선택을 이어받는다 |
| `source_fingerprint` | **현재 원본** | fingerprint는 원본 콘티 상태를 가리킨다. 방금 현재 콘티를 읽었으므로 최신이며, 방을 연 직후 P3-26 미리보기가 "변경 없음"이 된다 |
| `previous_version_id` | 선택한 이전 버전 | 계보를 잇는다 |
| `version_number` | 1 | 새 방의 첫 버전이다 |

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/practice/previous-practice.ts`
- `backend/src/worship/practice/previous-practice.spec.ts`
- `backend/src/worship/practice/practice-setlist-source.ts`
- `backend/src/worship/practice/practice-setlist-source.spec.ts`
- `backend/src/worship/practice/practice-room.service.ts`
- `backend/src/worship/practice/practice-room.service.spec.ts`
- `backend/src/worship/practice/index.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-25-previous-practice.md`

### 기술 기본값

1. 후보 조회는 읽기 전용이며 새 콘티의 곡 하나에 대해 같은 Team·같은 계열의 활성 버전 목록을 돌려준다. 최신 연습이 먼저 오도록 버전 ID 내림차순으로 정렬한다.
2. 후보에는 삭제된 연습방·곡·버전을 포함하지 않는다. 새로 여는 방 자신은 아직 없으므로 제외 처리가 필요 없다.
3. 선택은 곡별 배열로 받는다. 원본 곡을 `praiseSetlistItemId` 또는 `choirSetlistPieceId` 중 하나로 지정하고 `previousVersionId`를 함께 준다.
4. 선택한 원본 곡이 이번 콘티에 없으면 거절한다. 방에 없는 곡의 선택을 조용히 버리지 않는다.
5. 같은 원본 곡을 두 번 선택하면 거절한다.
6. 선택한 버전이 계열·Team 조건을 만족하지 않으면 거절한다. 후보 조회와 같은 조건을 확정 트랜잭션에서 다시 확인한다.
7. 선택하지 않은 곡은 P3-23대로 `SETLIST_SNAPSHOT` v1을 만든다. 한 연습방 안에 두 종류의 v1이 섞일 수 있다.
8. 선택 목록이 비어 있거나 없으면 P3-23과 동작이 완전히 같다.
9. 찬양팀 계열 판정에 `song_id`가 필요하다. `PracticeSourceEntry`에 `songId` 필드를 더한다. 성가대는 `Song` 참조가 없어 null이다. fingerprint 입력에는 넣지 않는다. 넣으면 기존 fingerprint가 전부 바뀌어 없는 변경이 생긴다.
10. AuditLog는 기록하지 않는다.

### 작업 내용

- [ ] 계열 판정과 후보 조회를 순수하게 분리해 구현한다.
- [ ] 연습방 생성에 곡별 이전 버전 선택을 받는다.
- [ ] `PREVIOUS_PRACTICE` v1의 필드 출처를 표대로 조립한다.
- [ ] 계열 불일치, 다른 Team, 콘티에 없는 곡, 중복 선택, 혼합 생성을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- 계열 조건을 확정 트랜잭션에서 재확인하지 않고 신뢰
- `source_fingerprint`에 이전 버전 값 계승
- 주석·합성·방 종료 선행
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

없음. 계열 판정은 2026-08-05 사용자 결정으로 확정됐다.

---

## 구현 보고 (Claude, 2026-08-05)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/practice/previous-practice.ts` | 계열 판정 where, 후보 조회, 확정 시 재확인, 선택 정리 |
| `backend/src/worship/practice/previous-practice.spec.ts` | 테스트 13개 |
| `backend/src/worship/practice/practice-setlist-source.ts` | `PracticeSourceEntry`에 `songId` 추가 |
| `backend/src/worship/practice/practice-setlist-source.spec.ts` | `songId` 검증 보강 |
| `backend/src/worship/practice/practice-room.service.ts` | 곡별 이전 연습 선택 배선과 `PREVIOUS_PRACTICE` v1 조립 |
| `backend/src/worship/practice/practice-room.service.spec.ts` | 복제 경로 테스트 8개 추가 |
| `backend/src/worship/practice/index.ts` | 배럴 |
| `docs/현암교회-정책.md` | §9.15 이전 연습 복제 신설 |
| `docs/현암교회-구현계획.md` | P3-25 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 |
| `docs/작업지시/P3-25-previous-practice.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 16 suites / 220 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       79 suites / 830 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- `practice-setlist-source.ts`와 그 spec을 산출물에 추가했다. 찬양팀 계열 판정에 `song_id`가 필요한데 기존 `PracticeSourceEntry`에 없었다. 구현 전에 지시서를 먼저 고쳤다.

### 판단이 필요했던 지점

- **`songId`를 fingerprint 입력에 넣지 않았다.** 계열 판정에는 필요하지만 fingerprint에 넣으면 기존에 계산된 모든 fingerprint가 달라져 P3-26 미리보기가 전부 `CHANGED`로 보인다. 스냅샷 입력과 계열 판정 입력을 분리했다.
- **`??` 대신 명시적 분기를 썼다.** 처음에 `previous?.carryOver.performanceKey ?? entry.snapshot.performanceKey`로 썼는데, 이전 버전의 키가 `null`이면 현재 콘티의 `'G'`가 새어 들어간다. "지난번엔 키를 안 정했다"가 "지난번엔 G였다"로 바뀌는 조용한 오류다. `carried` 객체를 분기로 고르고 이전 값이 `null`인 경우를 테스트로 고정했다.
- **fingerprint를 이전 버전에서 계승하지 않았다.** 계승하면 방을 연 직후 P3-26이 "원본이 바뀌었다"고 보고한다. 방금 현재 콘티를 읽었으므로 현재 원본이 올바른 기준이다. 선택 있음·없음의 fingerprint가 같은 것을 테스트로 고정했다.
- **계열 조건을 두 번 확인한다.** 후보 목록을 뽑을 때와 확정 트랜잭션에서 같은 `where`를 쓴다. 목록을 본 뒤 콘티나 연습방이 바뀔 수 있어 사용자가 보낸 ID를 그대로 믿지 않는다. 같은 조건식을 함수로 뽑아 두 경로가 갈라지지 않게 했다.
- **콘티에 없는 곡 선택을 조용히 버리지 않았다.** 무시하면 사용자는 복제된 줄 알지만 실제로는 새 스냅샷이 만들어진다. 명시적으로 거절한다.
- **후보 정렬을 버전 ID 내림차순으로 했다.** 연습방에 `opened_at`이 있지만 후보는 버전 단위라 방을 조인해 정렬하면 질의가 무거워진다. 버전 ID는 단조 증가해 최신순과 같다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

1. `??` 병합으로 이전 버전의 `null` 값이 현재 콘티 값으로 덮이는 문제를 구현 중 발견해 명시적 분기로 고쳤다. 회귀를 막는 테스트를 넣었다.
2. `practice-setlist-source.spec.ts`가 `toEqual`로 전체 객체를 비교하는데 `songId`를 추가해도 통과했다. mock이 `song_id`를 돌려주지 않아 `undefined`가 되고 `toEqual`이 `undefined` 속성을 무시하기 때문이다. mock에 `song_id`를 넣고 성가대는 `null`인 것을 별도로 단언했다.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 후보 목록 조회 API와 화면 표시 항목(연습 날짜·방 이름) | P4 REST 계약 |
| 성가대 제목 일치가 공백·문장부호 차이에 취약하다. 정규화 필요 여부 | 운영 후 재평가 |

### 판정

- 완료
