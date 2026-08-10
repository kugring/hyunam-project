# P4-11 · 파일 API와 FileObject 영속화 (`/files/*`)

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-10 완료 |
| 브랜치 | `codex/p4-11-files-api` |
| 상태 | 완료 |

> 구 표기 `P4-09`. 순번 재정렬로 **P4-11**.

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §10.1 라우트 5개. `FileObject` lifecycle 서비스를 신설하고, blob은 `FileStorageService`·`FileAccessGuard`를 배선한다.

| Method | Path | Guard |
|---|---|---|
| POST | `/files` | JWT — 활성 User 업로드 |
| GET | `/files/:id` | JWT + FileAccessGuard |
| GET | `/files/:id/download` | JWT + FileAccessGuard → stream |
| DELETE | `/files/:id` | JWT — 업로더 또는 레벨 90+ |
| POST | `/files/:id/restore` | JWT + PositionLevelGuard(100) |

### 입력

- `docs/현암교회-기술스펙.md` §10.1·§12
- `backend/src/common/files/*` (Storage·Guard·policy)
- `backend/prisma/schema.prisma` `FileObject`
- `docs/작업지시/P4-05-file-guards.md` DEFER

### 산출물

- `backend/src/common/files/file-object.service.ts`
- `backend/src/common/files/file-object.service.spec.ts`
- `backend/src/common/files/file-object.errors.ts`
- `backend/src/common/files/files.controller.ts`
- `backend/src/common/files/files.controller.spec.ts`
- `backend/src/common/files/dto/files.dto.ts`
- `backend/src/common/files/files-domain-errors.ts`
- `backend/src/common/files/files.module.ts`
- `backend/src/common/files/index.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-11-files-api.md`

### 기술 기본값

1. **업로드.** multipart field `file` 필수. 텍스트 필드: `access_scope`(기본 `PUBLIC`)·`minimum_authority_level`(POSITION_LEVEL일 때 1~100 필수)·`checksum`(선택, SHA-256 hex). MIME·크기·checksum은 Storage/policy가 검증.
2. **응답 메타.** `id`·`original_name`·`mime_type`·`size`(문자열)·`checksum`·`access_scope`·`minimum_authority_level`·`uploaded_by_user_id`. `storage_key`는 API에 노출하지 않는다.
3. **다운로드.** `@Res()`로 `Content-Type`·`Content-Disposition`·스트림. envelope 우회.
4. **삭제.** soft-delete. blob 보존. 업로더 또는 현재 직책 레벨 90+.
5. **복원.** 레벨 100. code/storage_key 충돌 없음(UK는 storage_key, 삭제 행과 활성 충돌 없음).
6. **TEAM_MEMBER 조직 FK.** 스키마 변경 없이 기존 역참조 Guard 유지(DEFER 유지).
7. **오류·OpenAPI·gate.** storage 오류·FileObject 오류 HTTP 등록. DB 비연결.

### 금지

- 연습방 API (P4-17+)
- DB migration·seed·레거시·금지 식별자
- storage_key·로컬 절대 경로 응답

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/common/files
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물

- `backend/src/common/files/file-object.service.ts` (+spec)
- `backend/src/common/files/file-object.errors.ts`
- `backend/src/common/files/files.controller.ts` (+spec)
- `backend/src/common/files/dto/files.dto.ts`
- `backend/src/common/files/files-domain-errors.ts`
- `backend/src/common/files/files.module.ts`
- `backend/src/common/files/index.ts`
- `backend/openapi.json` (라우트 31개)
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-11-files-api.md`

### 게이트

| 명령 | 결과 |
|---|---|
| `npm --prefix backend test -- --runInBand src/common/files` | 40 tests 통과 |
| `npm --prefix backend run lint` | 통과 |
| `npm --prefix backend run build` | 통과 |
| `npm run gate` | 통과 (backend 전체 1072 tests) |
| DB 연결·migration·seed | 0건 |

### 지시서와 달라진 점

- 없음. TEAM_MEMBER 조직 FK는 스키마 변경 없이 DEFER 유지.

### 판단이 필요했던 지점

- 삭제 권한: 업로더 또는 레벨 90+.

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | `size` OpenAPI BIGINT pattern | `ApiAmountProperty` |
| DEFER | TEAM_MEMBER용 조직 FK | 유지 |
| DEFER | Department·Other API | P4-12 |
