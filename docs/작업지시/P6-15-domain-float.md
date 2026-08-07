# P6-15 · 도메인 플로팅 UI (비프로덕션·전 채널)

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-14 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

연출지시서 **도메인 플로팅** 계약을 구현한다. 비프로덕션에서만 Church·Jraum·Worship·manage·keeper 전 채널에 도메인 빠른 전환 UI를 표시한다. `L-SectionShell`(소개 형제 내비)·`T-KioskStage`와 분리한다.

### 입력

- `docs/현암교회-연출지시서.md` — 도메인 플로팅 · 확정 요약 · Church 홈 R1(플로팅 원형 메뉴 금지)
- `docs/현암교회-프론트용어.md` — 사이트·채널 ↔ `layouts/*Layout`
- `docs/현암교회-디자인토큰.md` — Semantic만
- `frontend/src/layouts/*-layout.tsx` — 5채널 골격
- `frontend/src/layouts/church-layout.tsx` — 임시 `ChurchQuickDock`(교체 대상)

### 확정값

| 항목 | 값 |
|---|---|
| 표시 조건 | `import.meta.env.DEV` **또는** `VITE_SHOW_DOMAIN_FLOAT=true` |
| 프로덕션 | 숨김 |
| 범위 | Church · Jraum 키오스크 · Worship · manage · keeper |
| 역할 | 도메인(사이트·채널) 빠른 전환. 소개 형제 내비·키오스크 단계 내비와 별개 |
| 링크 | `/church` · `/jraum` · `/worship` · `/church/manage` · `/jraum/keeper` |
| 시각 | Semantic 토큰만. shiningcorp식 **대형 원형 플로팅 메뉴 금지** |
| UX | 접이식 트리거(현재 도메인 라벨) + 패널. Esc·바깥 클릭 닫기 |
| 모션 | `--duration-*` / `--ease-out`만. `prefers-reduced-motion`은 theme.css 전역 |
| 임시 제거 | `ChurchQuickDock`(하드코딩 oklch 원형 퀵독) |

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P6-15-domain-float.md`
- `docs/현암교회-구현진행.md`
- `frontend/src/layouts/domain-float.tsx`
- `frontend/src/layouts/church-layout.tsx`
- `frontend/src/layouts/kiosk-layout.tsx`
- `frontend/src/layouts/worship-layout.tsx`
- `frontend/src/layouts/manage-layout.tsx`
- `frontend/src/layouts/keeper-layout.tsx`
- `frontend/.env.example`
- `frontend/src/vite-env.d.ts`

### 작업 내용

- [x] `DomainFloat` — 비프로덕션 게이트 · 접이식 · 5도메인 · 활성 표시 · Semantic·모션 토큰
- [x] 5개 `*Layout`에 마운트
- [x] `ChurchQuickDock` 제거(도메인 전환을 `DomainFloat`로 이관)
- [x] `VITE_SHOW_DOMAIN_FLOAT`를 `.env.example`·`vite-env.d.ts`에 추가
- [x] `npm run gate` 통과 · 브라우저 시각 검수

### 금지

- shiningcorp 플로팅 원형 메뉴·전면 AOS 복제
- `L-SectionShell`·`T-KioskStage`·키오스크 페이지 UI 변경
- P6-18 워킹트리 산출물 되돌리기·섞기(`kiosk-stage.tsx`·jraum 페이지 등)
- Primitive/oklch 하드코딩 색
- P7 live API·DB 명령·migration
- `_legacy-reference`·`src-legacy`
- 산출물 밖 파일 수정
- 커밋(사용자 요청 전)

### 완료 조건

```bash
npm --prefix frontend run verify:tokens
npm --prefix frontend run verify:a11y
npm --prefix frontend run build
npm run gate
```

### 확인 필요

- 없음 (P6-12에서 「도메인 플로팅=비프로덕션 전 셸」확정)

### 기술 기본값 (Codex)

| 항목 | 값 | 근거 |
|---|---|---|
| 컴포넌트 위치 | `layouts/domain-float.tsx` | 채널 chrome 계층. `shells/` 금지 |
| 마운트 | 각 `*Layout`에 `<DomainFloat />` | 「전 셸」계약. App 루트는 auth 등 비채널 경로까지 덮음 |
| 위치 | `fixed` 우하단, 컴팩트 세로 스택 | 검수 도구. 원형 독 금지 |
| 스크롤 탑 | 범위 밖(QuickDock과 함께 제거) | 연출지시서 도메인 플로팅 역할=전환만 |
| z-index | `z-50` | 채널 chrome과 동일대. Stage overlay와 충돌 시 DEFER |
| `/dev` 링크 | DomainFloat에 넣지 않음 | 5도메인만. 검수는 기존 내비 |
| 폰트 | `font-sans` | 키오스크 본문 `font-kiosk`와 분리 |

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `docs/작업지시/P6-15-domain-float.md`
- `docs/현암교회-구현진행.md`
- `frontend/src/layouts/domain-float.tsx` — `DomainFloat` · `shouldShowDomainFloat` · 접이식 패널
- `frontend/src/layouts/church-layout.tsx` — `ChurchQuickDock` 제거 · `DomainFloat` 마운트
- `frontend/src/layouts/kiosk-layout.tsx` · `worship-layout.tsx` · `manage-layout.tsx` · `keeper-layout.tsx` — `DomainFloat` 마운트
- `frontend/.env.example` — `VITE_SHOW_DOMAIN_FLOAT`
- `frontend/src/vite-env.d.ts` — 타입 추가

### 게이트

```text
npm run gate → exit 0
verify:tokens · verify:a11y · frontend build · backend verify/lint/build/test 통과
```

### 시각 검수

- URL / 뷰포트: `/church` 1440×1024 · `/jraum/start` 1180×820 · `/jraum/keeper`
- 테마: church / jraum (채널 레이아웃 기본)
- 통과: complementary「도메인 전환 (개발)」표시 · 접이 트리거·5링크 · 활성 rose primary · 키오스크 IDLE과 겹침 최소(접힘)
- 문제: 없음
- 콘솔/네트워크: 콘솔 메시지 없음
- verify:tokens / verify:a11y: 통과

### 스킬 반영

| 스킬 | 반영 |
|---|---|
| hyunam-frontend | Semantic만 · `layouts/` · 문서 계약 · gate |
| hyunam-shadcn | 신규 shadcn 불필요(Link+button). Sheet/토스트 범위 아님 |
| hyunam-visual-qa | Chrome DevTools로 3채널 검수 |
| design-taste-frontend | 검수 도구 읽기(VARIANCE↓ MOTION↓) · AI 슬롭 회피 |
| high-end-visual-design | 원형 독·과한 glass 거부. 토큰 duration/ease·focus ring만 차용 |
| frontend-design | 한 일(도메인 전환) · 슬롭 팔레트 금지 · a11y 포커스 |

### 지시서와 달라진 점

- 상시 펼침 스택 대신 **접이식** 트리거로 키오스크 방해를 줄임(연출 역할=전환만 유지)

### 판단이 필요했던 지점

- 없음(확인 필요 없음). 스크롤 탑은 연출 계약 밖이라 QuickDock과 함께 제거

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- hooks 조기 return 전에 훅 호출하도록 정리
- manage/keeper를 church/jraum보다 먼저 활성 판정

#### DEFER

- 교회 공개 홈 전용「맨 위로」버튼(구 QuickDock 부속) — 연출 계약에 없음
- DomainFloat ↔ 키오스크 stickyBar/overlay z-index 충돌 시 미세 조정

### 판정

- 완료(커밋 대기)
