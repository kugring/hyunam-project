# P6-35 · 워십 콘티(Setlist) 워크스페이스 UI

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-28(T-WorkspaceTriPane) · P6-34(콘티 API 클라이언트) · P6-30(곡 화면 선례) |
| 브랜치 | (커밋 대기 묶음과 동일 작업 트리) |
| 상태 | 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

Praise·Choir 콘티 상세·편집을 `T-WorkspaceTriPane` 워크스페이스로 조립한다. 메타·본문·인스펙터, 순서 변경(키보드+버튼), 낙관적 업데이트·409 충돌, 읽기 전용·저장 상태·스켈레톤·빈 콘티를 전부 갖춘다.

### 입력

- `docs/작업지시/P6-28-workspace-tri-pane.md` · `P6-34-setlist-api-client.md`
- `frontend/src/layouts/workspace-layout.tsx` · `worship-layout.tsx`
- `frontend/src/components/ui/save-indicator.tsx` · `read-only-notice.tsx` (수정 금지, 사용만)
- `frontend/src/pages/worship/songs-page.tsx` — 권한·toast·포커스 복귀 선례
- `docs/현암교회-연출지시서.md` — 공통 Banned · 모션·타이포 · 부록 C Worship
- `docs/현암교회-화면목록.md` · `현암교회-화면API연결표.md` · `현암교회-프론트용어.md`

### 확정 범위

| 포함 | 제외(DEFER) |
|---|---|
| Praise/Choir 워크스페이스 (상세=`/` · `/edit`→상세 redirect) | 악보 뷰어·파일 스트리밍 |
| 메타: title·service_date·scripture/theme/leader_note 또는 note | `service_occurrence_id` 피커 |
| 담당(편성) 읽기 전용 블록 — fixture lineup 매칭, 편집 금지 | lineup REST 연동 |
| 본문: 순서·제목·키(찬양)·duration·메모 요약 | Socket 실시간 동시편집 |
| 인스펙터: 선택 항목 PATCH | OpenAPI 409 스키마 |
| reorder 배치 API + 409 재로드 | 새 DnD 라이브러리 |
| SaveIndicator · ReadOnlyNotice · 스켈레톤 · 빈 상태 | ui/styles 수정 |
| `handle: { chrome: 'workspace' }` | — |
| 화면목록·화면API연결표 최소 갱신 | 구현진행.md |

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P6-35-setlist-workspace-ui.md`
- `frontend/src/pages/worship/setlist-workspace-page.tsx`
- `frontend/src/components/worship/setlists/setlist-meta-pane.tsx`
- `frontend/src/components/worship/setlists/setlist-items-pane.tsx`
- `frontend/src/components/worship/setlists/setlist-item-inspector.tsx`
- `frontend/src/components/worship/setlists/setlist-lineup-readonly.tsx`
- `frontend/src/components/worship/setlists/add-setlist-item-dialog.tsx`
- `frontend/src/features/worship/use-setlist-workspace.ts`
- `frontend/src/pages/worship/praise-pages.tsx` — 상세/편집을 워크스페이스로 연결·목록 유지
- `frontend/src/pages/worship/choir-pages.tsx` — 동일
- `frontend/src/app/routes.tsx` — workspace handle · `/edit` redirect · Choir `/new` 필요 시
- `docs/현암교회-화면목록.md` — 콘티 편집=워크스페이스·권한 ORG_MANAGE 정합
- `docs/현암교회-화면API연결표.md` — 콘티 행에 reorder·409 메모 최소 갱신

### UX·상태 계약

1. **상태 전부**: 최초 로딩 스켈레톤 · 빈 콘티 · 오류 · 읽기 전용 · 저장 중/완료/실패 · 409 충돌
2. 읽기 전용: 편집 컨트롤 숨김 + `ReadOnlyNotice` (흐릿한 비활성 남기지 않음)
3. reorder: 낙관적 업데이트 → 실패 시 스냅샷 롤백 → 409면 toast + 최신 재로드
4. 순서: 위/아래 버튼(+키보드). DnD 라이브러리 금지. `aria-live`로 이동 알림
5. duration: `tabular-nums` · `formatSetlistDuration` · 총합·미정 수 표시
6. 레이아웃 시프트 없음(스켈레톤 높이 맞춤)
7. Sheet/Dialog 닫힘 후 포커스 복귀
8. Semantic 토큰만. `rounded-lg border`+`hover:bg-muted` 카드 리스트를 기본형으로 쓰지 않음
9. Worship 풀블리드 히어로 금지(부록 C)

### 금지

- `frontend/src/components/ui/**` · `styles/**` · `index.css` · `components-page.tsx`
- `pages/church/**` · `pages/jraum/**` · `components/kiosk/**`
- `backend/**` · `openapi.json` · `schema.d.ts` · `frontend/scripts/**`
- `docs/현암교회-구현진행.md` · 디자인토큰·연출지시서·컴포넌트.md·키오스크디자인
- 새 npm 의존성 · 개별 `sort_order` PATCH로 맞바꾸기 · DB 명령 · `npm run gate` full · 커밋
- 금지 식별자 · Primitive 색 · `text-area-*`를 텍스트색으로 사용

### 완료 조건

```bash
npm run gate:frontend
```

브라우저 검수(hyunam-visual-qa): lg 3분할 / md Sheet / base Sheet · light/dark · 키보드·마우스 순서 변경 · 저장 상태 · 409 · 읽기 전용 · 빈·스켈레톤 · 포커스 복귀 · 콘솔 깨끗.

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물
- `docs/작업지시/P6-35-setlist-workspace-ui.md`
- `frontend/src/pages/worship/setlist-workspace-page.tsx`
- `frontend/src/components/worship/setlists/setlist-meta-pane.tsx`
- `frontend/src/components/worship/setlists/setlist-items-pane.tsx`
- `frontend/src/components/worship/setlists/setlist-item-inspector.tsx`
- `frontend/src/components/worship/setlists/setlist-lineup-readonly.tsx`
- `frontend/src/components/worship/setlists/add-setlist-item-dialog.tsx`
- `frontend/src/features/worship/use-setlist-workspace.ts`
- `frontend/src/pages/worship/praise-pages.tsx` — 상세=워크스페이스 · `/edit` redirect · 생성 API 연결
- `frontend/src/pages/worship/choir-pages.tsx` — 동일
- `frontend/src/app/routes.tsx` — `handle: { chrome: 'workspace' }` 부착
- `docs/현암교회-화면목록.md` · `docs/현암교회-화면API연결표.md`

### 게이트
```text
npm run gate:frontend — 통과
verify:tokens · verify:a11y(155) · verify:api · verify:routes(89⊆92) · build 통과
full npm run gate — 미실행(지시)
```

### 브라우저 검수
- URL `http://localhost:8243/worship/praises/p1/setlists/s1` · Choir `.../choirs/c1/setlists/s3`
- lg 1440: 3분할 · 총시간·미정 수 · 위/아래 순서 변경 · aria-live「N번으로 이동」· SaveIndicator「저장됨」
- md 900: 인스펙터 Sheet(right) · 닫힘 후 행 포커스 복귀
- dark(`html.dark`) · light
- `?readonly=1`: ReadOnlyNotice strip/block · 편집·추가·순서 버튼 숨김 · 메타/인스펙터 읽기 전용
- 빈 콘티: 「빈 콘티입니다」·「첫 곡 추가」(s2 항목 전부 제거 후)
- 409: `reorderPraiseSetlistItems`에 `expected_item_count` 불일치 → `WORSHIP_CONFLICT` 확인. UI는 스냅샷 롤백+toast+재로드 경로
- 콘솔 error/warn 없음

### 지시서와 달라진 점
- DEV 전용 `?readonly=1`로 읽기 전용 검수 경로를 둠(AUTH_ME fixture 모듈 인스턴스 분리로 런타임 patch가 불안정)
- 담당(편성)은 lineup REST 대신 같은 팀·예배일 fixture 매칭(지시서 DEFER와 동일)

### 판단이 필요했던 지점
- `/edit`와 상세를 한 워크스페이스로 통합하고 `/edit`는 redirect — 화면목록에 리다이렉트 행 유지해 verify:routes 통과

### 자체 검토
- BLOCKER: 없음
- FIX: solid Button `size="sm"` 금지 → `variant="outline" size="sm"` · 화면목록 `` `/edit` `` 절대경로가 sectionBase를 깨뜨림 → 상대 `.../edit` 행으로 복구
- DEFER: lineup REST·이름 조인 · 악보 뷰어 · Socket 동시편집 · `service_occurrence` 피커 · OpenAPI 409 스키마 · 공통 `resolveCanManage` 유틸
