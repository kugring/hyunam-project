/**
 * 실앱 스크린샷 캡처 (P6-38). npx playwright로 일회 실행.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '../../docs/design/P6-38/comps/live');
mkdirSync(outDir, { recursive: true });

const base = process.env.WORSHIP_QA_BASE ?? 'http://localhost:8243';
const routes = [
  { name: 'home', path: '/worship' },
  { name: 'songs', path: '/worship/songs' },
  { name: 'lineup', path: '/worship/praises/p1/lineups/l1' },
];

async function applyTheme(page, mode) {
  await page.evaluate((isDark) => {
    const root = document.documentElement;
    root.setAttribute('data-theme', 'church');
    root.classList.toggle('dark', isDark);
  }, mode === 'dark');
  await page.waitForTimeout(400);
}

async function shot(page, name, mode) {
  const path = join(outDir, `${name}-${mode}.png`);
  await page.screenshot({ path, fullPage: false });
  console.log('wrote', path);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1024 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  for (const mode of ['light', 'dark']) {
    for (const route of routes) {
      await page.goto(`${base}${route.path}`, { waitUntil: 'networkidle' });
      await applyTheme(page, mode);
      const bad = await page.evaluate(() => {
        const text = document.body?.innerText ?? '';
        const hits = [];
        for (const joke of ['박찬양', '김기타', '이키보드', '최드럼', '안소프라노']) {
          if (text.includes(joke)) hits.push(joke);
        }
        return hits;
      });
      if (bad.length) {
        console.error(`BAD LABELS on ${route.name} ${mode}:`, bad.join(', '));
        process.exitCode = 2;
      }
      await shot(page, route.name, mode);
    }
  }

  // hover 상태 — 곡 라이브러리 첫 아이템 행
  await page.goto(`${base}/worship/songs`, { waitUntil: 'networkidle' });
  await applyTheme(page, 'light');
  const row = page.locator('[role="table"] .worship-item').first();
  await row.waitFor({ state: 'visible', timeout: 10000 });
  await row.hover();
  await page.waitForTimeout(250);
  await shot(page, 'songs-hover', 'light');

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
