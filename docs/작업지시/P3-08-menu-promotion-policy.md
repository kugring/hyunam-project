# P3-08 · 메뉴·옵션·프로모션·주간 무료 정책 엔진

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P3-07 완료 (`b48d84a`) |
| 브랜치 | `codex/p3-08-menu-promotion-policy` |
| 상태 | 구현 중 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

카페지기가 메뉴·옵션 구성을 소프트 삭제·복원 방식으로 관리하고, 키오스크가 활성 메뉴와 유효한 옵션 선택만으로 서버 견적을 받게 한다. Promotion JSON을 엄격한 버전 계약으로 파싱해 기간·요일·계정·메뉴·카테고리·최소 금액·중복 우선순위를 계산하고, Asia/Seoul 일요일 주차의 주간 무료 1잔 가능성을 판정한다.

### 입력

- `docs/현암교회-아키텍처결정.md` §10
- `docs/현암교회-데이터모델.md` §5, §6.7
- `docs/현암교회-정책.md` §4.6, §6, §7
- `docs/현암교회-기술스펙.md` §5
- P2-11 Outbox 기반
- P3-07 Wallet·원장 기반

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/index.ts`
- `backend/src/jraum/catalog/index.ts`
- `backend/src/jraum/catalog/catalog.errors.ts`
- `backend/src/jraum/catalog/menu-catalog-lifecycle.service.ts`
- `backend/src/jraum/catalog/menu-catalog-lifecycle.service.spec.ts`
- `backend/src/jraum/catalog/promotion-policy.ts`
- `backend/src/jraum/catalog/promotion-policy.spec.ts`
- `backend/src/jraum/catalog/pricing-quote.service.ts`
- `backend/src/jraum/catalog/pricing-quote.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-ERD.md`
- `docs/작업지시/P3-08-menu-promotion-policy.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. 정책의 “기본 옵션”을 저장할 수 있도록 `CafeOption.is_default BOOLEAN DEFAULT false`를 추가하고 schema·init migration·데이터모델·ERD를 함께 갱신한다. Prisma Client generate는 로컬 타입 산출만 수행하며 DB에 연결하지 않는다.
2. 이름은 trim 후 모델 길이 제한, 가격은 0~signed BIGINT, 수량은 1~99, sort order는 0 이상의 정수로 검증한다.
3. OptionGroup은 `0 <= min_select <= max_select`, `required=true`면 min이 1 이상, false면 min이 0이어야 한다. 메뉴에 연결할 때 활성 기본 옵션 수가 min~max 범위여야 한다.
4. 카테고리·메뉴·옵션 그룹·옵션·메뉴–그룹 연결은 이력 행을 재사용해 소프트 삭제·복원하며, 활성 keeper User만 변경할 수 있다. 모든 변경은 AuditLog·Outbox와 Serializable transaction으로 묶는다.
5. 견적 입력은 `paymentMethod`, 선택적 CafeAccount ID, client line ID, menu ID, 수량, option ID 배열만 받는다. 클라이언트 가격·합계는 받지도 신뢰하지도 않는다.
6. 같은 line의 옵션 ID는 중복될 수 없고, 활성 메뉴에 연결된 활성 OptionGroup 소속 활성 옵션만 허용한다. 각 그룹의 min/max를 서버에서 다시 검사한다.
7. Promotion JSON은 `schema_version: 1`을 필수로 하고 다음 계약만 허용한다.
   - `promotion_type`: `FIXED_AMOUNT | PERCENTAGE | WEEKLY_FREE`
   - conditions: 선택적 `days_of_week`, `minimum_subtotal`, `account_types`, `menu_ids`, `category_ids`와 필수 `combinability: EXCLUSIVE | STACKABLE`
   - FIXED_AMOUNT benefit: `discount_amount` 10진 문자열
   - PERCENTAGE benefit: `rate_bps` 1~10000, 선택적 `maximum_discount_amount` 10진 문자열
   - WEEKLY_FREE benefit: `quantity: 1`
8. 프로모션은 `priority DESC, id ASC` 순서다. 적용 가능한 EXCLUSIVE가 있으면 첫 하나만 적용하고 STACKABLE은 적용하지 않는다. EXCLUSIVE가 없으면 적용 가능한 STACKABLE을 순서대로 적용하며 총 할인은 subtotal을 넘지 않는다.
9. 메뉴·카테고리 필터가 있으면 해당 line의 금액만 혜택 기준이다. 정액·정률 할인은 대상 line 금액 비율로 배분하고 마지막 line이 나머지를 받아 합계를 정확히 맞춘다.
10. WEEKLY_FREE는 POINT + 활성 CafeAccount에서만 후보가 된다. 현재 주차에 미보정 APPLIED 사용이 없으면 대상 중 단가가 가장 높은 한 잔을 할인하고 동률은 cart line 순서로 결정한다. 실제 APPLIED/REVERSED 이력 생성은 P3-09 주문 transaction에서 재검증한다.
11. 주차는 `Asia/Seoul` 일요일 00:00 기준의 local date를 DATE로 계산한다. `weekly_free_week_start`가 없으면 SUNDAY, 다른 값이나 타입이면 fail-closed다.
12. 실제 Promotion·주간 무료 대상·가격 데이터는 비즈니스 운영값이므로 seed하지 않는다. 엄격한 계약과 관리 service만 제공한다.

### 작업 내용

- [x] CafeOption 기본값 필드와 migration 정적 verifier를 정합화한다.
- [x] keeper 재검증 기반 메뉴·옵션 lifecycle과 삭제·복원 충돌을 구현한다.
- [x] 옵션 그룹 규칙·기본 옵션 범위·메뉴 연결 유효성을 구현한다.
- [x] Promotion v1 JSON parser와 기간·요일·계정·대상·중복 우선순위 엔진을 구현한다.
- [x] 활성 카탈로그 조회·옵션 선택·수량·BIGINT 가격의 서버 견적을 구현한다.
- [x] Asia/Seoul 일요일 경계와 APPLIED−REVERSED 주간 무료 가능성을 구현한다.
- [x] line·cart 합계와 할인 배분 불변식을 테스트한다.
- [x] backend migration verifier·generate·lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 실제 메뉴·프로모션·주간 무료 운영 데이터 seed
- 클라이언트 가격·합계 신뢰
- 부동소수점 금액 계산
- 삭제 메뉴·옵션·프로모션 적용
- WeeklyFreeUsage 선행 생성
- CafeOrder·CashOrderRequest·Controller·Guard 선행

### 완료 조건

```text
npm.cmd --prefix backend run prisma:generate
npm.cmd --prefix backend run verify:migration
npm.cmd --prefix backend test -- --runInBand menu-catalog promotion-policy pricing-quote
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 실제 할인율·대상·기간·주간 무료 대상은 seed하지 않고 Promotion 관리 입력으로 남긴다. JSON shape, 우선순위, 가장 높은 단가 1잔 선택은 재현 가능한 서버 계산을 위한 기술 기본값이다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20260804000000_init/migration.sql`
- `backend/scripts/verify-migration.mjs`
- `backend/scripts/verify-migration.test.mjs`
- `backend/src/jraum/jraum.module.ts`
- `backend/src/jraum/index.ts`
- `backend/src/jraum/catalog/index.ts`
- `backend/src/jraum/catalog/catalog.errors.ts`
- `backend/src/jraum/catalog/menu-catalog-lifecycle.service.ts`
- `backend/src/jraum/catalog/menu-catalog-lifecycle.service.spec.ts`
- `backend/src/jraum/catalog/promotion-policy.ts`
- `backend/src/jraum/catalog/promotion-policy.spec.ts`
- `backend/src/jraum/catalog/pricing-quote.service.ts`
- `backend/src/jraum/catalog/pricing-quote.service.spec.ts`
- `docs/현암교회-아키텍처결정.md`
- `docs/현암교회-데이터모델.md`
- `docs/현암교회-정책.md`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-ERD.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-08-menu-promotion-policy.md`

### 게이트

```text
prisma:generate 통과 · DB 연결 없음
schema 계약 59 모델 · 569 필드 통과
migration 정적 검증 59 table · 569 컬럼 · CHECK 9 · 활성 unique 19 · 원장 unique 2 통과
P3-08 집중 Jest 3 suites · 31 tests 통과
backend lint · build 통과
root gate 통과 · backend 48 suites / 387 tests · frontend verify/build 통과
git diff --check 통과
```

### 지시서와 달라진 점

- 산출물 범위 변경은 없다.
- 자체 검토에서 활성 메뉴 연결이 남은 OptionGroup 삭제를 명시적으로 차단해 연결 고아 상태를 예방했다.

### 판단이 필요했던 지점

- `weekly_free_week_start` 미설정은 확정 기본값 SUNDAY로 계산하고, 다른 타입·값은 fail-closed했다.
- 실제 메뉴·Promotion·주간 무료 운영값은 사용자만 정할 수 있으므로 seed하지 않았다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- keeper 조회 관계명을 실제 Prisma 계약인 `User.cafeAccounts.some`으로 수정했다.
- 공통 Prisma delegate의 `any`를 제한된 availability adapter와 CAS 결과 검사로 교체했다.
- 활성 메뉴 연결이 있는 OptionGroup 삭제를 차단하고 회귀 테스트를 추가했다.

#### DEFER

- 견적 단계는 주간 무료 가능성만 계산한다. APPLIED 재검사·기록과 주문·원장 원자 처리는 P3-09에서 구현한다.
- Controller·Guard·OpenAPI는 P4 API 단계에서 연결한다.

### 판정

- 구현 완료 · Codex 자체 검토 통과
