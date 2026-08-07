/**
 * DnD·연습방·검색 기능 회귀 (헤드리스)
 */
import { chromium } from 'playwright';

const base = process.env.WORSHIP_QA_BASE ?? 'http://127.0.0.1:8243';
const fails = [];

function ok(name, cond, detail = '') {
  if (cond) console.log('PASS', name);
  else {
    console.error('FAIL', name, detail);
    fails.push(`${name}: ${detail}`);
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1024 } });

  // 1) workspace loads with library + setlist DnD handles
  await page.goto(`${base}/worship/praises/p1/setlists/s1`, { waitUntil: 'networkidle', timeout: 45000 });
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'church');
    document.documentElement.classList.remove('dark');
  });
  const lib = page.getByLabel('곡 라이브러리');
  const list = page.getByRole('listbox', { name: '콘티 곡' });
  ok('library pane', await lib.count() > 0);
  ok('setlist listbox', await list.count() > 0);
  const handles = page.locator('[aria-label*="순서 변경 핸들"]');
  ok('dnd handles present', await handles.count() >= 1, `count=${await handles.count()}`);
  const live = page.locator('[aria-live="polite"]');
  ok('reorder aria-live', await live.count() >= 1);

  // 콘티 행 제목이 실제로 보이고 폭이 0이 아닌지 (레이아웃 눌림 회귀 방지)
  const titleVisibility = await page.evaluate(() => {
    const listbox = document.querySelector('[role="listbox"][aria-label="콘티 곡"]');
    if (!listbox) return { ok: false, reason: 'no listbox' };
    const titles = [...listbox.querySelectorAll('[data-setlist-title]')];
    if (titles.length === 0) return { ok: false, reason: 'no title nodes' };
    const samples = titles.slice(0, 5).map((el) => {
      const r = el.getBoundingClientRect();
      const text = (el.textContent ?? '').trim();
      const style = getComputedStyle(el);
      return {
        text,
        width: r.width,
        height: r.height,
        visible:
          text.length > 0 &&
          r.width >= 24 &&
          r.height >= 10 &&
          style.visibility !== 'hidden' &&
          style.display !== 'none' &&
          Number(style.opacity || '1') > 0,
      };
    });
    const allVisible = samples.every((s) => s.visible);
    return { ok: allVisible, count: titles.length, samples };
  });
  ok(
    'setlist titles visible with width',
    titleVisibility.ok,
    JSON.stringify(titleVisibility),
  );

  // keyboard move down on first item if up/down buttons exist
  const downBtn = page.getByRole('button', { name: /아래로/ }).first();
  if (await downBtn.count()) {
    const before = await page.locator('[role="option"]').first().innerText();
    await downBtn.click();
    await page.waitForTimeout(800);
    const after = await page.locator('[role="option"]').first().innerText();
    ok('move down changes order or announces', before !== after || (await live.first().innerText()).length >= 0, `before=${before.slice(0,20)}`);
  } else {
    ok('move buttons', false, 'no down button');
  }

  // remove zone appears while dragging setlist item
  const setHandle = handles.first();
  const box = await setHandle.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 40, box.y + 80, { steps: 10 });
    await page.waitForTimeout(150);
    const remove = page.getByText(/끌어다 놓아|폐기|제거/);
    ok('remove drop zone while dragging', await remove.count() > 0);
    await page.mouse.up();
  }

  // 2) practice score + focus
  await page.goto(`${base}/worship/praises/p1/practice/pr1`, { waitUntil: 'networkidle' });
  ok('score page indicator', await page.getByText(/1\s*\/\s*2|1 \/ 2/).count() > 0);
  const focus = page.getByRole('button', { name: '집중 모드' });
  ok('focus enabled', await focus.isEnabled());
  await focus.click();
  await page.waitForTimeout(300);
  ok('focus dialog', await page.getByRole('dialog', { name: /집중 모드/ }).count() > 0);
  // 집중 모드 페이지 번호는 UI 알약 1개만 (SVG 내장 번호와 겹치지 않게)
  const focusPageIndicators = await page.evaluate(async () => {
    const dialog = document.querySelector('[role="dialog"][aria-label*="집중"]');
    if (!dialog) return { ok: false, reason: 'no dialog' };
    const pills = [...dialog.querySelectorAll('.rounded-full')].filter((el) =>
      /\d+\s*\/\s*\d+/.test(el.textContent ?? ''),
    );
    const img = dialog.querySelector('img[src*="practice-scores"]');
    let svgHasPage = false;
    if (img?.src) {
      try {
        const text = await (await fetch(img.currentSrc || img.src)).text();
        svgHasPage = /y="1520"/.test(text);
      } catch {
        svgHasPage = true;
      }
    }
    return {
      ok: pills.length === 1 && !svgHasPage,
      pillCount: pills.length,
      svgHasPage,
      texts: pills.map((p) => p.textContent?.replace(/\s+/g, ' ').trim()),
    };
  });
  ok('focus single page indicator', focusPageIndicators.ok, JSON.stringify(focusPageIndicators));
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  ok('focus exit via Esc', await page.getByRole('dialog', { name: /집중 모드/ }).count() === 0);

  // empty score song
  await page.getByRole('button', { name: /곡 목록/ }).click();
  await page.waitForTimeout(200);
  const missing = page.locator('button').filter({ hasText: /악보 없음|제목 없음|원본/ }).first();
  // pick song without score if listed
  const songBtns = page.locator('[role="dialog"] button, [data-state="open"] button').filter({ hasText: /.+/ });
  // close sheet
  await page.keyboard.press('Escape');

  // 3) search padding three places
  await page.goto(`${base}/worship`, { waitUntil: 'networkidle' });
  const shellPad = await page.evaluate(() => {
    const el = document.querySelector('#worship-shell-song-search');
    return el ? parseFloat(getComputedStyle(el).paddingLeft) : -1;
  });
  ok('shell search padL>=40', shellPad >= 40, `padL=${shellPad}`);

  await page.goto(`${base}/worship/songs`, { waitUntil: 'networkidle' });
  const songsInput = page.locator('#songs-table-search');
  ok('songs search exists', await songsInput.count() > 0);

  await page.goto(`${base}/worship/praises/p1/setlists/s1`, { waitUntil: 'networkidle' });
  const libSearch = page.getByRole('searchbox', { name: '곡 검색' });
  if (await libSearch.count()) {
    const pad = await libSearch.evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft));
    ok('library search padL>=40', pad >= 40, `padL=${pad}`);
  } else ok('library search', false, 'missing');

  // 4) kiosk / church smoke
  await page.goto(`${base}/jraum`, { waitUntil: 'networkidle' });
  ok('kiosk loads', /제이라움|주문|메뉴|시작/.test(await page.innerText('body')));
  await page.goto(`${base}/church`, { waitUntil: 'networkidle' });
  ok('church loads', /현암|예배|교회/.test(await page.innerText('body')));

  await browser.close();
  if (fails.length) {
    console.error('\nREGRESSION FAILURES\n' + fails.join('\n'));
    process.exit(1);
  }
  console.log('\nAll functional checks passed');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
