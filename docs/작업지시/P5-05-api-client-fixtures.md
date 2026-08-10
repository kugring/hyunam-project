# P5-05 · OpenAPI API client 스켈레톤·fixture 경계

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P5-04 완료 |
| 브랜치 | `codex/p5-05-api-client-fixtures` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

OpenAPI 타입을 쓰는 HTTP client 스켈레톤과 fixture/mock 경계를 둔다. 기본은 실백엔드 호출 off. TanStack Query·Socket·P6 페이지 연동은 하지 않는다.

### 산출물

- `frontend/src/api/config.ts`
- `frontend/src/api/envelope.ts`
- `frontend/src/api/client.ts`
- `frontend/src/api/fixtures/index.ts`
- `frontend/src/api/resources/notices.ts` (샘플 1)
- `frontend/src/api/resources/auth.ts` (샘플 2)
- `frontend/src/api/resources/orders.ts` (샘플 3·키오스크/카페)
- `frontend/src/pages/api-boundary-page.tsx` (`/dev` 검수)
- `frontend/src/pages/dev/design-gallery-page.tsx`
- `frontend/.env.example` (또는 기존 env 문서 한 줄) — `VITE_API_LIVE`·`VITE_API_BASE_URL`
- `docs/현암교회-구현진행.md` · `docs/현암교회-구현계획.md`
- `docs/작업지시/P5-05-api-client-fixtures.md`

### 기술 기본값

1. `VITE_API_LIVE` 기본 false. true일 때만 `fetch`로 base URL 호출.
2. 응답은 기술스펙 §2 envelope(`data`/`error`/`meta`)로 파싱.
3. BIGINT는 OpenAPI 계약대로 string.
4. 샘플 리소스는 연결표의 대표 경로만: 공지 목록, me, 주문 목록 fixture.
5. 전 라우트 thin wrapper 135개는 만들지 않는다(DEFER P7).

### 금지

- 기본 on인 실 API
- migrate/seed
- 문자 분할
- TanStack Query 도입(필요 시 P7)

### 완료 조건

```text
npm --prefix frontend run verify
npm --prefix frontend run build
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `frontend/src/api/config.ts` · `envelope.ts` · `client.ts` · `index.ts`
- `frontend/src/api/fixtures/index.ts`
- `frontend/src/api/resources/{notices,auth,orders}.ts`
- `frontend/src/pages/api-boundary-page.tsx` · design-gallery API 탭
- `frontend/.env.example` · `frontend/src/vite-env.d.ts`
- 구현진행·구현계획 · 본 지시서

### 게이트
- `npm run gate` 통과 (backend 1199 tests, openapi 135 paths, frontend verify+build)

### 지시서와 달라진 점
- 없음. 전 라우트 wrapper 135개는 DEFER(P7)

### 판단이 필요했던 지점
- TanStack Query는 P7로 DEFER

### 자체 검토
- BLOCKER: 없음
- FIX: LoadState 타입 좁히기
- DEFER: 전 경로 resource · Query · JWT 헤더
