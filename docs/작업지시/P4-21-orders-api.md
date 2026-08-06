# P4-21 · 주문·현금 요청 API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-20 완료 |
| 브랜치 | `codex/p4-21-orders-api` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §6.1·§6.2·§6.3의 주문·현금 요청 HTTP 13라우트를 올린다. 명령은 기존 `PointOrderService`·`OrderLifecycleService`·`CashOrderRequestService`·`PricingQuoteService`를 호출한다. 조회·재주문 견적은 `OrderQueryService`를 신설한다. OR 접근을 위해 `CafeOrderReadGuard`를 §12에 추가한다. §6.3 필터에 cursor·limit 상한을 문서화한다(P4-00 보강 #5).

| Method | Path | Guard |
|---|---|---|
| POST | `/jraum/orders/point` | CafePinGuard(`point_order`) |
| GET | `/jraum/orders` | JWT + CafeKeeperGuard |
| GET | `/jraum/orders/:id` | CafeOrderReadGuard |
| POST | `/jraum/orders/:id/complete` | JWT + CafeKeeperGuard |
| POST | `/jraum/orders/:id/cancel` | JWT + CafeKeeperGuard |
| POST | `/jraum/orders/:id/refund` | JWT + CafeKeeperGuard |
| POST | `/jraum/orders/:id/reorder-quote` | CafePinGuard(`point_order`) |
| POST | `/jraum/orders/:id/reorder` | CafePinGuard(`point_order`) |
| POST | `/jraum/cash-order-requests` | 없음(키오스크) |
| GET | `/jraum/cash-order-requests` | JWT + CafeKeeperGuard |
| GET | `/jraum/cash-order-requests/:id` | 없음(요청 ID 보유) |
| POST | `/jraum/cash-order-requests/:id/confirm-receipt` | JWT + CafeKeeperGuard |
| POST | `/jraum/cash-order-requests/:id/cancel` | 없음(요청 ID 보유) |

### 산출물

- `backend/src/jraum/orders/order-query.service.ts` (+spec)
- `backend/src/jraum/orders/cafe-order-read.guard.ts` (+spec)
- `backend/src/jraum/orders/orders.controller.ts` (+spec)
- `backend/src/jraum/orders/cash-order-requests.controller.ts` (+spec)
- `backend/src/jraum/orders/dto/orders.dto.ts`
- `backend/src/jraum/orders/jraum-orders-domain-errors.ts`
- `backend/src/jraum/orders/index.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§6.1·§6.2·§6.3·§12)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-21-orders-api.md`

### 기술 기본값

1. **포인트 주문.** `CafePinGuard` + `@RequirePinSession('point_order')`. 본문은 `items[]`(`client_line_key`·`menu_id`·`quantity`·`option_ids`)와 선택 `reordered_from_order_id`. `Idempotency-Key` 필수. cafe_account_id는 PIN 세션에서만 취한다.
2. **목록.** §6.3 필터 + cursor/limit(기본 20, 최대 100). `id` desc. `from`/`to`는 ISO-8601 `created_at` 범위.
3. **CafeOrderReadGuard.** PIN point_order가 주문의 `cafe_account_id`와 일치하거나 JWT 카페지기. 현금 주문(`cafe_account_id` null)은 카페지지만.
4. **전이.** complete·cancel·refund는 keeper JWT User + Idempotency-Key + 선택 `reason`.
5. **reorder-quote.** 원주문 품목으로 현재 POINT 견적. 원주문의 cafe_account_id가 PIN 세션과 일치해야 한다.
6. **reorder.** 원주문 품목 + `reordered_from_order_id`로 point create. Idempotency-Key 필수.
7. **현금 생성.** call_name + items + Idempotency-Key. 응답에 request_id·번호·상태·금액·expires_at.
8. **현금 취소.** 공개(요청 ID). Idempotency-Key. actor 없이 CANCEL.
9. **confirm-receipt.** keeper + Idempotency-Key.
10. **도메인 오류 등록.** Order* 계열.
11. **게이트.** DB 비연결.

### 금지

- 충전·원장 HTTP (P4-22)
- Socket.IO Gateway
- DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/jraum/orders
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/jraum/orders/order-query.service.ts` (+spec)
- `backend/src/jraum/orders/cafe-order-read.guard.ts` (+spec)
- `backend/src/jraum/orders/orders.controller.ts` (+spec)
- `backend/src/jraum/orders/cash-order-requests.controller.ts` (+spec)
- `backend/src/jraum/orders/dto/orders.dto.ts`
- `backend/src/jraum/orders/jraum-orders-domain-errors.ts`
- `backend/src/jraum/orders/index.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§6.1·§6.2·§6.3·§12)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-21-orders-api.md`

### 게이트
- `npm run gate` 통과 (backend 1165 tests, openapi 126경로, Guard 12개·명시 라우트 86개)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 현금 상세·취소의 「요청 토큰」은 별도 token Guard 없이 요청 ID 보유(=공개)로 해석. 목록·confirm만 `CafeKeeperGuard`.

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 충전·원장 HTTP (P4-22, 확인 필요 블로킹)
