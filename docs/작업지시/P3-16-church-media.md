# P3-16 · ChurchMedia lifecycle과 source 불변식

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-15 완료 |
| 브랜치 | `codex/p3-16-church-media` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-04)

### 범위

설교·특별집회 영상인 `ChurchMedia`의 서비스 계층을 구현한다. P3-15에서 분리한 스텝이다.

핵심은 `source_type`과 `external_url`·`file_id`의 배타 불변식이다. [init migration](../../backend/prisma/migrations/20260804000000_init/migration.sql)의 `chk_church_media_source`가 DB에서 이를 막지만, [P0 감사 수용 항목](../현암교회-구현진행.md)이 "CHECK·활성 유일성은 수동 migration과 앱 검증을 함께 사용"하도록 정했으므로 앱에서도 같은 규칙을 강제한다.

### 목표

ChurchMedia 생성·수정·보관·복원을 P3-15의 공통 미디어 권한 정책으로 처리하고, source 전환이 항상 CHECK를 만족하는 필드 조합만 쓰도록 만든다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/church/content/church-media.errors.ts`
- `backend/src/church/content/church-media-source.ts`
- `backend/src/church/content/church-media-source.spec.ts`
- `backend/src/church/content/church-media.service.ts`
- `backend/src/church/content/church-media.service.spec.ts`
- `backend/src/church/content/index.ts`
- `backend/src/church/church.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-16-church-media.md`

### 기술 기본값

1. 권한은 [정책 §9.5](../현암교회-정책.md) 파일 참조 콘텐츠 권한을 그대로 쓴다. P3-15의 `church-content.authorization.ts`를 재사용하고 새 권한 규칙을 만들지 않는다.
2. source 조합은 다음 둘만 허용한다. 그 밖의 조합은 DB에 닿기 전에 거절한다.

   | `source_type` | `external_url` | `file_id` |
   |---|---|---|
   | `YOUTUBE_LINK` | 필수 | 반드시 null |
   | `FILE` | 반드시 null | 필수 |

3. source 전환은 부분 수정을 허용하지 않는다. `source_type`을 바꾸면 새 source에 필요한 값을 함께 받아야 하고, 반대편 컬럼은 서비스가 null로 정리한다. 이렇게 해야 전환 도중 CHECK를 위반하는 중간 상태가 생기지 않는다.
4. `external_url`은 절대 `http`·`https` URL이며 1~1000자다. 호스트 allowlist는 두지 않는다. 문서가 허용 호스트를 정하지 않았고 임의로 정하면 운영값을 만드는 셈이기 때문이다. DEFER로 올린다.
5. `file_id`는 `FILE` source일 때 활성 `FileObject`여야 한다. P3-15의 `requireActiveFile`을 쓴다.
6. `service_date`는 P3-15와 같이 Asia/Seoul 날짜를 UTC 자정으로 정규화한다.
7. `media_type`은 `SERMON | SPECIAL_EVENT`이며 수정으로 바꿀 수 있다. 문서가 전환을 금지하지 않는다.
8. 보관·복원은 `deleted_at` 조건부 `updateMany` CAS이며 보관이 `FileObject`를 건드리지 않는다. P3-14·P3-15와 같은 규약이다.
9. AuditLog는 기록하지 않는다. 앞선 콘텐츠 스텝과 같은 근거다.

### 작업 내용

- [ ] source 조합 검증과 전환 규칙을 순수 함수로 구현한다.
- [ ] ChurchMedia 생성·수정·보관·복원을 구현한다.
- [ ] 잘못된 source 조합·전환·URL·삭제된 파일·권한·CAS 충돌을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- `external_url` 호스트 allowlist 임의 확정
- CHECK를 위반할 수 있는 부분 수정 허용
- Gallery·Photo·Worship 선행
- Controller·Guard 배선, OpenAPI, 프론트 선행

### 완료 조건

```text
npm --prefix backend test -- --runInBand church/content
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 권한은 [정책 §9.5](../현암교회-정책.md)를 재사용하고 source 불변식은 [데이터모델 §7.5](../현암교회-데이터모델.md)의 CHECK를 그대로 옮긴다.

---

## 구현 보고 (Claude, 2026-08-04)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/church/content/church-media.errors.ts` | source 불변식 위반 오류 |
| `backend/src/church/content/church-media-source.ts` | source 조합 해석·전환 규칙·URL 검증 순수 함수 |
| `backend/src/church/content/church-media-source.spec.ts` | source 테스트 11개 |
| `backend/src/church/content/church-media.service.ts` | ChurchMedia 생성·수정·보관·복원 |
| `backend/src/church/content/church-media.service.spec.ts` | 서비스 테스트 17개 |
| `backend/src/church/content/index.ts` | 배럴 |
| `backend/src/church/church.module.ts` | provider·export 등록 |
| `docs/현암교회-정책.md` | §9.6 ChurchMedia source 불변식 신설 |
| `docs/현암교회-구현계획.md` | P3-16 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 |
| `docs/작업지시/P3-16-church-media.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand church/content  → 7 suites / 106 tests 통과
npm --prefix backend run lint                            → 통과
npm --prefix backend run build                           → 통과
npm run gate (저장소 루트)                                 → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       61 suites / 580 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                         → 통과
DB 연결·migration 적용·seed 실행                           → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **source를 타입으로 강제했다.** `ChurchMediaSource`를 `YOUTUBE_LINK + externalUrl + fileId: null` 또는 `FILE + externalUrl: null + fileId`의 유니온으로 정의해, 잘못된 조합은 타입 수준에서 만들 수 없게 했다. 서비스는 이 타입을 거치지 않고 source 컬럼을 쓰지 않는다.
- **부분 수정을 막았다.** `source_type`만 바꾸는 요청을 허용하면 새 source에 필요한 값이 없어 CHECK를 위반한다. `source_type`을 바꾸면 새 값을 함께 요구하고, 서비스는 세 컬럼을 언제나 한 묶음으로 쓴다.
- **현재 source 값의 null 지정을 거절했다.** `externalUrl: null`로 YOUTUBE_LINK 영상의 URL을 지우면 어떤 source도 아닌 행이 된다. source를 비울 방법은 두지 않았다.
- **URL 호스트를 제한하지 않았다.** enum 이름이 `YOUTUBE_LINK`지만 어떤 호스트를 허용할지는 문서가 정하지 않았다. `youtu.be`·`youtube-nocookie.com`·`m.youtube.com`을 임의로 넣고 빼면 운영값을 만드는 셈이라 절대 http/https URL 검증까지만 하고 DEFER로 올렸다. `javascript:` 같은 스킴은 거절한다.
- **YOUTUBE_LINK는 FileObject를 조회하지 않는다.** 불필요한 질의를 없애고, 조회가 일어나지 않는 것을 테스트로 고정했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| `external_url` 허용 호스트 allowlist 확정 | 운영 정책 결정 시 |
| ChurchMedia 목록 조회·유형·기간 필터·페이지네이션 | P4 REST 계약 |
| 기술스펙 §8.2의 주보·자료실 쓰기 API 행 보완 | P4 API 스텝 |
| `backend/src/church/index.ts` 배럴이 `./content`를 내보내지 않음 | 배럴을 쓰는 스텝 |

### 판정

- 완료
