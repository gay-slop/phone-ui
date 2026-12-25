// Puts screenshots side by side: node sheet.js OUT.jpg A.jpg B.jpg ...
const { webkit } = require('playwright');
const fs = require('node:fs');

(async () => {
  const [out, ...files] = process.argv.slice(2);
  const browser = await webkit.launch();
  const page = await browser.newPage({ viewport: { width: files.length * 270, height: 568 } });
  const image = (f) => `<img height=568 src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}">`;
  await page.setContent(`<body style="margin:0;background:#555;display:flex;gap:8px">${files.map(image).join('')}`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: out, type: 'jpeg', quality: 60 });
  await browser.close();
})();
