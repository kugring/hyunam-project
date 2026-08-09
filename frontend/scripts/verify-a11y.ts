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

console.log(`접근성 검사: ${walk(SRC).length}개 파일, 규칙 5종`);

if (findings.length === 0) {
  console.log('접근성 검사 통과');
  process.exit(0);
}

console.error(`\n접근성 검사 실패 — ${findings.length}건 ${JSON.stringify(byRule)}`);
for (const f of findings) console.error(`  - [${f.rule}] ${f.file}:${f.line} ${f.detail}`);
process.exit(1);
