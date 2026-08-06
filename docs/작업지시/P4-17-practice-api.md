# P4-17 · 연습방 API

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P4-16 완료 |
| 브랜치 | `codex/p4-17-practice-api` |
| 상태 | 완료 |

---

## 지시서 (Claude, 2026-08-06)

### 범위

기술스펙 §10.2의 연습방 HTTP 11라우트를 올린다. lifecycle은 기존 practice 서비스를 호출한다.

| Method | Path | Guard |
|---|---|---|
| POST | `/worship/practice-rooms` | JWT + PracticeRoomGuard(`create`) |
| GET | `/worship/practice-rooms/:id` | JWT + PracticeRoomGuard(`room`) |
| GET | `/worship/practice-rooms/:id/setlist-changes` | JWT + PracticeRoomGuard(`room`) |
| POST | `/worship/practice-rooms/:id/import-setlist-changes` | JWT (lifecycle ORG_MANAGE) |
| POST | `/worship/practice-rooms/:id/close` | JWT (lifecycle ORG_MANAGE) |
| POST | `/worship/practice-room-items/:itemId/versions` | JWT (lifecycle ORG_MANAGE) |
| GET | `/worship/practice-item-versions/:id/annotations` | JWT + PracticeRoomGuard(`itemVersion`) |
| POST | `/worship/practice-item-versions/:id/renders` | JWT + PracticeRoomGuard(`itemVersion`) |
| GET | `/worship/practice-item-versions/:id/renders` | JWT + PracticeRoomGuard(`itemVersion`) |
| PATCH | `/worship/practice-annotations/:id` | JWT (lifecycle 작성자/리더) |
| DELETE | `/worship/practice-annotations/:id` | JWT (lifecycle 작성자/리더) |

### 입력

- `docs/현암교회-기술스펙.md` §10.2
- `backend/src/worship/practice/*`
- `backend/src/worship/access/practice-room.guard.ts`

### 산출물

- `backend/src/worship/practice/practice-query.service.ts` (+spec)
- `backend/src/worship/practice/practice-rooms.controller.ts` (+spec)
- `backend/src/worship/practice/practice-room-items.controller.ts` (+spec)
- `backend/src/worship/practice/practice-item-versions.controller.ts` (+spec)
- `backend/src/worship/practice/practice-annotations.controller.ts` (+spec)
- `backend/src/worship/practice/dto/practice.dto.ts`
- `backend/src/worship/practice/index.ts`
- `backend/src/worship/setlists/worship-domain-errors.ts` (`PracticeInvariantError` 등록)
- `backend/src/worship/worship.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§10.2 Method·`expected_change_count` 정합)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-17-practice-api.md`

### 기술 기본값

1. **생성 본문.** `praise_setlist_id`·`choir_setlist_id` 중 정확히 하나. optional `previous_practice_choices[]`(`praise_setlist_item_id`|`choir_setlist_piece_id` XOR + `previous_version_id`).
2. **상세.** 방 메타 + 활성 곡(`sort_order` asc) + 곡별 현재 버전 + 현재 버전 활성 합성 + 소유 조직 활성 구성원(`user_id`·이름·닉네임).
3. **미리보기.** lifecycle `preview`. 응답은 변경 배열 + `expected_change_count`(길이). 기술스펙의 `comparison_token`은 폐기하고 P3-26 `expectedChangeCount`에 맞춘다.
4. **가져오기.** body `expected_change_count`.
5. **버전 생성.** body `expected_current_version_id` 필수, 수정 필드 optional.
6. **합성 요청.** body 없음. `{ accepted: true }` 반환.
7. **주석 PATCH.** `page_number`·`color`·같은 타입 `shape` optional.
8. **BIGINT·시각.** 10진 문자열·ISO-8601.
9. **`PracticeInvariantError`.** HTTP 400 등록.
10. **게이트.** DB 비연결.

### 금지

- Socket.IO 연습 이벤트 (P4-25)
- 주석 create HTTP (실시간 command 경로)
- 카페 HTTP·DB·레거시·금지 식별자

### 완료 조건

```text
npm --prefix backend test -- --runInBand src/worship/practice
npm run gate
```

### 확인 필요

없음.

---

## 구현 보고 (Claude, 2026-08-06)

### 산출물
- `backend/src/worship/practice/practice-query.service.ts` (+spec)
- `backend/src/worship/practice/practice-rooms.controller.ts` (+spec)
- `backend/src/worship/practice/practice-room-items.controller.ts` (+spec)
- `backend/src/worship/practice/practice-item-versions.controller.ts` (+spec)
- `backend/src/worship/practice/practice-annotations.controller.ts` (+spec)
- `backend/src/worship/practice/dto/practice.dto.ts`
- `backend/src/worship/practice/index.ts`
- `backend/src/worship/setlists/worship-domain-errors.ts`
- `backend/src/worship/worship.module.ts`
- `backend/openapi.json`
- `docs/현암교회-기술스펙.md` (§10.2)
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P4-17-practice-api.md`

### 게이트
- `npm run gate` 통과 (backend 1132 tests, openapi 94경로)

### 지시서와 달라진 점
- 없음

### 판단이 필요했던 지점
- 기술스펙 `comparison_token`을 P3-26 계약인 `expected_change_count`로 문서·API를 맞췄다.
- 상세 `participants`는 소유 조직 활성 구성원(user_id·name·nickname)으로 정의했다.

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 주석 create HTTP·연습 Socket 이벤트 (P4-25)
