# P6-11 · Church 홈 파일럿 연출 재구성

| | |
|---|---|
| 담당 | Claude |
| 검토 방식 | 자체 검토 |
| 선행 스텝 | P6-10 완료 · 연출지시서 확정 |
| 브랜치 | `codex/p6-11-church-home-pilot` |
| 상태 | 완료(커밋 전) |

---

## 지시서 (Claude, 2026-08-07)

### 범위

1. 레퍼런스 [associate1013.shiningcorp](https://associate1013.shiningcorp.com/index.php?device=pc&designkits=1)를 브라우저로 열어 구간별 스크린샷·실측한다.
2. 레이아웃 패턴·이미지 처리·모션만 추출하고 1:1 복제하지 않는다.
3. Church 홈 파일럿(`/church`)을 확정 스택·패밀리로 재구성한다.
4. 연출지시서 부록 A 섹션 스택을 실측 결과에 맞게 갱신한다.

### 산출물

- `docs/작업지시/P6-11-church-home-pilot.md`
- `docs/현암교회-연출지시서.md` (부록 A 섹션 스택·레퍼런스 슬롯)
- `frontend/src/pages/church/home-page.tsx`
- `frontend/src/church/content-fixtures.ts` (홈 스택에 필요한 정적 카피만, 모델 없는 기능 추가 금지)
- `docs/현암교회-구현진행.md`
- `tmp/ref-church-home/` (실측 스크린샷·측정 JSON, 커밋 제외 가능)

### 입력

- [연출지시서](../현암교회-연출지시서.md)
- [디자인 토큰](../현암교회-디자인토큰.md)
- [화면목록](../현암교회-화면목록.md) 공개 교회 경로
- 레퍼런스 URL (위)

### 기술 기본값

1. 홈은 공개 랜딩. 새가족등록·기도요청·온라인헌금·캘린더 등 **모델 없는 기능은 넣지 않는다.**
2. Semantic 토큰만. 레퍼런스 hex·폰트를 복사하지 않는다.
3. 이미지 풀블리드 배경은 히어로 + 마감 밴드 최대 2회. 중간 색 반전은 1회.
4. 모션 예산: 의도된 등장 2~3개 + reduced-motion 대안. 전 섹션 동일 fade-up 금지.
5. eyebrow는 한국어 또는 생략. 섹션수/3 이하.
6. 카드 벽·히어로 위 뱃지·stat strip 금지(연출지시서 Banned).

### 금지

- 레퍼런스 HTML/CSS 복제
- P7 live API 선행
- migrate/seed
- 지시서 산출물 밖 전면 리디자인

### 완료 조건

```text
npm --prefix frontend run verify:tokens
npm --prefix frontend run verify:a11y
npm --prefix frontend run build
```

시각: brand test · 섹션 패밀리 반복 금지 · 스크린샷 자가검증.

---

## 구현 보고 (Claude, 2026-08-07)

### 산출물
- `docs/작업지시/P6-11-church-home-pilot.md`
- `docs/현암교회-연출지시서.md` — R1=shiningcorp 실측 계약, 부록 A 스택 갱신
- `frontend/src/pages/church/home-page.tsx` — 6섹션 재구성
- `frontend/src/church/content-fixtures.ts` — `ABOUT_MOTTO` · `HOME_QUICK_LINKS`
- `docs/현암교회-구현진행.md`

### 레퍼런스 실측 (Chrome DevTools MCP, 1440×900)
- 히어로 `#mainVisual` 830px · Swiper fade autoplay 3500/speed 1000 · `cover` `50% 50%`
- AOS: `opacity+transform 1s`, fade-up y50 / fade-left·right x50 — **전면 적용하지 않음**
- `#inc01` pad 200/200 · 설교|예배 50/50 gap 50 radius 13 · 퀵메뉴 160카드×5 — **카드벽 미채택**
- `#inc02` 마감 밴드 pad 250/150 · 영상 캐러셀 — **오시는길로 치환**

### 게이트
- `npm --prefix frontend run verify:tokens` 통과
- `npm --prefix frontend run verify:a11y` 통과
- `npm --prefix frontend run build` 통과
- 시각: `http://localhost:5175/church` 히어로·바로가기·표어·2열 패널·소식|갤러리·오시는길 확인

### 지시서와 달라진 점
- 조직 전용 홈 섹션 제거(헤더·부서 링크로 연결). 레퍼런스 밀도에 맞춤.

### 판단이 필요했던 지점
- 없음(모델 없는 새가족등록·온라인예배·기도요청은 넣지 않음)

### 자체 검토
- BLOCKER: 없음
- FIX: `verify:a11y` img-alt 동일 줄 규칙 — 수정
- DEFER: 갤러리/마감 실사 분리 이미지 · 다음세대 예배 fixture 청킹 · 커밋

---
