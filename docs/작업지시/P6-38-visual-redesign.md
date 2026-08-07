# P6-38 · 비주얼 전면 재설계 (Worship)

> 상태: 진행 중 · 2026-08-07  
> 원칙: **연출지시서는 입력 제약이 아니라 결과 문서다.** 제품처럼 보이게 먼저 만들고 문서를 맞춘다.

## 입력

- 사용자 거부 피드백(P6-36·37): 색·효과·위계 없는 백오피스형 화면
- Planning Center Services / Linear / 동종 예배 SaaS 조사
- 시안: `docs/design/P6-38/comps/p6-38-{home,songs,workspace}.png`
- 스킬: high-end-visual-design · design-taste-frontend · redesign-existing-projects · imagegen-frontend-web · hyunam-visual-qa · hyunam-frontend
- 기존 토큰·컴포넌트 (`frontend/src/styles/tokens/**`, `components/ui/**`)

## 조사 요약 (구체적 장치)

### Planning Center Services
- 제품 시그니처 색이 헤더·툴바에 soft gradient로 스며듦
- Plan 행: 번호·제목·키·시간 밀도 행 + 선택 시 사이드 drawer
- 곡 라이브러리: 필터 유지 사이드바, 태그·키 메타, drag-to-plan
- 상태/타입은 배지·행 틴트·아이콘으로 동시 전달
- 빈 화면이 아니라 “다음에 할 일”이 보이는 홈

### Linear (연출지시서 구 R2) + 동종
- 단일 액센트 + 중성 표면 레이어(사이드 dim, 본문 raised)
- 32–40px 리듬의 dense list, tabular 숫자
- 상태 pill = soft bg + border + 문구(색만 금지)
- 주요 CTA는 solid, 보조는 ghost/outline로 위계

### 현암 자산
- `area-worship`=`cobalt/500`, `area-worship-text`=`cobalt/700` 이미 있음 → 거의 미사용이 실패 원인
- Church theme 위에서 Worship 채널 비주얼을 cobalt로 강화(테마 slug 분리는 DEFER)

## Design Read

Worship SaaS **애플리케이션** — 영속 사이드바·컨텍스트 바·공통 페이지 골격이 먼저. 그다음 cobalt 채널 시각.

## 셸·정보구조 (실제 라우트 근거)

```
Worship 앱 셸
├── 홈                         /worship
├── 라이브러리
│   └── 곡                     /worship/songs   ← 상단 검색도 여기로 (GET /worship/songs?q=)
├── 찬양팀
│   ├── {PRAISES[]}            /worship/praises/:id
│   │   ├── 개요 / 콘티 / 편성 / 구성원
│   │   └── 연습방             .../practice/:practiceRoomId  (목록 API 없음 → 팀 상세에서 진입)
│   └── 찬양팀 관리            /worship/manage/praises
├── 성가대
│   ├── {CHOIRS[]}             /worship/choirs/:id (+ 동일 하위)
│   └── 성가대 관리            /worship/manage/choirs
└── 채널
    ├── 교회 포털              /church
    ├── 카페 키오스크          /jraum/start   (키오스크 자체에는 사이드바 없음)
    └── 내 프로필              /me
```

상단: 브레드크럼 · 곡 검색(실API) · `GET /auth/me` 사용자 칩 · 곡 라이브러리 빠른 링크.  
가짜 알림·가짜 KPI·전역 통합검색 UI 없음.

## 산출물

### 시안
- **정본(실앱 캡처):** `docs/design/P6-38/comps/live/{home,songs,workspace,lineup}-{light,dark}.png`
- **폐기(이미지 생성기·구현 불가):** `docs/design/P6-38/comps/discarded-unimplementable/` (`p6-38-honest-shell-*`, `p6-38-shell-*`)
- 초기 시안: `docs/design/P6-38/comps/p6-38-{home,songs,workspace}.png`

### 토큰·스타일
- `frontend/src/styles/tokens/semantic.css`
- `frontend/src/styles/tokens/domain.css`
- `frontend/src/styles/tokens/theme.css`
- `docs/현암교회-디자인토큰.md`

### 셸
- `frontend/src/layouts/worship-layout.tsx` (사이드바·탑바·Outlet)
- `frontend/src/layouts/worship-nav.ts` (IA·브레드크럼)

### 공통/Worship 컴포넌트
- `frontend/src/components/worship/entity-mark.tsx` (신규)
- `frontend/src/components/worship/metric-tile.tsx` (신규)
- `frontend/src/components/worship/section-header.tsx` (신규)
- `frontend/src/components/worship/surface-panel.tsx` (신규)
- `frontend/src/components/ui/badge.tsx` (worship variant)
- Worship 페이지·songs/setlist 컴포넌트 전반

### 문서 (결과가 문서를 덮어씀)
- `docs/현암교회-연출지시서.md`
- `docs/현암교회-컴포넌트.md`
- `docs/작업지시/P6-38-visual-redesign.md` (본 파일)

### 금지
- `backend/**`, openapi/schema.d.ts, DB 명령
- `docs/현암교회-구현진행.md` 수정 · 커밋
- verify 스크립트 약화
- 서버에 없는 지표를 실데이터처럼 위조
- 키오스크 터치 타겟 축소 · 도메인 금지 식별자

## 완료 조건

1. 시안이 최종 응답에 마크다운 이미지로 포함
2. Worship 전 화면이 “무슨 서비스인지 / 다음 행동”이 보이게 재설계
3. `npm run gate:frontend` · full `npm run gate` 통과
4. 브라우저 전·후 검수(라이트·다크, 워크스페이스 뷰포트)
5. Church·키오스크 회귀 스모크
6. 구현 보고·BLOCKER/FIX/DEFER · 폐기 제약 목록

## 완료 명령

```bash
npm run gate:frontend
npm run gate
```

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `frontend/src/layouts/worship-layout.tsx` — 영속 사이드바·탑바·모바일 Sheet
- `frontend/src/layouts/worship-nav.ts` — IA·브레드크럼
- `frontend/src/pages/worship/*` · songs/setlist 컴포넌트 · 토큰 CSS
- `docs/design/P6-38/comps/p6-38-shell-{home,songs}.png` 외 시안
- `docs/현암교회-연출지시서.md` · `현암교회-디자인토큰.md` · `현암교회-컴포넌트.md`

### 게이트
- `npm run gate:frontend` 통과
- full `npm run gate` 통과 (docs · backend Jest 1220 · frontend verify+build)

### 지시서와 달라진 점
- 최우선을 **앱 셸**로 상향. 색 패스보다 사이드바·컨텍스트 바·공통 골격을 먼저 고정

### 판단이 필요했던 지점
- 전역 통합검색·알림 API 없음 → 곡 검색만 실연결, 가짜 알림 위젯 미제작
- 연습방 목록 API 없음 → 사이드바에 연습방 인덱스를 만들지 않고 팀 하위 진입만

### 자체 검토
- BLOCKER: 없음
- FIX: 워크스페이스 진입 시 사이드바 자동 접기(3분할 폭)
- DEFER: Church·키오스크·관리 셸 재디자인, Worship 전용 `data-theme`, 연습방 목록 라우트(API 후)

---

## 실제 데이터 인벤토리 (OpenAPI · schema.d.ts · `frontend/src/lib/api`, 2026-08-08)

근거: `backend/openapi.json` ↔ `frontend/src/lib/api/schema.d.ts`. 목록 DTO에 없는 집계를 전체인 것처럼 표시하지 않는다.

### 곡 `/worship/songs`
| 구분 | 내용 |
|---|---|
| **SongDto 표시** | `id`, `title`, `artist`, `default_key`, `tags`, `note`(행 확장), `deleted_at`(보관함), `last_scheduled_at`, `setlist_use_count` |
| **쿼리** | `q`, `status`=`ACTIVE`\|`ARCHIVED`(배타), `tag`, `cursor`, `limit` — **sort/order·total·ALL 없음** |
| **페이지** | `page_info.has_next`·`next_cursor`·`limit` → **더 보기**만. 번호 페이지·총 곡 수 불가 |
| **계산(현재 페이지)** | `items.length` → `N곡 표시`(+`더 있음`). 태그 분포는 로드된 행만 |
| **태그 사전** | `GET /worship/songs/tags` → `string[]` |

### 콘티 목록·상세
| 구분 | 내용 |
|---|---|
| **PraiseSetlistDto** | `id`, `praise_id`, `service_occurrence_id`, `title`, `service_date`, `scripture_reference`, `theme`, `leader_note`, `created_by_user_id` — **status·담당·item_count 없음** |
| **ChoirSetlistDto** | `id`, `choir_id`, `service_occurrence_id`, `title`, `service_date`, `note`, `created_by_user_id` — 동일 |
| **상세만** | `items`/`pieces`, `total_duration_seconds`, `duration_unknown_count` |
| **항목** | Praise: `song_id`, `sort_order`, `performance_key`, `tempo_note`, `repeat_note`, `duration_seconds`, `source_score_file_id` / Choir piece: `title`, `sort_order`, `duration_seconds`, `score_file_id`, `note` |
| **계산(상세)** | `items.length` 또는 `pieces.length` = 곡 수 · `total_duration_seconds`(+미정 수) = 총 소요 — **목록 응답으로는 불가** |

### 편성
| 구분 | 내용 |
|---|---|
| **LineupDto** | `id`, org id, `service_occurrence_id`, `service_date`, `status` DRAFT\|CONFIRMED, `note`, `created_by_user_id`, `assignments?` — **title 없음** |
| **배정** | Praise: `user_id`, `part` / Choir: `user_id`, `voice_part` — 표시명은 User 조인 전제(현재 fixture 이름) |

### 조직·구성원
| 구분 | 내용 |
|---|---|
| **PraiseDto / ChoirDto** | `id`, `team_id`, `name`, `description` — **member_count·next_service 없음** |
| **MemberDto** | `user_id`, part/voice, leader 플래그, `joined_at` — 이름 없음 |
| **계산** | 구성원 **목록 페이지** `items.length`(has_next면 전체 아님). 다음 콘티 = 해당 팀 콘티 목록의 최소 `service_date` |

### 연습방
| 구분 | 내용 |
|---|---|
| **PracticeRoomDto** | `status` OPEN\|CLOSED\|ARCHIVED, `opened_at`/`closed_at`, `items`, `participants` |
| **Version** | `title_snapshot`, `artist_snapshot`, `performance_key`, `tempo_note`, `repeat_note`, `item_note`, `version_source` 등 |
| **변경 가져오기** | `PracticeSetlistChanges` API 있음(콘티 템플릿·앨범 API 없음) |

### 홈 메트릭(정직 규칙)
| 타일 | 허용 근거 |
|---|---|
| 찬양팀 / 성가대 수 | **현재 화면이 들고 있는 팀 목록 길이** — hint `이 목록` |
| 다가오는 콘티 | 콘티 목록 fixture/응답의 `service_date`·`title`(+theme/scripture) — **곡 수 금지** |

### 사이드바 허용 링크
홈 · 곡 · 팀(개요/콘티/편성/구성원) · 관리 · 교회 · 키오스크 · 프로필. **앨범·성경·파트·일정·연동·알림 배지 금지.**

---

## 구현 보고 (Codex, 2026-08-08) — 계약 정직화 패스

### 산출물
- `docs/design/P6-38/comps/p6-38-honest-shell-{home,songs,workspace}.png`
- `docs/design/P6-38/comps/discarded-unimplementable/p6-38-shell-{home,songs}.png`
- `frontend/src/features/worship/worship-fixtures.ts` · `tag-tone.ts`
- `frontend/src/pages/worship/{home,praise,choir,manage}-pages.tsx`
- `frontend/src/components/worship/songs/songs-table.tsx`
- `frontend/src/components/worship/setlists/{setlist-items-pane,setlist-lineup-readonly}.tsx`
- `frontend/src/components/worship/entity-mark.tsx`
- `frontend/src/pages/worship/setlist-workspace-page.tsx`
- `frontend/src/layouts/worship-layout.tsx` (워크스페이스 **진입 시에만** 접기)
- 본 지시서

### 감사 — 제거·교체한 가짜 데이터
| 제거/교체 | 조치 |
|---|---|
| 콘티 `item_count`곡 (목록·홈) | 삭제. 목록은 `title`+`service_date`+theme/scripture |
| Org `member_count`·`next_service` (DTO 없음) | 삭제. 개요: 구성원 목록 길이 · `earliestSetlistDate` |
| 관리표 구성원 수 열 | `description` 열로 교체 |
| Lineup 가짜 `title` | `lineupLabel(service_date)` |
| 홈 메트릭 “N곡” | 콘티 제목·날짜로 교체, 팀 수는 `이 목록` |
| 폐기 시안의 BPM·총N곡·번호페이지·정렬·비활성토글·죽은 사이드바·콘티 status·담당자 열 | 시안 폐기 폴더 + UI 미구현 유지 |

### 밀도(실필드)
- 태그 해시 톤 칩 · 키 pill · 최근편성/사용 2단 · EntityMark(날짜 제목은 의미 글자) · note 행 확장 · 워크스페이스 `N곡 · 총 분` 대형 · ACTIVE\|ARCHIVED 탭 · 빈 상태 CTA

### 시안↔화면
- 반복 2회(홈·곡·콘티목록·워크스페이스 스크린샷 대조 후 EntityMark·접기·가짜 필드 수정)
- 일치: 셸 IA, 정직한 카운트, 탭, 더보기, 실필드 밀도. 로컬 `worship.songs.hide`에 키가 숨겨진 경우는 사용자 취향(기본은 표시)

### 게이트
- `npm run gate:frontend` 통과
- full `npm run gate` 통과 (docs · backend Jest **1220** · frontend verify+build)

### 시각 검수
- Worship 1440×1024: 홈·곡·콘티목록·워크스페이스
- 회귀: `/church` 히어로 정상 · `/jraum/start` 결제 방식(사이드바 없음·터치 CTA 유지)

### 자체 검토
- BLOCKER: 없음
- FIX: 워크스페이스 진입 시 사이드바 자동 접기 — **처리 완료**(진입 엣지에서만 `setCollapsed(true)`, 펼침 후 강제 재접기 없음)
- DEFER: 구성원/배정 표시명 User 조인, 연습방 목록 라우트, Church·키오스크 셸 재디자인, 목록 API에 duration/count 추가(백엔드 계약 확장 — 이번 범위 밖)

---

## 구현 보고 (Codex, 2026-08-08) — 실앱 캡처·홈·편성 패스

### 1~5 수정
1. **시안:** 이미지 생성기 `p6-38-honest-shell-*` → `discarded-unimplementable/`. 정본은 실앱 캡처 `comps/live/*-{light,dark}.png` (`frontend/scripts/_capture-worship-qa.mjs`)
2. **라벨:** `hint="이 목록"` 및 팀 카운트 MetricTile **삭제**
3. **홈:** 최상단 = 다음 할 일(`service_date`·`title`·`theme`·`scripture_reference`·`leader_note`·같은 날 Lineup status·CTA)
4. **fixture:** 활성 곡 `last_scheduled_at` 2025 → 2026. `setlist_use_count` 0~6(네 자리 없음)
5. **실필드:** 콘티 항목 키·템포·반복 · `N곡 · 총 M분 (미정 K곡)` · 편성 status·배정·파트 · 연습방 status 배지

### 게이트
- full `npm run gate` 통과 (docs · backend Jest 1220 · frontend)

### 자체 검토
- BLOCKER: 없음
- FIX: 없음
- DEFER: 배정 표시명 User 조인, 편성별 assignments API 연동

---

## 구현 보고 (Codex, 2026-08-08) — 공용 결함·액센트 패스

### 공용(A) 원인
| ID | 원인 파일 | 수정 |
|---|---|---|
| A-1 | `components/ui/input.tsx` (`px`↔`pl` twMerge 실패) + 탑바 검색 | `pl/pr` 분리 · `SearchInput` · pl-11 |
| A-2 | `layouts/worship-layout.tsx` 칩 | `name` 우선 · max-w 14rem · title 전체 |
| A-3 | `songs-table.tsx` flex-wrap 버튼 | 케밥 `DropdownMenu` |
| A-4 | `layouts/domain-float.tsx` DEV 기본 ON | 기본 OFF · opt-in만 |

### A안(B)
| ID | 수정 |
|---|---|
| B-1 | API·「예배 준비 프로그램」·섹션 자기설명 문구 제거 |
| B-2 | `StatusBadge` → 「편성 초안/확정」 |
| B-3 | Worship CTA → `Button variant="worship"`(cobalt), church CTA(rose)와 분리 |
| B-4 | 곡 카운트를 h1 아래 별도 줄 |

### 게이트
- full `npm run gate` 통과
