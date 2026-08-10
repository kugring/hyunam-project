# P3-15 · 주보·자료실 콘텐츠 lifecycle

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-14 완료 |
| 브랜치 | `codex/p3-15-file-content` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-04)

### 범위

`FileObject`를 참조하는 콘텐츠 중 Bulletin·ResourceFile을 구현한다.

원래 P3-15는 ChurchMedia까지 셋이었으나 diff 500줄 규칙을 넘긴다. ChurchMedia는 `YOUTUBE_LINK | FILE` CHECK 불변식과 source 전환 규칙이 따로 있어 P3-16으로 분리하고, 이후 스텝 번호를 하나씩 밀었다.

Bulletin과 ResourceFile은 `제목 + 활성 FileObject 참조 + 작성자` 형태가 같으므로 권한 판정과 파일 참조 검증을 공통 모듈로 뽑아 세 번째 콘텐츠(P3-16)와 함께 쓴다.

### 목표

주보와 자료실 항목의 생성·수정·보관·복원을 미디어 권한 정책으로 처리한다. 참조하는 `FileObject`는 생성·수정 시점에 활성이어야 하고, 콘텐츠 보관이 `FileObject`를 건드리지 않는다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/church/content/church-content.authorization.ts`
- `backend/src/church/content/church-content.authorization.spec.ts`
- `backend/src/church/content/bulletin.service.ts`
- `backend/src/church/content/bulletin.service.spec.ts`
- `backend/src/church/content/resource-file.service.ts`
- `backend/src/church/content/resource-file.service.spec.ts`
- `backend/src/church/content/index.ts`
- `backend/src/church/church.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-15-file-content.md`

### 기술 기본값

1. 권한은 [정책 §9.3](../현암교회-정책.md) 미디어 권한 위임과 [기술스펙 §8.2](../현암교회-기술스펙.md)의 ChurchMedia 행에서 도출한다. 기술스펙 §8.2에는 주보·자료실의 쓰기 행이 없어 같은 미디어 정책을 적용한다.

   | 작업 | 요구 |
   |---|---|
   | 생성 | 직책 레벨 80 이상 **또는** `MEDIA_UPLOAD` GLOBAL grant |
   | 수정 | 본인 자료는 레벨 80 이상 또는 `MEDIA_EDIT_OWN`, 타인 자료는 레벨 90 이상 또는 `MEDIA_EDIT_ANY` |
   | 보관 | 직책 레벨 90 이상 또는 `MEDIA_ARCHIVE` |
   | 복원 | 직책 레벨 100. grant로는 복원할 수 없다 |

2. 직책 레벨과 grant는 OR다. [정책 §9.3](../현암교회-정책.md)이 "전도사 이상이 미디어 담당자를 지정할 수 있다"고 해서 위임을 직책의 대체 경로로 두기 때문이다. 복원만 [정책 §9.3](../현암교회-정책.md)의 "전역·복원·재위임 권한은 레벨 100 이상만 부여한다"에 따라 직책 단독이다.
3. 참조하는 `FileObject`는 생성·수정 시점에 `deleted_at IS NULL`이어야 한다. 삭제된 파일을 새로 연결하면 거절한다.
4. 콘텐츠 보관·복원은 `FileObject`를 변경하지 않는다. 파일은 여러 콘텐츠가 공유할 수 있고 [정책](../현암교회-정책.md)이 "삭제된 파일은 신규 다운로드를 차단하지만 blob과 참조 이력은 보존한다"고 정한다.
5. 제목은 1~250자, `ResourceFile.category`는 1~100자 또는 null, 설명은 null 또는 1자 이상이며 앞뒤 공백을 제거한다.
6. `Bulletin.service_date`는 `@db.Date`다. 입력 Date의 Asia/Seoul 기준 날짜를 UTC 자정으로 정규화해 저장한다.
7. 보관·복원은 `deleted_at` 조건부 `updateMany` CAS로 경쟁을 차단하고 `count !== 1`이면 충돌로 처리한다. P3-14와 같은 규약이다.
8. AuditLog는 기록하지 않는다. P3-14와 같은 근거다.

### 작업 내용

- [ ] 공통 권한 판정·파일 참조 검증 모듈을 만든다.
- [ ] Bulletin 생성·수정·보관·복원을 구현한다.
- [ ] ResourceFile 생성·수정·보관·복원을 구현한다.
- [ ] 레벨·grant OR 경로, 삭제된 파일, 이미 보관·활성, 입력 검증을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- ChurchMedia·Gallery·Photo 선행
- Controller·Guard 배선, OpenAPI, 프론트 선행
- 콘텐츠 보관 시 `FileObject` 삭제
- `is_active` 등 폐기 식별자 사용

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

없음. 주보·자료실 쓰기 권한은 [정책 §9.3](../현암교회-정책.md)의 미디어 권한 정책에서 도출했고 새 permission code나 운영값을 만들지 않는다. 기술스펙 §8.2에 쓰기 행이 없는 것은 DEFER로 올려 P4에서 문서를 보완한다.

---

## 구현 보고 (Claude, 2026-08-04)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/church/content/church-content.authorization.ts` | 레벨 OR 위임 권한 판정, 활성 파일 검증, 입력·DATE 정규화 |
| `backend/src/church/content/church-content.authorization.spec.ts` | 공통 모듈 테스트 15개 |
| `backend/src/church/content/bulletin.service.ts` | 주보 생성·수정·보관·복원 |
| `backend/src/church/content/bulletin.service.spec.ts` | 주보 테스트 16개 |
| `backend/src/church/content/resource-file.service.ts` | 자료실 생성·수정·보관·복원 |
| `backend/src/church/content/resource-file.service.spec.ts` | 자료실 테스트 14개 |
| `backend/src/church/content/index.ts` | 배럴 |
| `backend/src/church/church.module.ts` | 두 서비스 provider·export 등록 |
| `docs/현암교회-정책.md` | §9.5 파일 참조 콘텐츠 권한 신설 |
| `docs/현암교회-구현계획.md` | P3-15 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 재분할 |
| `docs/작업지시/P3-15-file-content.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand church/content  → 5 suites / 78 tests 통과
npm --prefix backend run lint                            → 통과
npm --prefix backend run build                           → 통과
npm run gate (저장소 루트)                                 → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       59 suites / 552 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                         → 통과
DB 연결·migration 적용·seed 실행                           → 0건
```

### 지시서와 달라진 점

- ChurchMedia를 이 스텝에서 뺐다. 셋을 함께 넣으면 diff 500줄 규칙을 넘긴다. 원장에서 ChurchMedia를 P3-16으로 만들고 이후 스텝 번호를 하나씩 밀었다.
- P3-14의 `NoticeService`·`CommunityPostService`는 자체 권한 판정을 그대로 둔다. 두 서비스는 미디어 권한 정책이 아니라 permission code 단독 정책이라 공통 모듈과 판정 규칙이 다르다.

### 판단이 필요했던 지점

- **레벨과 위임을 OR로 묶었다.** [기술스펙 §8.2](../현암교회-기술스펙.md)가 ChurchMedia에 "레벨 80+ 또는 위임"이라고 적어 두었고, [정책 §9.3](../현암교회-정책.md)이 위임을 직책의 대체 경로로 설명한다. 복원만 §9.3의 "전역·복원·재위임 권한은 레벨 100 이상만 부여한다"에 따라 직책 단독으로 두고, 위임 grant 보유자가 복원하지 못하는 것을 테스트로 고정했다.
- **직책 행이 삭제된 경우.** User–ChurchPosition 관계는 필수라 관계 자체는 null이 아니지만 직책 행은 삭제될 수 있다. 이때 레벨을 인정하지 않고 위임 grant 경로만 남긴다. 삭제된 직책의 레벨을 그대로 인정하면 소프트 삭제가 권한 회수로 이어지지 않는다.
- **DATE 정규화.** `service_date`는 `@db.Date`라 시각이 없다. 서버 지역 시간대에 따라 하루가 밀리는 것을 막으려고 Asia/Seoul 기준 날짜를 UTC 자정으로 고정했다. 08-04 23:00 UTC(= 08-05 08:00 KST)가 08-05로 저장되는 것을 테스트로 고정했다.
- **보관이 파일을 건드리지 않는다.** 하나의 `FileObject`를 여러 콘텐츠가 참조할 수 있어 콘텐츠 보관으로 파일을 삭제하면 다른 콘텐츠가 깨진다. 보관 경로에서 `fileObject` 조회가 일어나지 않는 것을 테스트로 고정했다.
- **빈 문자열과 null의 구분.** 설명·분류는 null로 비울 수 있지만 공백만 있는 문자열은 거절한다. 의도한 삭제와 실수를 구분하기 위해서다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

1. 초안 범위가 diff 500줄 규칙을 넘겼다. ChurchMedia를 P3-16으로 분리하고 원장을 재분할했다.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| 기술스펙 §8.2에 주보·자료실의 쓰기 API 행이 없다. 권한을 정책 §9.3에서 도출했으므로 표를 보완해야 한다 | P4 API 스텝 |
| Notice·CommunityPost를 공통 권한 모듈로 통합할지 판단 | P4 |
| Bulletin·ResourceFile 목록 조회·분류 필터·페이지네이션 | P4 REST 계약 |
| `backend/src/church/index.ts` 배럴이 `./content`를 내보내지 않음 | 배럴을 쓰는 스텝 |

### 판정

- 완료
