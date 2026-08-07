# P6-33 · 영역색 텍스트 명암비와 verify:a11y 확장

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-28 (워크스페이스 3분할) · 진단 검증 선행 |
| 브랜치 | (커밋 대기 — 이 스텝에서 커밋하지 않음) |
| 상태 | 완료(커밋 대기) |

## 스텝 번호 근거

- 직전 프론트 지시서: `P6-28-workspace-tri-pane.md`
- `P6-29`~`P6-32`는 곡 라이브러리 UI용으로 예약됨 (`P4-29-openapi-nullable-string-types.md`에 명시)
- 따라서 본 스텝은 **P6-33**

---

## 지시서 (Codex, 2026-08-07)

### 목표

1. 영역색(`area-*`)을 **본문·라벨 텍스트**로 쓸 때 WCAG AA 일반 텍스트(4.5:1) 미달인 사용을 제거하고, solid 영역색(`area-*`)은 보더·배경·아이콘 면용으로 남긴다.
2. `verify:a11y`가 같은 실수를 다시 들여보내지 않도록 **기존 줄 단위 정적 검사 스타일**로 규칙을 추가한다.

### 진단 검증 (착수 전 실측)

verify-tokens와 동일 WCAG 상대휘도 공식. 배경은 각 테마 `background`.

| 토큰 | 값(모드) | 배경 | 명암비 | 판정 |
|---|---|---|---:|---|
| `area-worship` | `#3d6f94` cobalt/500 | church light `#fffcfc` | **5.28:1** | 일반 텍스트 OK |
| `area-worship` | `#3d6f94` | church/jraum dark `#1a1414`/`#1a1412` | **3.38:1** | 일반 텍스트 미달(≈보고된 3.4). 대형(3:1)만 통과 |
| `area-church` | `#ca949a` rose/9 | church light | **2.51:1** | 대형도 미달 |
| `area-church` | `#ca949a` | church dark | **7.12:1** | OK |
| `area-jraum` | `#ff8904` ember/9 | jraum light | **2.24:1** | 대형도 미달 |
| `area-jraum` | `#ff8904` | jraum dark | **7.66:1** | OK |
| `area-tools` | taupe/11·warmgray/11(모드 뒤집힘) | 각 테마 background | **≥5.59:1** | 양쪽 OK |

L93·L120(`worship/home-page.tsx`): 부모 `text-sm text-muted-foreground` 안에서 `text-area-worship` — 상속 크기 `text-sm`(14px), `font-medium` → 일반 텍스트 기준 적용. 다크 3.38:1 위반.

### 입력

- `docs/현암교회-디자인토큰.md` §2.2·§2.3
- `docs/현암교회-연출지시서.md` (영역색=셸 악센트, 본문 전경과 분리)
- `frontend/src/styles/tokens/{palette,semantic,theme}.css`
- `frontend/scripts/verify-a11y.ts` · `verify-tokens.ts`
- `frontend/src/pages/worship/home-page.tsx` 외 `text-area-*` 사용처

### 수정 방향 (선택 근거)

| 후보 | 결정 |
|---|---|
| 텍스트를 키워 대형 기준(3:1)으로 맞추기 | **거부** — 디자인 의도 훼손, church/jraum 라이트는 대형도 미달 |
| `area-*` solid 값 자체를 바꾸기 | **거부** — `bg-area-jraum` 등 키오스크 solid 브랜드 면이 변함 |
| 텍스트를 일반 전경색으로만 바꾸고 영역색은 보더만 | 부분 채택 가능하나 셸 악센트 라벨 의미가 사라짐 |
| **소형·본문용 `area-*-text` 토큰 추가** | **채택** — solid `area-*` 유지, 텍스트만 AA 전경. P6-20(본문에 area-jraum 금지)과 정합 |

토큰 매핑(Primitive 뒤집기로 네 모드 AA):

| Semantic | Primitive | light 대비(대표 bg) | dark 대비 |
|---|---|---:|---:|
| `area-church-text` | `rose/12` | ≥4.5 | rose/12 뒤집힘 ≥4.5 |
| `area-jraum-text` | `ember/12` | ≥4.5 | **palette에서 ember/12 soft 뒤집기** 후 ≥4.5 |
| `area-worship-text` | `cobalt/700` | ≥4.5 | cobalt/700 기존 뒤집힘 ≥4.5 |
| `area-tools` | (기존) | 이미 ≥4.5 — 별도 `-text` 없음 | |

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P6-33-area-text-contrast.md`
- `docs/현암교회-디자인토큰.md` (§2.2 규칙 · §2.3 `area-*-text`)
- `frontend/src/styles/tokens/palette.css` (`.dark`에서 `ember-12` 텍스트용 뒤집기 · 주석)
- `frontend/src/styles/tokens/semantic.css` (`area-*-text`)
- `frontend/src/styles/tokens/theme.css` (`--color-area-*-text`)
- `frontend/scripts/verify-a11y.ts` (영역 solid를 텍스트로 쓰는 검사)
- `frontend/scripts/verify-tokens.ts` (`area-*-text` ↔ `background` 4.5 쌍)
- 사용처:
  - `frontend/src/pages/worship/home-page.tsx`
  - `frontend/src/pages/church/section-layout.tsx`
  - `frontend/src/pages/church/content-layout.tsx`
  - `frontend/src/pages/jraum/keeper/dashboard-page.tsx`
  - `frontend/src/pages/jraum/start-page.tsx`
  - `frontend/src/components/kiosk/checkout-flow-dialog.tsx`
  - `frontend/src/components/kiosk/order-result-panel.tsx`

### 작업 내용

- [x] 진단 수치 재확인
- [x] `verify:a11y`에 `area-solid-as-text` 규칙 추가 → **수정 전 코드에서 위반 검출 증명**
- [x] `area-*-text` 토큰·문서·theme 등록, `verify:tokens` 대비 쌍
- [x] 모든 `text-area-(church|jraum|worship)` → `text-area-*-text` (bg/border의 `area-*`는 유지)
- [x] 게이트·오탐 없음·브라우저 라이트/다크 실측

### verify:a11y가 잡는 것 / 못 잡는 것

기존과 같이 **같은 줄의 정적 className**만 본다.

| | |
|---|---|
| **잡음** | `text-area-church` · `text-area-jraum` · `text-area-worship` (뒤에 `-text` 없음). 크기 클래스 유무와 무관 — church/jraum은 대형도 라이트 미달, worship은 상속 소형을 놓치지 않으려 전면 금지 |
| **안 잡음(의도)** | `bg-area-*` · `border-area-*` · `text-area-*-text` · `text-area-tools` · 런타임/`cn` 변수로만 조립된 클래스 · 주석 줄 |
| **오탐 방지** | `(?!-text)`로 `text-area-worship-text` 제외. `(?![\w-])`로 `text-area-worshipful` 같은 확장 오탐 방지(기존 solid 규칙과 동일) |

### 금지

- `_legacy-reference/` · `backend/` 전체 · `frontend/src/lib/api/schema.d.ts` · `backend/openapi.json`
- `docs/현암교회-구현진행.md` 수정 (원장 문구는 최종 응답에만 제시)
- `npm run gate` / `gate:frontend` (OpenAPI 동시 작업으로 `verify:api` 실패)
- `area-church`·`area-jraum`·`area-worship` solid 값 변경(키오스크 면색 보존)
- 키오스크 치수·레이아웃 리팩터, 범위 밖 디자인 개선
- DB 명령 · 커밋

### 완료 조건

```bash
npm --prefix frontend run verify:a11y
npm --prefix frontend run verify:tokens
npm --prefix frontend run verify:routes
npm --prefix frontend run build
npm run gate:docs
```

- 확장 규칙이 수정 전 위반을 실제로 검출했다는 증거(로그)를 구현 보고에 남긴다.
- 수정 후 `verify:a11y` 0건 · 오탐 없음.

### 확인 필요

- 없음 (토큰 추가·AA 전경은 기술 기본값. solid 브랜드 면은 유지)

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `docs/작업지시/P6-33-area-text-contrast.md`
- `docs/현암교회-디자인토큰.md`
- `frontend/src/styles/tokens/palette.css` (`.dark --ember-12` 뒤집기)
- `frontend/src/styles/tokens/semantic.css` (`area-*-text`)
- `frontend/src/styles/tokens/theme.css` (`--color-area-*-text`)
- `frontend/scripts/verify-a11y.ts` (`area-solid-as-text`)
- `frontend/scripts/verify-tokens.ts` (대비 쌍 3개)
- `frontend/src/pages/worship/home-page.tsx`
- `frontend/src/pages/church/section-layout.tsx`
- `frontend/src/pages/church/content-layout.tsx`
- `frontend/src/pages/jraum/keeper/dashboard-page.tsx`
- `frontend/src/pages/jraum/start-page.tsx`
- `frontend/src/components/kiosk/checkout-flow-dialog.tsx`
- `frontend/src/components/kiosk/order-result-panel.tsx`

### 게이트

```text
# 수정 전 — 확장 규칙 검출 증명
npm --prefix frontend run verify:a11y
→ 실패 11건 {"area-solid-as-text":11}
  worship/home-page.tsx:53,93,120
  church/section-layout.tsx:44,69,99 · content-layout.tsx:30
  jraum start/keeper · kiosk checkout/order-result

# 수정 후
npm --prefix frontend run verify:a11y     → 통과 (144파일·4종·0건)
npm --prefix frontend run verify:tokens   → 통과 (63색·대비 22쌍×4모드)
npm --prefix frontend run verify:routes   → 통과
npm --prefix frontend run build           → 통과
npm run gate:docs                         → 통과 (148파일)
# gate / gate:frontend 미실행 (지시서 금지·verify:api 동시 작업)
```

오탐 확인: 수정 후 0건. `bg-area-*`/`border-area-*`/`text-area-*-text`는 규칙에서 제외되며 잔존 사용처 grep으로 확인.

### 브라우저 실측 (`http://localhost:8243/worship`)

| 모드 | `.text-area-worship-text` computed | vs `background` |
|---|---|---:|
| light | `rgb(35,74,104)` = cobalt/700 | **9.14:1** |
| dark | `rgb(216,228,240)` = cobalt/700 뒤집힘 | **14.1:1** |

스크린샷: Chrome DevTools MCP 뷰포트 캡처(라이트·다크). MCP 파일 저장은 workspace root 제한으로 디스크 경로 기록 불가 — 세션 첨부 및 위 실측으로 대체.

### 지시서와 달라진 점

- 없음

### 판단이 필요했던 지점

- 보고된 결함은 worship 다크만이었으나 전수 조사 결과 **church/jraum 라이트 solid 텍스트가 대형 기준(3:1)도 미달**. 같은 스텝에서 `area-*-text`로 일괄 해결.
- `area-jraum-text`용으로 미사용 Primitive `ember/12`만 dark 뒤집기. solid `ember/9`·키오스크 `bg-area-jraum` 불변.
- `text-area-worship`는 크기 조건 없이 전면 금지(상속 `text-sm` 누락 방지). 대형+worship(3.38≥3)도 `-text`로 통일 — 오탐보다 누락이 위험.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- 없음 (검출→수정→재검증 완료)

#### DEFER

- 런타임/`cn` 변수로만 조립되는 `text-area-*`는 정적 검사가 못 잡음 — 기존 a11y 한계와 동일
- Worship 전용 Theme 분리·팔레트 재설계(문서상 후속)
- `area-tools`용 `-text` 별칭은 불필요(이미 AA) — 추가하지 않음

### 판정

- 완료(커밋 대기)
