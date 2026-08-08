# 현암교회 (hyunam) 프로젝트

현암교회 통합 온라인 서비스 — 제이라움 카페 키오스크와 교회 포털을 하나의 백엔드·데이터베이스에서 제공한다.

현재 단계: 설계 문서 정합화 및 구현 준비.

## 설계 문서

| 문서 | 역할 |
|---|---|
| [현암교회-아키텍처결정.md](docs/현암교회-아키텍처결정.md) | **최우선 단일 진실 원천** — User, 권한, Team, CafeAccount, 원장, 주문, 파일, 연습방, 삭제 원칙 |
| [현암교회-워십재설계.md](docs/현암교회-워십재설계.md) | **워십 도메인 최우선 단일 진실 원천** — 용어 계약, Praise·SetList·Cue·Track·Song·Rendition, 역할·편성·가용성, 연습방 기술 선택 |
| [현암교회-워십디자인.md](docs/현암교회-워십디자인.md) | **워십 태블릿 셸 UI** — 국내 레퍼런스, 다크 기본, 악보 뷰어, 홈 할 일 카드, 금지 패턴 |
| [현암교회-구현계획.md](docs/현암교회-구현계획.md) | 설계를 코드로 옮기는 실행 계획 — 폐기·보존 목록, P0~P9 단계, 검증 하네스 |
| [현암교회-구현진행.md](docs/현암교회-구현진행.md) | **현재 상태** — 스텝 원장, 확정 결정, 확인 필요, DEFER 백로그 |
| [docs/작업지시/README.md](docs/작업지시/README.md) | **작업 프로토콜** — Codex 단일 작업 루프, 자체 검토, 게이트 |
| [현암교회-설명.md](docs/현암교회-설명.md) | 서비스 개요와 기능 범위 |
| [현암교회-정책.md](docs/현암교회-정책.md) | 현재 비즈니스 규칙 |
| [현암교회-흐름.md](docs/현암교회-흐름.md) | 사용자·관리자 서비스 흐름 |
| [현암교회-계층구조.md](docs/현암교회-계층구조.md) | 라우트·권한·모듈·도메인 계층 |
| [현암교회-ERD.md](docs/현암교회-ERD.md) | 현재 엔티티 관계 |
| [현암교회-데이터모델.md](docs/현암교회-데이터모델.md) | 테이블·필드·제약 상세 |
| [현암교회-기술스펙.md](docs/현암교회-기술스펙.md) | 스택·API·Socket.IO·Guard·환경 변수 |
| [현암교회-화면목록.md](docs/현암교회-화면목록.md) | 현재 전체 화면 인벤토리 |
| [현암교회-화면API연결표.md](docs/현암교회-화면API연결표.md) | 화면–API–권한–Socket 연결 |
| [현암교회-컴포넌트.md](docs/현암교회-컴포넌트.md) | 공통 컴포넌트·모달·모션 |
| [현암교회-화면조립계획.md](docs/현암교회-화면조립계획.md) | Figma 화면 정리·조립 순서 |
| [현암교회-스티치프롬프트.md](docs/현암교회-스티치프롬프트.md) | 최신 키오스크 흐름 기반 Stitch 프롬프트 |
| [현암교회-디자인토큰.md](docs/현암교회-디자인토큰.md) | 색상·타이포·spacing·모션 토큰 |
| [현암교회-키오스크디자인.md](docs/현암교회-키오스크디자인.md) | **키오스크(jraum) UI** — 플로우·비주얼·금지·Figma·시맨틱 적용 |
| [현암교회-연출지시서.md](docs/현암교회-연출지시서.md) | 셸별 연출·히어로·금지 패턴 (키오스크 상세는 키오스크디자인) |
| [현암교회-프론트용어.md](docs/현암교회-프론트용어.md) | 프론트 계층 이름 계약 — 사이트·채널→페이지→레이아웃→섹션→컴포넌트→요소 |
| [현암교회-디자인UX검토.md](docs/현암교회-디자인UX검토.md) | 현재 디자인·UX 검증 체크리스트 |

문서 충돌 시 `docs/현암교회-아키텍처결정.md`를 우선하고 충돌 문서를 함께 수정한다. 과거 결정 로그를 새 정책처럼 유지하지 않는다.

워십 도메인의 세부 계약(용어표·개념 모델·연습방 기술 선택)은 `docs/현암교회-워십재설계.md`가 자세히 갖고 있다. 아키텍처결정 §5는 그 요약이며 둘은 W-02에서 정합화했다. 키오스크에서 `현암교회-키오스크디자인.md`가 하는 역할과 같다.

## 현재 핵심 규칙

- `User`에는 이름·닉네임·이메일·전화번호·직책만 두고 별도 상태 enum을 두지 않는다.
- OAuth 공급자는 카카오·네이버·구글 3사이며 최초 로그인은 성도 레벨 User를 자동 생성한다.
- User 사용 여부는 `deleted_at`으로 판단한다.
- User 삭제·복원 시 개인 CafeAccount도 함께 삭제·복원한다.
- `CafeAccount`가 숫자 6자리 PIN·카페지기 여부·포인트 지갑을 소유한다.
- 개인 초기 PIN은 출생연도 뒤 2자리 + 휴대전화번호 뒤 4자리이며 임시값이라 최초 거래 전 변경한다.
- 포인트는 불변 복식 원장을 단일 진실 원천으로 사용한다.
- Team 하나는 WorshipTeam·Department·Other 중 정확히 하나만 가진다.
- 조직 생성·관리는 `UserPermissionGrant`의 `ORG_MANAGE` GLOBAL 또는 해당 조직 scope로 판정한다.
- Worship은 테이블이 아니라 WorshipTeam을 묶는 상위 서비스 영역이자 라우트 이름이다.
- 기타 조직은 Other·OtherMember로 관리한다.
- 모든 테이블은 `created_at`, `updated_at`, `deleted_at`을 가진다.
- 활성·비활성 여부는 `deleted_at`으로만 판단하고 `is_active`, `is_available`을 사용하지 않는다.
- 주문 상태는 WAITING·COMPLETED·CANCELLED·REFUNDED다.
- 주문 승인·거절·환불 취소 기능은 없다.
- 키오스크는 포인트·현금 결제수단을 먼저 선택한다.
- 포인트는 PIN 단독 인증으로 CafeAccount를 찾고, 현금은 계정 없이 주문 후 카페지기 수납 확인으로 확정한다.
- 현금 요청은 CashOrderRequest에 저장하고 5분 동안 가격을 보장한다.
- 포인트 충전 요청도 5분 뒤 `EXPIRED`가 되며 5분 안의 `WAITING` 요청만 완료할 수 있다.
- 파일은 교체 가능한 로컬 어댑터가 기본이며 권한 확인 API가 스트리밍한다.
- DB `BIGINT` 식별자·금액은 API와 Socket.IO JSON에서 10진 문자열이다.
- PracticeRoom은 SetList 전체를 스냅샷하며 곡별 PracticeItemVersion에 수정·주석을 저장하고 원본 변경은 명시적으로만 가져온다.

## 워십 도메인 용어 (재설계 확정)

⚠️ **`Praise`의 뜻이 뒤집혔다.** 개명 전 `Praise` = 찬양팀 조직 / 개명 후 `Praise` = **예배 1회**. 기존 코드·문서에서 `Praise`를 볼 때 어느 쪽인지 반드시 확인한다.

- 찬양팀과 성가대를 나누지 않는다. `Choir*` 모델과 `ChoirVoicePart` enum은 폐기한다.
- 찬양팀 조직은 `WorshipTeam`이다(구 `Praise` 테이블 개명).
- `Praise`는 특정 날짜·시각의 예배 1회이며 주제·말씀·나눔을 소유한다. `ServiceOccurrence`는 폐기한다.
- 소프라노·드럼 같은 역할은 enum이 아니라 팀이 정의하는 `SessionRole` 데이터다.
- 콘티는 `SetList`이고 항목은 `Cue`다. `Cue.kind`가 `TRACK`(곡)이거나 `MOMENT`(멘트·기도·나눔·말씀·구역)다.
- `Track` 안의 진행 한 줄은 `TrackStep`, 곡 구간은 `Part`다. **`Part`는 곡 구간 전용이며 악기 역할이 아니다.**
- 곡의 키·악보·유튜브·러닝타임은 `Song`이 아니라 `Rendition`(출처본)이 소유한다. 곡의 다른 제목은 `SongAlias`다.
- `Praise` 1개당 `SetList` 1개다. `SetList.praise_id`가 `NULL`이면 재사용 템플릿이다.

전체 용어표·근거·충돌 목록은 [현암교회-워십재설계.md](docs/현암교회-워십재설계.md)를 따른다.

## 신규 스택

- Backend: Node.js + NestJS + TypeScript + Prisma + MySQL
- Frontend: Vite + React + TypeScript + Tailwind + shadcn/ui
- Auth: OAuth + JWT access/refresh
- Realtime: Socket.IO + transactional outbox
- Timezone: Asia/Seoul
- API 타입: NestJS Swagger → OpenAPI → 클라이언트 타입 생성
- 프론트 서버 상태: TanStack Query, Socket.IO 이벤트로 캐시 무효화

## 현재 백엔드 상태 (중요)

P0-04에서 이전 세대 소스·테스트를 `backend/src-legacy/`·`backend/test-legacy/`로 격리했다. P1-01에서 새 `backend/prisma/schema.prisma`를 59개 모델 계약으로 작성했고 이전 schema는 `backend/prisma-legacy/`에 보존했다. 기존 migration·seed는 P1-03 전까지 legacy 상태다.

**legacy 경로와 기존 migration·seed를 참고해 새 코드를 쓰지 않는다.** 폐기·보존 목록과 교체 순서는 [현암교회-구현계획.md](docs/현암교회-구현계획.md)를 따른다.

**워십 도메인 교체는 끝났다(W-01~W-15, 2026-08-08).** 구 `Praise*`·`Choir*`·`ServiceOccurrence`는 schema·API·화면에서 사라졌고 `*-legacy/` 사본을 남기지 않았다. 반쯤 바뀐 상태를 두면 구·신 `Praise`가 섞여 판단이 불가능해지므로 스키마 교체는 한 커밋에서 끝냈다. 기록은 [W-00 계획](docs/작업지시/W-00-워십재설계-계획.md)에 있다.

## 작업 담당

Codex가 설계 정합화부터 구현·검증·진행 기록까지 단일 흐름으로 담당한다. 절차는 [docs/작업지시/README.md](docs/작업지시/README.md)를 따른다.

| 역할 | 담당 |
|---|---|
| 설계·문서 정합·작업 분할·지시서 작성 | Codex |
| 코드 구현·자체 검토·게이트·진행 기록 | Codex |
| 미확정 비즈니스·운영값과 중요 기술 변경 승인 | 사용자 |

- 설계·진행 문서는 `docs/`, 단계 지시서는 `docs/작업지시/`에 둔다.
- 모든 변경은 작업지시서를 먼저 작성하고 산출물 범위를 고정한 뒤 시작한다.
- 자체 검토 결과는 **BLOCKER / FIX / DEFER**로 기록한다.
- 사용자의 미응답 결정이 있으면 관련 스텝을 시작하지 않는다.
- 일상 자체검증은 영역별 `gate:frontend`/`gate:backend`/`gate:docs`를 쓰고, 원장 완료·PR 전 판정은 DB 비의존 full `npm run gate`다. live schema·Guard 검사는 해당 산출물 구현 스텝에서 활성화하고 DB 통합 명령은 [검증 게이트](docs/검증게이트.md)에 따라 별도 승인 후 실행한다.
- 구현 순서는 백엔드 계약 완성 → 전체 프론트 페이지 디자인·제작 → 모든 서비스 영역 연동 → 실시간·E2E다.
- 담당자가 바뀌어도 이어갈 수 있도록 결정·검증·커밋·다음 작업을 `docs/현암교회-구현진행.md`에 남긴다.

## 작업 규칙

- 설계 문서와 대화는 한국어로 유지한다.
- 신규 구현은 현재 문서의 모델·용어를 사용한다.
- `_legacy-reference` 코드를 신규 코드로 복사하지 않는다.
- 과거 데이터 이전·필드 매핑·변환·대사·스크립트는 사용자 작업 범위이며 신규 프로젝트 문서와 구현에서 다루지 않는다.
- 명시적으로 확정되지 않은 운영값은 임의 결정하지 않고 사용자에게 확인한다.
