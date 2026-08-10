# P3-27 · 연습방 악보 주석

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-25 완료 |
| 브랜치 | `codex/p3-27-practice-annotation` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-05)

### 범위

연습방 악보에 남기는 `PracticeAnnotation`을 구현한다. 2026-08-05 사용자 결정으로 참가 범위가 확정돼 진행한다.

### 목표

팀 구성원이 곡의 현재 버전 악보에 필기(`STROKE`)와 메모(`NOTE`)를 남기고, 자기 것을 고치거나 지울 수 있게 한다.

### 참가 범위

원장 `확정된 결정`의 2026-08-05 `연습방 참가 범위`를 따른다.

| 동작 | 요구 |
|---|---|
| 주석 남기기·조회 | 해당 조직의 활성 `PraiseMember`·`ChoirMember` **또는** `ORG_MANAGE` |
| 자기 주석 수정·삭제 | 위와 같다. 작성자 본인이면 된다 |
| 남의 주석 수정·삭제 | `ORG_MANAGE` |
| 곡 수정·변경 가져오기·방 종료 | `ORG_MANAGE` (P3-24·P3-26과 동일) |

### 타입별 필수 필드

[데이터모델 §8.4](../현암교회-데이터모델.md)를 그대로 옮긴다.

| `annotation_type` | 필수 | 반드시 null |
|---|---|---|
| `STROKE` | `path` | `x`·`y`·`text` |
| `NOTE` | `x`·`y`·`text` | `path` |

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/practice/practice-room-access.ts`
- `backend/src/worship/practice/practice-room-access.spec.ts`
- `backend/src/worship/practice/practice-annotation.service.ts`
- `backend/src/worship/practice/practice-annotation.service.spec.ts`
- `backend/src/worship/practice/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-27-practice-annotation.md`

### 기술 기본값

1. 참가자 판정 helper를 `practice-room-access.ts`에 더한다. 활성 구성원이거나 `ORG_MANAGE` grant가 있으면 통과한다. 관리자는 구성원이 아니어도 참가자다.
2. 주석은 **현재 버전에만** 남긴다. 지난 버전에 그리면 아무도 보지 않는 그림이 되고, 곡을 수정한 직후 남은 화면에서 계속 그리는 것을 막는다. `current_version_id`와 다르면 충돌로 거절한다.
3. `source_file_id`가 없는 버전에는 주석을 남길 수 없다. [데이터모델 §8.3](../현암교회-데이터모델.md)이 "악보가 없으면 주석과 합성은 사용할 수 없다"고 정한다.
4. `status`가 `OPEN`인 방만 주석을 받는다. 종료 뒤 주석이 늘면 종료 시 만든 FINAL 합성이 최신이 아니게 된다. P3-24와 같은 근거다.
5. 타입별 필수·금지 필드를 순수 함수로 검증하고, 어긋나면 거절한다. DB에는 이 CHECK가 없어 앱이 유일한 방어선이다.
6. `page_number`는 1 이상 정수, `color`는 1~30자다. `x`·`y`는 유한 수이며 소수점 넷째 자리까지 저장된다.
7. 수정은 같은 타입 안에서만 한다. `STROKE`를 `NOTE`로 바꾸지 않는다. 타입을 바꾸려면 지우고 다시 그린다.
8. 삭제는 `deleted_at` 설정이며 복원은 두지 않는다. 필기는 다시 그리는 편이 자연스럽다.
9. AuditLog는 기록하지 않는다.

### 작업 내용

- [ ] 참가자 판정 helper를 만든다.
- [ ] 타입별 필드 검증을 순수 함수로 구현한다.
- [ ] 주석 생성·수정·삭제를 구현한다.
- [ ] 구성원·비구성원·관리자, 타입별 필드, 현재 버전 아님, 악보 없음, 남의 주석을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- 지난 버전·악보 없는 버전·종료된 방에 주석 허용
- 주석 타입 변경 허용
- 합성·방 종료 선행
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

없음. 참가 범위는 2026-08-05 사용자 결정으로 확정됐다.

---

## 구현 보고 (Claude, 2026-08-05)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/practice/practice-room-access.ts` | `requirePracticeRoomParticipant` 추가 |
| `backend/src/worship/practice/practice-room-access.spec.ts` | 참가자 판정 테스트 4개 추가 |
| `backend/src/worship/practice/practice-annotation.service.ts` | 주석 생성·수정·삭제와 타입별 필드 검증 |
| `backend/src/worship/practice/practice-annotation.service.spec.ts` | 서비스 테스트 22개 |
| `backend/src/worship/practice/index.ts` | 배럴 |
| `backend/src/worship/worship.module.ts` | provider·export 등록 |
| `docs/현암교회-정책.md` | §9.16 연습방 악보 주석 신설 |
| `docs/현암교회-구현계획.md` | P3-27 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 |
| `docs/작업지시/P3-27-practice-annotation.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 17 suites / 246 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       80 suites / 856 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **타입별 필드를 유니온 타입으로 받았다.** `PracticeAnnotationShape`를 `{STROKE, path}` 또는 `{NOTE, x, y, text}`의 유니온으로 정의해 잘못된 조합을 타입 수준에서 막았다. DB에 CHECK가 없어 앱이 유일한 방어선인데, 런타임 검증만 두면 호출부에서 섞인 객체를 만들 수 있다.
- **반대편 필드를 명시적으로 비웠다.** `STROKE`면 `x`·`y`·`text`를 `null`, `NOTE`면 `path`를 `Prisma.DbNull`로 쓴다. Prisma는 Json 컬럼을 `null`로 지울 때 `DbNull`을 요구한다. 수정에서도 같은 객체를 통째로 쓰므로 타입을 바꾸지 않는 한 잔여 필드가 남지 않는다.
- **주석 타입 변경을 막았다.** 필기를 메모로 바꾸는 것은 같은 것의 수정이 아니라 다른 것의 생성이다. 허용하면 `path`와 좌표가 동시에 살아 있는 중간 상태를 다뤄야 한다.
- **현재 버전에만 허용했다.** 지난 버전에 그리면 아무도 보지 않는 그림이 된다. 곡을 수정하면 새 버전이 생기고 주석은 따라오지 않으므로, 화면이 오래된 상태에서 계속 그리는 것을 충돌로 알린다.
- **구성원이면 grant를 조회하지 않는다.** 참가자 판정은 구성원 확인 → 실패 시 grant 확인 순이다. 일반 팀원이 주석을 남길 때마다 권한 테이블을 읽지 않는다. 구성원 경로에서 grant 조회가 일어나지 않는 것을 테스트로 고정했다.
- **관리자를 구성원 명단 없이도 참가자로 봤다.** 조직을 관리하는 사람이 자기 팀 연습방에 못 들어가는 것이 더 이상하다.
- **좌표를 앱에서 반올림했다.** `DECIMAL(10,4)`이라 DB가 어차피 자르지만, 저장 전에 `toFixed(4)`로 고정해 반환값과 저장값이 어긋나지 않게 했다.
- **삭제에 복원을 두지 않았다.** 필기는 다시 그리는 편이 자연스럽고, 복원 API가 생기면 지운 주석이 남의 화면에 되살아나는 혼란이 생긴다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

1. 초안에 쓰지 않는 `WorshipForbiddenError` import와 파일 끝의 불필요한 재수출이 남아 있었다. 지웠다.
2. `text` 길이 검증에 `Number.MAX_SAFE_INTEGER`를 최대값으로 넘기는 편법을 썼다. `TEXT` 컬럼이라 상한이 없다는 뜻이 코드에 드러나지 않아 전용 검증 함수로 바꿨다.
3. 좌표 테스트가 `y.toString()`이 `'45.6000'`일 것으로 단언해 실패했다. `Prisma.Decimal`이 후행 0을 정규화하므로 값 비교로 고쳤다. 코드가 아니라 단언이 틀렸다.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 주석 조회(버전별·페이지별)와 실시간 반영 | P4 REST·Socket 계약 |
| 곡 수정 시 이전 버전 주석을 새 버전으로 옮길지 여부 | 운영 후 재평가 |
| `path` JSON 구조 계약(좌표 배열 형식·굵기·필압) | P5 프론트 설계 |

### 판정

- 완료
