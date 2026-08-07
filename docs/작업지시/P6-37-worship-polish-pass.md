# P6-37 · 워십 화면 완성도 패스

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-36(디자인 시스템 격상) · P6-35(콘티 워크스페이스) · P6-30(곡 라이브러리) |
| 브랜치 | 현재 작업 브랜치 |
| 상태 | 구현 완료(커밋 대기) |
| 일상 검증 | `npm run gate:frontend` → full `npm run gate` |

---

## 지시서 (Codex, 2026-08-07)

### 목표

P6-36이 Church·키오스크에 적용한 완성도 기준(상태 면·피드백·시프트·타이포 리듬·다크 동등성)을 **Worship 채널 화면 전체**에 전파한다. 브랜드·플로우·키오스크는 건드리지 않는다.

### 해석

- Worship = 도구·업무 편의(연출지시서 부록 C). 공개 랜딩식 풀블리드·히어로 금지.
- “진짜 서비스” = 상태·시프트·피드백·모션·리듬·데이터 밀도·다크 동등성.
- 공통 층 수정은 **여러 화면에 이롭고 P6-36 규칙을 약화하지 않을 때만**.

### 1단계 감사 결과 (브라우저 실측, 2026-08-07)

환경: `http://localhost:8243` · Chrome DevTools MCP · 1440×1024 · theme `church` × light(다크는 적용 후 재검수).

| 화면 | 기준 | 부족 |
|---|---|---|
| `/worship` 홈 | 상태·Banned·포커스 | 다가오는 콘티 없을 때 `border-dashed` 박스. QuickWidget·리스트 `Link`에 `focus-visible` 없음. 팀/날짜 메타에 `tabular-nums` 부분 누락. `/worship/praises`·`/worship/choirs` 퀵링크는 라우트 없음(404). 로딩/오류 슬롯 없음(fixture 동기 — EmptyState로 빈면만 정합). |
| `/worship/songs` | 상태·피드백 | DataTable 스켈레톤·오류는 있으나 빈 행은 평문 셀(공통 DataTable — 화면에서 emptyAction 있음). 밀도 토글이 `rounded-lg border`+`hover:bg-muted`. 건수 라벨 `tabular-nums` 없음. `resolveCanManage` 로컬 복제. |
| Praise·Choir 조직 | 포커스·리듬 | `WorshipListLink`·`OrgSubNav`에 `focus-visible` 없음. 구성원 수·예배일 `tabular-nums` 없음. 빈 콘티/편성 목록이 빈 `<ul>`만 남김(EmptyState 미사용). |
| 콘티 워크스페이스 | 상태·시프트 | 오류/읽기전용/SaveIndicator는 양호. **빈 콘티**가 자체 중앙 문구(공통 EmptyState 아님). 로딩 스켈레톤은 행 높이 맞춤이나 헤더 SaveIndicator 슬롯 폭이 로드 후와 달라 미세 시프트 가능. |
| 연습방 | Banned·포커스 | 좌·우 패널·원본변경 알림이 `rounded-lg border` 카드벽. 캔버스가 `border-dashed`. 곡 선택 `hover:bg-muted`만, `focus-visible` 없음. 버전·굵기 숫자 `tabular-nums` 없음. |
| 관리(Praise/Choir) | 밀도 | DataTable로 양호. 설명 문구만 도구톤 유지. |
| 레이아웃 내비 | 포커스 | `LayoutNavLink`·부가 `Link`에 `focus-visible` 없음(Worship·다른 셸 공통). |
| 다크 모드 | 동등성 | 라이트 위주 감사 — 적용 후 동일 경로 다크 재검수. |
| 권한 판정 | 중복·안전 | `songs-page`·`use-setlist-workspace`에 `resolveCanManage` 복제. 둘 다 fail-closed이나 공통 유틸 없음(P6-31·35 DEFER). |

### 입력

- `docs/작업지시/P6-36-design-system-uplift.md`
- `docs/작업지시/P6-35-setlist-workspace-ui.md` · `P6-34-setlist-api-client.md` · `P6-30-songs-library-page.md`
- `docs/현암교회-연출지시서.md` — 공통 Banned · 모션·타이포 · 완성도·상태 · 부록 C
- `docs/현암교회-디자인토큰.md` · `현암교회-컴포넌트.md`
- `frontend/src/components/ui/**` · `components/feedback/page-status.tsx`
- `hyunam-visual-qa` 스킬

### 확정값 (이번 스텝)

| 항목 | 값 |
|---|---|
| 브랜드 색·서체 | 변경 없음 |
| Worship 연출 | 도구 입구·구분선 리스트·상태 면. 풀블리드 금지 |
| 권한 유틸 | `hasOrgManagePermission(me)` — permissions 없거나 비배열이면 **false**(fail-closed) |
| 홈 퀵링크 | `/worship/manage/praises` · `/worship/manage/choirs`(실존 라우트) |
| 일상 게이트 | `gate:frontend` 후 full `npm run gate` |
| 커밋 | 하지 않음 |
| `구현진행.md` | 수정 금지 — 최종 응답에 원장 텍스트만 제시 |

### 금지

- 브랜드 색상값·서체 변경, Worship에 공개 랜딩 풀블리드·히어로
- Primitive 직접 사용, `text-area-*` 텍스트 오용, bounce·glow
- 키오스크 치수·플로우 변경
- `backend/**` · `openapi.json` · `schema.d.ts` · `frontend/scripts/**` 약화
- `docs/현암교회-구현진행.md` 수정
- 새 의존성 · DB 명령 · `_legacy-reference`/`*-legacy` 참고
- 커밋 · 스텝 ID 혼용

### 산출물

**여기 없는 파일은 수정하지 않는다.** 필요 시 이 목록을 먼저 갱신.

#### 문서
- `docs/작업지시/P6-37-worship-polish-pass.md`

#### 코드 — 권한 공통
- `frontend/src/lib/auth/org-manage.ts` — `hasOrgManagePermission` (신규)

#### 코드 — 레이아웃(포커스, 다셸 이득)
- `frontend/src/layouts/layout-nav-link.tsx` — `focus-visible`만
- `frontend/src/layouts/worship-layout.tsx` — 부가 링크 `focus-visible`

#### 코드 — Worship 화면
- `frontend/src/pages/worship/home-page.tsx`
- `frontend/src/pages/worship/worship-layout.tsx` — WorshipPage/List/SubNav 포커스·리듬
- `frontend/src/pages/worship/songs-page.tsx`
- `frontend/src/pages/worship/praise-pages.tsx`
- `frontend/src/pages/worship/choir-pages.tsx`
- `frontend/src/pages/worship/practice-room-page.tsx`
- `frontend/src/pages/worship/setlist-workspace-page.tsx`
- `frontend/src/pages/worship/manage-pages.tsx` — tabular-nums·빈 목록 정합 시만
- `frontend/src/components/worship/setlists/setlist-items-pane.tsx`
- `frontend/src/components/worship/songs/songs-table.tsx` — 밀도 토글 Banned 제거·포커스
- `frontend/src/features/worship/use-setlist-workspace.ts` — 공통 권한 유틸 사용

### 작업 내용

- [x] 감사 목록을 지시서에 기록(위 표)
- [x] `hasOrgManagePermission` 공통 유틸 추가 후 songs·setlist 훅 교체(fail-closed 유지)
- [x] dashed/자체 빈 상태 → `EmptyState`/`PageStatus`
- [x] 연습방·홈의 카드벽·dashed를 구분선·muted 면·좌측 액센트로 교체
- [x] `focus-visible`를 Worship 상호작용·LayoutNavLink에 보강
- [x] 숫자·날짜·시간에 `tabular-nums`
- [x] 콘티 워크스페이스 로딩 헤더에 SaveIndicator/ReadOnly 슬롯 폭 예약으로 시프트 완화
- [x] 빈 콘티/편성/팀 목록에 EmptyState
- [x] `gate:frontend` → full `gate` · 브라우저 전·후(라이트·다크·Sheet·키보드·reduced-motion)

### 완료 조건

1. 감사 목록이 지시서에 있음
2. Worship 화면이 P6-36 상태 면·토큰을 실제로 사용
3. 권한 판정 사용처 전부 공통 유틸로 교체, fail-closed
4. `npm run gate:frontend` 통과
5. full `npm run gate` 통과
6. 브라우저 검수(전·후, 라이트·다크, 워크스페이스 뷰포트, 로딩 시프트, 키보드, reduced-motion)
7. 구현 보고 + BLOCKER/FIX/DEFER
8. 커밋하지 않음 · `구현진행.md` 수정하지 않음

### 확인 필요 (구현 전 차단 아님)

없음. 브랜드·플로우 변경 제안만 최종 응답에 올린다.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `docs/작업지시/P6-37-worship-polish-pass.md`
- `frontend/src/lib/auth/org-manage.ts` (신규)
- `frontend/src/layouts/layout-nav-link.tsx`
- `frontend/src/layouts/worship-layout.tsx`
- `frontend/src/pages/worship/home-page.tsx`
- `frontend/src/pages/worship/worship-layout.tsx`
- `frontend/src/pages/worship/songs-page.tsx`
- `frontend/src/pages/worship/praise-pages.tsx`
- `frontend/src/pages/worship/choir-pages.tsx`
- `frontend/src/pages/worship/practice-room-page.tsx`
- `frontend/src/pages/worship/setlist-workspace-page.tsx`
- `frontend/src/pages/worship/manage-pages.tsx`
- `frontend/src/components/worship/setlists/setlist-items-pane.tsx`
- `frontend/src/components/worship/songs/songs-table.tsx`
- `frontend/src/features/worship/use-setlist-workspace.ts`

### 게이트

```text
npm run gate:frontend — 통과 (verify:tokens/a11y/api/routes + build)
npm run gate — 통과
  - docs: 154파일·링크 178
  - backend: prisma validate · verify · lint · build · jest 163 suites / 1220 tests
  - frontend: verify + build
```

### 지시서와 달라진 점

- 공통 상태 컴포넌트·토큰 CSS는 수정하지 않음. Worship 화면에서 P6-36 API를 소비하는 쪽만 교체.
- `LayoutNavLink`에 `focus-visible`만 추가(Church/Keeper/Manage 내비에도 동일 이득). 키오스크 치수·플로우는 불변.

### 판단이 필요했던 지점

- 홈 퀵링크 `/worship/praises`·`/worship/choirs`는 라우트 없음 → `/worship/manage/praises`·`/worship/manage/choirs`로 수정(404 제거).
- DataTable 표 껍질(`rounded-lg border`)은 표 크롬으로 유지(P6-36도 DataTable 경계 유지). 금지 패턴은 “카드 리스트 기본형”으로 해석.

### 브라우저 검수

- 홈·곡·조직·워크스페이스(lg 3분할 / md Sheet / base)·연습방: 라이트·다크
- 빈 콘티 → `EmptyState`, 연습방 dashed·카드벽 제거 확인
- 로딩 헤더에 SaveIndicator 슬롯 Skeleton 예약
- 키보드: 순서 아래로 → aria-live「2번으로 이동했습니다.」·목록 순서 반영
- focus-visible: 링크/버튼 outline 2px solid 확인
- fail-closed 런타임: `null`/`{}`/`permissions`비배열/`MEDIA_VIEW` → false, `ORG_MANAGE` → true
- `prefers-reduced-motion` 규칙: `theme.css`에 존재(전역). 앱 콘솔 error 없음(검수 initScript의 dataset null은 하네스)

### 자체 검토

- **BLOCKER**: 없음
- **FIX**: dashed 빈면·연습방 카드벽·권한 복제·포커스·tabular-nums·워크스페이스 로딩 시프트·홈 404 링크 — 해소
- **DEFER**:
  - DataTable 셀 평문 empty/error를 EmptyState/ErrorState로 승격(다 셸 영향)
  - base(≤375)에서 메타+본문 가로 병치가 좁음 — T-WorkspaceTriPane 모바일 스택은 P6-28 후속
  - 연습방 실제 악보 캔버스·실시간(P7/P8)
  - 실제 API 연동 후 부분 실패·403 Forbidden 면 E2E
