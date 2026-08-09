/**
 * 실제 렌더 대비 검사 (Playwright)
 *
 * verify:a11y 는 소스 클래스만, verify-tokens 는 CSS 변수 쌍만 본다.
 * 셸 오버레이·뒤집힌 팔레트·레이아웃 조합으로 글자가 죽어도 둘 다 통과할 수 있다.
 * 이 스크립트는 주요 화면을 라이트·다크로 렌더한 뒤 텍스트 노드의
 * computed color vs 불투명 조상 배경 대비를 재어 WCAG AA(4.5:1) 미만이면 실패한다.
 *
 * 실행: npm run verify:render-contrast
 * 환경: WORSHIP_QA_BASE 가 있으면 그걸 쓰고, 없으면 Vite를 띄운다.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { chromium } from 'playwright';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const AA = 4.5;
const LARGE_AA = 3.0;

/** @type {{ name: string; path: string; theme: 'church' | 'jraum' }[]} */
const SCREENS = [
  { name: 'worship-home', path: '/worship', theme: 'church' },
  { name: 'worship-teams', path: '/worship/teams', theme: 'church' },
  { name: 'worship-team-home', path: '/worship/teams/31', theme: 'church' },
  { name: 'worship-team-templates', path: '/worship/teams/31/templates', theme: 'church' },
  { name: 'worship-team-settings', path: '/worship/teams/31/settings', theme: 'church' },
  { name: 'worship-praise', path: '/worship/teams/31/praises/51', theme: 'church' },
  { name: 'worship-setlist', path: '/worship/teams/31/praises/51/setlist', theme: 'church' },
  { name: 'worship-lineup', path: '/worship/teams/31/praises/51/lineup', theme: 'church' },
  { name: 'worship-practice', path: '/worship/teams/31/practice/301', theme: 'church' },
  { name: 'worship-songs', path: '/worship/songs', theme: 'church' },
  { name: 'worship-song-detail', path: '/worship/songs/81', theme: 'church' },
  { name: 'worship-manage-teams', path: '/worship/manage/teams', theme: 'church' },
  { name: 'church-manage-positions', path: '/church/manage/positions', theme: 'church' },
  { name: 'church-home', path: '/church', theme: 'church' },
  { name: 'church-about', path: '/church/about', theme: 'church' },
  { name: 'church-about-pastor', path: '/church/about/pastor', theme: 'church' },
  { name: 'church-about-services', path: '/church/about/services', theme: 'church' },
  { name: 'church-about-people', path: '/church/about/people', theme: 'church' },
  { name: 'church-about-location', path: '/church/about/location', theme: 'church' },
  { name: 'kiosk-start', path: '/jraum/start', theme: 'jraum' },
];

/**
 * 테마 전환은 `transition-[background-color] 120ms`를 타므로 computed style이
 * 전환 중간값을 돌려준다(church 화면에서 jraum `--taupe-1`이 읽히는 오탐).
 * `Reveal`의 opacity 페이드도 같은 이유로 `opacity < 0.55` 필터에 걸린다.
 *
 * `animation`은 끄지 않는다. 기저 스타일이 `opacity:0`인 키프레임 요소가
 * 영구 투명해져 검사에서 조용히 빠져나간다.
 */
const TRANSITION_OFF = '*,*::before,*::after{transition:none!important}';

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });
}

async function waitHttp(url, ms = 60000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.ok || res.status === 404) return;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`서버 대기 시간 초과: ${url}`);
}

async function startVite() {
  const port = await freePort();
  // vite 실행 파일을 node로 직접 연다. Windows에서 `npx.cmd`를 shell 없이 spawn하면
  // Node 20.12+ 보안 패치가 EINVAL로 거부한다(.cmd 인자 주입 차단).
  const child = spawn(
    process.execPath,
    [
      join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'),
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--strictPort',
    ],
    {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, BROWSER: 'none' },
    },
  );
  let log = '';
  child.stdout.on('data', (d) => {
    log += d.toString();
  });
  child.stderr.on('data', (d) => {
    log += d.toString();
  });
  const base = `http://127.0.0.1:${port}`;
  try {
    await waitHttp(base);
  } catch (e) {
    child.kill('SIGTERM');
    throw new Error(`${e.message}\n--- vite log ---\n${log.slice(-2000)}`);
  }
  return { base, child };
}

async function measurePage(page) {
  return page.evaluate(
    ({ aa, largeAa }) => {
      const clampByte = (n) => Math.max(0, Math.min(255, Math.round(n)));
      /**
       * rgb/rgba + 브라우저가 돌려주는 oklab()·oklch() 를 sRGB로.
       *
       * oklch를 빼먹으면 `bg-[oklch(...)]` 면이 "배경 없음"으로 읽혀 흰색 폴백에
       * 합성된다. 실제로 어두운 푸터 위 흰 로고가 1.02:1 오탐으로 잡혔다.
       */
      const parseCssColor = (s) => {
        const str = String(s).trim();
        const rgb = str.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/i);
        if (rgb) {
          return { rgb: [+rgb[1], +rgb[2], +rgb[3]], a: rgb[4] == null ? 1 : +rgb[4] };
        }
        const num = '[-\\d.]+%?';
        const ok = str.match(
          new RegExp(
            `^okl(ab|ch)\\(\\s*(${num})\\s+(${num})\\s+(${num})(?:\\s*/\\s*(${num}))?\\s*\\)$`,
            'i',
          ),
        );
        if (ok) {
          const isLch = ok[1].toLowerCase() === 'ch';
          let L = parseFloat(ok[2]);
          if (String(ok[2]).includes('%')) L /= 100;
          let a = parseFloat(ok[3]);
          let b = parseFloat(ok[4]);
          if (isLch) {
            /* oklch(L C H) → oklab: a = C·cos(H), b = C·sin(H) */
            let C = a;
            if (String(ok[3]).includes('%')) C = (C / 100) * 0.4;
            const H = (b * Math.PI) / 180;
            a = C * Math.cos(H);
            b = C * Math.sin(H);
          }
          let alpha = 1;
          if (ok[5] != null) {
            alpha = parseFloat(ok[5]);
            if (String(ok[5]).includes('%')) alpha /= 100;
          }
          // oklab → linear sRGB → sRGB (CSS Color 4)
          const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
          const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
          const s_ = L - 0.0894841775 * a - 1.291485548 * b;
          const l = l_ * l_ * l_;
          const m = m_ * m_ * m_;
          const s = s_ * s_ * s_;
          const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
          const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
          const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
          const toSrgb = (c) => {
            const abs = Math.abs(c);
            const signed =
              abs > 0.0031308 ? Math.sign(c) * (1.055 * abs ** (1 / 2.4) - 0.055) : 12.92 * c;
            return clampByte(signed * 255);
          };
          return { rgb: [toSrgb(rLin), toSrgb(gLin), toSrgb(bLin)], a: alpha };
        }
        return null;
      };
      const relLum = ([r, g, b]) => {
        const f = (c) => {
          const s = c / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const contrast = (a, b) => {
        const L1 = relLum(a);
        const L2 = relLum(b);
        const [x, y] = L1 > L2 ? [L1, L2] : [L2, L1];
        return (x + 0.05) / (y + 0.05);
      };
      const sampleImgAt = (img, x, y) => {
        if (!img.complete || img.naturalWidth < 1) return null;
        const r = img.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return null;
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        try {
          const sx = ((x - r.left) / r.width) * img.naturalWidth;
          const sy = ((y - r.top) / r.height) * img.naturalHeight;
          ctx.drawImage(img, sx, sy, 1, 1, 0, 0, 1, 1);
          const d = ctx.getImageData(0, 0, 1, 1).data;
          return [d[0], d[1], d[2]];
        } catch {
          return null; // CORS tinted canvas
        }
      };

      /**
       * elementsFromPoint 스택에서 텍스트 뒤에 깔린 면만 합성한다.
       * 조상 전체를 합성하면 html의 opaque background 가 히어로 img 를 덮어 쓴다.
       */
      const opaqueBg = (el, x, y) => {
        const stack = document.elementsFromPoint(x, y);
        let elIdx = stack.indexOf(el);
        if (elIdx < 0) elIdx = stack.findIndex((n) => n.contains(el));
        if (elIdx < 0) elIdx = 0;

        let base = null;
        let baseIdx = stack.length;
        for (let i = elIdx + 1; i < stack.length; i++) {
          if (stack[i] instanceof HTMLImageElement) {
            const sampled = sampleImgAt(stack[i], x, y);
            if (sampled) {
              base = sampled;
              baseIdx = i;
              break;
            }
          }
        }
        if (!base) {
          base = [255, 255, 255];
          for (let i = stack.length - 1; i > elIdx; i--) {
            const bg = parseCssColor(getComputedStyle(stack[i]).backgroundColor);
            if (bg && bg.a >= 0.95) {
              base = bg.rgb.slice();
              baseIdx = i;
              break;
            }
          }
        }

        let rgb = base;
        /* el 자신의 불투명 배경(버튼 라벨 등)도 포함 — elIdx 미포함이면 CTA를 놓친다 */
        for (let i = baseIdx - 1; i >= elIdx; i--) {
          const bg = parseCssColor(getComputedStyle(stack[i]).backgroundColor);
          if (!bg || bg.a <= 0.02) continue;
          const [r, g, b] = bg.rgb;
          const a = bg.a;
          rgb = [r * a + rgb[0] * (1 - a), g * a + rgb[1] * (1 - a), b * a + rgb[2] * (1 - a)];
        }
        return rgb.map(clampByte);
      };

      const fails = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      let node;
      while ((node = walker.nextNode())) {
        const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text.length < 2) continue;
        const el = node.parentElement;
        if (!el) continue;
        if (el.closest('[aria-hidden="true"], [hidden], noscript, script, style, svg')) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') continue;
        if (Number(cs.opacity || '1') < 0.55) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) continue;
        if (rect.bottom < 0 || rect.top > innerHeight || rect.right < 0 || rect.left > innerWidth) {
          continue;
        }
        /* placeholder·비활성은 AA 대상에서 제외 */
        if (el.matches(':disabled, [disabled], [data-placeholder]')) continue;
        if (el.closest('[data-contrast-skip]')) continue;
        /*
         * CSS gradient 배경(이미지 URL 제외)은 픽셀 샘플 없이 정확히 합성하기
         * 어렵다. 단색 토큰 회귀(워크스페이스 다크 등)는 solid 면에서 잡힌다.
         */
        let cssGradient = false;
        for (let cur = el; cur; cur = cur.parentElement) {
          const img = getComputedStyle(cur).backgroundImage;
          if (img && img !== 'none' && !img.includes('url(')) {
            cssGradient = true;
            break;
          }
        }
        if (cssGradient) continue;

        const fg = parseCssColor(cs.color);
        if (!fg || fg.a < 0.55) continue;
        const y = rect.top + Math.min(rect.height / 2, 12);
        /* 뷰포트 밖이면 elementsFromPoint가 못 쓴다 — 다른 스크롤 위치에서 잡는다 */
        if (y < 1 || y > innerHeight - 1) continue;
        /*
         * 사진 위 텍스트는 한 점만 재면 밝은 국소를 놓친다.
         * 히어로 실측: 영역 평균 11.2:1인데 최악 픽셀은 1.0:1이었다.
         * 가로로 훑어 **최악값**을 채택한다.
         */
        const SAMPLES = 7;
        let ratio = Infinity;
        let bg = null;
        let fgComp = null;
        for (let i = 0; i < SAMPLES; i++) {
          const x = rect.left + (rect.width * (i + 0.5)) / SAMPLES;
          if (x < 1 || x > innerWidth - 1) continue;
          const b = opaqueBg(el, x, y);
          /* 반투명 전경은 배경에 합성한 뒤 대비를 잰다 */
          const fc = [
            fg.rgb[0] * fg.a + b[0] * (1 - fg.a),
            fg.rgb[1] * fg.a + b[1] * (1 - fg.a),
            fg.rgb[2] * fg.a + b[2] * (1 - fg.a),
          ];
          const r = contrast(fc, b);
          if (r < ratio) {
            ratio = r;
            bg = b;
            fgComp = fc;
          }
        }
        if (!bg) continue; /* 가로 전체가 뷰포트 밖 */
        const fontSize = parseFloat(cs.fontSize) || 16;
        const weight = Number(cs.fontWeight) || 400;
        const large = fontSize >= 24 || (fontSize >= 18.66 && weight >= 700);
        const min = large ? largeAa : aa;
        if (ratio + 1e-6 >= min) continue;
        /*
         * jraum 브랜드 CTA: ember 주황 + 흰 글자 — verify-tokens 와 동일 예외.
         * (본문 AA 미적용, 키오스크 대형 결제 버튼)
         */
        const theme = document.documentElement.getAttribute('data-theme');
        if (
          theme === 'jraum' &&
          large &&
          fgComp[0] > 240 &&
          fgComp[1] > 240 &&
          fgComp[2] > 240 &&
          bg[0] > 200 &&
          bg[1] > 100 &&
          bg[1] < 180 &&
          bg[2] < 80
        ) {
          continue;
        }

        const key = `${text.slice(0, 40)}|${cs.color}|${bg.join(',')}`;
        if (seen.has(key)) continue;
        seen.add(key);
        fails.push({
          text: text.slice(0, 48),
          ratio: Math.round(ratio * 100) / 100,
          min,
          color: cs.color,
          bg: `rgb(${bg.join(',')})`,
          fontSize,
          /* 어느 요소인지 없으면 매번 화면을 뒤져 찾아야 한다 */
          where: `${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).trim().split(/\s+/).slice(0, 4).join('.')}` : ''}`,
        });
        if (fails.length >= 40) break;
      }
      return fails;
    },
    { aa: AA, largeAa: LARGE_AA },
  );
}

/**
 * 문서 전체를 뷰포트 단위로 훑는다.
 *
 * `opaqueBg`가 `elementsFromPoint`를 쓰므로 뷰포트 밖 요소는 잴 수 없고,
 * measurePage 는 그런 요소를 건너뛴다. 스크롤하지 않으면 **페이지 첫 화면만**
 * 검사된다. 교회 홈은 히어로만 830px라 환영·카드·소식·갤러리 전체가
 * 한 번도 측정되지 않았다(C-00 §측정 방법).
 */
async function measureWholePage(page) {
  const merged = new Map();
  const { viewportH, docH } = await page.evaluate(() => ({
    viewportH: innerHeight,
    docH: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
  }));
  const step = Math.max(1, Math.floor(viewportH * 0.85)); /* 겹침으로 경계 요소 누락 방지 */

  for (let top = 0; ; top += step) {
    await page.evaluate((y) => window.scrollTo(0, y), top);
    /* Reveal IntersectionObserver 발화 + React state 반영 */
    await page.waitForTimeout(200);
    for (const f of await measurePage(page)) {
      merged.set(`${f.text}|${f.color}|${f.bg}`, f);
    }
    if (merged.size >= 40 || top + viewportH >= docH) break;
  }

  await page.evaluate(() => window.scrollTo(0, 0));
  return [...merged.values()];
}

async function main() {
  const external = process.env.WORSHIP_QA_BASE;
  let child = null;
  let base = external;
  if (!base) {
    const started = await startVite();
    base = started.base;
    child = started.child;
  }

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1024 } });
  /** @type {string[]} */
  const problems = [];
  let checked = 0;

  try {
    for (const screen of SCREENS) {
      for (const mode of ['light', 'dark']) {
        checked += 1;
        await page.goto(`${base}${screen.path}`, { waitUntil: 'networkidle', timeout: 60000 });
        await page.evaluate(
          ({ theme, mode: m }) => {
            const root = document.documentElement;
            root.setAttribute('data-theme', theme);
            root.classList.toggle('dark', m === 'dark');
          },
          { theme: screen.theme, mode },
        );
        await page.addStyleTag({ content: TRANSITION_OFF });
        await page.waitForFunction(() =>
          [...document.images].every((img) => img.complete || img.naturalWidth > 0),
        );
        await page.waitForTimeout(400);
        const fails = await measureWholePage(page);
        if (fails.length === 0) {
          console.log(`PASS  ${screen.name} ${mode}`);
          continue;
        }
        console.error(`FAIL  ${screen.name} ${mode} — ${fails.length}건`);
        for (const f of fails.slice(0, 12)) {
          console.error(
            `  · "${f.text}" ${f.ratio}:1 < ${f.min} (fg ${f.color} on ${f.bg}, ${f.fontSize}px) @ ${f.where}`,
          );
          problems.push(`[${screen.name}/${mode}] "${f.text}" ${f.ratio}:1`);
        }
      }
    }
  } finally {
    await browser.close();
    if (child) {
      child.kill('SIGTERM');
    }
  }

  if (problems.length) {
    console.error(`\n렌더 대비 실패 — ${problems.length}건 (검사 ${checked}화면)`);
    process.exit(1);
  }
  console.log(`\n렌더 대비 통과 — ${checked}화면(라이트·다크)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
