# 현암교회 (hyunam) — Codex 작업 지침

이 저장소는 **문서 우선**으로 개발한다. 문서가 코드보다 앞서며 코드는 확정 문서를 구현한다.

**Codex가 작업지시서 작성, 설계·문서 정합화, 구현, 자체 검토, 게이트 실행, 진행 기록을 한 흐름으로 담당한다.** 사용자는 미확정 비즈니스·운영값과 중요한 기술 변경을 승인한다.

## 시작 전 필수 읽기

| 순서 | 문서 | 목적 |
|---|---|---|
| 1 | [CLAUDE.md](CLAUDE.md) | 도메인 규칙·스택·금지 사항 |
| 2 | [현암교회-구현진행.md](docs/현암교회-구현진행.md) | 작업 프로토콜과 현재 진행 상태 |
| 3 | `docs/작업지시/Pn-mm-*.md` | 배정받은 스텝의 범위·완료 조건 |

코드나 설계 문서를 바꾸기 전에 해당 스텝 지시서를 먼저 작성한다. 지시서에는 입력, 산출물 전체 경로, 금지 사항, 완료 명령을 적는다.

설계·진행·작업지시 문서는 `docs/` 아래에 둔다. 단계 지시서는 `docs/작업지시/`에 작성한다.

## 1. 진실 원천 문서 순서

문서끼리 충돌하면 위쪽이 이긴다.

1. `docs/현암교회-아키텍처결정.md` — 최우선
2. `docs/현암교회-데이터모델.md`
3. `docs/현암교회-기술스펙.md` · `docs/현암교회-계층구조.md`
4. 나머지 설계 문서

기술적으로 명백한 기본값은 Codex가 근거와 함께 지시서·구현 보고에 기록한다. 비즈니스·운영 결정이나 되돌리기 어려운 중요 기술 결정은 `확인 필요`에 올리고 사용자 응답 전까지 관련 스텝을 시작하지 않는다.

## 2. 빌드·테스트 명령

일상 자체검증은 변경 영역의 스코프드 gate를 쓰고, 스텝 원장 완료·PR 전에는 full gate를 통과한다.

```bash
# 일상 — 건드린 영역만
npm run gate:frontend   # frontend verify + build
npm run gate:backend    # prisma validate + verify + lint + build + test
npm run gate:docs       # 문서 링크·code fence

# 스텝 완료·PR 전 — CI/최종 판정
npm run gate            # docs + backend + frontend
```

routine gate는 DB·Prisma·migration·seed 명령을 호출하지 않는다. 영역별 세부 명령은 다음과 같다.

```bash
# backend/ (gate:backend가 묶음)
npm run verify
npm run lint
npm run build
npm test

# frontend/ (gate:frontend가 묶음)
npm run verify:tokens
npm run verify:a11y
npm run verify:api
npm run verify:routes
npm run build
```

`verify:schema`·`prisma:validate`는 P1-01에서 routine gate에 활성화됐다. `verify:guards`는 Guard·라우트 구현 뒤 활성화한다. `prisma validate`는 DB에 연결하지 않는 정적 검사다. DB 명령은 [검증 게이트](docs/검증게이트.md)의 allowlist를 통과하더라도 사용자 승인과 지시서가 모두 있을 때만 별도로 실행한다.

## 3. 현재 백엔드는 전환 중이다

P0-04에서 아키텍처 결정 이전 세대의 코드는 `backend/src-legacy/`, DB 결합 테스트는 `backend/test-legacy/`로 이동해 보존했다. 두 경로는 신규 구현의 참고 자료로 읽거나 import하지 않는다.

`backend/src/`와 `backend/test/`는 현재 세대의 빈 출발점이다. P1 이후 지시서에 명시된 코드만 단계적으로 추가한다. P1-01의 새 `backend/prisma/schema.prisma`만 현재 계약이며 `backend/prisma-legacy/`와 기존 migration·seed는 읽거나 참고하지 않는다.

| 항목 | 폐기된 구조 | 현재 문서 |
|---|---|---|
| 활성 여부 | `is_active` 등 플래그 | `deleted_at` 단독 |
| PIN·포인트 | `User`가 소유 | `CafeAccount`가 소유 |
| 잔액 | `User.point` + 단식 이력 | 불변 복식 원장 |
| 카페지기 | `User.role = CAFE_KEEPER` | `CafeAccount.is_keeper` |
| 주문 상태 | `PENDING`·`APPROVED` 포함 | WAITING·COMPLETED·CANCELLED·REFUNDED |

## 4. `_legacy-reference` 복사 금지

`_legacy-reference/`는 원본 시스템이다. 읽거나 신규 코드로 복사하지 않는다.

과거 데이터 이전·필드 매핑·변환·대사·스크립트는 사용자 작업 범위이며 신규 구현에서 다루지 않는다.

## 5. 기존 인프라 보존 원칙

이전 세대 코드에서 살릴 수 있는 것은 지시서가 명시한 도메인 독립 배관과 순수 함수뿐이다.

| 재검증 후 보존 후보 | 폐기 |
|---|---|
| OAuth 카카오·네이버·구글 provider 배선 | Guard 전부 |
| 파일 MIME 화이트리스트·저장소 인터페이스 | 도메인 서비스 전체 |
| Redis·Socket.IO 부트스트랩 | `points/`·`orders/`·`menus/`·`church/` |
| config·health 구조 | 기존 schema와 migration |
| PIN HMAC/Argon2·시간·SSML의 순수 함수 | 폐기 모델을 참조하는 함수·타입 |

보존 후보도 그대로 복사하지 않는다. 신규 모듈 트리와 현재 계약에 맞춰 다시 작성하고 폐기 식별자를 제거한다.

## 6. 단계 외 작업 금지

- 지시서의 `산출물` 목록 밖 파일을 수정하지 않는다. 필요하면 먼저 지시서를 갱신한다.
- 다음 스텝을 미리 구현하지 않는다.
- 문서에 없는 필드·테이블·enum·API를 임의로 추가하지 않는다.
- `확인 필요`가 미응답이면 관련 작업을 시작하지 않는다.
- 범위 밖 개선은 구현 보고의 `DEFER`에 기록한다.
- migration 삭제·DB push·reset·seed는 명시된 DB 스텝 밖에서 실행하지 않는다.

## 7. 금지 식별자

신규 코드에서 다음 폐기 개념을 사용하지 않는다.

```text
is_active   is_available   is_sold_out   is_clergy   is_media_staff
APPROVED    PENDING(주문)   User.point    User.pin_hash   User.role   User.position
```

활성·비활성은 오직 `deleted_at`으로 판단한다.

## 8. 완료와 자체 검토

구현 중에는 해당 영역 scoped gate(`gate:frontend` / `gate:backend` / `gate:docs`)로 자체검증한다. 원장 상태를 `완료`로 바꾸거나 PR 전에 올릴 때는 `npm run gate` full이 전부 통과해야 한다.

Codex는 구현 뒤 diff와 산출물 전체를 자체 검토하고 결과를 `BLOCKER / FIX / DEFER`로 분류한다. BLOCKER·FIX를 해소하고 확인 필요가 없을 때만 원장 상태를 `완료`로 바꾼다.

커밋 메시지는 스텝 번호로 시작한다.

```text
P1-01: schema.prisma 전면 재작성
```

## 9. 진행 문서 갱신

스텝을 마치면 작업지시서에 다음을 기록한다.

```markdown
## 구현 보고 (Codex, YYYY-MM-DD)

### 산출물
- 실제 변경 파일 전체

### 게이트
- 실행 명령과 결과

### 지시서와 달라진 점
- 없으면 "없음"

### 판단이 필요했던 지점
- 없으면 "없음"

### 자체 검토
- BLOCKER / FIX / DEFER와 처리 결과
```

동시에 `docs/현암교회-구현진행.md`의 현재 상태, 스텝 원장, 확정 결정, 검증 결과, 다음 작업을 갱신한다.

## 언어

문서·커밋 메시지·주석은 한국어로 작성하고 식별자는 영어를 사용한다.
