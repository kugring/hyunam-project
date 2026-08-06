# P4-04 · worship Guard (PraiseAccess·ChoirAccess·PracticeRoom)

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-03 완료 |
| 브랜치 | `codex/p4-04-worship-guards` |
| 상태 | 완료 |

> 구 표기 `P4-03b`. 2026-08-06 순번 재정렬로 **P4-04**.

---

## 지시서 (Claude, 2026-08-06)

### 범위

[P4-00 계획](P4-00-계획.md) Guard 순번의 두 번째 스텝이다. 찬양팀·성가대 열람과 연습방 참가 Guard 세 개를 만든다.

| Guard | 기술스펙 §12 | 이 스텝의 해석 |
|---|---|---|
| `PraiseAccessGuard` | 구성원 또는 위임 또는 레벨 90+ | 활성 `PraiseMember` **또는** `MEDIA_VIEW`/`ORG_MANAGE`(GLOBAL·PRAISE scope) **또는** 현재 직책 레벨 ≥ 90 |
| `ChoirAccessGuard` | 구성원 또는 위임 또는 레벨 90+ | Praise와 대칭. scope는 CHOIR |
| `PracticeRoomGuard` | Team·콘티 소유 관계와 참가 권한 | 방/버전 경로는 소유 조직에 대해 위와 같은 참가 판정. 생성은 본문 콘티로 조직을 유도한 뒤 `ORG_MANAGE`만 |

### 입력

- `docs/현암교회-기술스펙.md` §9·§10.2·§12
- `docs/현암교회-계층구조.md` §4 Guard
- `docs/현암교회-아키텍처결정.md` §11.2 팀 악보 열람
- `docs/현암교회-정책.md` §11.4·§12 연습방 참가자
- `docs/현암교회-구현진행.md` 확정 결정(연습방 참가 범위)
- `backend/src/jraum/accounts/cafe-keeper.guard.ts`·`cafe-pin.guard.ts` (Guard·metadata 규약)
- `backend/src/identity/auth/permission-grant.service.ts`·`organization-scope.guard.ts`
- `backend/src/identity/positions/position-level.service.ts`
- `backend/src/worship/practice/practice-room-access.ts`
- `backend/src/worship/shared/worship-authorization.ts`

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/access/worship-org-access.ts`
- `backend/src/worship/access/worship-org-access.spec.ts`
- `backend/src/worship/access/worship-access.metadata.ts`
- `backend/src/worship/access/praise-access.guard.ts`
- `backend/src/worship/access/choir-access.guard.ts`
- `backend/src/worship/access/practice-room.guard.ts`
- `backend/src/worship/access/worship-guards.spec.ts`
- `backend/src/worship/access/index.ts`
- `backend/src/worship/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-04-worship-guards.md`

### 기술 기본값

1. **JWT principal 전제.** `JwtAuthGuard`가 먼저 돈다. 이 Guard들은 토큰을 다시 해석하지 않는다. principal 없으면 401.
2. **조직 ID는 route param.** `@RequirePraiseAccess('id')`·`@RequireChoirAccess('id')`. metadata 없으면 fail-closed(에러로 거부).
3. **위임 = `MEDIA_VIEW` 또는 `ORG_MANAGE`.** 아키텍처 §11.2는 팀 악보에 `MEDIA_VIEW`를 쓰고, 조직 관리 위임은 `ORG_MANAGE`다. 열람 Guard는 둘 다 통과시킨다. GLOBAL grant는 모든 조직을 포함한다(`PermissionGrantService`와 동일).
4. **레벨 90은 열람 예외만.** 편집·관리 권한을 주지 않는다. Guard는 통과/거부만 한다.
5. **존재하지 않는 조직은 403.** 활성 Praise/Choir가 없어도 404로 존재를 알리지 않는다(카페지기 Guard와 같은 방침).
6. **`PracticeRoomGuard` 모드.** `@RequirePracticeRoomAccess('room' | 'create' | 'itemVersion')`.
   - `room`: `params[routeParam]`(기본 `id`) → 방의 소유 조직 → 참가 판정(구성원·위임·레벨 90).
   - `create`: 본문 `praise_setlist_id`·`choir_setlist_id` 중 정확히 하나로 조직을 유도하고 **`ORG_MANAGE`만** 허용. 본문 형식이 깨지면 400.
   - `itemVersion`: 버전 ID로 방을 찾고 `room`과 같은 참가 판정.
7. **서비스 helper와 Guard를 억지로 합치지 않는다.** `requirePracticeRoomParticipant`는 명령 경로용(구성원·ORG_MANAGE)으로 남긴다. HTTP Guard는 §12·정책을 따른다. 불일치는 API 스텝에서 서비스를 맞출 수 있게 DEFER한다.
8. **Nest 모듈.** `WorshipModule`이 `IdentityModule`을 import해 `PermissionGrantService`·`PositionLevelService`를 쓴다.
9. **실패 메시지.** 참가/열람 거부는 동일한 403 문구. 생성 권한 거부는 ORG_MANAGE 문구.

### 작업 내용

- [x] 조직 열람 판정 순수/서비스 helper를 만든다.
- [x] Praise·Choir·PracticeRoom Guard와 metadata를 만든다.
- [x] 경계 테스트(구성원, MEDIA_VIEW, ORG_MANAGE, 레벨 90, 거절, metadata 누락, create 본문, itemVersion).
- [x] 모듈 등록·export.
- [x] 기술스펙 §12·§10.2에 Guard 해석을 보강한다.
- [x] gate 통과·구현 보고·원장 갱신.

### 금지

- 컨트롤러·DTO 선행 구현
- 파일 Guard (P4-05)
- `verify:guards` live 활성화 (P4-26)
- 레거시 경로 읽기·복사
- DB 연결, migration 적용·seed 실행
- 금지 식별자 사용

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/worship/access
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-06)

### 산출물

- `backend/src/worship/access/worship-org-access.ts`
- `backend/src/worship/access/worship-org-access.spec.ts`
- `backend/src/worship/access/worship-access.metadata.ts`
- `backend/src/worship/access/praise-access.guard.ts`
- `backend/src/worship/access/choir-access.guard.ts`
- `backend/src/worship/access/practice-room.guard.ts`
- `backend/src/worship/access/worship-guards.spec.ts`
- `backend/src/worship/access/index.ts`
- `backend/src/worship/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-기술스펙.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-04-worship-guards.md`

### 게이트

| 명령 | 결과 |
|---|---|
| `npm --prefix backend test -- --runInBand src/worship/access` | 2 suites / 16 tests 통과 |
| `npm --prefix backend run lint` | 통과 |
| `npm --prefix backend run build` | 통과 |
| `npm run gate` | 통과 (backend 전체 1000 tests, docs·frontend 포함) |
| `git diff --check` | 통과 |
| DB 연결·migration·seed | 0건 |

### 지시서와 달라진 점

없음.

### 판단이 필요했던 지점

- **위임을 `MEDIA_VIEW`와 `ORG_MANAGE` 둘로 읽었다.** §12의 "위임"만으로는 코드가 비어 있고, 아키텍처 §11.2는 팀 악보에 `MEDIA_VIEW`, 조직 관리는 `ORG_MANAGE`다. 열람 Guard는 둘 다 통과시킨다.
- **`PracticeRoomGuard` create는 본문을 읽는다.** PIN과 달리 생성 경로에 조직 ID가 route에 없어 본문 콘티 XOR로 유도한다. 컨트롤러 스텝이 DTO를 붙이면 같은 snake_case 필드를 쓴다.

### 자체 검토

| 분류 | 내용 | 처리 |
|---|---|---|
| BLOCKER | 없음 | — |
| FIX | 없음 | — |
| DEFER | `requirePracticeRoomParticipant`(구성원·ORG_MANAGE)와 HTTP Guard(구성원·위임·레벨 90) 차이 | P4-17 연습방 API |
| DEFER | 파일 Guard | P4-05 |
| DEFER | `verify:guards` live | P4-26 |
| DEFER | 컨트롤러에 Guard 적용 | P4-13·P4-14·P4-17 등 |
