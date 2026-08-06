# P4-01a · 목록 커서·식별자 문자열 입력 계약

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-00 완료 |
| 브랜치 | `codex/p4-01a-list-id-contract` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

P4 컨트롤러가 반복해서 결정하지 않도록 **목록 응답 계약**과 **BIGINT 문자열 입력 계약**을 먼저 고정한다.

[P4-00 계획](P4-00-계획.md) §4의 P4-01은 네 조각(커서·BIGINT DTO·Idempotency-Key·오류 매핑)이다. 넷을 합치면 diff가 500줄을 넘어 `a`/`b`로 나눈다. 이 스텝은 앞의 둘이다.

### 입력

- `docs/현암교회-기술스펙.md` §2 공통 API 계약, §6.3 주문 필터
- `backend/src/common/http/` 현재 구현
- `backend/src/identity/auth/organization-scope.guard.ts` route ID 검증 (기존 규약)

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/common/http/pagination.ts`
- `backend/src/common/http/pagination.spec.ts`
- `backend/src/common/http/bigint-string.ts`
- `backend/src/common/http/bigint-string.spec.ts`
- `backend/src/common/http/index.ts`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-01a-list-id-contract.md`

### 기술 기본값

1. **목록 계약은 cursor 하나다.** 기술스펙 §2는 `page_info` 또는 `cursor` 중 하나로 통일하라고만 했다. offset 페이지네이션은 주문·원장처럼 계속 쌓이는 목록에서 페이지가 밀리므로 쓰지 않는다. 응답은 `{ items, page_info: { has_next, next_cursor, limit } }`다.
2. **커서는 불투명 문자열이다.** `base64url(JSON.stringify([1, ...parts]))`로 만든다. 앞의 `1`은 계약 version이고, 이후 커서 구성이 바뀌면 version을 올려 과거 커서를 거부한다. 클라이언트는 커서를 해석하지 않는다.
3. **커서를 서명하지 않는다.** 커서 내용은 정렬 키(생성 시각·ID)뿐이라 위조해도 남의 데이터를 볼 수 없다. 접근 통제는 Guard와 조회 조건이 한다. 서명은 키 관리 비용만 늘린다.
4. **`limit` 기본 20, 최대 100.** 기술스펙 §6.3은 `cursor / limit`만 적고 상한이 없다. 상한 없는 목록은 그대로 DoS 표면이다.
5. **`take = limit + 1`로 조회하고 초과분으로 `has_next`를 정한다.** 별도 count query를 돌리지 않는다. 총 개수는 계약에 넣지 않는다.
6. **ID 문자열은 선행 0을 거부한다.** `"007"`과 `"7"`이 같은 행을 가리키면서 문자열로는 달라진다. 멱등 fingerprint와 커서 비교가 문자열 기준이므로 canonical 표현 하나만 받는다. 패턴은 ID `^[1-9][0-9]{0,18}$`, 금액 `^(0|[1-9][0-9]{0,18})$`다.
7. **범위는 signed BIGINT 상한까지 본다.** 19자리는 상한을 넘길 수 있어 정규식만으로는 부족하다. `BigInt` 변환 후 `9223372036854775807` 이하인지 확인한다.
8. **OpenAPI 선언은 기술스펙 §2의 `^[0-9]+$`를 유지한다.** 런타임 검증이 더 좁은 것은 문제가 아니다. 문서 패턴은 상위 집합이다.
9. **검증 실패는 `BadRequestException`에 `code`를 담아 던진다.** 기존 `ApiExceptionFilter`가 `code`를 그대로 쓰므로 별도 배선이 필요 없다. 코드는 `INVALID_CURSOR`·`INVALID_LIMIT`·`INVALID_ID`다.
10. **순수 판정 함수와 데코레이터를 분리한다.** `isIdString`은 class-validator 없이 테스트하고, 데코레이터는 그 함수를 부른다.

### 작업 내용

- [ ] cursor 인코딩·디코딩, `limit` 정규화, `buildCursorPage`를 만든다.
- [ ] BIGINT 문자열 판정 함수, class-validator 데코레이터, route param 파이프를 만든다.
- [ ] 경계값(선행 0, 상한 초과, 빈 문자열, version 불일치, 조각 수 불일치, limit 0·101·소수)을 테스트한다.
- [ ] 기술스펙 §2에 `page_info` 계약과 커서·limit 규약을 적는다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- 컨트롤러·DTO·Guard 선행 구현
- `@nestjs/swagger` 도입 (P4-02)
- Idempotency-Key·도메인 오류 매핑 (P4-01b)
- 기존 Guard의 route ID 검증 코드 수정
- DB 연결, migration 적용·seed 실행
- legacy 경로 읽기·복사

### 완료 조건

```text
npm --prefix backend test -- --runInBand common/http
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/common/http/pagination.ts` | `CursorPage`·`PageInfo`, `normalizeLimit`, `cursorTake`, `encodeCursor`/`decodeCursor`, `buildCursorPage` |
| `backend/src/common/http/pagination.spec.ts` | 테스트 12개 |
| `backend/src/common/http/bigint-string.ts` | `isIdString`/`isAmountString`, `parseIdString`/`parseAmountString`, `IsIdString`/`IsAmountString` 데코레이터, `ParseIdPipe` |
| `backend/src/common/http/bigint-string.spec.ts` | 테스트 11개 |
| `backend/src/common/http/index.ts` | 배럴 |
| `docs/현암교회-기술스펙.md` | §2에 목록 응답 예시와 cursor·limit·선행 0 규약 추가 |
| `docs/현암교회-구현계획.md` | P4-00·P4-01a 결과 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 |
| `docs/작업지시/P4-00-계획.md` | 문서 보강 목록 1번 오독 정정 |
| `docs/작업지시/P4-01a-list-id-contract.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand src/common/http  → 6 suites / 32 tests 통과
npm run gate (저장소 루트)                                  → exit 0
  verify:docs        73개 파일, 상대 링크 125개 통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:guards:docs Guard 10개, 명시 라우트 25개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       86 suites / 943 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                           → 통과
DB 연결·migration 적용·seed 실행                             → 0건
```

### 지시서와 달라진 점

- 산출물에 `docs/작업지시/P4-00-계획.md`를 더했다. 아래 FIX 참조.

### 판단이 필요했던 지점

- **커서를 왕복 재인코딩으로 검증한다.** 디코딩만 하면 `[1, "41"]`처럼 공백이 든 JSON이나 padding이 다른 base64가 같은 값으로 통과한다. 커서가 여러 표현을 갖는 순간 "같은 페이지인가"를 문자열로 판단할 수 없다. 디코딩 결과를 다시 인코딩해 원본과 같을 때만 받는다.
- **커서를 서명하지 않았다.** 내용이 정렬 키(시각·ID)뿐이라 위조해도 남의 데이터에 닿지 않는다. 접근 통제는 Guard와 조회 조건이 한다. 서명은 키 회전 비용만 만든다.
- **선행 0을 거부했다.** `"007"`과 `"7"`은 같은 행을 가리키지만 문자열로는 다르다. 멱등 fingerprint와 커서 비교가 문자열 기준이라 canonical 표현 하나만 받는다. 문서의 OpenAPI 패턴 `^[0-9]+$`는 상위 집합이므로 그대로 뒀다.
- **총 개수를 계약에서 뺐다.** `COUNT(*)`는 주문·원장처럼 큰 테이블에서 매 페이지 비용을 두 배로 만든다. 화면이 실제로 쓰는 것은 "더 있는가"다.
- **판정 함수와 데코레이터를 분리했다.** `isIdString`은 class-validator 없이 테스트하고 데코레이터는 그것을 부른다. 검증 규칙이 바뀔 때 한 곳만 고친다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

| 내용 | 처리 |
|---|---|
| P4-00 계획의 문서 보강 1번(`FileAccessGuard`가 §12에 없다)이 오독이었다. §12는 10행이고 `FileAccessGuard`가 이미 있다. `verify:guards:docs`가 "Guard 10개"를 보고해 드러났다 | 계획 문서를 정정하고 P4-03의 불필요한 문서 편집을 제거 |

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| `MYSQL_SIGNED_BIGINT_MAX`가 `common/http`·`organization-scope.guard`·`permission-grant.guard`·`realtime-rooms` 네 곳에 있다. 이제 `common/http`가 공식 위치이므로 나머지를 여기로 모을 수 있다 | P4-03 Guard 스텝 |
| 목록 조회에서 정렬 키를 커서 조각으로 만드는 규약(시각+ID 복합 keyset)은 첫 목록 API에서 실제 형태를 정한다 | P4-05 |

### 판정

- 완료
