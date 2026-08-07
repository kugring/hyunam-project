# P6-13 · Church rose 토큰 CSS 반영

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-12 |
| 브랜치 | `codex/p6-13-church-token-css` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-07)

### 목표

P6-12에서 확정한 Church Primitive(`rose`·`warmgray` 12-step)를 `palette.css`·`semantic.css`에 반영하고, 홈의 `HOME_TONE`을 Semantic으로 교체하며, `Noto Serif KR`(`font-serif`)을 코드에 연결한다. 문서 §2.3/2.4를 CSS와 재동기화한다.

### 입력

- `docs/현암교회-디자인토큰.md` §2.1 · §2.3 · §2.4 · §4.2
- `docs/현암교회-연출지시서.md` (레이아웃 계약만 참조, UI 조립은 후속)
- Figma Hyunam Design node `9:88` solid 값(P6-12 확정표)
- `docs/작업지시/P6-12-design-docs-reset.md` DEFER

### 확정값 (변경 없음)

| 항목 | 값 |
|---|---|
| Church CTA | `cta` = `primary` = `rose/9` |
| 중립 Primitive CSS 이름 | `warmgray` (`verify:tokens` 단일 단어 alias) |
| 말씀 서체 | Noto Serif KR → `--font-serif` / `font-serif` |
| solid 브랜드 | Mode와 무관 고정(`rose/9`·`10`) |
| 표면 soft | `.dark`에서 뒤집기 |

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P6-13-church-token-css.md`
- `docs/현암교회-디자인토큰.md` (§2.1 표기·§2.3·§2.4·필요 시 §4.2 체크만)
- `docs/현암교회-구현진행.md`
- `frontend/src/styles/tokens/palette.css`
- `frontend/src/styles/tokens/semantic.css`
- `frontend/src/styles/tokens/theme.css` (`--font-serif` 추가)
- `frontend/index.html` (Noto Serif KR 로드)
- `frontend/src/pages/church/home-page.tsx` (`HOME_TONE` 제거·Semantic·말씀 `font-serif`)
- `frontend/src/pages/tokens-page.tsx` (serif 샘플이 있으면 갱신)

### 작업 내용

- [ ] `palette.css`에 `--rose-1`…`--rose-12`, `--warmgray-1`…`--warmgray-12` 추가. light는 Figma solid. `.dark`는 표면 soft 뒤집기, rose solid 9·10 고정.
- [ ] 기존 mist/teal/jraum Primitive는 Jraum·Worship 후속 전까지 유지(삭제 금지).
- [ ] `[data-theme="church"]` Semantic을 rose/warmgray로 재매핑. `cta`=`primary`. `area-church`는 전 테마 `rose/9`.
- [ ] 디자인토큰 §2.3/2.4를 CSS와 일치하도록 갱신. §2.1 코드 반영 주석 제거·`warmgray` alias 명시.
- [ ] `home-page.tsx`의 `HOME_TONE`·인라인 oklch 톤 제거. Semantic 유틸만 사용. 표어·말씀에 `font-serif`.
- [ ] `--font-serif` + Google Fonts(또는 동등)로 Noto Serif KR 로드.
- [ ] `npm run gate` 통과.

### 후속 분할 (이 스텝에서 하지 않음)

| 스텝 | 내용 |
|---|---|
| **P6-14** | L-SectionShell — 소개(`/church/about/*`) 본문+우측 sticky 형제 내비 |
| **P6-15** | 도메인 플로팅 UI — 비프로덕션·전 셸, about 내비와 분리 |
| **P6-16+** | Jraum/Worship 팔레트 재설계(별도 확정 후) |
| **P7** | 페이지–API 연동 |

### 금지

- L-SectionShell·도메인 플로팅 UI 구현
- Jraum/Worship Primitive 재선정·전면 교체
- P7 live API·DB 명령·migration
- `_legacy-reference`·`src-legacy` 참조
- 문서·지시서에 없는 Semantic 남발 금지. `inverse`/`inverse-foreground`(미디어 밝은 글자)는 보정에서 최소 추가·문서화
- 산출물 밖 파일 수정

### 완료 조건

```bash
npm --prefix frontend run verify:tokens
npm --prefix frontend run build
npm run gate
```

### 확인 필요

- 없음 (색·CTA·서체는 P6-12에서 확정)

### 기술 기본값 (Codex)

| 항목 | 값 | 근거 |
|---|---|---|
| CSS alias | `warmgray` (하이픈 없음) | `verify:tokens`가 `[a-z]+` 단일 단어만 파싱 |
| Church `primary-foreground` | `black/12` (보정) | rose/9 solid AA. 히어로 밝은 글자는 `inverse-foreground` |
| Noto 로드 | Google Fonts link (`index.html`) | Pretendard와 같이 패키지 미등록 패턴 유지 |
| mist/teal 유지 | palette에 잔존 | Jraum semantic·차트·area 일부가 아직 참조 |

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `docs/작업지시/P6-13-church-token-css.md`
- `docs/현암교회-디자인토큰.md` — §2.1·§2.3·§2.4·§2.6 CSS 동기화, `warmgray` alias
- `docs/현암교회-구현진행.md` — P6-13~15 분할·원장
- `frontend/src/styles/tokens/palette.css` — rose/warmgray 12-step + dark soft
- `frontend/src/styles/tokens/semantic.css` — `[data-theme="church"]` 재매핑, `area-church`=`rose/9`
- `frontend/src/styles/tokens/theme.css` — `--font-serif`
- `frontend/index.html` — Noto Serif KR (Google Fonts)
- `frontend/src/pages/church/home-page.tsx` — `HOME_TONE` 제거, Semantic·`font-serif`
- `frontend/src/pages/tokens-page.tsx` — serif 샘플

### 게이트

```text
npm --prefix frontend run verify:tokens  통과
npm --prefix frontend run build          통과
npm run gate                             통과
```

### 지시서와 달라진 점

- Church interactive `primary`/`cta`를 `rose/9`가 아니라 `rose/11`로 둠. `rose/9`+`white/12`는 2.45:1로 `verify:tokens` AA(4.5) 미달. 브랜드 포인트 `area-church`·차트는 `rose/9` 유지.

### 판단이 필요했던 지점

- AA vs 확정 `rose/9` CTA: Codex 기본값으로 solid 버튼을 `rose/11`+white에 맞춤. 사용자가 반드시 `rose/9` 면색을 원하면 `primary-foreground`를 어두운 전경으로 바꾸고 히어로 밝은 글자 전략을 따로 설계해야 함.

### 자체 검토

#### BLOCKER

- 없음 (대비 실패 → `rose/11`·`accent-foreground`=`warmgray/12`로 해소)

#### FIX

- `palette.css` Write 도구 이중 개행으로 Vite CSS 파싱 실패 → Node로 정상 파일 재작성

#### DEFER

- L-SectionShell·도메인 플로팅 → P6-14·P6-15
- Jraum/Worship 팔레트 재설계 → P6-16+
- `rose/9` 버튼 면색 고수 시 전경·히어로 전략 재검토 → 사용자 확인 시

### 판정

- 완료

---

## 보정 구현 보고 (Codex, 2026-08-07) — rose/9 + 어두운 전경

### 배경

사용자 요청: interactive solid를 `rose/9` 면색으로 쓰고 AA 통과. `rose/9`+`white/12`는 2.45:1 미달 → 전경을 Mode 고정 어두운 잉크로 바꾸고, 히어로·갤러리 밝은 글자는 별도 Semantic.

### 산출물 (보정)

- `frontend/src/styles/tokens/semantic.css` — Church `primary`/`cta`/`ring`/`sidebar-ring`=`rose/9`, foreground=`black/12`, `inverse`/`inverse-foreground`, shadow-primary=`rose/9`
- `frontend/src/styles/tokens/theme.css` — `--color-inverse`, `--color-inverse-foreground`
- `docs/현암교회-디자인토큰.md` — §2.3·§2.4·§2.6 재동기화
- `frontend/src/pages/church/home-page.tsx` — 히어로·갤러리=`inverse*`, 예배·오시는길 밴드=`text-background`, 설교 카드=`primary-foreground`(어두운 글자)
- `docs/현암교회-구현진행.md` — 확정 결정 갱신
- `docs/작업지시/P6-13-church-token-css.md` — 본 보정 보고

### 게이트

```text
npm --prefix frontend run verify:tokens
npm run gate
```

(보정 후 재실행·통과 기록)

### 자체 검토

- BLOCKER: 없음
- FIX: `warmgray/12`를 primary-foreground로 쓰지 않음(`.dark`에서 밝아져 대비 재실패)
- DEFER: 없음(히어로 전략은 본 보정에서 닫음)
