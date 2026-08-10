# P6-12 · 디자인 문서 초기화 + 교회 도메인 용어 정렬

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-11 |
| 브랜치 | `codex/p6-12-design-docs-reset` |
| 상태 | 완료 |

---

## 지시서 (Codex, 2026-08-07)

### 범위

1. 디자인 토큰·연출지시서·화면목록을 초기화한다. Church Primitive는 Figma `9:88` rose/warm-gray 12-step.
2. 통계·실측 대비율·px 하드 서술을 걷어내고 규칙·구조만 남긴다.
3. 프론트 교회 fixture·타입·manage 폼 필드명을 Prisma/DTO에 맞춘다.
4. Jraum/Worship 팔레트·토큰 CSS·HOME_TONE 제거·SectionShell/플로팅 UI 구현은 하지 않는다.

### 확정값

| 항목 | 값 |
|---|---|
| Church CTA | rose `primary` 통합 |
| 말씀 서체 | Noto Serif KR (`font-serif`) |
| 도메인 플로팅 | 비프로덕션에서만 전 셸 표시(문서 계약) |
| 소개 스택 | 권장안 |
| 용어 정렬 | manage 폼까지 |
| 날짜 | `created_at` |

### 산출물

- `docs/작업지시/P6-12-design-docs-reset.md`
- `docs/현암교회-디자인토큰.md`
- `docs/현암교회-연출지시서.md`
- `docs/현암교회-화면목록.md`
- `frontend/src/church/content-fixtures.ts`
- `frontend/src/church/manage-fixtures.ts`
- `frontend/src/church/org-fixtures.ts`
- `frontend/src/pages/church/**` (필드명 참조·폼 `name`만)
- `docs/현암교회-구현진행.md`

### 금지

- `palette.css` / `semantic.css` / `HOME_TONE` 제거·화면 리디자인
- Jraum/Worship 팔레트 재선정
- P7 live API·DB 명령
- 스키마에 없는 필드를 DB 컬럼처럼 문서화

### 완료 명령

```bash
npm --prefix frontend run build
npm run gate
```

(문서·이름 정렬만이면 frontend build + root gate. 토큰 CSS 미변경이므로 verify:tokens는 기존 계약 유지.)

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `docs/작업지시/P6-12-design-docs-reset.md`
- `docs/현암교회-디자인토큰.md`
- `docs/현암교회-연출지시서.md`
- `docs/현암교회-화면목록.md`
- `docs/현암교회-구현진행.md`
- `frontend/src/church/content-fixtures.ts` — Notice/CommunityPost/ChurchMedia/ResourceFile/Gallery, `created_at`·`media_type`·`is_pinned`·`content`·`description`
- `frontend/src/church/manage-fixtures.ts` — `authority_level`·`display_order`·`position` 객체·`category`·scope enum
- `frontend/src/church/org-fixtures.ts` — `Other` / `OTHERS`
- `frontend/src/pages/church/notices-pages.tsx` · `community-pages.tsx` · `media-pages.tsx` · `resources-pages.tsx` · `galleries-pages.tsx` · `home-page.tsx` · `others-pages.tsx`
- `frontend/src/pages/church/manage/users-pages.tsx` · `positions-page.tsx` · `org-pages.tsx`

### 게이트

- `npm --prefix frontend run build` 통과
- `npm run gate` 통과 (verify:tokens·routes 포함)

### 지시서와 달라진 점

- §2.3/2.4 Semantic 표는 `verify:tokens`를 위해 현 CSS(teal/mist 등)와 동기화 유지. rose 목표는 §2.1에만 두고 CSS 반영은 DEFER(지시서 범위와 동일)

### 판단이 필요했던 지점

- Notice/CommunityPost에 스키마 `summary` 없음 → 목록은 `teaser(content)`로 표시
- 권한 fixture `SERMON` scope → `RESOURCE`로 교체
- 화면목록 모델 표에 API 경로를 백틱으로 넣으면 verify:routes가 실패 → 용어 표로 완화

### 자체 검토

- BLOCKER: 없음
- FIX: 필드 참조·라우트 문서·토큰 표 동기화 완료
- DEFER: palette.css·HOME_TONE·SectionShell/도메인 플로팅 UI·Jraum/Worship 팔레트·Church rose CSS 반영
