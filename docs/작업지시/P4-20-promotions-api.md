# P4-20 · 프로모션·견적 API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-19 완료 |
| 브랜치 | `codex/p4-20-promotions-api` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §5.3의 프로모션·견적 HTTP 6라우트를 올린다. lifecycle·견적은 기존 `MenuCatalogLifecycleService`·`PricingQuoteService`를 호출한다.

| Method | Path | Guard |
|---|---|---|
| GET | `/jraum/promotions` | 없음(공개·적용 가능) |
| POST | `/jraum/promotions` | JWT + CafeKeeperGuard |
| PATCH | `/jraum/promotions/:id` | JWT + CafeKeeperGuard |
| DELETE | `/jraum/promotions/:id` | JWT + CafeKeeperGuard |
| POST | `/jraum/promotions/:id/restore` | JWT + CafeKeeperGuard |
| POST | `/jraum/pricing/quote` | 없음(키오스크) |

### 산출물

- `backend/src/jraum/catalog/catalog-query.service.ts` (프로모션 조회 보강 +spec)
- `backend/src/jraum/catalog/promotions.controller.ts` (+spec)
- `backend/src/jraum/catalog/pricing.controller.ts` (+spec)
- `backend/src/jraum/catalog/dto/promotions.dto.ts`
- `backend/src/jraum/catalog/index.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§5.3 Guard)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-20-promotions-api.md`

### 기술 기본값

1. **목록.** 활성·기간 내(`starts_at <= now`, `ends_at` null 또는 `> now`), `priority` desc·`id` asc.
2. **생성/수정.** `name`·`promotion_type`·`conditions`·`benefit`·`starts_at`·`ends_at?`·`priority`. JSON은 lifecycle→PromotionPolicy가 검증.
3. **quote.** `payment_method`·`cafe_account_id?`·`items[]`(`client_line_key`·`menu_id`·`quantity`·`option_ids`). 금액 필드 입력 금지. `client_line_key`는 `_id` BIGINT 계약 회피.
4. **금액·BIGINT.** 응답은 10진 문자열.
5. **게이트.** DB 비연결.

### 금지

- 주문·충전·원장 HTTP
- DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/jraum/catalog
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/jraum/catalog/catalog-query.service.ts` (+spec)
- `backend/src/jraum/catalog/promotions.controller.ts` (+spec)
- `backend/src/jraum/catalog/pricing.controller.ts` (+spec)
- `backend/src/jraum/catalog/dto/promotions.dto.ts`
- `backend/src/jraum/catalog/index.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§5.3)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-20-promotions-api.md`

### 게이트
- `npm run gate` 통과 (backend 1150 tests, openapi 114경로)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- quote 라인 식별자를 `client_line_id` 대신 `client_line_key`로 둠 (`_id` BIGINT OpenAPI 계약 회피, P4-18 `client_key`와 동일 패턴)

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 주문·현금 요청 HTTP (P4-21)
