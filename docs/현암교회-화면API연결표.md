# 현암교회 — 화면 API 연결표

> 기준일: 2026-08-06
> 화면: [현암교회-화면목록.md](현암교회-화면목록.md)
> API·Socket: [현암교회-기술스펙.md](현암교회-기술스펙.md)
> OpenAPI: `backend/openapi.json` · 타입: `frontend/src/lib/api/schema.d.ts`

화면 경로별로 쓰는 HTTP·권한·실시간 이벤트를 묶는다. Method 세부·DTO는 기술스펙·OpenAPI가 진실 원천이다.

**표기**

| 표기 | 의미 |
|---|---|
| 공개 | Guard 없음(또는 공개 목록/상세) |
| JWT | `JwtAuthGuard` |
| PIN | `CafePinGuard` + `X-Pin-Session` |
| 카페지기 | `CafeKeeperGuard` |
| 대기 | P4-22 확인 필요로 HTTP 미구현 |
| 없음 | 현재 API/이벤트 계약 없음(정적·로컬 UI) |

---

## 1. 공통·인증

| 화면 | 경로 | HTTP | 권한 | Socket |
|---|---|---|---|---|
| OAuth 로그인 | `/login` | `GET /auth/{provider}/start` | 공개 | — |
| OAuth callback | `/auth/callback` | `GET /auth/{provider}/callback` | 공개 | — |
| 세션 유지 | (셸) | `POST /auth/refresh` · `GET /auth/me` · `POST /auth/logout` · `POST /auth/logout-all` | JWT(me/logout) / refresh | — |
| 접근 권한 없음 | `/403` | — | 없음 | — |
| 삭제 사용자 안내 | `/account-deleted` | — | 없음 | — |
| 오류 화면 | `/error` | — | 없음 | — |
| 내 프로필 | `/me` | `GET /auth/me` · `PATCH /users/{id}`(본인) · `GET /users/{id}/memberships` | JWT | — |

---

## 2. 공개 교회

| 화면 | 경로 | HTTP | 권한 | Socket |
|---|---|---|---|---|
| 교회 홈·소개 계열 | `/church`, `/church/about/*` | — | 없음(정적) | — |
| 공지 목록·상세 | `/church/notices`, `.../:id` | `GET /church/notices` · `GET /church/notices/{id}` | 공개 | — |
| 자유게시판 목록·상세 | `/church/community`, `.../:id` | `GET /church/community` · `GET /church/community/{id}` | 공개 | — |
| 자유게시판 작성·수정 | `.../write`, `.../:id/edit` | `POST|PATCH /church/community` · `DELETE` | JWT(+작성자/권한) | — |
| 주보 | `/church/bulletins` | `GET /church/bulletins` · `GET /files/{id}/download` | 공개 / FileAccess | — |
| 설교·특별집회 | `/church/sermons`, `/church/special-events` | `GET /church/media` · `GET /church/media/{id}` | 공개 | — |
| 자료실 | `/church/resources` | `GET /church/resources` · 파일 download | 공개 / FileAccess | — |
| 갤러리 | `/church/galleries` | `GET /church/galleries` · `GET /church/galleries/{id}` | 공개 | — |
| 부서 | `/church/departments` | `GET /church/departments` · `GET .../{id}` · members | 공개 조회 / JWT 관리 | — |
| 기타 조직 | `/church/others` | `GET /church/others` · `GET .../{id}` · members | 공개 조회 / JWT 관리 | — |

---

## 3. Worship

> **W-16(2026-08-10) 라우트·권한 재편이 확정되었다** — 이 절의 화면·경로·Guard 열은 W-17(권한)·W-18(라우트)에서 코드와 함께 개정한다. 목표는 [W-16 계획](작업지시/W-16-워십UX재설계-계획.md) §5.

워십 재설계(D-1~D-10)로 계약 전면 교체. 성가대 전용 엔드포인트는 폐기한다. 근거는 [워십재설계](현암교회-워십재설계.md).

| 화면 | 경로 | HTTP | 권한 | Socket |
|---|---|---|---|---|
| Worship 홈 | `/worship` | `GET /worship/me/assignments`(집계 1회) · `GET\|PUT /worship/teams/{id}/availability`(달력) · `GET /worship/praises/{praiseId}/setlist`(타임바, 다음 예배만) | JWT | — |
| 팀 고르기 | `/worship/teams` | `GET /worship/teams` (1팀이면 팀 홈으로 바로 이동) | JWT | — |
| 팀 홈·예배 목록 | `.../teams/:teamId` | `GET /worship/teams/{id}` · `GET .../praises`(월 범위) · `GET .../members` | TeamAccess | — |
| 예배 상세 | `.../praises/:praiseId` | `GET\|PATCH /worship/praises/{praiseId}` · comments CRUD | 열람 TeamAccess / 주제·말씀 쓰기 Leader 또는 레벨 90+ | — |
| 콘티 편집 | `.../praises/:praiseId/setlist` | setlist get/patch · cues CRUD · trackSteps CRUD · `POST .../cues/reorder`(`ordered_ids`+`expected_item_count`, 409 `WORSHIP_CONFLICT`) | 열람 TeamAccess / 편집 **Leader** | — |
| 편성 배정 | `.../praises/:praiseId/lineup` | lineup get/patch · slots CRUD · 가용성 조회 병합 | 열람 TeamAccess / 편집 **Leader** | — |
| 콘티 템플릿 | `.../teams/:teamId/templates` | `GET /worship/teams/{id}/setlist-templates`(`praise_id`가 NULL) · `POST /worship/setlists/{setlistId}/copy`(깊은 복사) | 열람 TeamAccess / 가져오기 **Leader** | — |
| 팀 설정 | `.../teams/:teamId/settings` | session-roles CRUD · members CRUD | **Leader** 또는 ORG_MANAGE | — |
| 곡 라이브러리 | `/worship/songs` | `GET\|POST\|PATCH /worship/songs`(`q`·`status`·`tag[]`) · `GET /worship/songs/tags` · `POST /worship/songs/{songId}/restore` · `DELETE /worship/songs/{songId}` | JWT · ORG_MANAGE(쓰기·복원) | — |
| 곡 상세 | `/worship/songs/:songId` | `GET /worship/songs/{songId}` · aliases · renditions · scores · parts CRUD · `GET /worship/songs/{songId}/usages`(부른 예배 이력) | JWT · ORG_MANAGE(쓰기) | — |
| 연습방 | `.../practice/:practiceRoomId` | `/worship/practice-rooms*` · annotations GET · renders · setlist-changes · **나눔 `/worship/practice-room-items/{itemId}/comments`** · 악보 바이트 `GET /files/:id/download`(버전 `source_file_id`) · 업로드 `POST /files`→`POST .../versions` | PracticeRoomGuard · FileAccessGuard | `practice:join`·`presence`·`leave` · `commentCreate`/`commentCreated` · `annotationDelete` · `follow`/`followed` · `cursor`·`strokeDraft`(휘발성) · `itemVersionCreated`·`setlistChangesImported` |
| 찬양팀 관리 | `/worship/manage/teams` | `/worship/teams` CRUD | ORG_MANAGE | — |

- 곡 검색은 `primary_title`과 `SongAlias.title`을 함께 매칭하고 응답에 매칭된 별칭을 포함한다.
- 편성 배정 응답은 슬롯마다 해당 날짜 `Availability`를 함께 실어 **경고를 클라이언트가 재조회 없이** 띄울 수 있게 한다. 가용성은 저장을 막지 않는다.
- `GET /worship/service-occurrences`는 폐기한다. 예배 회차는 `Praise`가 소유한다.
- 홈은 `GET /worship/me/assignments` **한 번**으로 끝난다. 예전에는 팀 목록 → 팀별 예배 → 예배별 편성을 따로 불러 팀 2개·예배 4개면 11번이었다. 경고에 필요한 빈 자리 수와 불가·애매인 사람까지 응답에 실어 카드마다 다시 묻지 않는다.
- "내가 인도자인가"는 팀 응답이 아니라 `GET .../members`에서 내 항목을 찾아 판단한다. 어차피 명단이 필요한 화면들이라 호출이 늘지 않는다.
- 연습방 주석 **생성**은 HTTP POST가 없고 소켓 `practice:annotationCreate`만 쓴다. `itemVersionCreated`·`setlistChangesImported`는 해당 HTTP가 커밋 뒤에 발행한다.
- `practice:follow`는 인도자 화면 따라가기다. 방 상태(현재 Cue·페이지)를 서버가 들고 팔로우 중인 클라이언트만 반영한다.

---

## 4. 교회 관리자

| 화면 | 경로 | HTTP | 권한 | Socket |
|---|---|---|---|---|
| 대시보드 | `/church/manage` | 요약용 목록 API 조합 | JWT + 관리 권한 | — |
| 사용자 | `/church/manage/users` | `/users` · `/users/{id}` · memberships · restore | JWT + 사용자 관리 / 레벨 100 삭제·복원 | — |
| 직책 | `.../positions` | `/church/positions` | JWT · 레벨 100 | — |
| 미디어 위임 | `.../permissions` | `/church/permission-grants` | JWT · 레벨 80+ + 범위 | — |
| 공지·커뮤니티·주보·미디어·자료·갤러리 관리 | `.../notices` 등 | 각 `/church/*` 쓰기·restore · `/files` | JWT + 콘텐츠/미디어 권한 | — |
| 부서·기타 조직 관리 | `.../departments`, `.../others` | `/church/departments|others` CRUD·members | JWT + ORG_MANAGE | — |
| 찬양팀 관리 | `/worship/manage/teams` | `/worship/teams` CRUD | JWT + ORG_MANAGE | — |
| 감사 로그 | `/church/manage/audit` | 없음(조회 API 미계약) | — | — |

---

## 5. 카페 키오스크 (`/jraum`)

| 화면 | 경로 | HTTP | 권한 | Socket |
|---|---|---|---|---|
| 대기·결제수단 | `/jraum/start` (풀스크린). `/jraum/payment`→start | — | 없음 | `kiosk:issue` → `room:join` `kiosk:{client_key}` · `kiosk:broadcast`(`menu:updated`) |
| PIN | `/jraum/start` Dialog (`/jraum/pin`→리다이렉트) | `POST /jraum/accounts/verify-pin` · `change-pin` | 공개(PIN) / PIN 세션. 성공 시 즉시 `/jraum/menu` | `room:join` `cafeAccount:{id}` |
| 메뉴·장바구니 | `/jraum/menu` (풀스크린) | `GET /jraum/menus` · categories · options · `POST /jraum/pricing/quote` · wallet | 공개 카탈로그 / PIN(잔액) | `menu:updated` |
| 포인트 충전 | `/jraum/menu` Dialog (`/jraum/charge`→menu+모달) | `POST /jraum/point-charge-requests*` | PIN | (Outbox 이벤트 후속) |
| 주문 확인·처리 | `/jraum/menu` CheckoutDialog (`/jraum/review`·`processing`→menu+모달) | `POST /jraum/orders/point` · quote | PIN | `order:updated` |
| 현금 수납 대기 | CheckoutDialog phase (`/jraum/cash-request/:id`→menu+모달) | `POST /jraum/cash-order-requests` · `GET .../{id}` · cancel | 공개(요청 id) | `cashRequest:confirmed|cancelled|expired` |
| 완료 | CheckoutDialog phase (`/jraum/complete`→menu+모달) | `GET /jraum/orders/{id}` | CafeOrderRead / 공개 맥락 | `order:updated` |

---

## 6. 카페지기 (`/jraum/keeper`)

| 화면 | 경로 | HTTP | 권한 | Socket |
|---|---|---|---|---|
| 로그인 | `/jraum/keeper/login` | OAuth `/auth/*` · `GET /auth/me` | JWT + is_keeper | — |
| 대시보드 | `/jraum/keeper` | 주문·현금 목록 요약 | 카페지기 | `room:join` `keeper:cafe` · `order:*` · `cashRequest:*` · `tts:call` |
| 주문 | `.../orders` | `/jraum/orders` · complete/cancel/refund/reorder | 카페지기 / CafeOrderRead | `order:created` · `order:updated` · `tts:call` |
| 현금 요청 | `.../cash-requests` | cash-order-requests 목록·confirm·cancel | 카페지기 | `cashRequest:*` |
| CafeAccount | `.../accounts` | `/jraum/accounts` · wallet · restore | 카페지기 / CafeAccountRead | — |
| 충전 요청 | `.../point-charges` | `/jraum/point-charge-requests*` · `/jraum/accounts/:id/direct-charges` | JWT / 카페지기 | (Outbox 이벤트 후속) |
| 원장 | `.../ledger` | `/jraum/ledger/*` · `/jraum/wallets/:id/manual-adjustments` | 카페지기 · `LEDGER_ADJUST` | — |
| 메뉴·옵션·프로모션 | `.../menus` 등 | `/jraum/menus` · options · promotions | 카페지기 | `menu:updated`(`kiosk:broadcast`) |
| 설정 | `.../settings` | CafeSetting HTTP 없음(서비스만) | — | — |
| 감사 로그 | `.../audit` | 없음(조회 API 미계약) | — | — |

---

## 7. Socket room 요약

| room | 참가 조건 | 주요 이벤트 |
|---|---|---|
| `keeper:cafe` | JWT 카페지기 | order·cashRequest·tts:call |
| `kiosk:{client_key}` | kiosk_token | cashRequest(클라이언트 포함 시)·order 관련 |
| `cafeAccount:{id}` | PIN 일치·소유 JWT·카페지기 | order:updated |
| `kiosk:broadcast` | 키오스크 토큰 | menu:updated |
| `practice:{id}` | JWT + 조직 열람 | practice:* |

---

## 8. P4 잔여·비계약

| 항목 | 상태 |
|---|---|
| (없음 — P4-22 해소) | 충전·원장 HTTP는 §7·OpenAPI 기준 |
| 교회/카페 감사 로그 조회 API | 스펙 Method 표 없음 |
| CafeSetting REST | 미계약(서비스·seed만) |
| 연습방 version/setlistChanges 소켓 발행 | 완료(HTTP 커밋 뒤 발행) |
