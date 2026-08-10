# P3-17 · Gallery·Photo lifecycle

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-16 완료 |
| 브랜치 | `codex/p3-17-gallery-photo` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-04)

### 범위

갤러리와 사진의 서비스 계층을 구현한다. 교회 콘텐츠 묶음의 마지막 스텝이다.

Gallery와 Photo는 하나의 집합체다. `cover_photo_id` 규칙이 두 모델에 걸쳐 있어 Photo 없이 Gallery만 먼저 구현하면 커버 규칙을 검증할 수 없다. 그래서 diff 500줄 규칙을 알면서도 한 스텝으로 둔다. 대신 표면을 좁혀 일괄 재정렬 API는 넣지 않고 사진별 `sort_order` 지정만 지원한다.

### 목표

갤러리 생성·수정·보관·복원과 사진 추가·수정·보관·복원을 구현하고, 커버 사진이 항상 같은 갤러리의 활성 사진을 가리키게 만든다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/church/gallery/index.ts`
- `backend/src/church/gallery/gallery.errors.ts`
- `backend/src/church/gallery/gallery.service.ts`
- `backend/src/church/gallery/gallery.service.spec.ts`
- `backend/src/church/gallery/gallery-photo.service.ts`
- `backend/src/church/gallery/gallery-photo.service.spec.ts`
- `backend/src/church/church.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-17-gallery-photo.md`

### 기술 기본값

1. 권한은 [정책 §9.5](../현암교회-정책.md) 파일 참조 콘텐츠 권한을 그대로 쓴다. 갤러리와 사진 모두 `FileObject`를 참조하는 미디어 자료다. P3-15의 `church-content.authorization.ts`를 재사용한다.
2. 사진의 소유자 판정은 사진이 속한 갤러리의 `created_by_user_id`로 한다. Photo에는 작성자 컬럼이 없다.
3. `cover_photo_id`는 **같은 갤러리의 활성 Photo**만 가리킬 수 있다. 다른 갤러리의 사진이나 보관된 사진은 거절한다. DB에는 이 규칙의 제약이 없으므로 앱이 유일한 방어선이다.
4. 커버 사진을 보관하면 같은 트랜잭션에서 갤러리의 `cover_photo_id`를 null로 정리한다. 그러지 않으면 갤러리가 보관된 사진을 커버로 계속 가리킨다.
5. 갤러리 보관은 사진을 건드리지 않는다. [데이터모델 §7.7](../현암교회-데이터모델.md)이 "Gallery 삭제 시 사진을 물리 Cascade하지 않는다"고 정하고 소프트 연동 삭제는 문서에 없다. 사진의 `deleted_at`은 사진 자신의 보관으로만 바뀐다.
6. 보관된 갤러리에는 사진을 추가·수정할 수 없다. 갤러리를 복원하면 개별 보관하지 않은 사진이 그대로 다시 보인다.
7. `sort_order`는 INT32 범위 정수이며 갤러리 안에서 중복을 허용한다. 스키마에 유일 제약이 없고 문서도 요구하지 않는다. 조회 정렬은 P4에서 `(sort_order, id)`로 고정한다.
8. `caption`은 null 또는 1~500자다. 제목은 1~250자, 설명은 null 또는 1자 이상이다.
9. 사진 추가·파일 교체 시 `FileObject`는 활성이어야 한다. 사진 보관은 `FileObject`를 건드리지 않는다.
10. 보관·복원은 `deleted_at` 조건부 `updateMany` CAS다. 앞선 콘텐츠 스텝과 같은 규약이다.
11. AuditLog는 기록하지 않는다. 앞선 콘텐츠 스텝과 같은 근거다.

### 작업 내용

- [ ] 갤러리 생성·수정·커버 지정·보관·복원을 구현한다.
- [ ] 사진 추가·수정·보관·복원과 커버 정리 규칙을 구현한다.
- [ ] 다른 갤러리 사진 커버·보관된 사진 커버·보관 갤러리 사진 추가·삭제된 파일·권한·CAS 충돌을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- 갤러리 보관 시 사진 연동 삭제
- 사진 보관 시 `FileObject` 삭제
- 일괄 재정렬 API 선행
- Controller·Guard 배선, OpenAPI, 프론트 선행

### 완료 조건

```text
npm --prefix backend test -- --runInBand church/gallery
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 권한은 [정책 §9.5](../현암교회-정책.md)를 재사용하고 커버·연동 규칙은 [데이터모델 §7.7](../현암교회-데이터모델.md)에서 도출한다.

---

## 구현 보고 (Claude, 2026-08-04)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/church/gallery/gallery.errors.ts` | 갤러리 집합체 불변식 오류 |
| `backend/src/church/gallery/gallery.service.ts` | 갤러리 생성·수정·커버 지정·보관·복원, 사진 서비스가 쓰는 공통 조회·권한 helper |
| `backend/src/church/gallery/gallery.service.spec.ts` | 갤러리 테스트 13개 |
| `backend/src/church/gallery/gallery-photo.service.ts` | 사진 추가·수정·보관·복원과 커버 정리 |
| `backend/src/church/gallery/gallery-photo.service.spec.ts` | 사진 테스트 17개 |
| `backend/src/church/gallery/index.ts` | 배럴 |
| `backend/src/church/church.module.ts` | provider·export 등록. 서비스 목록을 상수로 정리 |
| `docs/현암교회-정책.md` | §9.7 갤러리·사진 신설 |
| `docs/현암교회-구현계획.md` | P3-17 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장·교회 콘텐츠 묶음 완료 기록 |
| `docs/작업지시/P3-17-gallery-photo.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand church/gallery  → 2 suites / 30 tests 통과
npm --prefix backend run lint                            → 통과
npm --prefix backend run build                           → 통과
npm run gate (저장소 루트)                                 → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       63 suites / 610 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                         → 통과
DB 연결·migration 적용·seed 실행                           → 0건
```

### 지시서와 달라진 점

- `church.module.ts`의 provider·export 목록이 같은 배열을 두 번 적는 형태였다. 서비스가 9개로 늘어 상수 하나로 묶었다. 산출물 목록 안의 파일이고 동작은 같다.

### 판단이 필요했던 지점

- **500줄 규칙보다 집합체 경계를 우선했다.** 커버 규칙이 Gallery와 Photo에 걸쳐 있어 Photo 없이 Gallery만 먼저 구현하면 커버 불변식을 검증할 수 없다. 대신 일괄 재정렬 API를 빼서 표면을 줄였다.
- **갤러리 보관이 사진을 건드리지 않게 했다.** [데이터모델 §7.7](../현암교회-데이터모델.md)은 물리 Cascade만 금지하고 소프트 연동 삭제는 언급하지 않는다. `User -> CafeAccount`처럼 명시된 연동 삭제만 구현하는 것이 이 저장소의 규약이라 사진은 그대로 두었다. 복원이 단순해지고 되돌릴 수 없는 변경이 생기지 않는다.
- **커버 정리는 보관 CAS 성공 뒤에만 한다.** 경쟁으로 CAS가 실패하면 커버를 건드리지 않는다. 다른 요청이 이미 보관하고 커버를 정리했을 수 있어 중복으로 비우면 그 사이 새로 지정된 커버를 지울 수 있다. CAS 실패 시 커버가 그대로인 것을 테스트로 고정했다.
- **복원이 커버를 되돌리지 않는다.** 사진을 복원해도 예전 커버 상태를 복구하지 않는다. 커버 지정은 명시적 작업이며, 보관 사이에 다른 커버가 지정됐을 수 있다.
- **사진 권한을 갤러리 작성자로 판정했다.** Photo에 작성자 컬럼이 없어 본인·타인 구분의 기준이 필요했다. 갤러리가 집합체의 최상위이므로 갤러리 작성자를 소유자로 본다.
- **`sort_order` 중복과 음수를 허용했다.** 스키마에 유일 제약이 없고 문서도 요구하지 않는다. 앞에 끼워 넣기를 음수로 처리할 수 있어 실용적이다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 사진 일괄 재정렬 API | P4 REST 계약 |
| 갤러리·사진 목록 조회와 `(sort_order, id)` 정렬 구현 | P4 REST 계약 |
| 기술스펙 §8.2에 갤러리·사진 쓰기 API 행 보완 | P4 API 스텝 |
| `backend/src/church/index.ts` 배럴이 하위 모듈을 내보내지 않음 | 배럴을 쓰는 스텝 |

### 판정

- 완료
