# P3-23 · 연습방 생성과 콘티 스냅샷

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-22 완료 |
| 브랜치 | `codex/p3-23-practice-room` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-05)

### 범위

연습방 생성만 구현한다. 콘티 전체를 스냅샷해 `PracticeRoom`·`PracticeRoomItem`·`PracticeItemVersion` v1을 한 트랜잭션에서 만든다.

[데이터모델 §8](../현암교회-데이터모델.md)의 5개 모델을 한 스텝에 넣으면 diff 500줄을 크게 넘는다. 다음처럼 나누고 이후 번호를 밀었다.

| 스텝 | 범위 |
|---|---|
| P3-23 | 연습방 생성·`SETLIST_SNAPSHOT` v1·source fingerprint — 이 스텝 |
| P3-24 | `MANUAL_EDIT` 버전과 버전 체인 교체 |
| P3-25 | 콘티 변경 미리보기·`SETLIST_SYNC` 가져오기 |
| P3-26 | `PracticeAnnotation` |
| P3-27 | `PracticeRender`·방 종료 FINAL 자동 생성 |
| P3-28 | `Song`·`ServiceOccurrence` 관리 (확인 대기) |

`PREVIOUS_PRACTICE` v1(이전 연습 복제)은 이전 버전 선택 UI와 계열 조회가 함께 필요해 P3-24로 넘긴다.

### 목표

콘티를 고르면 그 시점의 활성 곡 전부를 스냅샷한 연습방을 만든다. 생성 뒤 원본 콘티가 바뀌어도 자동 반영되지 않는다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/practice/index.ts`
- `backend/src/worship/practice/practice.errors.ts`
- `backend/src/worship/practice/practice-fingerprint.ts`
- `backend/src/worship/practice/practice-fingerprint.spec.ts`
- `backend/src/worship/practice/practice-room.service.ts`
- `backend/src/worship/practice/practice-room.service.spec.ts`
- `backend/src/worship/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-23-practice-room.md`

### 기술 기본값

1. 생성 권한은 콘티를 소유한 조직의 `ORG_MANAGE` GLOBAL 또는 해당 `PRAISE | CHOIR` scope다. [기술스펙 §10.2](../현암교회-기술스펙.md)는 `PracticeRoomGuard`라고만 적고 정의가 없어, 콘티를 관리하는 사람이 그 콘티의 연습방을 연다는 가장 좁은 해석을 쓴다. 참가·열람 범위는 `확인 필요`에 올린다.
2. `praise_setlist_id`와 `choir_setlist_id` 중 정확히 하나만 받는다. 둘 다이거나 둘 다 없으면 DB CHECK 전에 거절한다.
3. `team_id`는 입력받지 않고 콘티가 속한 `Praise` 또는 `Choir`의 `team_id`에서 가져온다. 입력받으면 불일치를 검증할 일이 생기는데, 유도하면 불일치 자체가 불가능하다.
4. 콘티와 그 조직은 활성이어야 한다. 콘티의 활성 곡이 하나도 없으면 거절한다. 빈 연습방은 의미가 없다.
5. 곡마다 `PracticeRoomItem`과 `SETLIST_SNAPSHOT` v1 `PracticeItemVersion`을 만들고 `current_version_id`를 v1로 채운다. 생성 트랜잭션이 끝날 때 null인 `current_version_id`가 없어야 한다.
6. `version_number`는 1, `previous_version_id`는 null이다.
7. `source_fingerprint`는 원본 곡 ID·제목·아티스트·순서·키·템포·반복·메모·파일 ID·파일 checksum을 고정 순서 JSON으로 정규화해 SHA-256 hex로 계산한다. 순수 함수로 분리해 P3-24·P3-25가 같은 계산을 쓰게 한다.
8. 스냅샷 필드 대응은 다음과 같다. Praise와 Choir의 원본 필드가 다르므로 없는 쪽은 null이다.

   | 버전 필드 | Praise 곡 | Choir 곡목 |
   |---|---|---|
   | `title_snapshot` | `Song.title` | `ChoirSetlistPiece.title` |
   | `artist_snapshot` | `Song.artist` | null |
   | `performance_key`·`tempo_note`·`repeat_note` | 원본 그대로 | null |
   | `item_note` | null | `ChoirSetlistPiece.note` |
   | `source_file_id` | `source_score_file_id` | `score_file_id` |

9. `status`는 `OPEN`, `opened_at`은 호출자가 준 시각 또는 현재 시각이다.
10. AuditLog는 기록하지 않는다.

### 작업 내용

- [ ] source fingerprint 순수 함수를 구현한다.
- [ ] 연습방 생성 트랜잭션과 XOR·조직 일치·빈 콘티 검증을 구현한다.
- [ ] Praise·Choir 스냅샷 필드 대응과 `current_version_id` 채우기를 구현한다.
- [ ] XOR 위반, 비활성 콘티·조직, 권한 없음, 빈 콘티, fingerprint 안정성을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- `MANUAL_EDIT`·`SETLIST_SYNC`·`PREVIOUS_PRACTICE` 버전 선행
- 주석·합성·방 종료 선행
- 생성 후 원본 콘티 변경 자동 반영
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
| 연습방 참가·열람·주석 권한 범위. [기술스펙 §10.2](../현암교회-기술스펙.md)의 `PracticeRoomGuard`가 정의되지 않아 구성원이 참가하는지, 관리자만 쓰는지 정해지지 않았다. 이 스텝은 생성만 다뤄 가장 좁은 해석으로 진행할 수 있지만 P3-26 주석은 참가자 모델이 필요하다 | **미응답** |

이 스텝을 막는 미응답 항목은 없다.

---

## 구현 보고 (Claude, 2026-08-05)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/practice/practice.errors.ts` | 연습방 집합체 불변식 오류 |
| `backend/src/worship/practice/practice-fingerprint.ts` | 원본 곡 SHA-256 fingerprint 순수 함수 |
| `backend/src/worship/practice/practice-fingerprint.spec.ts` | fingerprint 테스트 7개 |
| `backend/src/worship/practice/practice-room.service.ts` | 연습방 생성과 콘티 스냅샷 |
| `backend/src/worship/practice/practice-room.service.spec.ts` | 서비스 테스트 16개 |
| `backend/src/worship/practice/index.ts` | 배럴 |
| `backend/src/worship/index.ts`·`worship.module.ts` | provider·export 등록 |
| `docs/현암교회-정책.md` | §9.12 연습방 생성 신설 |
| `docs/현암교회-구현계획.md` | P3-23 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 재분할·확인 필요 2건 추가 |
| `docs/작업지시/P3-23-practice-room.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 11 suites / 155 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       74 suites / 765 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **`team_id`를 입력받지 않고 유도했다.** [데이터모델 §8.1](../현암교회-데이터모델.md)은 "선택한 콘티의 Praise 또는 Choir가 `team_id`의 특화 조직과 일치해야 한다"고 검증 규칙으로 적었지만, 입력을 받지 않고 콘티에서 가져오면 불일치 자체가 생기지 않는다. 검증할 수 있는 것보다 만들 수 없는 쪽이 낫다.
- **fingerprint의 키 순서를 배열로 고정했다.** 객체 리터럴에 `JSON.stringify`를 쓰면 삽입 순서에 의존하는데, 나중에 필드를 리팩터링하다 순서가 바뀌면 같은 곡의 fingerprint가 조용히 달라져 P3-25의 변경 감지가 오작동한다. `[[키, 값], ...]` 배열로 순서를 코드에 명시하고, 입력 객체의 키 순서를 뒤섞어도 같은 값이 나오는 것을 테스트로 고정했다.
- **fingerprint에 파일 checksum을 넣었다.** 파일 ID만 넣으면 같은 `FileObject`의 내용이 바뀌었을 때 변경을 놓친다. 두 경우를 구분하는 테스트를 넣었다.
- **BIGINT를 10진 문자열로 직렬화했다.** `JSON.stringify`는 BigInt를 직렬화하지 못해 예외가 난다. 문자열로 바꾸면서 `9007199254740992`와 `9007199254740993`이 다른 fingerprint가 되는 것을 확인했다.
- **삭제된 악보를 null로 떨어뜨렸다.** [데이터모델 §8.3](../현암교회-데이터모델.md)이 "`source_file_id`가 없으면 곡 정보는 표시할 수 있지만 주석과 합성은 사용할 수 없다"고 한다. 삭제된 파일을 그대로 연결하면 나중에 주석·합성이 깨진다.
- **`current_version_id` 채우기가 두 단계다.** 버전이 있어야 채울 수 있고 버전은 곡 행이 있어야 만들 수 있다. 같은 트랜잭션 안이라 커밋 시점에는 null이 남지 않으며, 이는 [데이터모델 §8.2](../현암교회-데이터모델.md)가 명시적으로 허용한 형태다.
- **곡을 순차 생성했다.** `Promise.all`로 병렬화하면 트랜잭션 안에서 커넥션 사용이 꼬이고 순서가 비결정적이 된다. 콘티 곡 수는 많아야 수십 개라 순차로 충분하다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 연습방 참가·열람·주석 권한 범위. 원장 `확인 필요`에 등록됨 | P3-26 전 사용자 응답 |
| `(practice_room_item_id, version_number)` 유일이 문서에만 있고 DB에 없다. 원장 `확인 필요`에 등록됨 | 사용자 응답 후 |
| 연습방 조회·곡 배열·참가자·합성 목록 | P4 REST 계약 |
| `PREVIOUS_PRACTICE` v1 복제 | P3-24 |

### 판정

- 완료
