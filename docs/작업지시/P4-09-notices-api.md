# P4-09 · 공지·자유게시판 API (`/church/notices`·`/church/community`)

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-08 완료 |
| 브랜치 | `codex/p4-09-notices-api` |
| 상태 | 완료 |

> 구 표기 `P4-07`. 순번 재정렬로 **P4-09**.

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §8.1 라우트 10개. 목록·상세 조회 서비스를 신설하고, 쓰기는 기존 `NoticeService`·`CommunityPostService`를 호출한다.

| Method | Path | Guard |
|---|---|---|
| GET | `/church/notices` | 공개 |
| GET | `/church/notices/:id` | 공개 |
| POST | `/church/notices` | JWT → NoticeService.create |
| PATCH | `/church/notices/:id` | JWT → update |
| DELETE | `/church/notices/:id` | JWT → archive |
| POST | `/church/notices/:id/restore` | JWT + PositionLevelGuard(100) → restore |
| GET | `/church/community` | 공개 |
| POST | `/church/community` | JWT → create |
| PATCH | `/church/community/:id` | JWT → update |
| DELETE | `/church/community/:id` | JWT → archive |

### 입력

- `docs/현암교회-기술스펙.md` §8.1
- `backend/src/church/content/notice.service.ts`
- `backend/src/church/content/community-post.service.ts`
- `docs/작업지시/P4-00-계획.md` §C

### 산출물

- `backend/src/church/content/notice-query.service.ts`
- `backend/src/church/content/notice-query.service.spec.ts`
- `backend/src/church/content/community-post-query.service.ts`
- `backend/src/church/content/community-post-query.service.spec.ts`
- `backend/src/church/content/notices.controller.ts`
- `backend/src/church/content/notices.controller.spec.ts`
- `backend/src/church/content/community.controller.ts`
- `backend/src/church/content/community.controller.spec.ts`
- `backend/src/church/content/dto/notices.dto.ts`
- `backend/src/church/content/dto/community.dto.ts`
- `backend/src/church/content/church-content-domain-errors.ts`
- `backend/src/church/content/index.ts`
- `backend/src/church/church.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§8.1 해석)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-09-notices-api.md`

### 기술 기본값

1. **공지 목록.** 활성만. 정렬: `is_pinned` desc → `id` desc. cursor=`id`. 응답: `id`·`title`·`content`·`is_pinned`·`created_by_user_id`.
2. **공지 상세.** 활성만. 없으면 404.
3. **자유게시판 목록.** 활성만. `id` desc. 필드: `id`·`title`·`content`·`author_user_id`. “공개 또는 JWT” → **공개 목록**.
4. **쓰기 응답.** lifecycle Record를 문자열 ID snake_case JSON으로 변환.
5. **community restore.** 스펙 라우트에 없으므로 이 스텝에서 HTTP로 올리지 않는다(서비스는 유지).
6. **오류 등록.** ChurchContent* 4종 HTTP 매핑.
7. **모듈.** ChurchModule이 IdentityModule을 import하고 컨트롤러를 등록.
8. **테스트·OpenAPI·gate.** DB 비연결.

### 금지

- 주보·미디어·갤러리 (P4-10)·파일 API (P4-11)
- DB migration·seed·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/church/content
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

- `backend/src/church/content/notice-query.service.ts` (+spec)
- `backend/src/church/content/community-post-query.service.ts` (+spec)
- `backend/src/church/content/notices.controller.ts` (+spec)
- `backend/src/church/content/community.controller.ts` (+spec)
- `backend/src/church/content/dto/notices.dto.ts`
- `backend/src/church/content/dto/community.dto.ts`
- `backend/src/church/content/church-content-domain-errors.ts`
- `backend/src/church/content/index.ts`
- `backend/src/church/church.module.ts`
- `backend/openapi.json` (라우트 20개)
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-09-notices-api.md`

### 게이트

| 명령 | 결과 |
|---|---|
| `npm --prefix backend test -- --runInBand src/church/content` | 113 tests 통과 |
| `npm --prefix backend run lint` | 통과 |
| `npm --prefix backend run build` | 통과 |
| `npm run gate` | 통과 (backend 전체 1059 tests) |
| DB 연결·migration·seed | 0건 |

### 지시서와 달라진 점

- 공지 목록 커서를 `id` 단독이 아니라 `[is_pinned, id]` 복합으로 두어 고정글 정렬과 정합시켰다.

### 판단이 필요했던 지점

- 자유게시판 “공개 또는 JWT” → 공개 목록으로 고정.

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | 없음 | — |
| DEFER | 주보·미디어·갤러리 API | P4-10 |
