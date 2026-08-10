# P6-22 · PIN reset + jraum Figma 11:161 토큰

| | |
|---|---|
| 담당 | Codex |
| 선행 | P6-21 |
| 상태 | 진행 |

## 목표

1. PIN 키패드 왼쪽 하단 → `RotateCcw` reset(전체 clear). del=한 글자. 도트·모달 여백 개선.
2. Figma `11:161` 실측 hex → jraum Primitive(`ember`·`taupe`)·Semantic·디자인토큰 문서 정합.

## 산출물

- `docs/작업지시/P6-22-pin-keypad-reset.md`
- `docs/현암교회-구현진행.md` · `docs/현암교회-디자인토큰.md`
- `frontend/src/styles/tokens/palette.css` · `semantic.css`
- `frontend/scripts/verify-tokens.ts` (primitive 허용 목록)
- `frontend/src/components/kiosk/pin-keypad.tsx` · `pin-dialog.tsx`
- `pin-keypad.tsx.bak` 삭제

## 금지

- 커밋 · full gate · 컴포넌트 hex 하드코딩 · `.bak` 신규

## 완료 명령

```bash
npm run gate:frontend
```
