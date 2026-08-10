# P3-24 · MANUAL_EDIT 버전과 버전 체인 교체

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-23 완료 |
| 브랜치 | `codex/p3-24-manual-edit-version` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-05)

### 범위

연습방 안에서 곡을 수정할 때 `MANUAL_EDIT` 버전을 추가하고 `current_version_id`를 교체하는 흐름을 구현한다.

원장의 P3-24는 `PREVIOUS_PRACTICE` 복제까지 포함했으나 그쪽은 방 생성 입력을 곡별 선택으로 바꾸고 계열 후보 조회가 따로 필요해 diff 500줄을 넘긴다. P3-25로 분리하고 이후 번호를 밀었다.

| 스텝 | 범위 |
|---|---|
| P3-24 | `MANUAL_EDIT` 버전·버전 체인 교체·연습방 접근 권한 helper — 이 스텝 |
| P3-25 | `PREVIOUS_PRACTICE` 복제 |
| P3-26 | 콘티 변경 미리보기·`SETLIST_SYNC` 가져오기 |
| P3-27 | `PracticeAnnotation` (확인 대기) |
| P3-28 | `PracticeRender`·방 종료 FINAL 자동 생성 |
| P3-29 | `Song`·`ServiceOccurrence` 관리 (확인 대기) |

### 목표

곡의 키·템포·반복·메모·악보·순서를 바꾸면 새 `MANUAL_EDIT` 버전을 만들고, 새 버전 삽입과 `current_version_id` 교체가 한 트랜잭션에서 원자적으로 일어나게 한다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/practice/practice-room-access.ts`
- `backend/src/worship/practice/practice-room-access.spec.ts`
- `backend/src/worship/practice/practice-item-version.service.ts`
- `backend/src/worship/practice/practice-item-version.service.spec.ts`
- `backend/src/worship/practice/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-24-manual-edit-version.md`

### 기술 기본값

1. 수정 권한은 연습방 원본 콘티가 속한 조직의 `ORG_MANAGE` GLOBAL 또는 해당 `PRAISE | CHOIR` scope다. P3-23 생성과 같은 해석이며, 참가자 범위는 `확인 필요`로 남아 있다. 방에서 조직을 유도하는 helper를 만들어 P3-25 이후가 재사용한다.
2. `status`가 `OPEN`인 방만 새 버전을 받는다. [데이터모델 §8.5](../현암교회-데이터모델.md)가 종료 시 현재 버전에 FINAL을 만든다고 정하므로, 종료 뒤 버전이 늘면 그 FINAL이 최신이 아니게 된다.
3. 수정 가능한 필드는 [데이터모델 §8.3](../현암교회-데이터모델.md)이 적은 키·템포·반복·메모·악보·순서뿐이다. `title_snapshot`과 `artist_snapshot`은 이전 버전에서 그대로 계승하며 수정 입력을 받지 않는다.
4. 주지 않은 필드는 이전 버전 값을 그대로 계승한다. 새 버전은 이전 버전의 완전한 사본에 변경분만 얹은 형태다.
5. `source_fingerprint`는 이전 버전 값을 그대로 계승한다. fingerprint는 원본 콘티 상태를 가리키며 연습방 안의 수정으로 바뀌지 않는다.
6. `previous_version_id`는 교체 직전 `current_version_id`, `version_number`는 그 버전의 번호 + 1이다. 번호는 재사용하지 않는다.
7. 동시성은 기대 버전 비교로 처리한다. 호출자가 `expectedCurrentVersionId`를 주고, 서비스는 `current_version_id`가 그 값일 때만 교체한다. 교체가 0건이면 충돌로 처리하고 트랜잭션을 되돌려 방금 만든 버전도 남지 않는다.
8. `sourceFileId`를 null이 아닌 값으로 바꿀 때는 활성 `FileObject`여야 한다. null로 지우는 것은 허용한다.
9. 수정 가능한 필드를 하나도 주지 않으면 거절한다. 값이 이전과 같아도 버전은 만든다. 같은 값으로 되돌리는 것도 이력이다.
10. 버전 행은 수정·삭제하지 않는다. 이 스텝은 `create`만 하고 기존 버전을 건드리지 않는다.
11. AuditLog는 기록하지 않는다.

### 작업 내용

- [ ] 연습방에서 조직을 유도해 권한을 판정하는 helper를 만든다.
- [ ] `MANUAL_EDIT` 버전 생성과 `current_version_id` 기대 버전 비교 교체를 구현한다.
- [ ] 필드 계승, fingerprint 계승, 번호 증가, CAS 충돌, OPEN 아닌 방, 비활성 곡·악보를 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- `title_snapshot`·`artist_snapshot` 수정 허용
- 기존 버전 행 수정·삭제
- `PREVIOUS_PRACTICE`·`SETLIST_SYNC`·주석·합성 선행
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

없음. 원장의 연습방 참가 권한 항목은 이 스텝을 막지 않는다. 수정은 관리 권한으로 좁게 두고 참가자 범위가 정해지면 별도 스텝에서 넓힌다.

---

## 구현 보고 (Claude, 2026-08-05)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/practice/practice-room-access.ts` | 방에서 조직 유도, 관리 권한 판정, OPEN 상태 확인 |
| `backend/src/worship/practice/practice-room-access.spec.ts` | 접근 helper 테스트 8개 |
| `backend/src/worship/practice/practice-item-version.service.ts` | `MANUAL_EDIT` 버전 생성과 기대 버전 비교 교체 |
| `backend/src/worship/practice/practice-item-version.service.spec.ts` | 서비스 테스트 15개 |
| `backend/src/worship/practice/index.ts` | 배럴 |
| `backend/src/worship/worship.module.ts` | provider·export 등록 |
| `docs/현암교회-정책.md` | §9.13 연습방 곡 수정 신설 |
| `docs/현암교회-구현계획.md` | P3-24 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 재분할·확인 필요 정정 |
| `docs/작업지시/P3-24-manual-edit-version.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 13 suites / 178 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       76 suites / 788 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **기대 버전을 두 번 확인한다.** 조회에서 `현재 버전인지 + 이 곡 소유인지`를 함께 보고, 교체는 `updateMany`의 where에 같은 조건을 넣어 다시 본다. 조회와 교체 사이에 다른 요청이 끼어들면 교체가 0건이 되어 충돌로 잡힌다. 조회만으로는 TOCTOU가 남는다.
- **버전을 먼저 만들고 교체를 나중에 한다.** 교체가 실패하면 트랜잭션이 통째로 되돌아가 방금 만든 버전도 사라진다. 순서를 뒤집으면 교체할 대상 ID가 없다.
- **`title_snapshot`·`artist_snapshot`을 입력에서 아예 없앴다.** [데이터모델 §8.3](../현암교회-데이터모델.md)이 수정 대상을 키·템포·반복·메모·악보·순서로 한정한다. 입력 타입에 없으면 실수로 넘길 수도 없다.
- **`undefined`와 `null`을 구분했다.** 주지 않으면 계승, `null`을 명시하면 지운다. 두 경우를 한 테스트에서 함께 확인했고, `null`로 지울 때는 파일 조회가 일어나지 않는 것도 고정했다.
- **`OPEN` 방으로 제한했다.** 문서에 직접 서술은 없지만 [§8.5](../현암교회-데이터모델.md)가 종료 시 현재 버전에 FINAL을 만든다고 정한다. 종료 뒤 버전이 늘면 그 FINAL이 최신이 아니게 되므로 종료된 방은 수정을 막았다.
- **값이 같아도 버전을 만든다.** 되돌리기도 이력이라 "변경 없음"으로 건너뛰지 않는다. 다만 수정 가능한 필드를 하나도 주지 않으면 거절한다.
- **fingerprint를 계승했다.** fingerprint는 원본 콘티 상태를 가리키므로 연습방 안의 수정으로 바뀌면 P3-26의 변경 감지가 오작동한다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

1. 진행 원장 `확인 필요` 표의 `Song`·`ServiceOccurrence` 항목이 막는 스텝을 `P3-24`로 가리키고 있었다. 스텝 번호를 두 번 밀면서 갱신하지 않은 것으로, 지금은 `P3-24`가 이 스텝이라 사실과 달랐다. `P3-29`로 정정했다.
2. 같은 표가 빈 줄로 두 조각이 나 있었다. 하나로 합쳤다.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 연습방 참가·주석 권한 범위. 원장 `확인 필요`에 등록됨 | P3-27 전 사용자 응답 |
| `(practice_room_item_id, version_number)` 유일이 DB에 없다 | 사용자 응답 후 |
| 버전 이력 조회·되돌리기 UI 계약 | P4 REST 계약 |

### 판정

- 완료
