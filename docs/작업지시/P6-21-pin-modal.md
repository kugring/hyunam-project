# P6-21 · PIN Dialog 모달 + 웜톤 키패드

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-20 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

1. 포인트 결제 선택 후 PIN을 **Dialog 모달**로 시작 화면 위에 띄운다 (MenuOptionDialog와 동일 fade/scale).
2. 성공 → 모달 닫고 `/jraum/menu`. 취소 → 모달 닫고 시작 유지.
3. `/jraum/pin` 북마크 → start + 모달 오픈으로 통합.
4. 키패드 회청/네이비 제거 → jraum 브라운·크림 시맨틱 + `font-kiosk`.

### 산출물

- `docs/작업지시/P6-21-pin-modal.md`
- `docs/현암교회-구현진행.md`
- `docs/현암교회-화면목록.md` · `docs/현암교회-흐름.md` · `docs/현암교회-화면조립계획.md` · `docs/현암교회-화면API연결표.md` · `docs/현암교회-컴포넌트.md`
- `docs/현암교회-디자인토큰.md` — jraum muted 웜 재매핑
- `frontend/src/components/kiosk/pin-dialog.tsx` — 신규
- `frontend/src/components/kiosk/pin-keypad.tsx`
- `frontend/src/pages/jraum/start-page.tsx`
- `frontend/src/pages/jraum/pin-page.tsx`
- `frontend/src/pages/jraum/menu-page.tsx`
- `frontend/src/styles/tokens/semantic.css`
- `frontend/src/pages/kiosk-page.tsx` — 갤러리 문구(해당 시)

### 금지

- Church 토큰 변경 · 커밋 · full gate · Primitive hex

### 완료 명령

```bash
npm run gate:frontend
```
## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `frontend/src/components/kiosk/pin-dialog.tsx` — 신규 Dialog
- `frontend/src/components/kiosk/pin-keypad.tsx` — 크림 muted · foreground · primary 도트
- `frontend/src/pages/jraum/start-page.tsx` — 포인트→모달
- `frontend/src/pages/jraum/pin-page.tsx` — start+openPin 리다이렉트
- `frontend/src/pages/jraum/menu-page.tsx` — 미인증 시 start+모달
- `frontend/src/styles/tokens/semantic.css` · `palette.css` — jraum muted/border 웜
- 문서: 화면목록·흐름·조립·API연결·컴포넌트·토큰·구현진행

### 게이트
- `npm run gate:frontend` 통과

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- `/jraum/pin`은 풀페이지 유지 대신 start+모달 state로 통합(북마크 호환)

### 자체 검토
- BLOCKER: 없음
- FIX: jraum-dark sidebar 대비 — roast-100/300 dark 뒤집기
- DEFER: 없음
