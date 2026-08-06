# P4-05 · 파일 Guard (FileAccessGuard)

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-04 완료 |
| 브랜치 | `codex/p4-05-file-guards` |
| 상태 | 완료 |

> 구 표기 `P4-03c`. 2026-08-06 순번 재정렬로 **P4-05**.

---

## 지시서 (Claude, 2026-08-06)

### 범위

[P4-00 계획](P4-00-계획.md) Guard 순번의 마지막이다. `FileAccessGuard` 한 개와 판정 helper를 만든다. `FileObject` 영속화·업로드 API는 P4-11이다.

| Guard | 기술스펙 §12 | 이 스텝의 해석 |
|---|---|---|
| `FileAccessGuard` | FileObject scope·직책·팀·위임 | 활성 `FileObject`의 `access_scope`별 판정. `TEAM_MEMBER`는 스키마에 team FK가 없어 콘티 역참조로 조직을 모은다 |

### 입력

- `docs/현암교회-기술스펙.md` §10.1·§12
- `docs/현암교회-아키텍처결정.md` §11.1·§11.2
- `docs/현암교회-데이터모델.md` §7.1 FileObject
- `docs/현암교회-정책.md` §13 파일
- `backend/src/worship/access/worship-org-access.ts` (팀 열람 판정 재사용)
- `backend/prisma/schema.prisma` `FileObject`·`FileAccessScope`

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/common/files/file-access.ts`
- `backend/src/common/files/file-access.spec.ts`
- `backend/src/common/files/file-access.metadata.ts`
- `backend/src/common/files/file-access.guard.ts`
- `backend/src/common/files/file-access.guard.spec.ts`
- `backend/src/common/files/files.module.ts`
- `backend/src/common/files/index.ts`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-05-file-guards.md`

### 기술 기본값

1. **JWT principal 전제.** `JwtAuthGuard`가 먼저 돈다. `PUBLIC`도 인증된 사용자에게만 연다(익명 공개 URL은 이 스텝 밖).
2. **삭제된 파일은 403.** 존재 여부를 404로 구분하지 않는다.
3. **업로더는 항상 통과.** `uploaded_by_user_id`가 principal과 같고 파일이 활성이면 scope와 무관하게 메타/다운로드를 허용한다.
4. **`PUBLIC`:** 활성 + 인증이면 통과.
5. **`POSITION_LEVEL`:** 현재 직책 레벨 ≥ `minimum_authority_level`. 최소 레벨이 null이면 거부(잘못된 행).
6. **`TEAM_MEMBER`:** `FileObject`에 team FK가 없다. 활성 `PraiseSetlistItem.source_score_file_id`·`ChoirSetlistPiece.score_file_id`·`PracticeItemVersion.source_file_id`(방→조직)·`PracticeRender.file_id`(방→조직)로 조직을 모은다. 하나라도 `canAccessWorshipOrganization`이면 통과. 역참조가 하나도 없으면 업로더 또는 레벨 90+만 통과.
7. **route param.** `@RequireFileAccess('id')`. metadata 없으면 fail-closed.
8. **모듈.** `FilesModule`이 `IdentityModule`을 import한다. 판정 함수는 `@/worship/access`의 `canAccessWorshipOrganization`을 재사용한다(Nest 순환 import 없음).

### 작업 내용

- [x] 파일 접근 판정 helper와 조직 역참조를 만든다.
- [x] `FileAccessGuard`·metadata·테스트를 만든다.
- [x] 모듈 등록·export.
- [x] 기술스펙 §10.1·§12 보강.
- [x] gate 통과·보고·원장.

### 금지

- 컨트롤러·DTO·`FileObject` 영속화 서비스 (P4-11)
- `verify:guards` live (P4-26)
- DB 연결·migration·seed
- 레거시 경로·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/common/files
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-06)

### 산출물

- `backend/src/common/files/file-access.ts`
- `backend/src/common/files/file-access.spec.ts`
- `backend/src/common/files/file-access.metadata.ts`
- `backend/src/common/files/file-access.guard.ts`
- `backend/src/common/files/file-access.guard.spec.ts`
- `backend/src/common/files/files.module.ts`
- `backend/src/common/files/index.ts`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-05-file-guards.md`

### 게이트

| 명령 | 결과 |
|---|---|
| `npm --prefix backend test -- --runInBand src/common/files` | 5 suites / 34 tests 통과 |
| `npm --prefix backend run lint` | 통과 |
| `npm --prefix backend run build` | 통과 |
| `npm run gate` | 통과 (backend 전체 1011 tests, docs·frontend 포함) |
| `git diff --check` | 통과 |
| DB 연결·migration·seed | 0건 |

### 지시서와 달라진 점

없음.

### 판단이 필요했던 지점

- **`TEAM_MEMBER`에 team FK가 없다.** 데이터모델·schema가 조직 ID를 갖고 있지 않아 콘티·연습 역참조로 조직을 모았다. FileObject 영속화(P4-11)에서 team scope를 행에 심을지 재평가할 수 있다(DEFER).

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | 없음 | — |
| DEFER | TEAM_MEMBER용 조직 FK를 FileObject에 둘지 | P4-11 |
| DEFER | 익명 PUBLIC 다운로드 | 필요 시 API 스텝 |
| DEFER | `verify:guards` live | P4-26 |
| DEFER | 컨트롤러에 Guard 적용 | P4-11 |
