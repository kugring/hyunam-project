/**
 * B안 병합 QA 캡처 — light/dark · 홈·곡·워크스페이스·연습방·편성
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '../public/merge-qa');
mkdirSync(outDir, { recursive: true });

const base = process.env.WORSHIP_QA_BASE ?? 'http://127.0.0.1:8243';
const routes = [
  { name: 'home', path: '/worship' },
  { name: 'songs', path: '/worship/songs' },
  { name: 'workspace', path: '/worship/praises/p1/setlists/s1' },
  { name: 'practice', path: '/worship/praises/p1/practice/pr1' },
  { name: 'lineup', path: '/worship/praises/p1/lineups/l1' },
  { name: 'kiosk', path: '/jraum' },
  { name: 'church', path: '/church' },
];

async function applyTheme(page, mode) {
  await page.evaluate((isDark) => {
    const root = document.documentElement;
    root.setAttribute('data-theme', 'church');
    root.classList.toggle('dark', isDark);
  }, mode === 'dark');
  await page.waitForTimeout(350);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1024 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const results = [];

  for (const mode of ['light', 'dark']) {
    for (const route of routes) {
      await page.goto(`${base}${route.path}`, { waitUntil: 'networkidle', timeout: 45000 });
      if (route.name !== 'kiosk') await applyTheme(page, mode);
      else {
        await page.evaluate((isDark) => {
          document.documentElement.setAttribute('data-theme', 'jraum');
          document.documentElement.classList.toggle('dark', isDark);
        }, mode === 'dark');
        await page.waitForTimeout(350);
      }
      const path = join(outDir, `${route.name}-${mode}.png`);
      await page.screenshot({ path, fullPage: false });
      results.push(path);
      console.log('wrote', path);
    }
  }

  // practice focus mode
  await page.goto(`${base}/worship/praises/p1/practice/pr1`, { waitUntil: 'networkidle' });
  await applyTheme(page, 'light');
  const focusBtn = page.getByRole('button', { name: /집중 모드/ });
  if (await focusBtn.isEnabled()) {
    await focusBtn.click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(outDir, 'practice-focus-light.png'), fullPage: false });
    console.log('wrote practice-focus-light');
    await page.keyboard.press('Escape');
  } else {
    console.log('SKIP practice focus — button disabled');
  }

  await applyTheme(page, 'dark');
  if (await focusBtn.isEnabled()) {
    await focusBtn.click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(outDir, 'practice-focus-dark.png'), fullPage: false });
    console.log('wrote practice-focus-dark');
  }

  // workspace drag attempt: pointer down on library handle if present
  await page.goto(`${base}/worship/praises/p1/setlists/s1`, { waitUntil: 'networkidle' });
  await applyTheme(page, 'light');
  const handle = page.locator('[aria-roledescription="sortable"], button[aria-label*="핸들"], [aria-label*="순서 변경"]').first();
  const libHandle = page.getByLabel(/드래그|핸들|순서/).first();
  const anyHandle = (await handle.count()) ? handle : libHandle;
  if (await anyHandle.count()) {
    const box = await anyHandle.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + 80, box.y + 120, { steps: 12 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: join(outDir, 'workspace-dragging-light.png'), fullPage: false });
      console.log('wrote workspace-dragging-light');
      await page.mouse.up();
    }
  } else {
    console.log('SKIP drag capture — no handle');
  }

  // search icon overlap check (topbar + songs + library)
  await page.goto(`${base}/worship`, { waitUntil: 'networkidle' });
  await applyTheme(page, 'light');
  const searchOverlap = await page.evaluate(() => {
    const input = document.querySelector('#worship-shell-song-search');
    if (!input) return { ok: false, reason: 'no shell search' };
    const icon = input.parentElement?.querySelector('svg');
    if (!icon) return { ok: false, reason: 'no icon' };
    const ir = input.getBoundingClientRect();
    const sr = icon.getBoundingClientRect();
    const style = getComputedStyle(input);
    const padL = parseFloat(style.paddingLeft || '0');
    return {
      ok: padL >= 40 && sr.right < ir.left + padL - 2,
      padL,
      iconRight: sr.right,
      inputLeft: ir.left,
    };
  });
  console.log('searchOverlap', JSON.stringify(searchOverlap));

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
