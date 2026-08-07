/**
 * 콘티 DnD UX 재캡처 + 레이아웃/번호 검증.
 * 사용: node scripts/_capture-setlist-dnd.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '../tmp/dnd-qa');
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const base = process.env.WORSHIP_QA_BASE ?? 'http://localhost:8243';
const url = `${base}/worship/praises/p1/setlists/s1`;

async function setTheme(page, mode) {
  await page.evaluate((isDark) => {
    const root = document.documentElement;
    root.setAttribute('data-theme', 'church');
    root.classList.toggle('dark', isDark);
  }, mode === 'dark');
  await page.waitForTimeout(250);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1024 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  for (const mode of ['light', 'dark']) {
    await page.goto(url, { waitUntil: 'networkidle' });
    await setTheme(page, mode);
    await page.getByRole('heading', { name: '8월 10일 주일 콘티' }).waitFor();

    await page.screenshot({ path: join(outDir, `${mode}-idle.png`) });
    console.log('wrote', `${mode}-idle.png`);

    // 검색 입력 — 아이콘과 텍스트 시작 간격
    const searchPad = await page.locator('aside[aria-label="곡 라이브러리"]').evaluate((aside) => {
      const input = aside.querySelector('input');
      const icon = aside.querySelector('svg');
      if (!input || !icon) return { error: 'missing' };
      const style = getComputedStyle(input);
      const ir = input.getBoundingClientRect();
      const ic = icon.getBoundingClientRect();
      const textStart = ir.left + parseFloat(style.paddingLeft);
      return {
        paddingLeft: style.paddingLeft,
        height: style.height,
        gapPx: textStart - ic.right,
      };
    });
    console.log(mode, 'searchPad', searchPad);
    if (!searchPad.error && searchPad.gapPx < 8) {
      console.error('FAIL: search icon overlaps placeholder', searchPad);
      process.exitCode = 2;
    }

    // 메타 하단 안내 — 푸터로 분리되어 항상 전부 보여야 한다
    const metaNote = await page.evaluate(() => {
      const aside = document.querySelector('aside[aria-label="메타"]');
      const note = Array.from(aside?.querySelectorAll('p') ?? []).find((p) =>
        (p.textContent ?? '').includes('편성 수정'),
      );
      if (!aside || !note) return { error: 'missing' };
      const nr = note.getBoundingClientRect();
      const ar = aside.getBoundingClientRect();
      const fullyVisible = nr.top >= ar.top - 0.5 && nr.bottom <= ar.bottom + 0.5;
      return { fullyVisible, top: nr.top, bottom: nr.bottom, asideBottom: ar.bottom };
    });
    console.log(mode, 'metaNote', metaNote);
    if (!metaNote.error && !metaNote.fullyVisible) {
      console.error('FAIL: meta footnote not fully visible', metaNote);
      process.exitCode = 2;
    }

    const firstOption = page.locator('[role=listbox] [role=option]').first();
    const yBefore = (await firstOption.boundingBox())?.y ?? -1;

    const handle = page.getByRole('button', { name: /은혜로만.*순서 변경 핸들/ }).first();
    await handle.scrollIntoViewIfNeeded();
    const box = await handle.boundingBox();
    if (!box) throw new Error('handle box missing');
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 12, { steps: 4 });
    await page.mouse.move(x, y + 130, { steps: 20 });
    await page.waitForTimeout(220);

    const yDuring = (await firstOption.boundingBox())?.y ?? -1;
    const numbers = await page.locator('[role=listbox] [role=option]').evaluateAll((els) =>
      els
        .map((el) => {
          const row = el.closest('li');
          // 고스트(opacity-0) 행은 제외 — 화면에 보이는 번호만
          if (row && getComputedStyle(row).opacity === '0') return null;
          const num = el.querySelector('span.tabular-nums');
          if (num && getComputedStyle(num).visibility === 'hidden') return null;
          return (num?.textContent ?? '').trim();
        })
        .filter((v) => v != null && v !== ''),
    );
    const removeBox = await page.locator('[aria-label="콘티에서 빼기 영역"]').boundingBox();
    const overlay = await page.locator('[class*="ring-offset-background"]').count();

    console.log(
      mode,
      'layoutShift',
      { yBefore, yDuring, delta: Math.abs(yDuring - yBefore) },
      'numbers',
      numbers,
      'removeY',
      removeBox?.y,
      'overlayLift',
      overlay > 0,
    );

    if (Math.abs(yDuring - yBefore) > 2) {
      console.error('FAIL: remove zone pushed list layout');
      process.exitCode = 2;
    }
    // 미리보기 번호는 연속이어야 한다 (1..n, 빠진 번호 없음)
    const nums = numbers.map(Number).filter((n) => Number.isFinite(n));
    const sorted = [...nums].sort((a, b) => a - b);
    const expected = Array.from({ length: nums.length }, (_, i) => i + 1);
    if (JSON.stringify(sorted) !== JSON.stringify(expected)) {
      console.error('FAIL: non-contiguous preview numbers', numbers);
      process.exitCode = 2;
    }

    await page.screenshot({ path: join(outDir, `${mode}-reorder-dragging.png`) });
    console.log('wrote', `${mode}-reorder-dragging.png`);
    await page.mouse.up();
    await page.waitForTimeout(250);

    // 라이브러리 → 콘티
    await page.goto(url, { waitUntil: 'networkidle' });
    await setTheme(page, mode);
    const libHandle = page.getByRole('button', { name: /시온의 영광.*콘티로 끌어 넣기/ });
    await libHandle.scrollIntoViewIfNeeded();
    const libBox = await libHandle.boundingBox();
    const drop = page.getByRole('button', { name: /살아계신 주.*순서 변경 핸들/ }).first();
    const dropBox = await drop.boundingBox();
    if (!libBox || !dropBox) throw new Error('library/drop box missing');
    await page.mouse.move(libBox.x + libBox.width / 2, libBox.y + libBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(libBox.x + 24, libBox.y + 12, { steps: 4 });
    await page.mouse.move(dropBox.x + dropBox.width / 2, dropBox.y + dropBox.height / 2, {
      steps: 24,
    });
    await page.waitForTimeout(220);
    await page.screenshot({ path: join(outDir, `${mode}-library-to-setlist.png`) });
    console.log('wrote', `${mode}-library-to-setlist.png`);
    await page.mouse.up();
    await page.waitForTimeout(300);
  }

  await browser.close();
  if (process.exitCode && process.exitCode !== 0) process.exit(process.exitCode);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
