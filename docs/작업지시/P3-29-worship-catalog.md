# P3-29 · 곡·예배 회차 관리

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-28 완료 |
| 브랜치 | `codex/p3-29-worship-catalog` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

콘티가 참조하는 `Song`과 `ServiceOccurrence`의 등록·수정·보관·복원을 구현한다. 2026-08-05 사용자 결정으로 관리 주체가 확정돼 진행한다.

지금까지 콘티는 두 모델을 **참조·검증만** 했다. 등록 경로가 없어 실제로는 콘티에 곡을 넣을 수 없었다. 이 스텝이 그 구멍을 메운다.

### 권한

원장 `확정된 결정`의 2026-08-05 `곡·예배 회차 관리`를 따른다.

| 대상 | 요구 | 근거 |
|---|---|---|
| `Song` | `ORG_MANAGE` grant. scope는 묻지 않는다 | 곡 목록은 특정 조직 소유가 아니다. 조직을 관리하는 사람이면 곡을 등록한다 |
| `ServiceOccurrence` | 현재 직책 레벨 80 이상 | 예배 일정은 교회 전체 정보다 |

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/shared/worship-authorization.ts`
- `backend/src/worship/shared/worship-authorization.spec.ts`
- `backend/src/worship/catalog/index.ts`
- `backend/src/worship/catalog/song.service.ts`
- `backend/src/worship/catalog/song.service.spec.ts`
- `backend/src/worship/catalog/service-occurrence.service.ts`
- `backend/src/worship/catalog/service-occurrence.service.spec.ts`
- `backend/src/worship/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-29-worship-catalog.md`

### 기술 기본값

1. `Song` 권한은 scope를 묻지 않는 `ORG_MANAGE` 조회다. `worship/shared`에 helper를 더한다. 기존 `requireOrganizationManageGrant`는 특정 조직을 요구하므로 재사용할 수 없다.
2. 직책 레벨 판정 helper도 `worship/shared`에 더한다. `identity/positions`의 `PositionLevelService`는 Nest `ForbiddenException`을 던지고 transaction client를 받지 않아 도메인 서비스에서 쓸 수 없다. `church/content`에도 같은 판정이 있으나 그쪽은 `ChurchContentForbiddenError`를 던진다. 오류 타입이 API 계약이므로 worship 전용으로 둔다. 세 곳의 중복은 DEFER로 올린다.
3. `Song.title`은 1~200자, `artist`·`default_key`는 null 또는 1~150자·1~20자, `note`는 null 또는 1자 이상이다.
4. `Song.tags`는 문자열 배열 또는 null이다. 스키마는 `Json?`이라 무엇이든 담기지만 형식을 정하지 않으면 조회·필터를 만들 수 없다. 각 항목은 1~50자이며 앞뒤 공백을 제거하고 중복을 제거한다. 빈 배열은 null로 저장한다.
5. `ServiceOccurrence.title`은 1~150자, `service_type`·`location`은 null 또는 1~80자·1~150자다. `starts_at`은 `DATETIME(3)`이라 날짜 정규화를 하지 않고 받은 시각을 그대로 저장한다.
6. 보관·복원은 `deleted_at` 조건부 `updateMany` CAS다. 앞선 스텝과 같은 규약이다.
7. 보관은 이미 참조 중인 콘티를 건드리지 않는다. 콘티 항목의 FK는 `Restrict`이며 소프트 삭제라 깨지지 않는다. 새로 연결할 때만 활성 여부를 확인한다. P3-18의 `requireActiveSong`이 이미 그렇게 동작한다.
8. AuditLog는 기록하지 않는다.

### 작업 내용

- [ ] scope 없는 `ORG_MANAGE` 판정과 직책 레벨 판정 helper를 만든다.
- [ ] `Song` 등록·수정·보관·복원과 태그 정규화를 구현한다.
- [ ] `ServiceOccurrence` 등록·수정·보관·복원을 구현한다.
- [ ] 권한 경계, 태그 정규화, 입력 검증, CAS 충돌을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- 보관 시 참조 중인 콘티 항목 변경
- 곡 목록 검색·페이지네이션 선행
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

없음. 관리 주체는 2026-08-05 사용자 결정으로 확정됐다.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/shared/worship-authorization.ts` | scope 없는 `ORG_MANAGE` 판정, 직책 레벨 판정 |
| `backend/src/worship/shared/worship-authorization.spec.ts` | helper 테스트 6개 추가 |
| `backend/src/worship/catalog/song.service.ts` | 곡 등록·수정·보관·복원, 태그 정규화 |
| `backend/src/worship/catalog/song.service.spec.ts` | 테스트 17개 |
| `backend/src/worship/catalog/service-occurrence.service.ts` | 예배 회차 등록·수정·보관·복원 |
| `backend/src/worship/catalog/service-occurrence.service.spec.ts` | 테스트 13개 |
| `backend/src/worship/catalog/index.ts` | 배럴 |
| `backend/src/worship/index.ts`·`worship.module.ts` | provider·export 등록 |
| `docs/현암교회-정책.md` | §9.18 곡·예배 회차 관리 신설 |
| `docs/현암교회-구현계획.md` | P3-29 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 |
| `docs/작업지시/P3-29-worship-catalog.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 21 suites / 303 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       84 suites / 913 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **`Song` 권한에서 scope를 묻지 않았다.** 곡 목록은 특정 조직 소유가 아니다. 기존 `requireOrganizationManageGrant`는 조직 ID를 요구하는데, 곡에는 넘길 조직이 없다. scope 조건 없이 `ORG_MANAGE` 존재만 보는 helper를 새로 뒀다.
- **직책 레벨 helper를 worship에 새로 만들었다.** `identity/positions`의 `PositionLevelService`는 Nest `ForbiddenException`을 던지고 transaction client를 받지 않는다. `church/content`에도 같은 판정이 있으나 그쪽은 `ChurchContentForbiddenError`를 던진다. 오류 타입이 API 계약이라 도메인마다 자기 오류를 던져야 한다. 세 곳 중복은 DEFER로 올렸다.
- **`ServiceOccurrence`는 권한 테이블을 아예 조회하지 않는다.** 직책 레벨만 본다. `ORG_MANAGE`를 가진 팀장이 예배 일정을 고칠 수 없다는 결정을 코드로 드러내려고, 권한 조회가 일어나지 않는 것을 테스트로 고정했다.
- **`tags` 형식을 문자열 배열로 정했다.** 스키마가 `Json?`이라 무엇이든 담기지만 형식을 정하지 않으면 조회·필터를 만들 수 없다. 정규화 규칙(공백 제거·중복 제거·빈 배열은 null)을 정책 문서에 적었다.
- **빈 배열과 null을 같게 다뤘다.** 태그를 모두 지운 상태와 처음부터 없던 상태를 구분할 이유가 없다. 둘 다 `DbNull`로 저장해 조회 조건이 갈라지지 않게 했다.
- **`starts_at`을 정규화하지 않았다.** 콘티·편성의 `service_date`는 `DATE`라 서울 자정으로 고정하지만 이쪽은 `DATETIME(3)`이다. "8월 9일 오전 11시"의 시각이 의미를 갖는다.
- **보관이 참조를 건드리지 않는다.** 이미 콘티에 들어간 곡을 보관해도 그 콘티는 그대로다. 소프트 삭제라 FK가 깨지지 않고, 새로 연결할 때만 활성 여부를 본다. 참조 테이블을 만지지 않는 것을 테스트로 고정했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 직책 레벨 판정이 `identity/positions`·`church/content`·`worship/shared` 세 곳에 있다. 공통 위치로 모을지 판단 | 공통 정리 스텝 |
| `normalizeServiceDate`가 여전히 `church/content`에 있어 worship이 church를 import한다 | 공통 정리 스텝 |
| 곡 검색·태그 필터·페이지네이션 | P4 REST 계약 |
| 같은 제목·아티스트 곡의 중복 등록 방지 여부 | 운영 후 재평가 |

### 판정

- 완료
