// For testing an app in Playwright's WebKit as an iPhone: made-up touches, and a stand-in for the
// keyboard, since Linux shows none. `const { browser, page } = await start(url)`, then for instance
// `await page.drag(5, 300, 400)` or `await page.evaluate(() => keyboard(336))`.
const { webkit, devices } = require('playwright');

exports.start = async (url, { context = {} } = {}) => {
  const browser = await webkit.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 15'], viewport: { width: 393, height: 852 }, ...context });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  await page.addInitScript(() => {
    const port = window.visualViewport;
    let height = 0;
    Object.defineProperty(port, 'height', { get: () => innerHeight - height });
    window.keyboard = (h) => { height = h; port.dispatchEvent(new Event('resize')); };
    window.touch = (type, x, y) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const point = { clientX: x, clientY: y };
      Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [point] });
      Object.defineProperty(e, 'changedTouches', { value: [point] });
      if (type === 'touchstart') window.finger = document.elementFromPoint(x, y);
      window.finger.dispatchEvent(e);
    };
    window.drag = async (from, to, y, { step = 16, hold = 0, up = true } = {}) => {
      touch('touchstart', from, y);
      for (let i = 1; i <= 12; i++) {
        touch('touchmove', from + ((to - from) * i) / 12, y);
        await new Promise((r) => setTimeout(r, step));
      }
      await new Promise((r) => setTimeout(r, hold));
      if (up) touch('touchend', to, y);
    };
  });
  await page.goto(url);
  await page.waitForTimeout(700);
  page.drag = (...a) => page.evaluate((a) => drag(...a), a);
  // The end of an animation can come late here.
  page.wait = (ms = 800) => page.waitForTimeout(ms);
  page.snap = (path) => page.screenshot({ path, type: 'jpeg', quality: 60, scale: 'css' });
  return { browser, page };
};
