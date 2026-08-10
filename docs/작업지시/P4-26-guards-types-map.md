# P4-26 · verify:guards live · 클라이언트 타입 · 화면 API 연결표

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-25 완료 · P4-22는 스킵 유지 |
| 브랜치 | `codex/p4-26-guards-types-map` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

P4 완료 판정 스텝. `verify:guards` live를 gate에 연결하고, `openapi.json`에서 프론트 타입을 생성·검증하며, 화면–API–권한–이벤트 연결표를 둔다. P4-22(충전·원장 HTTP)는 확인 필요 상태로 남겨 두고 연결표에 미구현으로 표기한다.

### 산출물

- `backend/package.json` (`verify`에 `verify:guards` live)
- `frontend/package.json` (generate/verify api)
- `frontend/src/api/schema.d.ts` (생성물)
- `frontend/scripts/verify-api-types.ts`
- `docs/현암교회-화면API연결표.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-00-계획.md` (완료 조건 체크)
- `docs/작업지시/P4-26-guards-types-map.md`
- `CLAUDE.md` (연결표 링크)

### 기술 기본값

1. **verify:guards live.** `npm --prefix backend run verify`가 docs-only 외에 live를 실행한다. 이미 통과함을 전제로 gate에만 붙인다.
2. **클라이언트 타입.** `openapi-typescript`로 `backend/openapi.json` → `frontend/src/api/schema.d.ts`. `frontend verify`가 재생성 결과를 커밋 파일과 대조한다.
3. **연결표.** 화면목록 경로별로 주요 API·Guard·Socket 이벤트를 표로 묶는다. P4-22 구간(충전·원장·수동조정·역거래)은 `대기(확인 필요)`로 둔다. 감사 로그 HTTP가 스펙에 없으면 `없음`으로 표기한다.
4. **P4 완료.** P4-22만 잔여. 원장 상태를 P4 완료(잔여 P4-22)·다음 P5로 갱신한다.
5. **게이트.** DB 비연결.

### 금지

- P4-22 충전·원장 HTTP 구현
- P5 페이지 UI 선행 제작
- DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend run verify:guards
npm --prefix frontend run verify
npm run gate
```

### 확인 필요

없음(P4-22와 무관).

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/package.json` — `verify`에 `verify:guards` live
- `frontend/package.json` — `generate:api` · `verify:api` · `postinstall`(codegen tooling)
- `frontend/scripts/generate-api-types.ts` · `frontend/scripts/verify-api-types.ts`
- `frontend/tools/openapi-codegen/package.json` · `package-lock.json` (TS 5.8 + openapi-typescript)
- `frontend/src/api/schema.d.ts`
- `docs/현암교회-화면API연결표.md`
- `docs/현암교회-구현계획.md` · `docs/현암교회-구현진행.md` · `docs/작업지시/P4-00-계획.md` · `CLAUDE.md`
- `docs/작업지시/P4-26-guards-types-map.md`

### 게이트
- `npm --prefix backend run verify:guards` 통과
- `npm --prefix frontend run verify:api` 통과
- `npm run gate` 통과 (backend 1194 tests · openapi 126 paths · docs 101 · frontend verify+build)

### 지시서와 달라진 점
- 프론트 TypeScript 7과 `openapi-typescript` peer(TS 5) 충돌로 root에 설치하지 않고 `frontend/tools/openapi-codegen` 격리 패키지로 생성한다.

### 판단이 필요했던 지점
- 없음(P4-22는 연결표 `대기`만 표기)

### 자체 검토
- BLOCKER: 없음
- FIX: TS7 peer 충돌 → 격리 tooling
- DEFER: P4-22 HTTP · 감사/CafeSetting REST · practice roomItem 소켓 발행(기존)
