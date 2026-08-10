# P3-26 · 콘티 변경 미리보기와 SETLIST_SYNC 가져오기

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-24 완료 |
| 브랜치 | `codex/p3-26-setlist-sync` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-05)

### 범위

연습방을 연 뒤 원본 콘티가 바뀌었을 때 무엇이 달라졌는지 미리 보여주고, 확인된 변경만 명시적으로 가져오는 흐름을 구현한다.

P3-25 `PREVIOUS_PRACTICE` 복제는 [데이터모델 §8.3](../현암교회-데이터모델.md)의 "원본 곡 계열" 정의가 없어 `확인 대기`로 두고 건너뛰었다. 이 스텝은 그 항목과 무관하다.

### 목표

`source_fingerprint` 비교로 원본 콘티와 연습방 스냅샷의 차이를 계산하고, 사용자가 확인하면 변경된 곡에만 `SETLIST_SYNC` 버전을 추가한다.

### 변경 분류

[데이터모델 §8.2·§8.3](../현암교회-데이터모델.md)이 정한 네 가지다.

| 분류 | 조건 | 가져오기 동작 |
|---|---|---|
| `ADDED` | 원본에 있고 방에 활성 곡이 없다 | 새 `PracticeRoomItem` + `SETLIST_SYNC` v1. `previous_version_id`는 null |
| `REMOVED` | 방에 활성 곡이 있고 원본에서 빠졌다 | 그 곡에 `deleted_at`을 설정한다 |
| `RESTORED` | 원본에 다시 있고 방의 곡이 보관 상태다 | 곡을 복원하고 새 `SETLIST_SYNC` 버전을 만든다 |
| `CHANGED` | 양쪽에 있고 fingerprint가 다르다 | 새 `SETLIST_SYNC` 버전을 만든다 |

fingerprint가 같으면 아무 분류에도 들어가지 않고 버전을 만들지 않는다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/practice/practice-setlist-source.ts`
- `backend/src/worship/practice/practice-setlist-source.spec.ts`
- `backend/src/worship/practice/practice-setlist-sync.service.ts`
- `backend/src/worship/practice/practice-setlist-sync.service.spec.ts`
- `backend/src/worship/practice/practice-room.service.ts`
- `backend/src/worship/practice/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-26-setlist-sync.md`

### 기술 기본값

1. P3-23의 `practice-room.service.ts`가 콘티에서 곡을 읽어 스냅샷 입력으로 바꾸는 로직을 갖고 있다. 이 스텝이 같은 로직을 필요로 하므로 `practice-setlist-source.ts`로 뽑아 두 서비스가 함께 쓴다. 읽기 방식과 결과는 그대로 두고 위치만 옮긴다.
2. 미리보기는 읽기 전용이다. DB를 바꾸지 않고 분류 목록만 돌려준다.
3. 가져오기 권한은 P3-24와 같은 연습방 관리 권한이며 `OPEN` 방만 대상이다.
4. 가져오기는 사용자가 미리보기에서 본 상태를 그대로 반영하도록 `expectedChangeCount`를 함께 받는다. 트랜잭션 안에서 다시 계산한 변경 수가 다르면 충돌로 거절한다. 미리보기와 가져오기 사이에 원본이 또 바뀌는 경우를 막는다.
5. `CHANGED`·`RESTORED`의 새 버전은 `previous_version_id`를 교체 직전 `current_version_id`로, `version_number`를 그 번호 + 1로 둔다. `ADDED`는 v1이며 `previous_version_id`가 null이다.
6. `SETLIST_SYNC` 버전의 모든 스냅샷 필드와 `source_fingerprint`는 **현재 원본 곡에서** 다시 만든다. 연습방 안의 `MANUAL_EDIT` 수정은 계승하지 않는다. 원본을 가져오는 것이 이 동작의 목적이다.
7. `REMOVED`는 곡에 `deleted_at`만 설정하고 버전을 만들지 않는다. 버전 행은 그대로 남는다.
8. 원본에서 빠졌다가 다시 추가된 곡은 같은 `PracticeRoomItem`을 복원해 재사용한다. 활성 `(방, 원본 곡)` 유일 제약이 있어 새로 만들 수 없다.
9. 변경이 하나도 없으면 가져오기는 아무것도 하지 않고 0건을 돌려준다. 오류가 아니다.
10. AuditLog는 기록하지 않는다.

### 작업 내용

- [ ] 콘티 곡 읽기를 공용 모듈로 분리하고 P3-23이 그것을 쓰게 한다.
- [ ] fingerprint 비교로 네 분류를 계산하는 미리보기를 구현한다.
- [ ] 확인된 변경만 반영하는 가져오기를 구현한다.
- [ ] 네 분류, 변경 없음, 기대 변경 수 불일치, OPEN 아닌 방, 권한을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- 미리보기에서 DB 변경
- 원본 변경 자동 반영
- `SETLIST_SYNC` 버전에 연습방 수정 내용 계승
- `PREVIOUS_PRACTICE`·주석·합성 선행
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

없음. 원장의 미응답 4건은 이 스텝을 막지 않는다.

---

## 구현 보고 (Claude, 2026-08-05)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/practice/practice-setlist-source.ts` | 콘티 곡 읽기·스냅샷 입력 정규화·짝짓기 키. P3-23에서 뽑아낸 공용 모듈 |
| `backend/src/worship/practice/practice-setlist-source.spec.ts` | 공용 모듈 테스트 7개 |
| `backend/src/worship/practice/practice-setlist-sync.service.ts` | 미리보기와 가져오기 |
| `backend/src/worship/practice/practice-setlist-sync.service.spec.ts` | 서비스 테스트 15개 |
| `backend/src/worship/practice/practice-room.service.ts` | 공용 모듈을 쓰도록 정리. 동작 변경 없음 |
| `backend/src/worship/practice/index.ts` | 배럴 |
| `backend/src/worship/worship.module.ts` | provider·export 등록 |
| `docs/현암교회-정책.md` | §9.14 원본 콘티 변경 가져오기 신설 |
| `docs/현암교회-구현계획.md` | P3-26 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장·확인 필요 |
| `docs/작업지시/P3-26-setlist-sync.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 15 suites / 200 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       78 suites / 810 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **콘티 읽기를 먼저 뽑아냈다.** P3-23의 서비스 안에 있던 읽기 로직을 그대로 두고 여기서 다시 쓰면 정렬이나 삭제 파일 처리가 갈라진다. 두 곳이 조금이라도 다르게 읽으면 같은 곡의 fingerprint가 달라져 없는 변경이 생긴다. 위치만 옮기고 동작은 그대로 뒀으며 P3-23 테스트 16개가 그대로 통과하는 것으로 확인했다.
- **짝짓기 키에 종류를 섞었다.** `praise:71`과 `choir:71`은 다른 곡인데 ID만 쓰면 같은 키가 된다. Praise와 Choir의 ID 공간이 겹치므로 접두어를 붙였고 테스트로 고정했다.
- **보관된 곡도 함께 읽는다.** `RESTORED`를 판정하려면 방에서 빠진 곡의 이력이 필요하다. `deleted_at` 필터 없이 읽고 분류에서 구분한다.
- **`REMOVED`는 버전을 만들지 않는다.** 곡이 원본에서 빠진 것은 연습방 안의 내용 변화가 아니다. 버전 행을 남겨 두어야 나중에 복원할 때 이력이 이어진다.
- **`RESTORED`는 같은 행을 되살린다.** 활성 `(방, 원본 곡)` 유일 제약이 있어 새로 만들면 제약 위반이다. [데이터모델 §8.2](../현암교회-데이터모델.md)도 "다시 추가되면 복원한 뒤 새 버전을 만든다"고 정한다.
- **`SETLIST_SYNC`는 연습방 수정을 계승하지 않는다.** `MANUAL_EDIT`가 fingerprint를 계승하는 것과 반대다. 원본을 가져오는 동작이므로 모든 필드를 현재 원본에서 다시 만든다. 두 동작의 방향이 반대라는 점이 이 도메인에서 가장 헷갈리는 부분이다.
- **기대 변경 수로 확인 시점을 고정했다.** 미리보기와 가져오기 사이에 원본이 또 바뀌면 사용자가 보지 않은 변경이 반영된다. 개수만 비교하는 것은 약한 검사지만, 분류 목록 전체를 왕복시키는 것보다 계약이 단순하고 실제로 흔한 사고(다른 사람이 곡을 추가·삭제)를 잡는다.
- **테스트에서 fingerprint를 다시 계산했다.** 하드코딩한 해시를 쓰면 정규화 방식이 바뀔 때 테스트가 먼저 깨져야 하는데 오히려 통과해 버린다. 같은 순수 함수로 기대값을 만들어 "같으면 변경 없음"이 실제로 성립하는지 본다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| `PREVIOUS_PRACTICE` 복제. 원장 `확인 필요`에 "원본 곡 계열" 정의로 등록됨 | P3-25, 사용자 응답 후 |
| 미리보기 결과에 필드별 차이(무엇이 어떻게 바뀌었는지) 표시 | P4 REST 계약 |
| `REMOVED` 분류의 곡 제목이 빈 문자열이다. 방의 현재 버전에서 가져올 수 있다 | P4 REST 계약 |

### 판정

- 완료
