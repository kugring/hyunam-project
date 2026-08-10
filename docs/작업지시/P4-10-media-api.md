# P4-10 · 주보·미디어·자료실·갤러리 API (§8.2)

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-09 완료 |
| 브랜치 | `codex/p4-10-media-api` |
| 상태 | 완료 |

> 구 표기 `P4-08`. 순번 재정렬로 **P4-10**.

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §8.2 라우트 10개. 목록·상세 조회 서비스를 신설하고, ChurchMedia 쓰기는 기존 `ChurchMediaService`를 호출한다. 주보·자료실·갤러리 **쓰기 HTTP는 스펙에 없으므로 올리지 않는다**.

| Method | Path | Guard |
|---|---|---|
| GET | `/church/bulletins` | 공개 |
| GET | `/church/media` | 공개 |
| GET | `/church/media/:id` | 공개 |
| POST | `/church/media` | JWT → create |
| PATCH | `/church/media/:id` | JWT → update |
| DELETE | `/church/media/:id` | JWT → archive |
| POST | `/church/media/:id/restore` | JWT + PositionLevelGuard(100) |
| GET | `/church/resources` | 공개(메타데이터; 파일 스트리밍은 P4-11) |
| GET | `/church/galleries` | 공개 |
| GET | `/church/galleries/:id` | 공개(+활성 사진) |

### 입력

- `docs/현암교회-기술스펙.md` §8.2
- `backend/src/church/content/{bulletin,church-media,resource-file}.service.ts`
- `backend/src/church/gallery/gallery.service.ts`
- `docs/작업지시/P4-09-notices-api.md` (공개 목록·DTO 규약)

### 산출물

- `backend/src/church/content/bulletin-query.service.ts` (+spec)
- `backend/src/church/content/church-media-query.service.ts` (+spec)
- `backend/src/church/content/resource-file-query.service.ts` (+spec)
- `backend/src/church/content/bulletins.controller.ts` (+spec)
- `backend/src/church/content/church-media.controller.ts` (+spec)
- `backend/src/church/content/resources.controller.ts` (+spec)
- `backend/src/church/content/dto/bulletins.dto.ts`
- `backend/src/church/content/dto/church-media.dto.ts`
- `backend/src/church/content/dto/resources.dto.ts`
- `backend/src/church/content/church-content-domain-errors.ts` (`ChurchMediaSourceError` 등록)
- `backend/src/church/content/index.ts`
- `backend/src/church/gallery/gallery-query.service.ts` (+spec)
- `backend/src/church/gallery/galleries.controller.ts` (+spec)
- `backend/src/church/gallery/dto/galleries.dto.ts`
- `backend/src/church/gallery/index.ts`
- `backend/src/church/church.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-10-media-api.md`

### 기술 기본값

1. **목록 cursor.** `id` 내림차순(주보는 `service_date` desc → `id` desc, 커서는 `[service_date(YYYY-MM-DD), id]`). limit 기본 20.
2. **날짜.** `service_date`는 API에서 `YYYY-MM-DD` 문자열. BIGINT ID는 문자열.
3. **미디어 본문.** `media_type`·`title`·`service_date`·`source_type`·`external_url`·`file_id`·`description`. source 배타는 lifecycle이 검증.
4. **갤러리 상세.** 앨범 필드 + `photos[]`(`id`·`file_id`·`caption`·`sort_order`), 활성만, `sort_order` asc·`id` asc.
5. **자료실 “접근 범위”.** 목록 메타는 공개. 파일 바이트 접근은 P4-11 `FileAccessGuard`.
6. **오류.** `ChurchMediaSourceError` → 400.
7. **테스트·OpenAPI·gate.** DB 비연결.

### 금지

- 파일 업로드·스트리밍 (P4-11)
- 주보·자료실·갤러리 쓰기 HTTP
- DB migration·seed·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/church/content src/church/gallery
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

- `backend/src/church/content/bulletin-query.service.ts` (+spec)
- `backend/src/church/content/church-media-query.service.ts` (+spec)
- `backend/src/church/content/resource-file-query.service.ts` (+spec)
- `backend/src/church/content/bulletins.controller.ts`
- `backend/src/church/content/church-media.controller.ts` (+spec)
- `backend/src/church/content/resources.controller.ts`
- `backend/src/church/content/dto/bulletins.dto.ts`
- `backend/src/church/content/dto/church-media.dto.ts`
- `backend/src/church/content/dto/resources.dto.ts`
- `backend/src/church/content/church-content-domain-errors.ts`
- `backend/src/church/content/index.ts`
- `backend/src/church/gallery/gallery-query.service.ts` (+spec)
- `backend/src/church/gallery/galleries.controller.ts`
- `backend/src/church/gallery/dto/galleries.dto.ts`
- `backend/src/church/gallery/index.ts`
- `backend/src/church/church.module.ts`
- `backend/openapi.json` (라우트 27개)
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-10-media-api.md`

### 게이트

| 명령 | 결과 |
|---|---|
| `npm --prefix backend test -- --runInBand src/church/content src/church/gallery` | 150 tests 통과 |
| `npm --prefix backend run lint` | 통과 |
| `npm --prefix backend run build` | 통과 |
| `npm run gate` | 통과 (backend 전체 1066 tests) |
| DB 연결·migration·seed | 0건 |

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- 자료실 “접근 범위” → 목록 메타 공개, 파일 바이트는 P4-11.

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | `ChurchMediaSourceError` HTTP 미등록 | 400으로 등록 |
| DEFER | 파일 API | P4-11 |
