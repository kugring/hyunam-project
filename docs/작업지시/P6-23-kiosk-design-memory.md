# P6-23 · 키오스크 디자인·스타일 합의 문서화

| | |
|---|---|
| 담당 | Codex |
| 선행 | P6-19~P6-22 (UI·토큰 합의) |
| 상태 | 완료 |

## 목표

키오스크(jraum) 디자인·플로우·토큰 합의를 **한두 개 진실 원천**으로 문서화하고, 다른 에이전트가 따르도록 Cursor rule·스킬 링크를 남긴다. UI 리팩터·커밋 없음.

## 입력

- 대화 확정 체크리스트(플로우·비주얼·토큰·구조)
- `docs/현암교회-디자인토큰.md` · `연출지시서.md` · `프론트용어.md` · `화면목록.md`
- `frontend/src/styles/tokens/` (jraum semantic)

## 산출물

- `docs/현암교회-키오스크디자인.md` (신규)
- `.cursor/rules/jraum-kiosk-ui.mdc` (신규)
- `docs/작업지시/P6-23-kiosk-design-memory.md`
- `docs/현암교회-구현진행.md`
- 최소 정합: `CLAUDE.md` · `연출지시서` · `디자인토큰` · `프론트용어` · `.cursor/skills/hyunam-frontend/SKILL.md`
- (선택) `frontend/src/styles/tokens/semantic.css` 주석에 문서 링크 1줄

## 금지

- UI 리팩터·기능 변경 · 커밋 · full gate 필수화 · README 남발 · `_legacy-reference` 참고

## 완료 명령

문서 only — gate 스킵 가능. 링크 깨짐 우려 시 `npm run gate:docs`.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `docs/현암교회-키오스크디자인.md`
- `.cursor/rules/jraum-kiosk-ui.mdc`
- `docs/작업지시/P6-23-kiosk-design-memory.md`
- `docs/현암교회-구현진행.md`
- `CLAUDE.md` · `docs/현암교회-연출지시서.md` · `docs/현암교회-디자인토큰.md` · `docs/현암교회-프론트용어.md`
- `.cursor/skills/hyunam-frontend/SKILL.md`
- `frontend/src/styles/tokens/semantic.css` (문서 링크 주석)

### 게이트

- 스킵 (문서·rule only)

### 지시서와 달라진 점

- 없음

### 판단이 필요했던 지점

- 스텝 번호: 기존 최신 P6-22 다음 → **P6-23**

### 자체 검토

- BLOCKER: 없음
- FIX: 없음
- DEFER: 화면목록·흐름 본문 중복 정리(이미 합의와 대체로 일치) · P6-19 UI 잔여·시각 QA
