# P2-01 · 환경설정·Prisma 공통 인프라

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P1-03 완료 (`1eb4379`) |
| 브랜치 | `codex/p2-01-config-prisma` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

기술스펙의 환경 변수 계약을 Zod로 fail-fast 검증하고, Nest 전역 config와 Prisma client 수명주기를 구성한다. 일반 최상위 활성 조회용 extended client와 감사·복원·transaction용 base client 경계를 명시적으로 제공하되 단위 테스트와 routine gate에서는 DB에 연결하지 않는다.

### 입력

- `docs/현암교회-기술스펙.md` §1.1 Backend, §13 환경 변수
- `docs/현암교회-아키텍처결정.md` §2 공통 영속성·삭제·복원, §11.4 환경 변수와 운영 설정
- `docs/현암교회-계층구조.md` §3 backend 모듈 트리
- `docs/현암교회-구현계획.md` §P2 백엔드 공통 기반
- `backend/src/common/persistence/`의 P1-02 active query extension
- `backend/prisma/schema.prisma`

이전 `backend/src-legacy/config`, legacy Prisma·env 구현은 입력이 아니다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/.env.example`
- `backend/src/app.module.ts`
- `backend/src/common/config/environment.schema.ts`
- `backend/src/common/config/environment.schema.spec.ts`
- `backend/src/common/config/app-config.module.ts`
- `backend/src/common/config/index.ts`
- `backend/src/common/database/prisma.service.ts`
- `backend/src/common/database/prisma.service.spec.ts`
- `backend/src/common/database/prisma.module.ts`
- `backend/src/common/database/index.ts`
- `docs/작업지시/P2-01-config-prisma-인프라.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. HTTP DTO는 이후 `class-validator`, 환경 설정은 이번 스텝의 Zod schema가 소유한다.
2. `.env.example`은 기술스펙 §13 이름만 사용하고 실제 credential을 넣지 않는다. 이전 세대의 장기 JWT·공개 파일 URL·도메인 TTL 환경 변수는 제거한다.
3. `NODE_ENV=test`에서는 DB·외부 credential 없이 모듈과 단위 테스트를 구성할 수 있다. test 이외 환경은 DB URL, JWT access/refresh secret, OAuth 3사 credential·redirect, PIN lookup secret, 로컬 파일 root를 필수로 한다.
4. secret은 제공될 때 최소 32자다. DB URL protocol은 `mysql:`, timezone은 `Asia/Seoul`, storage driver는 현재 결정인 `local`만 허용한다.
5. PORT 기본값 4000, access TTL 15분, refresh TTL 30일, 파일 최대 20 MiB를 기술 기본값으로 둔다. 운영값인 PIN 제한·충전 범위·주차·TTS voice/rate는 환경 변수에 두지 않는다.
6. CORS 기본 개발 origin은 `http://localhost:5173`이며 배포 환경에서는 명시값으로 덮어쓴다. Redis와 TTS provider/API key는 해당 adapter가 활성화될 때까지 선택값이다.
7. `AppConfigModule`은 `ConfigModule.forRoot`를 전역·cache 모드로 구성하고 `validateEnvironment` 결과만 노출한다.
8. `PrismaService` 자체는 base client다. transaction, 감사 조회, 삭제 행 포함 조회와 복원은 base client를 명시적으로 사용한다.
9. `PrismaService.activeClient`는 P1-02 `activeRecordsExtension`을 적용한 일반 최상위 read client다. 중첩 relation 활성 필터는 여전히 도메인 repository가 명시한다.
10. Nest bootstrap은 test 이외 환경에서만 `$connect`/`$disconnect` 수명주기를 호출한다. Jest 모듈 구성은 DB 연결 0건이어야 한다.
11. `prisma generate`는 현재 schema에서 client 코드를 만드는 정적 명령으로 이번 스텝에서 1회 허용한다. DB URL을 사용하거나 DB에 연결·적용하지 않으며 생성물은 ignored `node_modules`에만 둔다.

### 작업 내용

- [x] 현재 기술스펙 이름으로 `.env.example`을 전면 교체한다.
- [x] Zod 환경 schema와 test/비-test 조건부 필수값 검증을 작성한다.
- [x] 정상 기본값·잘못된 DB protocol/timezone/port/secret·운영 필수값 누락 테스트를 작성한다.
- [x] 전역 AppConfigModule을 작성한다.
- [x] base client·active client와 Nest 수명주기를 가진 PrismaService·PrismaModule을 작성한다.
- [x] test 환경 DB 비연결, 비-test 수명주기 호출을 spy로 검증한다.
- [x] AppModule에 config·PrismaModule을 연결한다.
- [x] 현재 schema의 Prisma client를 정적으로 generate한다.
- [x] backend lint·build·Jest와 root DB 비의존 gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- `backend/src-legacy/`·`backend/test-legacy/`·`backend/prisma-legacy/`·`_legacy-reference/` 읽기·복사
- migration·seed·schema 수정 또는 migration·seed 실행
- `prisma migrate`, `migrate deploy`, `db push`, `reset`, `studio` 및 모든 DB 연결 명령 실행
- test에서 실제 `$connect`·`$disconnect` 호출
- 비밀 기본값·실 credential·과거 노출 credential 추가
- PIN 제한·충전 범위·주간 경계·TTS voice/rate를 환경 변수로 되돌리기
- active client를 감사·복원 client로 재사용하거나 중첩 relation이 자동 필터된다고 가정
- P2-02 응답 envelope·filter·validation pipe 또는 identity 도메인 선행

### 완료 조건

```text
npm.cmd --prefix backend run prisma:generate
npm.cmd --prefix backend test -- --runInBand environment.schema.spec.ts prisma.service.spec.ts app.module.spec.ts
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
migration·seed·schema 변경 0건
DB 연결·적용 명령 0건
산출물 밖 tracked 변경 0건
```

### 확인 필요

없음.

### 판단이 필요했던 지점

- test만 외부 credential을 생략하게 해 routine gate를 완전 DB 비의존으로 유지하고, 실제 개발·운영 시작은 잘못된 설정으로 부팅되지 않게 fail-fast한다.
- OAuth 3사를 확정했으므로 비-test 부팅에서는 세 공급자 설정을 모두 요구한다.
- TTS provider가 아직 미확정이므로 공통 schema에는 선택 문자열과 선택 API key만 두고 adapter 선택은 후속 지시서로 남긴다.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `backend/.env.example`
- `backend/src/app.module.ts`
- `backend/src/common/config/environment.schema.ts`
- `backend/src/common/config/environment.schema.spec.ts`
- `backend/src/common/config/app-config.module.ts`
- `backend/src/common/config/index.ts`
- `backend/src/common/database/prisma.service.ts`
- `backend/src/common/database/prisma.service.spec.ts`
- `backend/src/common/database/prisma.module.ts`
- `backend/src/common/database/index.ts`
- `docs/작업지시/P2-01-config-prisma-인프라.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p2-01-config-prisma`

### 게이트

```text
npm.cmd --prefix backend run prisma:generate
통과: Prisma Client 5.22.0, 현재 schema 기준 정적 생성

npm.cmd --prefix backend test -- --runInBand environment.schema.spec.ts prisma.service.spec.ts app.module.spec.ts
통과: 3 suites, 12 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 31개·상대 링크 46개
- backend schema·migration·금지 식별자·lint·build 통과
- backend Jest 4 suites·39 tests 통과
- frontend tokens·a11y·build 통과

git diff --check
통과

migration·seed·schema tracked 변경
0건
```

`prisma generate`는 schema와 ignored `node_modules`만 사용했다. DB 연결·migration 적용·seed·push·reset·studio 명령은 실행하지 않았다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- ConfigModule의 validated environment는 test에서 외부 인프라 없이 구성하고, development·production은 DB·JWT·OAuth 3사·PIN HMAC·파일 root 누락 시 시작 전에 실패하게 했다.
- PrismaService는 base client 자체와 `activeClient`를 함께 제공한다. 단순 활성 read 외의 transaction·감사·복원은 base client를 쓰는 명시적 경계다.
- 현재 미확정 TTS adapter를 막지 않도록 provider와 API key는 선택값으로 두고, voice/rate는 CafeSetting 책임을 유지했다.

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- 비-test 수명주기 unit test가 Jest 전역 `NODE_ENV=test`를 우선 읽는 실제 ConfigService 때문에 실패한 것을 확인했다. DB 연결 없이 명시 값을 반환하는 config mock으로 테스트 의도를 바로잡고 전체 gate를 다시 통과시켰다.

#### DEFER

- CORS CSV 파싱과 HTTP/Socket.IO 실제 적용은 해당 bootstrap 스텝에서 구현한다.
- 실제 OAuth·JWT·PIN·TTS credential은 배포 환경에서 사용자가 주입한다.
- 공통 응답 envelope·예외 filter·validation pipe·BIGINT 직렬화는 P2-02에서 구현한다.

### 판정

- 완료
