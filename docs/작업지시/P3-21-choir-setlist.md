# P3-21 · Choir 콘티 lifecycle

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P3-20 완료 |
| 브랜치 | `codex/p3-21-choir-setlist` |
| 상태 | 구현 중 |

---

## 지시서 (Claude, 2026-08-05)

### 범위

성가대 콘티(`ChoirSetlist`·`ChoirSetlistPiece`)의 서비스 계층을 구현한다. P3-20에서 만든 `worship/shared/`를 그대로 쓴다.

### 목표

성가대 콘티와 곡목의 생성·수정·보관·복원을 `ORG_MANAGE` CHOIR scope 권한으로 처리한다. Praise 콘티와 대칭이되 문서가 정한 차이는 그대로 둔다.

### Praise 콘티와의 차이

[기술스펙 §9.3](../현암교회-기술스펙.md)은 "Praise와 대칭인 API"라고 하지만 데이터모델은 세 곳에서 다르다. 문서를 따르고 임의로 맞추지 않는다.

| 항목 | Praise | Choir |
|---|---|---|
| 곡 참조 | `song_id` FK 필수 | 없음. `title VARCHAR(200)`을 곡목이 직접 가진다 |
| 악보 | `source_score_file_id` | `score_file_id` |
| 연주 정보 | `performance_key`·`tempo_note`·`repeat_note` | 없음. `note TEXT?` 하나 |
| 활성 유일 | `(콘티, sort_order)` 유일 | **없음** |

### 목표 외

`sort_order` 중복을 앱에서 막지 않는다. [데이터모델 §3.12](../현암교회-데이터모델.md)에 유일 서술이 없고 migration에도 인덱스가 없다. 임의로 막으면 문서에 없는 규칙을 만드는 셈이다. 이 비대칭은 원장 `확인 필요`에 이미 올려 두었다.

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `backend/src/worship/setlists/choir-setlist.service.ts`
- `backend/src/worship/setlists/choir-setlist.service.spec.ts`
- `backend/src/worship/setlists/choir-setlist-piece.service.ts`
- `backend/src/worship/setlists/choir-setlist-piece.service.spec.ts`
- `backend/src/worship/setlists/index.ts`
- `backend/src/worship/worship.module.ts`
- `docs/현암교회-정책.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- `docs/작업지시/P3-21-choir-setlist.md`

### 기술 기본값

1. 권한은 `requireOrganizationManageGrant(transaction, actorUserId, PermissionScopeType.CHOIR, choirId)`다. GLOBAL grant는 계속 모든 조직을 포함한다.
2. 참조하는 `Choir`, `ServiceOccurrence`, `FileObject`는 활성이어야 한다. `service_occurrence_id`·`score_file_id`는 nullable이며 null이면 검증하지 않는다.
3. 콘티 제목은 1~200자, 곡목 제목도 1~200자다. `note`는 null 또는 1자 이상이다.
4. `sort_order`는 INT32 범위 정수이며 중복과 음수를 허용한다. 조회 정렬은 P4에서 `(sort_order, id)`로 고정한다.
5. 보관된 콘티에는 곡목을 추가·수정할 수 없다. 콘티 보관은 곡목을 건드리지 않는다.
6. `service_date`는 Asia/Seoul 날짜를 UTC 자정으로 정규화한다.
7. 보관·복원은 `deleted_at` 조건부 `updateMany` CAS이며 복원도 `ORG_MANAGE` CHOIR scope다.
8. AuditLog는 기록하지 않는다. 앞선 도메인 스텝과 같은 근거다.

### 작업 내용

- [ ] 성가대 콘티 생성·수정·보관·복원을 구현한다.
- [ ] 곡목 추가·수정·보관·복원을 구현한다.
- [ ] CHOIR scope 권한, 비활성 참조, 보관 콘티 수정, CAS 충돌, sort_order 중복 허용을 테스트한다.
- [ ] backend lint·build·Jest와 root gate를 통과시킨다.
- [ ] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- DB 연결, migration 적용·삭제, seed 실행, db push, reset
- 새 permission code·테이블·필드·enum 추가
- Choir 곡목에 문서에 없는 `sort_order` 유일 제약 추가
- Choir 편성·연습방 선행
- Controller·Guard 배선, OpenAPI, 프론트 선행
- 콘티 보관 시 곡목 연동 삭제

### 완료 조건

```text
npm --prefix backend test -- --runInBand worship
npm --prefix backend run lint
npm --prefix backend run build
npm run gate
git diff --check
DB 연결·migration 적용·seed 실행 0건
```

### 확인 필요

없음. 원장의 Choir 유일 제약 항목은 이 스텝을 막지 않는다. 현재 문서대로 제약 없이 구현하고 답이 오면 별도 스텝에서 반영한다.

---

## 구현 보고 (Claude, 2026-08-05)

### 산출물

| 파일 | 내용 |
|---|---|
| `backend/src/worship/setlists/choir-setlist.service.ts` | 성가대 콘티 생성·수정·보관·복원, 곡목 서비스가 쓰는 공통 조회 helper |
| `backend/src/worship/setlists/choir-setlist.service.spec.ts` | 콘티 테스트 13개 |
| `backend/src/worship/setlists/choir-setlist-piece.service.ts` | 곡목 추가·수정·보관·복원 |
| `backend/src/worship/setlists/choir-setlist-piece.service.spec.ts` | 곡목 테스트 17개 |
| `backend/src/worship/setlists/index.ts` | 배럴 |
| `backend/src/worship/worship.module.ts` | provider·export 등록 |
| `docs/현암교회-정책.md` | §9.10 성가대 콘티 신설 |
| `docs/현암교회-구현계획.md` | P3-21 완료 줄 추가 |
| `docs/현암교회-구현진행.md` | 현재 상태·스텝 원장 |
| `docs/작업지시/P3-21-choir-setlist.md` | 지시서와 이 보고 |

### 게이트

```text
npm --prefix backend test -- --runInBand worship  → 7 suites / 105 tests 통과
npm --prefix backend run lint                     → 통과
npm --prefix backend run build                    → 통과
npm run gate (저장소 루트)                          → exit 0
  verify:docs        통과
  verify:schema      모델 59개, 필드 580개 통과
  verify:migration   통과
  verify:forbidden   통과
  backend jest       70 suites / 715 tests 통과
  frontend           토큰·접근성 검증과 build 통과
git diff --check                                  → 통과
DB 연결·migration 적용·seed 실행                    → 0건
```

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- **"Praise와 대칭"을 코드 대칭으로 옮기지 않았다.** [기술스펙 §9.3](../현암교회-기술스펙.md)은 API 형태가 대칭이라는 뜻이고, 데이터모델은 곡 참조·연주 정보·유일 제약 세 곳에서 다르다. 대칭을 맞추려면 스키마를 바꿔야 하므로 문서를 그대로 따랐다.
- **`sort_order` 중복을 막지 않았다.** Praise는 migration의 유일 인덱스가 강제하지만 `choir_setlist_pieces`에는 인덱스가 없고 [데이터모델 §3.12](../현암교회-데이터모델.md)에도 서술이 없다. 앱에서만 막으면 문서에 없는 규칙이 생기고 경쟁 구간도 남는다. 중복 추가가 통과하고 사전 조회조차 하지 않는 것을 테스트로 고정했다.
- **복원 경로에 충돌 변환을 걸지 않았다.** Praise 곡은 보관 사이에 같은 `sort_order`가 쓰이면 복원이 `P2002`로 실패하지만, Choir는 제약이 없어 그런 실패가 생기지 않는다. 없는 오류를 잡는 코드를 넣지 않았다.
- **곡목 제목을 `Song` 참조로 바꾸지 않았다.** 성가곡은 곡 목록으로 관리하지 않는다는 것이 스키마의 선택이다. `Song` 관리 주체가 미정인 상태에서 참조를 강제하면 성가대 콘티까지 막힌다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 없음.

#### DEFER

| 내용 | 처리 예정 |
|---|---|
| Choir 곡목·배정 활성 유일 제약 도입 여부. 원장 `확인 필요`에 등록됨 | 사용자 응답 후 별도 스텝 |
| 성가대 콘티 목록 조회·`(sort_order, id)` 정렬·페이지네이션 | P4 REST 계약 |
| `ChoirAccessGuard` 등 라우트 Guard | P4 |

### 판정

- 완료
