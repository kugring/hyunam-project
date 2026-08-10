/**
 * 접근성 정적 검사
 *
 * 현암교회-컴포넌트.md §10과 현암교회-디자인UX검토.md §2·§8의 규칙 중
 * 소스에서 기계적으로 확인할 수 있는 것만 검사한다.
 *
 * 한계: 클래스 조합·DOM 존재만 본다. 실제 렌더 대비(토큰 오버레이·뒤집힌
 * 팔레트·레이아웃)는 잡지 못한다. 토큰 쌍은 verify-tokens, 화면 렌더 대비는
 * verify:render-contrast 가 담당한다.
 *
 * 실행: npm run verify:a11y
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const SRC = join(ROOT, 'src');

type Finding = { file: string; line: number; rule: string; detail: string };
const findings: Finding[] = [];

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.tsx$/.test(entry)) acc.push(p);
  }
  return acc;
}

/**
 * 전경 대비가 4.5:1에 못 미쳐 대형 텍스트 기준으로만 성립하는 solid 배경.
 * (실측: destructive 3.67 · info-solid 3.08 · success-solid 3.00)
 *
 * primary(6.61)와 warning-solid(12.54)는 어두운 전경으로 바꾼 뒤 AA를 넘겼으므로
 * 여기 포함하지 않는다. 대비 수치가 바뀌면 이 목록도 함께 갱신한다.
 *
 * `(?![\w-])`가 필요한 이유: `bg-destructive-bg`는 solid가 아니라 옅은 배경이며
 * `destructive-text`와 4.5:1을 넘긴다. 이걸 걸러내지 않으면 오탐이 난다.
 *
 * domain.css의 solid도 반드시 포함한다. `--temp-hot-bg`처럼 Semantic을 한 겹
 * 감싼 이름은 원래 이름이 사라져 검사를 통과해 버린다. 실제로 온도 배지가
 * 이 구멍으로 빠져나갔다(HOT 3.67 / COLD 3.08 @14px). 도메인 토큰을 추가할 때
 * solid 배경이면 여기에도 같이 넣는다.
 */
const SOLID_BG = /\bbg-(destructive|success-solid|info-solid|temp-hot-bg|temp-cold-bg)(?![\w-])/;
/** 대형 텍스트 기준을 충족하지 못하는 크기 */
const SMALL_TEXT = /\btext-(xs|sm|base)\b/;
/**
 * 영역 solid를 텍스트 색으로 쓰는 클래스.
 * (실측 vs background: worship dark 3.38 · church light 2.51 · jraum light 2.24)
 * `area-tools`는 이미 4.5:1을 넘기므로 제외.
 * `text-area-*-text` AA 전경은 `(?!-text)`로 걸러낸다.
 *
 * 크기 클래스를 요구하지 않는다. church/jraum은 대형(3:1)도 라이트에서 미달이고,
 * worship은 부모에서 상속된 text-sm(같은 줄에 크기 없음)을 놓치면 안 된다.
 */
const AREA_SOLID_AS_TEXT = /\btext-area-(church|jraum|worship)(?!-text)(?![\w-])/;
/**
 * `--foreground`는 **글자색** 토큰이라 라이트에서 어둡고 다크에서 밝다.
 * 이걸 면으로 쓰고 그 위에 흰 글자를 얹으면 다크에서 흰 배경 + 흰 글자가 된다.
 * (실측: 교회 홈 예배시간 카드 1.05:1 — 글자가 완전히 사라짐)
 *
 * 각각은 정상 토큰이라 개별 검사를 통과한다. 위험한 것은 **조합**이다.
 * 두 모드에서 항상 어두운 면이 필요하면 `--media-band` 계열을 쓴다.
 *
 * 같은 요소에 흰 전경까지 얹힌 경우만 잡는다. `bg-foreground/55`를 글자 없는
 * 모달 오버레이·hover 베일로 쓰는 것은 대비 결함이 아니라서 제외한다
 * (넓게 잡으면 kiosk 다이얼로그 4곳이 오탐으로 걸린다).
 * 자식에만 흰 글자가 있는 경우는 정적으로 알 수 없고 verify:render-contrast 가 실측으로 잡는다.
 */
const FOREGROUND_AS_SURFACE = /\bbg-foreground(\/\d+)?(?![\w-])/;
const LIGHT_ON_SURFACE = /\btext-primary-foreground(?![\w-])/;

/**
 * 전경 토큰을 **면**으로 사용 (J-06 회귀에서 나옴).
 *
 * `bg-cta-foreground`는 "CTA 위 글자색"을 배경으로 쓴 것이다. 흰색이던 시절에는
 * 우연히 흰 카드처럼 보였지만, J-02에서 전경이 roast/900이 되자 장바구니 행과
 * 카테고리 알약이 다크 브라운 면으로 깨졌다. 면이 필요하면 `bg-card`를 쓴다.
 *
 * `bg-foreground`는 위 FOREGROUND_AS_SURFACE가 이미 다루므로 여기서 제외한다.
 *
 * 면이 아닌 것은 걸지 않는다 — 넓게 잡으면 규칙이 무시당한다.
 *   - `hover:`·`group-*:` 등 variant 접두사 → 상태 베일 (lookbehind로 `:` 배제)
 *   - `/70` 같은 불투명도 → 틴트 (뒤에 `/` 배제)
 *   - `h-px`·`w-px` 1px 장식선 → 본문 옆 괘선은 전경색이 맞다 (아래에서 스킵)
 */
const FOREGROUND_TOKEN_AS_BG =
  /(?<![\w:-])bg-(cta|primary|secondary|accent|muted|card|popover)-foreground(?![\w/-])/;
/** 1px 괘선은 면이 아니다 */
const HAIRLINE = /\b[hw]-px\b/;

/**
 * `role="timer"`·`role="status"`에 `aria-live`를 얹은 경우 (J-03).
 *
 * 두 role 모두 암묵 live 의미를 갖는다. `timer`의 암묵값은 **off**인데
 * `aria-live="polite"`로 덮으면 1초마다 바뀌는 내용이 매번 낭독된다.
 * 실제로 5분 카운트다운이 300회 낭독됐고, 카페지기 목록에서는 행 수만큼
 * 배수가 됐다. 임계값 알림이 필요하면 별도 sr-only 영역을 쓴다.
 */
const ROLE_TIMER = /role=(["'])timer\1/;
const ARIA_LIVE = /aria-live=/;

/**
 * 같은 요소에 `aria-live`와 `aria-label`을 함께 둔 경우 (J-03).
 *
 * label이 접근 가능한 이름을 덮어써서, 내용이 바뀌어도 낭독되는 것은 값 하나뿐이고
 * label 변경 자체는 live 낭독을 트리거하지 않는다. 둘 다 걸면 의도한 문장이
 * 어느 쪽으로도 읽히지 않는다. 보이는 값은 aria-hidden, 문장은 sr-only 내용으로.
 */
const ARIA_LABEL = /aria-label=/;

/**
 * 손으로 붙인 radio·checkbox·tab role (J-03).
 *
 * `<button role="radio">`는 스크린리더에 "라디오 1/4"로 안내되지만 방향키·roving
 * tabindex가 따라오지 않아 안내와 조작이 어긋난다(4.1.2). 프로젝트에 Radix
 * RadioGroup·Checkbox·Tabs가 이미 설치돼 있으므로 그걸 쓴다. 독립 토글이면
 * role 대신 `aria-pressed`가 맞다.
 */
const HAND_ROLLED_WIDGET_ROLE = /role=(["'])(radio|checkbox|tab|radiogroup|menuitem|option)\1/;

for (const file of walk(SRC)) {
  const rel = relative(ROOT, file).replace(/\\/g, '/');
  const source = readFileSync(file, 'utf8');
  const lines = source.split(/\r?\n/);

  lines.forEach((line, i) => {
    const at = i + 1;
    const trimmed = line.trimStart();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;

    // 1) solid 배경 위 작은 글씨 — 대비가 3.0~3.7이라 대형 텍스트에서만 성립한다
    if (SOLID_BG.test(line) && SMALL_TEXT.test(line)) {
      findings.push({
        file: rel,
        line: at,
        rule: 'solid-label-size',
        detail: `solid 배경 위 라벨이 ${line.match(SMALL_TEXT)?.[0]}입니다. text-md(18px) 이상이어야 합니다.`,
      });
    }

    // 2) 영역 solid를 텍스트 색으로 사용 — 본문 AA 미달. text-area-*-text를 쓴다.
    const areaText = line.match(AREA_SOLID_AS_TEXT);
    if (areaText) {
      findings.push({
        file: rel,
        line: at,
        rule: 'area-solid-as-text',
        detail: `${areaText[0]}는 영역 solid라 본문 대비가 부족합니다. text-area-${areaText[1]}-text를 쓰세요.`,
      });
    }

    // 3) 글자색 토큰을 면으로 사용 — 모드 전환 시 전경과 함께 뒤집혀 글자가 사라진다
    if (FOREGROUND_AS_SURFACE.test(line) && LIGHT_ON_SURFACE.test(line)) {
      findings.push({
        file: rel,
        line: at,
        rule: 'foreground-as-surface',
        detail:
          'bg-foreground는 글자색 토큰을 면으로 쓴 것이라 다크에서 밝은 면이 됩니다. 두 모드에서 어두운 면은 media-band 계열을 쓰세요.',
      });
    }

    // 3-1) 전경 토큰을 면으로 사용 — 토큰 값이 바뀌면 면이 통째로 깨진다
    const fgAsBg = HAIRLINE.test(line) ? null : line.match(FOREGROUND_TOKEN_AS_BG);
    if (fgAsBg) {
      findings.push({
        file: rel,
        line: at,
        rule: 'foreground-token-as-bg',
        detail: `${fgAsBg[0]}는 글자색 토큰을 배경으로 쓴 것입니다. 면은 bg-card·bg-muted 같은 표면 토큰을 쓰세요.`,
      });
    }

    // 3-2) role="timer"에 aria-live — 매초 낭독
    if (ROLE_TIMER.test(line) && ARIA_LIVE.test(line)) {
      findings.push({
        file: rel,
        line: at,
        rule: 'timer-aria-live',
        detail:
          'role="timer"의 암묵 aria-live는 off입니다. polite를 얹으면 매초 낭독됩니다. 임계값만 알리는 sr-only 영역을 따로 두세요.',
      });
    }

    // 3-3) 같은 요소에 aria-live + aria-label
    if (ARIA_LIVE.test(line) && ARIA_LABEL.test(line)) {
      findings.push({
        file: rel,
        line: at,
        rule: 'live-region-labelled',
        detail:
          'aria-live와 aria-label을 같은 요소에 두면 label이 이름을 덮어써 의도한 문장이 낭독되지 않습니다. 보이는 값은 aria-hidden, 문장은 sr-only 내용으로 나누세요.',
      });
    }

    // 3-4) 손으로 붙인 위젯 role — 키보드 상호작용이 따라오지 않는다
    const rolled = line.match(HAND_ROLLED_WIDGET_ROLE);
    if (rolled) {
      findings.push({
        file: rel,
        line: at,
        rule: 'hand-rolled-widget-role',
        detail: `role="${rolled[2]}"를 손으로 붙이면 방향키·roving tabindex가 따라오지 않습니다. 설치된 Radix 프리미티브를 쓰거나 독립 토글이면 aria-pressed를 쓰세요.`,
      });
    }

    // 4) img에 alt 없음 — JSX에서 속성이 다음 줄에 올 수 있으므로 열린 태그 블록을 본다
    if (/<img\b/.test(line) && !/\balt=/.test(line)) {
      const window = lines.slice(i, i + 12).join('\n');
      const selfClosing = /<img\b[\s\S]*?\/>/.exec(window);
      const block = selfClosing?.[0] ?? window;
      if (!/\balt=/.test(block)) {
        findings.push({
          file: rel,
          line: at,
          rule: 'img-alt',
          detail: 'img에 alt가 없습니다. 장식이면 alt=""를 명시합니다.',
        });
      }
    }
  });

  // 5) 아이콘만 있는 button에 접근 가능한 이름이 없음
  //    여는 태그부터 첫 자식까지를 보고, 텍스트 없이 아이콘 컴포넌트만 있으면 라벨을 요구한다.
  for (const m of source.matchAll(/<button\b([^>]*)>\s*([\s\S]{0,120}?)<\/button>/g)) {
    const attrs = m[1];
    const body = m[2];
    const hasName = /aria-label=|aria-labelledby=/.test(attrs);
    const hasText = /[가-힣A-Za-z0-9]/.test(body.replace(/<[^>]*>/g, '').replace(/\{[^}]*\}/g, ''));
    const iconOnly = /<[A-Z]\w*\b/.test(body) && !hasText;
    if (iconOnly && !hasName) {
      const line = source.slice(0, m.index).split(/\r?\n/).length;
      findings.push({
        file: rel,
        line,
        rule: 'icon-button-name',
        detail: '아이콘만 있는 button에 aria-label이 없습니다.',
      });
    }
  }
}

const byRule = findings.reduce<Record<string, number>>((acc, f) => {
  acc[f.rule] = (acc[f.rule] ?? 0) + 1;
  return acc;
}, {});

console.log(`접근성 검사: ${walk(SRC).length}개 파일, 규칙 9종`);

if (findings.length === 0) {
  console.log('접근성 검사 통과');
  process.exit(0);
}

console.error(`\n접근성 검사 실패 — ${findings.length}건 ${JSON.stringify(byRule)}`);
for (const f of findings) console.error(`  - [${f.rule}] ${f.file}:${f.line} ${f.detail}`);
process.exit(1);
