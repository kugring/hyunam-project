# P6-17 · frontend/src 디렉토리 재구성

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P6-16 |
| 브랜치 | `codex/p7-00-plan` (현 작업 브랜치 유지) |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-07)

### 목표

`frontend/src`를 중급 Vite+React+TS 관례 구조로 재배치한다. 최상위·폴더명에서 `shell`을 제거하고 `layouts/`로 통일하며, 컴포넌트 식별자도 `*Layout`으로 맞춘다. UI·기능 변경 없이 이동·rename·import·검증 경로만 수정한다.

### 입력

- `docs/현암교회-프론트용어.md` — 계층 용어(사이트·채널 유지)·디렉토리 매핑 갱신
- `docs/현암교회-구현진행.md` — P6 스텝 원장
- `docs/작업지시/README.md` — 작업 프로토콜
- 현재 `frontend/src` 트리·`@/` alias·verify 스크립트

### 채택 타깃 트리

```text
frontend/src/
  main.tsx
  index.css
  vite-env.d.ts
  app/                 # App.tsx, routes.tsx
  layouts/             # 사이트·채널 골격 (구 shells/)
  pages/               # 라우트 페이지 (채널 하위 유지)
  components/          # ui / kiosk / cafe / feedback
  features/            # church · jraum · worship 도메인 fixture·세션
  lib/                 # utils, format, api/
  styles/tokens/       # 기존 유지
```

빈 `hooks/`·`stores/`·`types/`·`assets/`는 만들지 않는다.

### 산출물

**여기 없는 파일은 수정하지 않는다.** (이동으로 생기는 신규 경로·삭제되는 구 경로는 허용)

#### 코드·스크립트

- `frontend/src/main.tsx`
- `frontend/src/app/App.tsx` (구 `frontend/src/App.tsx`)
- `frontend/src/app/routes.tsx`
- `frontend/src/layouts/*` (구 `frontend/src/shells/*` 전부 rename)
- `frontend/src/pages/**` (import·`section-shell`→`section-layout` 등 깨진 참조만)
- `frontend/src/features/church/*` (구 `frontend/src/church/*`)
- `frontend/src/features/jraum/*` (구 `frontend/src/jraum/*`)
- `frontend/src/features/worship/*` (구 `frontend/src/worship/*`)
- `frontend/src/lib/api/**` (구 `frontend/src/api/**`)
- `frontend/src/lib/utils.ts` · `frontend/src/lib/format.ts` (경로 유지, import 영향 시만)
- `frontend/src/components/**` (import 경로만 필요 시)
- `frontend/scripts/generate-api-types.ts`
- `frontend/scripts/verify-api-types.ts`

#### 문서

- `docs/작업지시/P6-17-frontend-src-restructure.md`
- `docs/현암교회-프론트용어.md` — 디렉토리 매핑·shell 폴더 폐기·식별자 rename 허용 정합
- `docs/현암교회-구현진행.md` — 현재 상태·스텝 원장·P6 분할 표
- `docs/현암교회-화면API연결표.md` — `schema.d.ts` 경로만
- `docs/작업지시/P7-00-계획.md` — `frontend/src/api/` 경로 언급만
- `.cursor/skills/hyunam-frontend/SKILL.md` — shells 경로/셸 폴더 표기만 최소 정합

과거 완료 지시서(P5-01·P6-01 등)의 이력 경로는 수정하지 않는다.

### 작업 내용

- [ ] `shells/` → `layouts/`, 파일·export를 `*-layout` / `*Layout`으로 rename
  - `ChurchShell`→`ChurchLayout`, `WorshipShell`→`WorshipLayout`, `ManageShell`→`ManageLayout`, `KioskShell`→`KioskLayout`, `KeeperShell`→`KeeperLayout`
  - `ShellNavLink`→`LayoutNavLink`, `useShellTheme`→`useLayoutTheme`
- [ ] `pages/church/section-shell.tsx` → `section-layout.tsx`, `SectionShell`→`SectionLayout` (연출 ID `L-SectionShell` 문자열은 유지 가능)
- [ ] `App.tsx` → `app/App.tsx`, `main.tsx` import 수정
- [ ] `api/` → `lib/api/`, `@/api` → `@/lib/api`, generate/verify 스크립트 OUT 경로 수정
- [ ] `church/`·`jraum/`·`worship/` → `features/{church,jraum,worship}/`, import 일괄 수정
- [ ] 라우터·페이지·레이아웃의 import 전면 수정
- [ ] 프론트용어·구현진행·화면API연결표·P7-00·스킬 경로/용어 최소 정합
- [ ] `npm run gate` 통과

### 금지

- `_legacy-reference/`·`backend/src-legacy/`·`prisma-legacy` 읽기·복사
- 새 화면 UI·디자인 리팩터·features Atomic/FSD 과도 분해
- atoms/molecules 폴더, 불필요 README/md 남발
- 문서에 없는 필드·API·enum 추가
- migration·DB 명령
- 커밋 (사용자 요청 전)
- P6-15 도메인 플로팅 선행 구현

### 완료 조건

```bash
npm run gate
```

프론트만 확인 시:

```bash
npm --prefix frontend run verify
npm --prefix frontend run build
```

### 확인 필요

- 없음

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `frontend/src/main.tsx` — `app/App` import
- `frontend/src/app/App.tsx` (구 `App.tsx`)
- `frontend/src/app/routes.tsx` — `*Layout` import
- `frontend/src/layouts/` — 구 `shells/` 7파일 rename·식별자 변경
  - `church-layout.tsx` · `worship-layout.tsx` · `manage-layout.tsx` · `kiosk-layout.tsx` · `keeper-layout.tsx`
  - `layout-nav-link.tsx` · `use-layout-theme.ts`
- `frontend/src/pages/church/section-layout.tsx` (구 `section-shell.tsx`) · `SectionLayout`
- `frontend/src/pages/**` · layouts — import/`*Layout` 참조 수정(~66 TS/TSX)
- `frontend/src/features/{church,jraum,worship}/` (구 src 루트 도메인 폴더)
- `frontend/src/lib/api/**` (구 `src/api/**`)
- `frontend/scripts/generate-api-types.ts` · `verify-api-types.ts`
- `docs/작업지시/P6-17-frontend-src-restructure.md`
- `docs/현암교회-프론트용어.md` — 디렉토리 매핑·`shells/` 폐기·`*Layout` 정합
- `docs/현암교회-구현진행.md`
- `docs/현암교회-화면API연결표.md` · `docs/현암교회-구현계획.md` · `docs/작업지시/P7-00-계획.md` — `lib/api` 경로
- `.cursor/skills/hyunam-frontend/SKILL.md` — 사이트·채널 뷰포트·`layouts/`

### 게이트

```text
npm run gate
→ verify:docs 통과
→ backend gate 통과 (1199 tests)
→ frontend verify:tokens · a11y · api · routes 통과
→ frontend build 통과 (tsc -b && vite build)
```

### 지시서와 달라진 점

- 없음 (빈 hooks/stores/types/assets 미생성 유지)
- `CLAUDE.md`의 프론트용어 링크는 본 스텝 산출물 밖·기존 워킹트리 변경으로 손대지 않음

### 판단이 필요했던 지점

- 도메인 fixture(`church/`·`jraum/`·`worship/`)는 루트에 두지 않고 `features/`로 모아 중급 관례에 맞춤. FSD widgets/entities는 도입하지 않음
- 연출 패밀리 ID `L-SectionShell`은 유지하고 컴포넌트명만 `SectionLayout`으로 분리
- `pages/worship/worship-layout.tsx`(페이지 골격)와 `layouts/worship-layout.tsx`(채널)는 경로로 구분

### 자체 검토

#### BLOCKER

- 없음

#### FIX

- `SectionShell`→`SectionLayout` 일괄 치환 시 주석 `L-SectionShell`이 `L-SectionLayout`으로 깨진 것을 복구

#### DEFER

- `PlaceholderPage` prop `shell`·주석의 구어「셸」표기 — UI/API 변경 없이 후속 용어 정리 가능
- 과거 완료 지시서(P5-01 등)의 이력 경로 `shells/`·`src/api/` — 이력 보존, 미수정
- Jraum/Worship 팔레트 재설계 → P6-18+

### 판정

- 완료
