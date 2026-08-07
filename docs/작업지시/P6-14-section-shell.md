# P6-14 · L-SectionShell (소개 본문 + 우측 sticky 형제 내비)

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-13 |
| 브랜치 | `codex/p7-00-plan` |
| 상태 | 완료(커밋 대기) |

---

## 지시서 (Codex, 2026-08-07)

### 목표

연출지시서 **L-SectionShell** 계약을 `/church/about/*`에 구현한다. 본문 좌 + 하위(형제) 내비 우 sticky. 모바일은 상단 탭. 도메인 플로팅 UI(P6-15)와 분리한다.

### 입력

- `docs/현암교회-연출지시서.md` — L-SectionShell · 소개 하위 섹션 스택
- `docs/현암교회-화면목록.md` — `/church/about*` 경로
- `docs/현암교회-디자인토큰.md` — Semantic만
- `frontend/src/pages/church/about-pages.tsx`
- `frontend/src/pages/church/content-layout.tsx` (참고만, about에서는 미사용)

### 확정값

| 항목 | 값 |
|---|---|
| 데스크톱 | 본문 좌 · 형제 내비 우 `sticky top-24` |
| 모바일 | 상단 탭(가로 스크롤) |
| 내비 범위 | about 형제 5경로만. 도메인 전환 금지 |
| 스택 | 연출지시서 소개 하위 섹션 스택 |
| 전경 토큰 | P6-13 계약 유지(`rose/11`+`white/12`). 건드리지 않음 |

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `docs/작업지시/P6-14-section-shell.md`
- `docs/현암교회-구현진행.md`
- `frontend/src/pages/church/section-shell.tsx`
- `frontend/src/pages/church/about-pages.tsx`
- `frontend/src/church/content-fixtures.ts` (people `group`·기존 표어/다음세대 fixture 연결만)

### 작업 내용

- [x] `SectionShell`: 헤더·visual·본문·형제 내비
- [x] `lg+` sticky 우측 내비 · 미만 상단 탭
- [x] `ChurchAboutLayout` → SectionShell + ABOUT_NAV
- [x] 소개 스택 정렬(표어 serif, 예배 장년/다음세대, people 그룹, location 순서)
- [x] Semantic만 · 도메인 플로팅 미구현
- [x] `npm run gate` 통과

### 금지

- 도메인 플로팅 UI(P6-15)
- rose/9 어두운 전경·`inverse*` 재도입
- P7 live API·DB 명령
- `_legacy-reference`·`src-legacy`
- 산출물 밖 파일 수정

### 완료 조건

```bash
npm --prefix frontend run verify:tokens
npm --prefix frontend run verify:a11y
npm --prefix frontend run build
npm run gate
```

### 확인 필요

- 없음

### 기술 기본값 (Codex)

| 항목 | 값 | 근거 |
|---|---|---|
| sticky top | `top-24` | Church 셸 `h-24` 고정 헤더 |
| 내비 너비 | `w-52` / 그리드 `13rem` | 짧은 한글 라벨 |
| active | `text-area-church` + 좌측/하단 강조선 | area-church=`rose/9` |
| ContentLayout | about 미사용 | L-SectionShell 전용 |

---

## 구현 보고 (Codex, 2026-08-07)

### 산출물

- `docs/작업지시/P6-14-section-shell.md`
- `docs/현암교회-구현진행.md`
- `frontend/src/pages/church/section-shell.tsx` — L-SectionShell
- `frontend/src/pages/church/about-pages.tsx` — layout·5페이지 스택
- `frontend/src/church/content-fixtures.ts` — `ChurchPerson.group`

### 적용 경로

| 경로 | 스택 |
|---|---|
| `/church/about` | 리드 → 표어(`font-serif`) → CTA |
| `/church/about/pastor` | 사진+프로필 → 인사 → 약력 |
| `/church/about/services` | 장년 표 → 다음세대 표 → 안내 |
| `/church/about/people` | 역할 그룹 → 인물 행 |
| `/church/about/location` | 주소·교통 → 지도 앵커 → 주차 |

### 게이트

```text
npm run gate  통과
```

### 지시서와 달라진 점

- 없음

### 판단이 필요했던 지점

- 없음

### 자체 검토

- BLOCKER: 없음
- FIX: 없음
- DEFER: 도메인 플로팅 → P6-15

### 판정

- 완료(커밋 대기)
