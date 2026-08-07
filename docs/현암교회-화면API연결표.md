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

| 화면 | 경로 | HTTP | 권한 | Socket |
|---|---|---|---|---|
| Worship 홈 | `/worship` | `GET /worship/praises` · `GET /worship/choirs` · setlists/lineups 목록 | JWT + Praise/ChoirAccess | — |
| Praise/Choir 상세·멤버 | `.../praises/:id`, `.../choirs/:id`, `.../members` | `/worship/praises/*` · `/worship/choirs/*` · members | PraiseAccess / ChoirAccess / ORG_MANAGE | — |
| 콘티 목록 | `.../setlists` | `GET .../praises\|choirs/{id}/setlists` | 열람 Access | — |
| 콘티 워크스페이스 | `.../setlists/:setlistId` | get/patch setlist · items/pieces CRUD · `POST .../items\|pieces/reorder`(`ordered_ids`+`expected_item_count`, 409 `WORSHIP_CONFLICT`) | 열람 Access / 편집 ORG_MANAGE | — |
| 편성 | `.../lineups` | Praise/Choir lineups·assignments | 열람 Access / 편집 ORG_MANAGE | — |
| 곡 라이브러리 | `/worship/songs` | `GET|POST|PATCH /worship/songs`(`q`·`status`·`tag`) · `GET /worship/songs/tags` · `POST .../{id}/restore` · `DELETE .../{id}` | JWT · ORG_MANAGE(쓰기·복원) | — |
| 연습방 | `.../practice/:practiceRoomId` | `/worship/practice-rooms*` · annotations GET · renders · setlist-changes · 악보 바이트 `GET /files/:id/download`(버전 `source_file_id`) · 업로드 `POST /files`→`POST .../versions` | PracticeRoomGuard · FileAccessGuard | `practice:join` · presence/cursor/strokeDraft · annotation* · leave |
| 예배 회차(관리) | (관리 화면) | `/worship/service-occurrences` | JWT · 레벨 80+ | — |

연습방 주석 **생성**은 HTTP POST가 없고 소켓 `practice:annotationCreate`만 쓴다. `roomItem*`·`itemVersionCreated`·`setlistChangesImported` 소켓 발행은 HTTP/Outbox 후속(DEFER).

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
| Praise/Choir 관리 | `/worship/manage/*` | `/worship/praises|choirs` CRUD | JWT + ORG_MANAGE | — |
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
| 연습방 roomItem/version/setlistChanges 소켓 발행 | DEFER(HTTP 후 Outbox) |
