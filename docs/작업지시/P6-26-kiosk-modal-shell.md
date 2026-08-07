# P6-26 · 키오스크 모달 셸 (충전·결제)

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-25 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

1. 키오스크 **풀스크린 = 시작(결제수단) + 주문(메뉴+카트)만**. PIN·옵션·충전·결제확인·처리중·현금대기·완료는 **Dialog/모달**.
2. 포인트 **충전 UI**를 첨부 시안과 동일하게(중앙 모달·주황 보더·금액칸·퀵버튼·키패드·「충전하기」).
3. 「결제하기」→ 결제 확인/진행 모달 흐름. 북마크 호환은 Navigate + state.
4. 문서·Cursor rule 정합. `npm run gate:frontend`만. 커밋 금지.

### 입력

- 사용자 확정: 시작·주문 제외 전부 모달. 충전·결제도 모달.
- 충전 시안 이미지(첨부)
- `docs/현암교회-키오스크디자인.md` · 화면목록 §jraum · 흐름 · 조립 · API연결 · 연출
- `.cursor/rules/jraum-kiosk-ui.mdc`
- 기존 `PinDialog` · `MenuOptionDialog` · charge/review/processing/cash/complete 페이지

### 산출물

- `docs/작업지시/P6-26-kiosk-modal-shell.md`
- `docs/현암교회-키오스크디자인.md`
- `docs/현암교회-화면목록.md`
- `docs/현암교회-흐름.md`
- `docs/현암교회-화면조립계획.md`
- `docs/현암교회-화면API연결표.md`
- `docs/현암교회-연출지시서.md`
- `docs/현암교회-컴포넌트.md`
- `docs/현암교회-구현진행.md`
- `.cursor/rules/jraum-kiosk-ui.mdc`
- `frontend/src/components/kiosk/charge-dialog.tsx`
- `frontend/src/components/kiosk/checkout-flow-dialog.tsx`
- `frontend/src/pages/jraum/menu-page.tsx`
- `frontend/src/pages/jraum/charge-page.tsx` — menu+`openCharge`
- `frontend/src/pages/jraum/review-page.tsx` — menu+`openCheckout`
- `frontend/src/pages/jraum/processing-page.tsx` — menu+checkout phase
- `frontend/src/pages/jraum/cash-request-page.tsx` — menu+cash-wait
- `frontend/src/pages/jraum/complete-page.tsx` — menu+complete
- `frontend/src/app/routes.tsx` — 경로 유지(리다이렉트)

### 완료 조건

1. 풀스크린 라우트 화면: `/jraum/start`, `/jraum/menu`만.
2. 충전: 주문 위 시안 모달. 「충전하기」(잔액부족) → ChargeDialog.
3. 결제: 「결제하기」→ CheckoutFlowDialog(확인→처리/현금대기→완료).
4. `/jraum/charge|review|processing|cash-request/:id|complete` → menu + state 모달 오픈.
5. PIN·옵션 모달 유지. jraum 토큰·ONE Mobile POP·fade/scale.
6. `npm run gate:frontend` 통과. 커밋 금지.
7. 브라우저: 시작→PIN→주문→옵션→충전→결제 모달 흐름 확인.

### 금지

- 충전·결제를 풀페이지로 유지
- 임의 API/OpenAPI 필드 추가
- 커밋 · full gate · `_legacy-reference` 참고
- 산출물 밖 파일 수정(필요 시 지시서 먼저 갱신)

### 완료 명령

```bash
npm run gate:frontend
```

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `docs/작업지시/P6-26-kiosk-modal-shell.md`
- `docs/현암교회-키오스크디자인.md` — 풀스크린 vs 모달 · ChargeDialog 시안 · CheckoutFlowDialog
- `docs/현암교회-화면목록.md` · `docs/현암교회-흐름.md` · `docs/현암교회-화면조립계획.md`
- `docs/현암교회-화면API연결표.md` · `docs/현암교회-연출지시서.md` · `docs/현암교회-컴포넌트.md`
- `docs/현암교회-구현진행.md`
- `.cursor/rules/jraum-kiosk-ui.mdc`
- `frontend/src/components/kiosk/charge-dialog.tsx` — 시안 충전 모달
- `frontend/src/components/kiosk/checkout-flow-dialog.tsx` — review→processing|cash-wait→complete
- `frontend/src/pages/jraum/menu-page.tsx` — 모달 호스트
- `frontend/src/pages/jraum/charge-page.tsx` · `review-page.tsx` · `processing-page.tsx` · `cash-request-page.tsx` · `complete-page.tsx` — Navigate+state

### 게이트
- `npm run gate:frontend` 통과 (verify:tokens·a11y·api·routes + build)

### 시각 검수
- URL `/jraum/start`→PIN→`/jraum/menu` · 뷰포트 1180×820 · theme jraum
- 통과: 옵션 모달 · `/jraum/charge`→충전 시안 모달 · 「결제하기」→확인→처리→완료 모달. 콘솔 오류 없음
- 문제: 없음

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 충전 하단 CTA는 시안대로 베이지+갈색(일반 주황 CTA 예외). 키오스크디자인 금지 절에 명시

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 충전 WAITING 실 API·소켓 연동(P7)
