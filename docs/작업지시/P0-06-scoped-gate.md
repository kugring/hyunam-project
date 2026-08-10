# P0-06 · 스코프드 검증 게이트

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P0-05 |
| 브랜치 | (현재 워킹트리, 커밋 대기) |
| 상태 | 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

일상 작업은 변경 영역만 검증하는 스코프드 gate를 쓸 수 있게 하고, 스텝 완료·PR 전에는 full `npm run gate`를 유지한다. 체감 대기 시간을 줄인다.

### 입력

- `AGENTS.md` §2·§8
- `docs/검증게이트.md`
- `docs/작업지시/README.md` §4
- `docs/현암교회-구현진행.md`
- 루트·backend·frontend `package.json`

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `package.json` (루트)
- `backend/package.json`
- `frontend/package.json`
- `AGENTS.md`
- `CLAUDE.md` (완료 판정 문구만)
- `docs/검증게이트.md`
- `docs/작업지시/README.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P0-06-scoped-gate.md` (본 지시서·구현 보고)

### 작업 내용

- [x] 루트에 `gate:docs` 추가, `gate:frontend`를 frontend `gate`로 통일
- [x] frontend에 `gate` 스크립트 추가
- [x] backend gate의 Jest `--runInBand` 제거(병렬 기본). `test:unit`은 직렬 유지
- [x] AGENTS·검증게이트·작업지시 README에 scoped vs full 규칙 명시
- [x] 구현진행 원장·DEFER 갱신
- [x] `gate:frontend` 실측, `gate:backend`는 가능 범위에서 검증

### 금지

- P6-15/P6-18 워킹트리 파일 되돌리기·수정
- 변경 감지 자동 스코프 러너 도입(과도하면 DEFER)
- DB·migration·seed 명령
- 커밋

### 완료 조건

```bash
npm run gate:docs
npm run gate:frontend
# gate:backend는 스크립트 연결 확인. 전체 실행이 과도하면 DEFER 기록 가능
node -e "const p=require('./package.json'); ['gate','gate:docs','gate:backend','gate:frontend'].forEach(k=>{if(!p.scripts[k]) process.exit(1)}); console.log('ok', Object.fromEntries(['gate','gate:docs','gate:backend','gate:frontend'].map(k=>[k,p.scripts[k]])))"
```

### 확인 필요

없음

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `package.json` — `gate:docs` 추가, full=`gate:docs`+`gate:backend`+`gate:frontend`, frontend는 `run gate`로 통일
- `backend/package.json` — gate Jest에서 `--runInBand` 제거(병렬). `test:unit`은 직렬 유지
- `frontend/package.json` — `gate` = verify + build
- `AGENTS.md` · `CLAUDE.md` · `docs/검증게이트.md` · `docs/작업지시/README.md` — 일상 scoped / 완료·PR 전 full
- `docs/현암교회-구현진행.md` — P0-06 원장·결정·DEFER
- `docs/작업지시/P0-06-scoped-gate.md`

### 게이트

```text
스크립트 연결 확인: gate / gate:docs / gate:backend / gate:frontend OK, backend.gate에 runInBand 없음
npm run gate:docs      → EXIT=0, ~2.6s
npm run gate:frontend  → EXIT=0, ~14.8s (frontend만)
npm run gate:backend   → EXIT=0, ~77.7s (Jest 1199 tests 병렬 ~39s 포함)
npm run gate (full)    → DEFER(벽시계 재측정). 구성은 docs+backend+frontend 합산 ≈ 95s+α 추정
```

### 지시서와 달라진 점

- `CLAUDE.md` 완료 판정 문구를 scoped/full 규칙에 맞게 한 줄 수정(에이전트 필수 읽기 정합)

### 판단이 필요했던 지점

- 루트에 `gate:backend`/`gate:frontend`는 P0-05부터 이미 있었음. 병목은 (1) 문서·프로토콜이 full만 강제 (2) backend `--runInBand`였음
- 변경 감지 자동 스코프는 도입하지 않고 DEFER

### 자체 검토

- BLOCKER: 없음
- FIX: CLAUDE.md 문구 정합 — 적용
- DEFER: full gate 전체 벽시계 재측정, 자동 스코프 러너, Jest 병렬 flaky 재발 시 maxWorkers/runInBand 재검토
