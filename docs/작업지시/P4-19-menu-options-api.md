# P4-19 · 메뉴·옵션 API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-18 완료 |
| 브랜치 | `codex/p4-19-menu-options-api` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §5.1·§5.2의 메뉴·옵션 HTTP 15라우트를 올린다. lifecycle은 `MenuCatalogLifecycleService`를 호출한다.

| Method | Path | Guard |
|---|---|---|
| GET | `/jraum/menu-categories` | 없음(공개) |
| GET | `/jraum/menus` | 없음(공개) |
| POST | `/jraum/menus` | JWT + CafeKeeperGuard |
| PATCH | `/jraum/menus/:id` | JWT + CafeKeeperGuard |
| DELETE | `/jraum/menus/:id` | JWT + CafeKeeperGuard |
| POST | `/jraum/menus/:id/restore` | JWT + CafeKeeperGuard |
| GET | `/jraum/option-groups` | 없음(공개) |
| POST | `/jraum/option-groups` | JWT + CafeKeeperGuard |
| PATCH | `/jraum/option-groups/:id` | JWT + CafeKeeperGuard |
| DELETE | `/jraum/option-groups/:id` | JWT + CafeKeeperGuard |
| POST | `/jraum/option-groups/:id/restore` | JWT + CafeKeeperGuard |
| POST | `/jraum/options` | JWT + CafeKeeperGuard |
| PATCH | `/jraum/options/:id` | JWT + CafeKeeperGuard |
| DELETE | `/jraum/options/:id` | JWT + CafeKeeperGuard |
| POST | `/jraum/options/:id/restore` | JWT + CafeKeeperGuard |

### 산출물

- `backend/src/jraum/catalog/catalog-query.service.ts` (+spec)
- `backend/src/jraum/catalog/menus.controller.ts` (+spec)
- `backend/src/jraum/catalog/option-groups.controller.ts` (+spec)
- `backend/src/jraum/catalog/options.controller.ts` (+spec)
- `backend/src/jraum/catalog/dto/catalog.dto.ts`
- `backend/src/jraum/catalog/jraum-catalog-domain-errors.ts`
- `backend/src/jraum/catalog/index.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§5.1·§5.2 Guard)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-19-menu-options-api.md`

### 기술 기본값

1. **공개 목록.** 활성만. categories·menus·option-groups는 `sort_order` asc·`id` asc. menus는 연결된 활성 option_groups·options 포함.
2. **금액.** 10진 문자열 `ApiAmountProperty`.
3. **삭제/복원.** lifecycle `delete`/`restore` + entityType.
4. **도메인 오류 등록.** Catalog*.
5. **게이트.** DB 비연결.

### 금지

- 프로모션·견적·주문 HTTP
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
- `backend/src/jraum/catalog/menus.controller.ts` (+spec)
- `backend/src/jraum/catalog/option-groups.controller.ts` (+spec)
- `backend/src/jraum/catalog/options.controller.ts` (+spec)
- `backend/src/jraum/catalog/dto/catalog.dto.ts`
- `backend/src/jraum/catalog/jraum-catalog-domain-errors.ts`
- `backend/src/jraum/catalog/index.ts`
- `backend/src/jraum/jraum.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§5.1·§5.2)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-19-menu-options-api.md`

### 게이트
- `npm run gate` 통과 (backend 1147 tests, openapi 110경로)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 없음

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 프로모션·견적 HTTP (P4-20)
