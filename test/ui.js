// Run in Playwright's WebKit with an iPhone profile: node test/ui.js http://127.0.0.1:PORT/
const { webkit, devices } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await webkit.launch();
  const page = await (await browser.newContext({ ...devices['iPhone 15'], viewport: { width: 393, height: 852 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Linux has no keyboard on the screen: a stand-in for the space it takes.
  await page.addInitScript(() => {
    const port = window.visualViewport;
    let keyboard = 0;
    Object.defineProperty(port, 'height', { get: () => innerHeight - keyboard });
    window.keyboard = (h) => { keyboard = h; port.dispatchEvent(new Event('resize')); };
    window.touch = (type, x, y, target) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const point = { clientX: x, clientY: y };
      Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [point] });
      window.finger = type === 'touchstart' ? target || document.elementFromPoint(x, y) : window.finger;
      window.finger.dispatchEvent(e);
      return e.defaultPrevented;
    };
    window.drag = async (from, to, y, { step = 16, hold = 0, up = true } = {}) => {
      touch('touchstart', from, y);
      const n = 12;
      for (let i = 1; i <= n; i++) {
        touch('touchmove', from + ((to - from) * i) / n, y);
        await new Promise((r) => setTimeout(r, step));
      }
      await new Promise((r) => setTimeout(r, hold));
      if (up) touch('touchend', to, y);
    };
  });
  await page.goto(process.argv[2]);
  const title = () => page.evaluate(() => [...document.querySelectorAll('.page')].at(-1).querySelector('h1')?.textContent || '');
  const count = () => page.locator('.page').count();
  const open = async (name) => { await page.getByRole('button', { name, exact: true }).last().click(); await page.waitForTimeout(800); };

  await open('Oak');
  assert.equal(await title(), 'Oak');
  assert.equal(await count(), 1);

  // Held halfway: the page is under the finger and the previous one follows more slowly.
  await page.evaluate(() => drag(5, 205, 400, { up: false }));
  const held = await page.evaluate(() => [...document.querySelectorAll('.page')].map((p) => Math.round(p.getBoundingClientRect().left)));
  assert.equal(held.length, 2);
  assert.ok(held[1] > 170 && held[1] < 200, `over at ${held[1]}`);
  assert.ok(held[0] < -50 && held[0] > -75, `under at ${held[0]}`);
  // Taken back: it stays.
  await page.evaluate(async () => {
    for (let x = 200; x >= 20; x -= 20) { touch('touchmove', x, 400); await new Promise((r) => setTimeout(r, 16)); }
    touch('touchend', 20, 400);
  });
  await page.waitForTimeout(800);
  assert.equal(await title(), 'Oak');
  assert.equal(await page.evaluate(() => document.querySelector('.page').getAttribute('style') || ''), '');

  // A short slow drag springs back, a flick goes back, and so does the button.
  await page.evaluate(() => drag(5, 100, 400, { hold: 150 }));
  await page.waitForTimeout(800);
  assert.equal(await title(), 'Oak');
  await page.evaluate(() => drag(5, 120, 400, { step: 5 }));
  await page.waitForTimeout(800);
  assert.equal(await title(), '');
  await open('Elm');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.waitForTimeout(800);
  assert.equal(await title(), '');

  // Not from the middle, and not on a tab itself.
  await open('Elm');
  await page.evaluate(() => drag(100, 380, 400));
  await page.waitForTimeout(800);
  assert.equal(await title(), 'Elm');

  // With the option, from anywhere: but not upwards, to the left or on something that is dragged itself.
  await page.goto(`${process.argv[2]}?anywhere`);
  await open('Elm');
  await page.evaluate(async () => { touch('touchstart', 200, 500); for (let i = 1; i < 12; i++) { touch('touchmove', 200 + i * 6, 500 - i * 14); await new Promise((r) => setTimeout(r, 16)); } touch('touchend', 270, 340); });
  await page.waitForTimeout(800);
  await page.evaluate(() => drag(380, 100, 400));
  await page.waitForTimeout(800);
  await page.evaluate(() => document.querySelector('.scroll').setAttribute('data-no-back', ''));
  await page.evaluate(() => drag(100, 380, 400));
  await page.waitForTimeout(800);
  assert.equal(await title(), 'Elm');
  await page.evaluate(() => document.querySelector('.scroll').removeAttribute('data-no-back'));
  await page.evaluate(() => drag(100, 380, 400));
  await page.waitForTimeout(800);
  assert.equal(await title(), '');
  await page.goto(process.argv[2]);
  await open('Elm');

  // Each tab keeps its place, also when a tab is tapped in the middle of a swipe.
  await page.evaluate(() => drag(5, 205, 400, { up: false }));
  await page.evaluate(() => document.querySelector('[data-tab=numbers]').click());
  await page.evaluate(() => touch('touchend', 205, 400));
  assert.equal(await count(), 1);
  await open('7');
  await page.evaluate(() => drag(5, 350, 400));
  await page.waitForTimeout(800);
  assert.equal(await title(), '');
  await page.evaluate(() => drag(5, 350, 400));
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => document.querySelector('[aria-current=true]').dataset.tab), 'numbers');
  await page.evaluate(() => document.querySelector('[data-tab=trees]').click());
  assert.equal(await title(), 'Elm');
  await page.evaluate(() => document.querySelector('[data-tab=trees]').click());
  assert.equal(await title(), '');

  // Tabs inside a tab: both panels follow the finger.
  await page.evaluate(() => document.querySelector('[data-tab=colours]').click());
  const sub = () => page.evaluate(() => document.querySelector('.ui-subs-bar [aria-current=true]').dataset.sub);
  const panels = () => page.evaluate(() => [...document.querySelectorAll('.ui-subs-panel')].map((p) => Math.round(p.getBoundingClientRect().left)));
  await page.evaluate(() => drag(300, 150, 500, { up: false }));
  const sides = await panels();
  assert.equal(sides.length, 2);
  assert.equal(sides[1] - sides[0], 393);
  assert.ok(sides[0] < -110 && sides[0] > -150, `panel at ${sides[0]}`);
  await page.evaluate(async () => { for (let x = 160; x < 300; x += 20) { touch('touchmove', x, 500); await new Promise((r) => setTimeout(r, 16)); } touch('touchend', 300, 500); });
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'Warm');
  assert.deepEqual(await panels(), [0]);
  await page.evaluate(() => drag(300, 80, 500));
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'Cold');
  // A row that can still scroll that way keeps the drag; at its end it does not.
  const strip = (left) => page.evaluate((left) => { const s = document.querySelector('.strip'); s.scrollLeft = left; const r = s.getBoundingClientRect(); return r.top + 30; }, left);
  let y = await strip(0);
  await page.evaluate((y) => drag(300, 80, y), y);
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'Cold');
  y = await strip(9999);
  await page.evaluate((y) => drag(300, 80, y), y);
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'Pale');
  // Nothing after the last one; a tap may skip one.
  await page.evaluate(() => drag(300, 80, 500));
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'Pale');
  assert.deepEqual(await panels(), [0]);
  await page.evaluate(() => document.querySelector('[data-sub=Warm]').click());
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'Warm');
  assert.deepEqual(await panels(), [0]);
  await page.evaluate(() => { document.querySelector('[data-tab=trees]').click(); });

  // The search bar rises before the keyboard is there and then sits on top of it.
  const bar = () => page.evaluate(() => Math.round(innerHeight - document.querySelector('.ui-search').getBoundingClientRect().bottom));
  const listTop = () => page.evaluate(() => document.querySelector('.scroll').getBoundingClientRect().height);
  const [low, room] = [await bar(), await listTop()];
  await page.locator('.ui-search input').click();
  assert.ok(await bar() > 300);
  await page.evaluate(() => keyboard(336));
  assert.equal(await bar(), 336);
  assert.equal(await listTop(), room);
  const tabs = () => page.evaluate(() => getComputedStyle(document.querySelector('.ui-tabs')).visibility);
  assert.equal(await tabs(), 'hidden');
  await page.keyboard.type('oa');
  await page.waitForTimeout(250);
  assert.equal(await page.locator('.row').count(), 1);
  // A drag elsewhere only closes the keyboard; a tap also does what it does.
  const focused = () => page.evaluate(() => document.activeElement.matches('input'));
  await page.evaluate(() => { touch('touchstart', 200, 300); touch('touchmove', 200, 280); touch('touchend', 200, 280); });
  assert.equal(await focused(), false);
  assert.equal(await bar(), low);
  assert.equal(await tabs(), 'visible');
  await page.locator('.ui-search input').click();
  await page.evaluate(() => { touch('touchstart', 200, 30); touch('touchend', 200, 30); document.querySelector('.row').click(); });
  await page.evaluate(() => keyboard(0));
  await page.waitForTimeout(800);
  assert.equal(await title(), 'Oak');
  assert.equal(await focused(), false);

  assert.deepEqual(errors, []);
  await page.setViewportSize({ width: 852, height: 393 });
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).display), 'flex');
  assert.deepEqual(errors, []);
  if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
  await browser.close();
  console.log('ok');
})().catch((e) => { console.error(e); process.exit(1); });
