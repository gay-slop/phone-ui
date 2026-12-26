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
  await page.goto(`${process.argv[2]}?edge`);
  const title = () => page.evaluate(() => [...document.querySelectorAll('.page')].at(-1).querySelector('h1:not(.ui-large-title)')?.textContent || '');
  const count = () => page.locator('.page').count();
  const open = async (name) => { await page.getByRole('button', { name, exact: true }).last().click(); await page.waitForTimeout(800); };

  await open('Rotation');
  assert.equal(await title(), 'Rotation');
  assert.equal(await count(), 1);

  // Held halfway: the page is under the finger and the previous one follows more slowly.
  await page.evaluate(() => drag(5, 205, 400, { up: false }));
  const held = await page.evaluate(() => [...document.querySelectorAll('.page')].map((p) => Math.round(p.getBoundingClientRect().left)));
  assert.equal(held.length, 2);
  assert.ok(held[1] > 170 && held[1] < 200, `over at ${held[1]}`);
  // The shadow fades with the distance.
  const shade = await page.evaluate(() => Number(document.querySelector('.ui-shade').style.opacity));
  assert.ok(shade > 0.4 && shade < 0.6, `shadow ${shade}`);
  assert.ok(held[0] < -50 && held[0] > -75, `under at ${held[0]}`);
  // Taken back: it stays.
  await page.evaluate(async () => {
    for (let x = 200; x >= 20; x -= 20) { touch('touchmove', x, 400); await new Promise((r) => setTimeout(r, 16)); }
    touch('touchend', 20, 400);
  });
  await page.waitForTimeout(800);
  assert.equal(await title(), 'Rotation');
  assert.equal(await page.evaluate(() => document.querySelector('.page').getAttribute('style') || ''), '');
  assert.equal(await page.locator('.ui-shade').count(), 0);

  // A short slow drag springs back, a flick goes back, and so does the button.
  await page.evaluate(() => drag(5, 100, 400, { hold: 150 }));
  await page.waitForTimeout(800);
  assert.equal(await title(), 'Rotation');
  await page.evaluate(() => drag(5, 120, 400, { step: 5 }));
  await page.waitForTimeout(800);
  assert.equal(await title(), '');
  await open('Back swipe');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.waitForTimeout(800);
  assert.equal(await title(), '');

  // Not from the middle, and not on a tab itself.
  await open('Back swipe');
  await page.evaluate(() => drag(100, 380, 400));
  await page.waitForTimeout(800);
  assert.equal(await title(), 'Back swipe');

  // As the demo does by itself, from anywhere: but not upwards, to the left or on something that is dragged itself.
  await page.goto(process.argv[2]);
  await open('Back swipe');
  await page.evaluate(async () => { touch('touchstart', 200, 500); for (let i = 1; i < 12; i++) { touch('touchmove', 200 + i * 6, 500 - i * 14); await new Promise((r) => setTimeout(r, 16)); } touch('touchend', 270, 340); });
  await page.waitForTimeout(800);
  await page.evaluate(() => drag(380, 100, 400));
  await page.waitForTimeout(800);
  await page.evaluate(() => document.querySelector('.scroll').setAttribute('data-no-back', ''));
  await page.evaluate(() => drag(100, 380, 400));
  await page.waitForTimeout(800);
  assert.equal(await title(), 'Back swipe');
  await page.evaluate(() => document.querySelector('.scroll').removeAttribute('data-no-back'));
  await page.evaluate(() => drag(100, 380, 400));
  await page.waitForTimeout(800);
  assert.equal(await title(), '');
  await page.goto(`${process.argv[2]}?edge`);
  await open('Back swipe');

  // Each tab keeps its place, also when a tab is tapped in the middle of a swipe.
  await page.evaluate(() => drag(5, 205, 400, { up: false }));
  await page.evaluate(() => document.querySelector('[data-tab=history]').click());
  await page.evaluate(() => touch('touchend', 205, 400));
  assert.equal(await count(), 1);
  await open('Open level 1');
  await page.evaluate(() => drag(5, 350, 400));
  await page.waitForTimeout(800);
  assert.equal(await title(), '');
  await page.evaluate(() => drag(5, 350, 400));
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => document.querySelector('[aria-current=true]').dataset.tab), 'history');
  await page.evaluate(() => document.querySelector('[data-tab=parts]').click());
  assert.equal(await title(), 'Back swipe');
  await page.evaluate(() => document.querySelector('[data-tab=parts]').click());
  assert.equal(await title(), '');

  // Tabs inside a tab: both panels follow the finger.
  await page.evaluate(() => document.querySelector('[data-tab=subs]').click());
  const sub = () => page.evaluate(() => document.querySelector('.ui-subs-bar [aria-current=true]').dataset.sub);
  const panels = () => page.evaluate(() => [...document.querySelectorAll('.ui-subs-panel')].map((p) => Math.round(p.getBoundingClientRect().left)));
  await page.evaluate(() => drag(300, 150, 500, { up: false }));
  const sides = await panels();
  assert.equal(sides.length, 2);
  assert.equal(sides[1] - sides[0], 393);
  assert.ok(sides[0] < -110 && sides[0] > -150, `panel at ${sides[0]}`);
  await page.evaluate(async () => { for (let x = 160; x < 300; x += 20) { touch('touchmove', x, 500); await new Promise((r) => setTimeout(r, 16)); } touch('touchend', 300, 500); });
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'Rows');
  assert.deepEqual(await panels(), [0]);
  await page.evaluate(() => drag(300, 80, 500));
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'Strip');
  // A row that can still scroll that way keeps the drag; at its end it does not.
  const strip = (left) => page.evaluate((left) => { const s = document.querySelector('.strip'); s.scrollLeft = left; const r = s.getBoundingClientRect(); return r.top + 30; }, left);
  let y = await strip(0);
  await page.evaluate((y) => drag(300, 80, y), y);
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'Strip');
  y = await strip(9999);
  await page.evaluate((y) => drag(300, 80, y), y);
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'End');
  // Nothing after the last one; a tap may skip one.
  await page.evaluate(() => drag(300, 80, 500));
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'End');
  assert.deepEqual(await panels(), [0]);
  await page.evaluate(() => document.querySelector('[data-sub=Rows]').click());
  await page.waitForTimeout(800);
  assert.equal(await sub(), 'Rows');
  assert.deepEqual(await panels(), [0]);
  await page.evaluate(() => { document.querySelector('[data-tab=parts]').click(); });

  // A row swiped to the left: a bit uncovers a button, all the way deletes, and the message undoes it.
  await page.evaluate(() => document.querySelector('[data-tab=subs]').click());
  await page.waitForTimeout(300);
  const rows = () => page.evaluate(() => [...document.querySelectorAll('.ui-swipe')].map((r) => `${r.textContent}${Math.round(r.getBoundingClientRect().left - 12) || ''}`).join(' '));
  const rowY = (n) => page.evaluate((n) => { const r = document.querySelectorAll('.ui-swipe')[n].getBoundingClientRect(); return r.top + r.height / 2; }, n);
  const all = await rows();
  y = await rowY(1);
  await page.evaluate((y) => drag(300, 240, y), y);
  await page.waitForTimeout(900);
  assert.equal(await rows(), all.replace('Second', 'Second-84'));
  assert.equal(await sub(), 'Rows');
  // The list never gets wider, so it cannot scroll sideways.
  assert.equal(await page.evaluate(() => { const s = document.querySelector('.scroll'); return s.scrollWidth - s.clientWidth; }), 0);
  // A touch elsewhere, or a swipe back, puts the button away.
  await page.evaluate((y) => { touch('touchstart', 200, y); touch('touchend', 200, y); }, await rowY(3));
  await page.waitForTimeout(900);
  assert.equal(await rows(), all);
  await page.evaluate((y) => drag(300, 240, y), y);
  await page.waitForTimeout(900);
  await page.evaluate((y) => drag(150, 230, y), y);
  await page.waitForTimeout(900);
  assert.equal(await rows(), all);
  await page.evaluate((y) => drag(300, 240, y), y);
  await page.waitForTimeout(900);
  await page.locator('.ui-delete').click();
  await page.waitForTimeout(1300);
  assert.equal(await rows(), all.replace('Second ', ''));
  assert.equal(await page.locator('.ui-toast span').textContent(), 'Second deleted');
  await page.locator('.ui-toast button').click();
  await page.waitForTimeout(900);
  assert.equal(await rows(), all);
  assert.equal(await page.locator('.ui-toast').count(), 0);
  // With the button open, a swipe that starts on it goes on; back to where it was, it stays open.
  await page.evaluate((y) => drag(300, 240, y), y);
  await page.waitForTimeout(900);
  await page.evaluate((y) => drag(345, 300, y), y);
  await page.waitForTimeout(900);
  assert.equal(await page.locator('.ui-delete').count(), 1);
  await page.evaluate((y) => drag(345, 60, y), y);
  await page.waitForTimeout(1300);
  assert.equal(await rows(), all.replace('Second ', ''));
  await page.locator('.ui-toast button').click();
  await page.waitForTimeout(400);
  assert.equal(await rows(), all);
  // Scrolling, also on the row itself, puts it away.
  await page.evaluate((y) => drag(300, 240, y), y);
  await page.waitForTimeout(900);
  assert.equal(await page.locator('.ui-delete').count(), 1);
  await page.evaluate((y) => { touch('touchstart', 150, y); touch('touchmove', 150, y - 12); touch('touchmove', 150, y - 40); touch('touchend', 150, y - 40); }, y);
  await page.waitForTimeout(900);
  assert.equal(await rows(), all);
  await page.evaluate((y) => drag(340, 40, y), y);
  await page.waitForTimeout(1300);
  assert.equal(await rows(), all.replace('Second ', ''));
  // Up and down it scrolls, and a second message replaces the first.
  await page.evaluate((y) => drag(340, 40, y), await rowY(0));
  await page.waitForTimeout(1300);
  assert.equal(await page.locator('.ui-toast').count(), 1);
  assert.equal(await page.locator('.ui-toast span').textContent(), 'First deleted');
  await page.evaluate(() => { const r = document.querySelector('.ui-toast').getBoundingClientRect(); touch('touchstart', 60, r.top + 10); touch('touchmove', 60, r.top + 50); touch('touchend', 60, r.top + 50); });
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.ui-toast').count(), 0);
  await page.evaluate(() => { document.querySelector('[data-tab=parts]').click(); });

  // The list goes on behind the search bar, and its last row can be scrolled clear of it.
  await page.evaluate(() => { document.querySelector('[data-tab=rows]').click(); });
  const ends = await page.evaluate(() => {
    const s = document.querySelector('.scroll');
    const field = document.querySelector('.ui-search').getBoundingClientRect();
    s.scrollTop = s.scrollHeight;
    const last = [...document.querySelectorAll('.row')].at(-1).getBoundingClientRect();
    s.scrollTop = 0;
    return { behind: s.getBoundingClientRect().bottom - field.top, clear: field.top - last.bottom };
  });
  assert.equal(Math.round(ends.behind), 60);
  assert.ok(ends.clear >= 28, `last row ${ends.clear} above the field`);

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
  await page.keyboard.type('row 12');
  await page.waitForTimeout(250);
  assert.equal(await page.locator('.row:not([hidden])').count(), 1);
  // A drag elsewhere only closes the keyboard; a tap also does what it does.
  const focused = () => page.evaluate(() => document.activeElement.matches('input'));
  await page.evaluate(() => { touch('touchstart', 200, 300); touch('touchmove', 200, 280); touch('touchend', 200, 280); });
  assert.equal(await focused(), false);
  assert.equal(await bar(), low);
  assert.equal(await tabs(), 'visible');
  await page.locator('.ui-search input').click();
  await page.evaluate(() => { touch('touchstart', 200, 30); touch('touchend', 200, 30); document.querySelector('.row:not([hidden]) button').click(); });
  await page.evaluate(() => keyboard(0));
  await page.waitForTimeout(800);
  assert.equal(await page.locator('.row:not([hidden]) button').textContent(), '1');
  assert.equal(await focused(), false);

  // A title shrinks when its page scrolls: on a tab. On a page it is next to the arrow and stays.
  const small = () => page.evaluate(() => { const b = [...document.querySelectorAll('.ui-title')].at(-1); return b.classList.contains('small') && b.querySelector('.ui-title-small').textContent; });
  const scroll = async (y) => { await page.evaluate((y) => { [...document.querySelectorAll('.scroll')].at(-1).scrollTop = y; }, y); await page.waitForTimeout(500); };
  await page.locator('.ui-search input').fill('');
  await page.waitForTimeout(400);
  assert.equal(await small(), false);
  await scroll(200);
  assert.equal(await small(), 'Rows');
  await scroll(0);
  assert.equal(await small(), false);
  await page.evaluate(() => document.querySelector('[data-tab=parts]').click());
  await open('Titles');
  const place = () => page.evaluate(() => {
    const t = [...document.querySelectorAll('.ui-title-text')].at(-1).getBoundingClientRect();
    const b = [...document.querySelectorAll('.back')].at(-1).getBoundingClientRect();
    return [Math.round(t.top), Math.round(t.top + t.height / 2 - b.top - b.height / 2), Math.round(t.right - 48 + b.width - 393)];
  });
  const placed = await place();
  assert.equal(placed[1], 0);
  await scroll(200);
  assert.deepEqual(await place(), placed);
  // A longer one pushes the page down.
  await scroll(0);
  assert.ok(await page.evaluate(async () => {
    const t = [...document.querySelectorAll('.ui-title-text')].at(-1);
    t.textContent = 'A title that is much longer than what fits on one line of the screen';
    await new Promise((r) => setTimeout(r, 200));
    return [...document.querySelectorAll('.scroll')].at(-1).querySelector('p').getBoundingClientRect().top >= t.getBoundingClientRect().bottom && t.offsetHeight === 66;
  }));

  // The open tab, then the status bar: first to the top, then a refresh. Pulling does the same.
  await page.evaluate(() => document.querySelector('[data-tab=rows]').click());
  const top = () => page.evaluate(() => document.querySelector('.scroll').scrollTop);
  const ring = () => page.locator('.ui-pull').count();
  const left = () => page.locator('.row').count();
  const drop = () => page.evaluate(() => { document.querySelector('.scroll .row').remove(); });
  const tapTab = () => page.evaluate(() => document.querySelector('[data-tab=rows]').click());
  const tapBar = () => page.evaluate(() => window.scrollTo(0, 0));
  assert.equal(await page.evaluate(() => window.scrollY), 1);
  for (const tap of [tapTab, tapBar]) {
    await drop();
    await scroll(300);
    await page.waitForTimeout(1000);
    await tap();
    await page.waitForTimeout(1200);
    assert.equal(await top(), 0);
    assert.equal(await ring(), 0);
    assert.equal(await left(), 59);
    await tap();
    await page.waitForTimeout(400);
    assert.equal(await ring(), 1);
    assert.ok(await page.evaluate(() => document.querySelector('.scroll').getBoundingClientRect().top) >= 50);
    await page.waitForTimeout(1400);
    assert.equal(await ring(), 0);
    assert.equal(await left(), 60);
    assert.equal(await page.evaluate(() => window.scrollY), 1);
  }
  const pull = (to) => page.evaluate(async (to) => {
    touch('touchstart', 200, 300);
    for (let y = 300; y <= to; y += 10) { touch('touchmove', 200, y); await new Promise((r) => setTimeout(r, 8)); }
    touch('touchend', 200, to);
  }, to);
  await drop();
  await pull(380);
  await page.waitForTimeout(500);
  assert.equal(await ring(), 0);
  await pull(500);
  await page.waitForTimeout(300);
  assert.equal(await ring(), 1);
  await page.waitForTimeout(1500);
  assert.equal(await left(), 60);
  assert.equal(await page.evaluate(() => document.querySelector('.scroll').style.transform), '');
  // A finger that moved the page by its pixel is not a tap, and a page without a refresh does nothing at its top.
  await page.evaluate(() => { touch('touchstart', 200, 300); touch('touchend', 200, 300); window.scrollTo(0, 0); });
  await page.waitForTimeout(400);
  assert.equal(await ring(), 0);
  await page.evaluate(() => document.querySelector('[data-tab=parts]').click());
  await page.waitForTimeout(700);
  await tapBar();
  await page.waitForTimeout(300);
  assert.equal(await ring(), 0);

  // The button over the pages comes and goes with one of them.
  const float = () => page.evaluate(() => getComputedStyle(document.querySelector('.ui-float')).opacity);
  await open('Back');
  assert.equal(await float(), '0');
  await open('Floating button');
  assert.equal(await float(), '1');
  await page.locator('.ui-float').click();
  assert.equal(await page.locator('.ui-float').getAttribute('data-count'), '1');
  await open('Back');

  // The field sends when the finger lands beside its button, and a draft survives.
  await open('Message field');
  await page.locator('.ui-compose textarea').click();
  await page.keyboard.type('hello');
  assert.equal(await page.evaluate(() => localStorage.getItem('demo.draft')), 'hello');
  const at = await page.locator('.ui-compose button').boundingBox();
  await page.touchscreen.tap(at.x + at.width + 6, at.y + 20);
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.ui-toast span').textContent(), 'Sent: hello');
  assert.equal(await page.locator('.ui-compose textarea').inputValue(), '');
  assert.equal(await page.evaluate(() => localStorage.getItem('demo.draft')), null);

  assert.deepEqual(errors, []);
  await page.setViewportSize({ width: 852, height: 393 });
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).display), 'flex');
  assert.deepEqual(errors, []);
  if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
  await browser.close();
  console.log('ok');
})().catch((e) => { console.error(e); process.exit(1); });
