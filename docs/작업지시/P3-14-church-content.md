# P3-14 · 교회 게시 콘텐츠 lifecycle

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-13 완료 |
| 브랜치 | `codex/p3-14-church-content` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-04)

### 범위

[기술스펙 §8.1](../현암교회-기술스펙.md) `공지·자유게시판`의 서비스 계층만 구현한다. Controller·Guard 배선은 P4다.

[기술스펙 §14](../현암교회-기술스펙.md) 구현 순서 항목 11 `교회 콘텐츠·ChurchMedia·파일 권한` 중 파일을 참조하지 않는 Notice·CommunityPost를 먼저 끊었다. 파일 참조 콘텐츠(Bulletin·ChurchMedia·ResourceFile)와 Gallery·Photo는 `FileObject` 연결과 CHECK 불변식이 더해져 diff 500줄 규칙을 넘기므로 P3-15·P3-16으로 나눈다.

### 목표

Notice는 미디어 권한 정책으로, CommunityPost는 작성자 본인 또는 권한자 정책으로 생성·수정·보관·복원을 처리한다. 활성 판정은 `deleted_at` 단독이며 모든 권한은 요청 시점의 활성 grant와 현재 직책으로 재확인한다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/church/church.module.ts`
- `backend/src/church/content/index.ts`
- `backend/src/church/content/church-content.errors.ts`
- `backend/src/church/content/notice.service.ts`
- `backend/src/church/content/notice.service.spec.ts`
- `backend/src/church/content/community-post.service.ts`
- `backend/src/church/content/community-post.service.spec.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-14-church-content.md`

### 기술 기본값

1. Notice 권한은 [permission.types.ts](../../backend/src/identity/auth/permission.types.ts)의 기존 코드를 GLOBAL scope로 사용한다. 새 permission code를 만들지 않는다.

   | 작업 | 요구 |
   |---|---|
   | 생성 | `MEDIA_UPLOAD` |
   | 수정 | 본인 글은 `MEDIA_EDIT_OWN`, 타인 글은 `MEDIA_EDIT_ANY` |
   | 보관 | `MEDIA_ARCHIVE` |
   | 복원 | 현재 직책 레벨 100 |

2. `MEDIA_PUBLISH`는 쓰지 않는다. Notice에 초안·게시 상태 컬럼이 없어 게시 개념이 존재하지 않는다.
3. CommunityPost는 활성 User면 작성할 수 있다. 수정은 본인 또는 `MEDIA_EDIT_ANY`, 보관은 본인 또는 `MEDIA_ARCHIVE`, 복원은 직책 레벨 100이다.
4. 복원은 삭제된 행을 대상으로 하므로 조회에서 `deleted_at`을 필터하지 않고 `deleted_at IS NOT NULL`을 요구한다. 이미 활성인 행의 복원은 거절한다.
5. 제목은 1~250자, 본문은 1자 이상이며 앞뒤 공백을 제거한다. `is_pinned`은 노출 순서 속성이라 활성 여부와 무관하다.
6. AuditLog는 기록하지 않는다. [정책](../현암교회-정책.md)이 AuditLog를 요구하는 대상은 권한 변경과 keeper 주문 전이이며 교회 게시 콘텐츠는 포함하지 않는다. 필요하면 P4 API 스텝에서 문서를 먼저 고친다.
7. 삭제된 작성자의 글은 보존한다. 작성자 활성 여부는 작성·수정 권한 판정에만 쓴다.

### 작업 내용

- [ ] `church/content` 모듈과 도메인 오류를 만든다.
- [ ] Notice 생성·수정·보관·복원을 권한 판정과 함께 구현한다.
- [ ] CommunityPost 생성·수정·보관·복원을 본인 또는 권한자 판정과 함께 구현한다.
- [ ] 권한 없음·비활성 User·이미 삭제·이미 활성·입력 검증을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- Controller·Guard 배선, OpenAPI, 프론트 선행
- Bulletin·ChurchMedia·ResourceFile·Gallery·Photo 선행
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

없음. 권한 코드 대응은 기존 `PERMISSION_CODES`와 [정책 §9.3](../현암교회-정책.md)의 위임 범위 서술에서 도출했고 새 운영값을 만들지 않는다.

---

## 구현 보고 (Claude, 2026-08-04)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/church/content/church-content.errors.ts` | 입력·권한·미발견·충돌 4개 도메인 오류 |
| `backend/src/church/content/notice.service.ts` | 공지 생성·수정·보관·복원 |
| `backend/src/church/content/notice.service.spec.ts` | 공지 테스트 18개 |
| `backend/src/church/content/community-post.service.ts` | 자유게시판 생성·수정·보관·복원 |
| `backend/src/church/content/community-post.service.spec.ts` | 자유게시판 테스트 15개 |
| `backend/src/church/content/index.ts` | 배럴 |
| `backend/src/church/church.module.ts` | 두 서비스 provider·export 등록 |
| `docs/현암교회-정책.md` | §9.4 교회 게시 콘텐츠 권한 신설 |
| `docs/현암교회-구현계획.md` | P3-14 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장·후속 스텝 분할 |
| `docs/작업지시/P3-14-church-content.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand church/content  → 2 suites / 33 tests 통과
npm --prefix backend run lint                            → 통과
npm --prefix backend run build                           → 통과
npm run gate (저장소 루트)                                 → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       56 suites / 507 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                         → 통과
DB 연결·migration 적용·seed 실행                           → 0건
```

### 지시서와 달라진 점

- 완료 조건의 Jest 패턴을 `church-content`에서 `church/content`로 고쳤다. spec 파일명이 `notice.service.spec.ts`·`community-post.service.spec.ts`라 원래 패턴은 어떤 spec도 잡지 못한다.
- 진행 원장의 P3-14 항목을 실제 범위로 좁히면서 P3-15~P3-18 후속 스텝을 원장에 추가했다.

### 판단이 필요했던 지점

- **권한 조회를 transaction client로 했다.** `PermissionGrantService`는 `this.prisma`를 쓰므로 transaction 밖에서 조회한다. [team-organization.service.ts](../../backend/src/church/teams/team-organization.service.ts)가 같은 이유로 transaction 안에서 `userPermissionGrant.findFirst`를 직접 부르고 있어 그 선례를 따랐다. 권한 판정과 쓰기가 같은 스냅샷을 본다.
- **복원 조회는 `deleted_at`을 필터하지 않는다.** 복원 대상은 삭제된 행이므로 `deleted_at: { not: null }`로 찾는다. 활성 행을 복원 요청하면 미발견으로 처리되고, 조회 후 경쟁이 나면 CAS `count !== 1`이 충돌로 잡는다.
- **복원에 미디어 권한을 인정하지 않았다.** [정책 §9.3](../현암교회-정책.md)이 "전역·복원·재위임 권한은 레벨 100 이상만 부여한다"고 하므로 `MEDIA_ARCHIVE` 보유자여도 레벨 100이 없으면 복원하지 못한다. 테스트로 고정했다.
- **AuditLog를 쓰지 않았다.** 정책이 AuditLog를 요구하는 대상은 권한 변경과 keeper 주문 전이뿐이다. 문서에 없는 기록을 임의로 추가하지 않았다.
- **작성자 삭제와 글 보존을 분리했다.** 삭제된 User의 글은 그대로 두고, 활성 여부는 작성·수정 시점의 actor 판정에만 쓴다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

1. 지시서 완료 조건의 Jest 패턴이 어떤 spec도 잡지 못했다. `church/content`로 고쳤다.
2. 진행 원장의 P3-14 항목명이 실제 구현 범위(교회 게시 콘텐츠)보다 훨씬 넓었다. 범위를 좁히고 나머지를 P3-15~P3-18로 분할했다.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| Notice·CommunityPost 목록 조회·페이지네이션·정렬 | P4 REST 계약 |
| Controller·Guard 배선과 `verify:guards` live 활성화 | P4 |
| 교회 콘텐츠 AuditLog 필요 여부 판단 | P4 API 스텝에서 문서 먼저 |
| `backend/src/church/index.ts` 배럴이 `./content`를 내보내지 않음 | 배럴을 쓰는 스텝 |

### 판정

- 완료
