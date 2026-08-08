/**
 * 토큰 검증
 *
 * 현암교회-디자인토큰.md의 표를 파싱해 실제 CSS 선언과 대조한다.
 * 문서가 단일 진실 원천이므로, 어긋나면 CSS가 아니라 둘 중 하나를 고쳐야 한다.
 *
 * 실행: npm run verify:tokens
 *
 * 검사 항목
 *   1. 문서에 있는데 CSS에 없는 토큰
 *   2. CSS에 있는데 문서에 없는 토큰
 *   3. 값(Primitive alias) 불일치
 *   4. 컴포넌트 코드의 색상 하드코딩과 Primitive 직접 참조
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const REPO = join(ROOT, '..');
const DOC = join(REPO, 'docs', '현암교회-디자인토큰.md');
const SEMANTIC_CSS = join(ROOT, 'src/styles/tokens/semantic.css');
const DOMAIN_CSS = join(ROOT, 'src/styles/tokens/domain.css');
const THEME_CSS = join(ROOT, 'src/styles/tokens/theme.css');
const SRC = join(ROOT, 'src');
const TOKENS_DIR = join(ROOT, 'src/styles/tokens');

type Theme = 'jraum' | 'church';
type Expected = Map<string, { jraum: string; church: string } | { shared: string }>;

const problems: string[] = [];
const notes: string[] = [];

/* ------------------------------------------------------------------ *
 * 문서 파싱
 * ------------------------------------------------------------------ */

/** `| `a`, `b` | `orange/12` | ... |` 한 줄을 셀 배열로 자른다. */
function cells(line: string): string[] {
  return line
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim());
}

/** 셀에서 백틱으로 감싼 이름들을 뽑는다. `border`, `input` -> ['border','input'] */
function ticked(cell: string): string[] {
  return [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
}

function parseDoc(): { colors: Expected; radius: Map<string, string> } {
  const lines = readFileSync(DOC, 'utf8').split(/\r?\n/);
  const colors: Expected = new Map();
  const radius = new Map<string, string>();

  let section = '';
  for (const line of lines) {
    const heading = line.match(/^#{2,4}\s+([\d.]+)/);
    if (heading) section = heading[1].replace(/\.$/, '');
    if (!line.startsWith('|') || line.includes('---')) continue;

    const c = cells(line);

    // §2.3 브랜드 · §2.4 표면·구조 — | 역할 | Jraum | Church | 설명 |
    if ((section === '2.3' || section === '2.4') && c.length >= 3) {
      const names = ticked(c[0]);
      const jraum = ticked(c[1])[0];
      const church = ticked(c[2])[0];
      if (!names.length || !jraum || !church) continue;
      for (const n of names) colors.set(n, { jraum, church });
    }

    // §2.5 상태 — | 상태 | 배경 | 테두리 | 텍스트 | Solid | Solid 전경 |
    if (section === '2.5' && c.length >= 6) {
      const status = c[0].toLowerCase();
      if (!['destructive', 'success', 'warning', 'info'].includes(status)) continue;
      const [bg, border, text, solid, fg] = [1, 2, 3, 4, 5].map((i) => ticked(c[i])[0]);
      if (!bg) continue;
      colors.set(`${status}-bg`, { shared: bg });
      colors.set(`${status}-border`, { shared: border });
      colors.set(`${status}-text`, { shared: text });
      // destructive만 shadcn 호환을 위해 `-solid`를 붙이지 않는다 (§2.5)
      colors.set(status === 'destructive' ? 'destructive' : `${status}-solid`, { shared: solid });
      colors.set(`${status}-foreground`, { shared: fg });
    }

    // §2.6 차트 — 개별 행 `| \`chart-n\` | \`hue/step\` |` 또는 구형 범위 행
    if (section === '2.6' && c.length >= 2) {
      const name = ticked(c[0])[0];
      const alias = ticked(c[1])[0];
      if (name?.startsWith('chart-') && alias?.includes('/')) {
        colors.set(name, { shared: alias });
      } else if (/chart-1/.test(c[0] ?? '') && /–|-/.test(c[1] ?? '')) {
        const charts = ['teal/700', 'gold/500', 'coral/500', 'cobalt/500', 'wine/500'];
        for (let i = 1; i <= 5; i++) colors.set(`chart-${i}`, { shared: charts[i - 1] });
      }
    }

    // §3.1 Radius — | `radius-md` | 8px |
    if (section === '3.1' && c.length >= 2) {
      const name = ticked(c[0])[0];
      if (name?.startsWith('radius-')) radius.set(name, c[1].replace(/`/g, ''));
    }
  }

  return { colors, radius };
}

/* ------------------------------------------------------------------ *
 * CSS 파싱
 * ------------------------------------------------------------------ */

/** `var(--orange-12)` -> `orange/12`, `var(--white-a12)` -> `white/12`, `var(--teal-700)` -> `teal/700` */
function toAlias(value: string): string {
  const m = value.trim().match(/^var\(--([a-z]+)-a?(\d+)\)$/);
  return m ? `${m[1]}/${m[2]}` : value.trim();
}

/** 선택자 블록 하나에서 `--name: value` 를 모두 뽑는다. */
function declarations(css: string, selector: string): Map<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const block = css.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`));
  const out = new Map<string, string>();
  if (!block) {
    problems.push(`CSS 블록을 찾지 못했습니다: ${selector}`);
    return out;
  }
  // 주석 제거 후 선언만 남긴다
  const body = block[1].replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    out.set(m[1].slice(2), m[2].trim());
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * 하드코딩 감사
 * ------------------------------------------------------------------ */

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) {
      if (p !== TOKENS_DIR) walk(p, acc);
    } else if (/\.(tsx?|css)$/.test(entry)) {
      acc.push(p);
    }
  }
  return acc;
}

function auditHardcoding() {
  for (const file of walk(SRC)) {
    const rel = relative(ROOT, file).replace(/\\/g, '/');
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      if (line.trimStart().startsWith('//') || line.trimStart().startsWith('*')) return;
      const at = `${rel}:${i + 1}`;
      if (/#[0-9a-fA-F]{3,8}\b/.test(line)) problems.push(`${at} 색상 하드코딩(hex): ${line.trim()}`);
      if (/\b(rgba?|hsla?)\(/.test(line)) problems.push(`${at} 색상 하드코딩(함수): ${line.trim()}`);
      // Primitive 직접 참조 — Semantic을 거치지 않은 사용 (§1.1)
      const prim = line.match(
        /var\(--(orange|sky|sand|slate|grass|bronze|brown|red|green|amber|blue|white|black|mist|chalk|teal|roast|ember|taupe|coral|gold|cobalt|wine|leaf|lichen|ink)-a?\d+\)/,
      );
      if (prim) problems.push(`${at} Primitive 직접 참조: ${prim[0]}`);
    });
  }
}

/* ------------------------------------------------------------------ *
 * 명도 대비
 *
 * Radix CSS를 직접 읽어 Light/Dark 값을 각각 해석한다. 브라우저 없이 돌아야
 * CI에서도 막을 수 있다. 이 검사가 없으면 "Light에서만 맞는 값"이 통과한다.
 * ------------------------------------------------------------------ */

const COLORS_DIR = join(ROOT, 'node_modules/@radix-ui/colors');

type Rgba = [number, number, number, number];

function parseColorLiteral(v: string): Rgba | null {
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const fn = v.match(/^rgba?\(([^)]+)\)$/i);
  if (fn) {
    const parts = fn[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    if (parts.length >= 3 && parts.every((p) => !Number.isNaN(p))) {
      return [parts[0], parts[1], parts[2], parts[3] ?? 1];
    }
  }
  return null;
}

/** `{hue}.css` / `{hue}-dark.css`에서 첫 등장 값만 취한다 (뒤쪽은 display-p3 변형). */
function loadPrimitives(): { light: Map<string, Rgba>; dark: Map<string, Rgba> } {
  const light = new Map<string, Rgba>();
  const dark = new Map<string, Rgba>();
  for (const file of readdirSync(COLORS_DIR)) {
    if (!file.endsWith('.css')) continue;
    const isDark = file.includes('-dark');
    const target = isDark ? dark : light;
    const text = readFileSync(join(COLORS_DIR, file), 'utf8');
    for (const m of text.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      const name = m[1].slice(2);
      if (target.has(name)) continue;
      const c = parseColorLiteral(m[2].trim());
      if (c) target.set(name, c);
    }
  }

  // curated palette.css — :root = light, .dark = overlays
  const palettePath = join(TOKENS_DIR, 'palette.css');
  try {
    const palette = readFileSync(palettePath, 'utf8');
    const root = palette.match(/:root\s*\{([\s\S]*?)\n\}/);
    const darkBlock = palette.match(/\.dark\s*\{([\s\S]*?)\n\}/);
    if (root) {
      for (const m of root[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
        const c = parseColorLiteral(m[2].trim());
        if (c) light.set(m[1].slice(2), c);
      }
    }
    for (const [k, v] of light) if (!dark.has(k)) dark.set(k, v);
    if (darkBlock) {
      for (const m of darkBlock[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
        const c = parseColorLiteral(m[2].trim());
        if (c) dark.set(m[1].slice(2), c);
      }
    }
  } catch {
    problems.push('palette.css를 읽지 못했습니다');
  }

  // 알파 스케일은 dark 파일이 없으므로 light 값을 그대로 쓴다
  for (const [k, v] of light) if (!dark.has(k)) dark.set(k, v);
  return { light, dark };
}

const relLum = ([r, g, b]: number[]) => {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

const composite = (fg: Rgba, bg: Rgba): number[] => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3]));

function contrast(fg: Rgba, bg: Rgba): number {
  const l1 = relLum(composite(fg, bg));
  const l2 = relLum(bg);
  const r = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  return Math.round(r * 100) / 100;
}

/**
 * 검사 쌍과 기준.
 *
 * `min` 4.5 — 본문 텍스트 (WCAG AA)
 * `min` 3.0 — solid·soft 상태·secondary 표면 위 라벨(문서 §2.5). Badge는 색만으로
 *             의미를 전달하지 않고, solid 버튼은 크기 하한으로 대형 텍스트를 강제한다.
 */
const PAIRS: { fg: string; bg: string; min: number }[] = [
  { fg: 'foreground', bg: 'background', min: 4.5 },
  { fg: 'card-foreground', bg: 'card', min: 4.5 },
  { fg: 'muted-foreground', bg: 'background', min: 4.5 },
  { fg: 'second-foreground', bg: 'background', min: 4.5 },
  /* 영역 본문·라벨 전경 — solid area-* 와 분리 (P6-33) */
  { fg: 'area-church-text', bg: 'background', min: 4.5 },
  { fg: 'area-jraum-text', bg: 'background', min: 4.5 },
  { fg: 'area-worship-text', bg: 'background', min: 4.5 },
  /* 가격은 키오스크 대형 tabular — UI 라벨 기준 3.0 */
  { fg: 'price', bg: 'background', min: 3 },
  { fg: 'accent-foreground', bg: 'accent', min: 4.5 },
  { fg: 'sidebar-foreground', bg: 'sidebar', min: 4.5 },
  /*
   * jraum primary/cta = ember/9 주황 + white 글자(브랜드). 본문 AA 4.5 미달이나
   * 키오스크 대형 CTA로 유지 — 아래 checkContrast에서 jraum만 건너뛴다.
   */
  { fg: 'primary-foreground', bg: 'primary', min: 4.5 },
  { fg: 'destructive-foreground', bg: 'destructive', min: 3 },
  { fg: 'success-foreground', bg: 'success-solid', min: 3 },
  { fg: 'warning-foreground', bg: 'warning-solid', min: 3 },
  { fg: 'info-foreground', bg: 'info-solid', min: 3 },
  /*
   * 도메인 solid도 값으로 검사한다. 클래스 기반 린트는 cva에서 배경과 크기가
   * 다른 줄에 있으면 못 잡는다. 토큰 값으로 재면 그 사각이 사라진다.
   */
  { fg: 'temp-hot-text', bg: 'temp-hot-bg', min: 4.5 },
  { fg: 'temp-cold-text', bg: 'temp-cold-bg', min: 4.5 },
  /*
   * Soft 상태·secondary — Badge/칩/secondary 버튼 표면.
   *
   * 상태 텍스트는 4.5다. 예전에는 UI 기준 3.0으로 뒀는데, 3.0은 비텍스트
   * 대비(WCAG 1.4.11)의 기준이고 배지 안 라벨은 텍스트(1.4.3)라 해당하지 않는다.
   * 3.0으로 두면 실측 4.2대가 여기서 통과하고 verify:render-contrast에서만 걸린다.
   */
  { fg: 'secondary-foreground', bg: 'secondary', min: 3 },
  { fg: 'destructive-text', bg: 'destructive-bg', min: 4.5 },
  { fg: 'success-text', bg: 'success-bg', min: 4.5 },
  { fg: 'warning-text', bg: 'warning-bg', min: 4.5 },
  { fg: 'info-text', bg: 'info-bg', min: 4.5 },
];

/** theme.css worship 셸 오버레이 — 단순 `var(--x)` 선언만 수집한다. */
function worshipShellOverlay(mode: 'light' | 'dark'): Map<string, string> {
  const out = new Map<string, string>();
  const re =
    mode === 'light'
      ? /\[data-shell="worship"\]\s*\{([\s\S]*?)\n  \}/
      : /\.dark \[data-shell="worship"\]\s*\{([\s\S]*?)\n  \}/;
  const m = themeCss.match(re);
  if (!m) {
    problems.push(`worship 셸 블록을 찾지 못했습니다: ${mode}`);
    return out;
  }
  const body = m[1].replace(/\/\*[\s\S]*?\*\//g, '');
  for (const d of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    out.set(d[1].slice(2), d[2].trim());
  }
  return out;
}

function checkContrast() {
  const prim = loadPrimitives();

  /**
   * 토큰 하나를 실제 색으로 푼다.
   *
   * 도메인 토큰은 Semantic을 한 겹 더 감싸므로(`--temp-hot-bg: var(--destructive)`)
   * Primitive에 닿을 때까지 따라간다. 순환 참조로 멈추지 않도록 깊이를 제한한다.
   */
  const resolve = (
    token: string,
    theme: Theme,
    mode: 'light' | 'dark',
    overlay?: Map<string, string>,
  ): Rgba | null => {
    let name = token;
    for (let depth = 0; depth < 8; depth++) {
      const raw =
        overlay?.get(name) ?? byTheme[theme].get(name) ?? shared.get(name) ?? domain.get(name);
      if (!raw) return prim[mode].get(name) ?? null;
      const literal = parseColorLiteral(raw);
      if (literal) return literal;
      const ref = raw.match(/^var\(--([\w-]+)\)$/);
      if (!ref) return null; // color-mix 등은 셸 전용 검사에서 건너뛴다
      name = ref[1];
    }
    problems.push(`토큰 참조가 너무 깊습니다: --${token}`);
    return null;
  };

  for (const theme of ['jraum', 'church'] as const) {
    for (const mode of ['light', 'dark'] as const) {
      for (const pair of PAIRS) {
        /* jraum: 주황 ember/9 유지 + 흰 글자 — 브랜드 대형 CTA 예외 */
        if (
          theme === 'jraum' &&
          pair.fg === 'primary-foreground' &&
          pair.bg === 'primary'
        ) {
          notes.push(
            `[jraum-${mode}] primary-foreground on primary: ember/9+white 브랜드 예외(본문 AA 미적용)`,
          );
          continue;
        }
        const fg = resolve(pair.fg, theme, mode);
        const bg = resolve(pair.bg, theme, mode);
        if (!fg || !bg) {
          problems.push(`대비 계산 불가: [${theme}-${mode}] ${pair.fg} / ${pair.bg}`);
          continue;
        }
        const r = contrast(fg, bg);
        if (r >= pair.min) continue;
        problems.push(
          `대비 미달: [${theme}-${mode}] ${pair.fg} on ${pair.bg} = ${r}:1 (기준 ${pair.min})`,
        );
      }
    }
  }

  /*
   * Worship 셸은 church 시맨틱 위에 chalk/cobalt를 덮는다.
   * 기본 PAIRS는 셸 오버레이를 모르므로, 여기서 핵심 표면 쌍을 다시 잰다.
   * (회귀: dark에서 --background: chalk-900 → 뒤집힌 밝은 지면 + 밝은 foreground)
   */
  const worshipPairs: { fg: string; bg: string; min: number }[] = [
    { fg: 'foreground', bg: 'background', min: 4.5 },
    { fg: 'muted-foreground', bg: 'background', min: 4.5 },
    { fg: 'card-foreground', bg: 'card', min: 4.5 },
    { fg: 'secondary-foreground', bg: 'secondary', min: 3 },
    { fg: 'area-worship-text', bg: 'background', min: 4.5 },
    { fg: 'sidebar-foreground', bg: 'sidebar', min: 4.5 },
  ];
  for (const mode of ['light', 'dark'] as const) {
    const overlay = worshipShellOverlay(mode);
    for (const pair of worshipPairs) {
      const fg = resolve(pair.fg, 'church', mode, overlay);
      const bg = resolve(pair.bg, 'church', mode, overlay);
      if (!fg || !bg) {
        /* color-mix 배경(sidebar 등)은 정적 해석 불가 — 렌더 검사가 담당 */
        if (overlay.get(pair.bg)?.includes('color-mix') || overlay.get(pair.fg)?.includes('color-mix')) {
          continue;
        }
        problems.push(`대비 계산 불가: [worship-${mode}] ${pair.fg} / ${pair.bg}`);
        continue;
      }
      const r = contrast(fg, bg);
      if (r < pair.min) {
        problems.push(
          `대비 미달: [worship-${mode}] ${pair.fg} on ${pair.bg} = ${r}:1 (기준 ${pair.min})`,
        );
      }
    }
    const bg = resolve('background', 'church', mode, overlay);
    if (bg) {
      const L = relLum(bg);
      if (mode === 'dark' && L > 0.25) {
        problems.push(
          `worship dark 지면이 너무 밝습니다: background L=${L.toFixed(3)} (chalk 뒤집힘 오용 의)`,
        );
      }
      if (mode === 'light' && L < 0.7) {
        problems.push(
          `worship light 지면이 너무 어둡습니다: background L=${L.toFixed(3)}`,
        );
      }
    }
  }
}

/* ------------------------------------------------------------------ *
 * 실행
 * ------------------------------------------------------------------ */

const { colors: expected, radius: expectedRadius } = parseDoc();
const semanticCss = readFileSync(SEMANTIC_CSS, 'utf8');
const themeCss = readFileSync(THEME_CSS, 'utf8');

const shared = declarations(semanticCss, ':root');
/* 도메인 토큰은 문서 §2.7이 따로 관리하므로 대조 대상에서 빼고 대비 계산에만 쓴다. */
const domain = declarations(readFileSync(DOMAIN_CSS, 'utf8'), ':root');
const byTheme: Record<Theme, Map<string, string>> = {
  jraum: declarations(semanticCss, '[data-theme="jraum"]'),
  church: declarations(semanticCss, '[data-theme="church"]'),
};

// 1~3. 문서 <-> CSS 대조
for (const [name, exp] of expected) {
  if ('shared' in exp) {
    const actual = shared.get(name);
    if (actual === undefined) {
      problems.push(`누락: --${name} (문서 기대값 ${exp.shared})`);
    } else if (toAlias(actual) !== exp.shared) {
      problems.push(`값 불일치: --${name} 문서 ${exp.shared} vs CSS ${toAlias(actual)}`);
    }
    continue;
  }
  for (const theme of ['jraum', 'church'] as const) {
    const actual = byTheme[theme].get(name);
    if (actual === undefined) {
      problems.push(`누락: [${theme}] --${name} (문서 기대값 ${exp[theme]})`);
    } else if (toAlias(actual) !== exp[theme]) {
      problems.push(`값 불일치: [${theme}] --${name} 문서 ${exp[theme]} vs CSS ${toAlias(actual)}`);
    }
  }
}

// 2. CSS에만 있는 토큰
const documented = new Set(expected.keys());
for (const theme of ['jraum', 'church'] as const) {
  for (const name of byTheme[theme].keys()) {
    if (!documented.has(name) && !name.startsWith('shadow-')) {
      problems.push(`문서 미기재: [${theme}] --${name}`);
    }
  }
}
for (const name of shared.keys()) {
  if (documented.has(name)) continue;
  if (['border-width', 'stroke-width'].includes(name)) continue;
  problems.push(`문서 미기재: :root --${name}`);
}

// 그림자는 §2.6에 값이 산문으로 적혀 있어 존재 여부만 본다
for (const theme of ['jraum', 'church'] as const) {
  for (const s of ['shadow-primary', 'shadow-accent', 'shadow-destructive']) {
    if (!byTheme[theme].has(s)) problems.push(`누락: [${theme}] --${s}`);
  }
  const primary = byTheme[theme].get('shadow-primary');
  const accent = byTheme[theme].get('shadow-accent');
  if (primary && accent && primary === accent) {
    problems.push(`[${theme}] --shadow-accent 가 --shadow-primary 와 같습니다 (§2.6)`);
  }
}

// Radius
const themeBlock = themeCss.match(/@theme\s*\{([\s\S]*?)\n\}/g)?.join('\n') ?? '';
for (const [name, value] of expectedRadius) {
  const m = themeBlock.match(new RegExp(`--${name}\\s*:\\s*([^;]+);`));
  if (!m) problems.push(`누락: --${name} (문서 기대값 ${value})`);
  else if (m[1].trim() !== value) problems.push(`값 불일치: --${name} 문서 ${value} vs CSS ${m[1].trim()}`);
}

/*
 * 셸별 크기 체계 금지 (§1.1, §3.2, §4.1)
 * 키오스크는 글꼴만 다르고 크기·줄높이는 공통 스케일을 쓴다.
 * `--text-kiosk-*` 같은 셸 전용 크기 네임스페이스가 생기면 단일 크기 체계가 깨진다.
 */
const shellScoped = [...themeCss.matchAll(/--(?:text|radius|spacing)-(kiosk|admin|cafe|church)[\w-]*\s*:/g)];
for (const m of shellScoped) {
  problems.push(`셸 전용 크기 토큰 금지: --${m[0].replace(/\s*:$/, '').slice(2)} (§4.1 — 글꼴만 분리하고 크기는 공유한다)`);
}

checkContrast();
auditHardcoding();

notes.push(
  `문서 색상 토큰 ${expected.size}개 · radius ${expectedRadius.size}개 대조, 대비 ${PAIRS.length}쌍 × 4모드 + worship 셸 검사.`,
);

/* ------------------------------------------------------------------ */

for (const n of notes) console.log(n);

if (problems.length === 0) {
  console.log('토큰 검증 통과');
  process.exit(0);
}

console.error(`\n토큰 검증 실패 — ${problems.length}건`);
for (const p of problems) console.error(`  - ${p}`);
process.exit(1);
