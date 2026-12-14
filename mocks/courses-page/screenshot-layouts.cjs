const { chromium } = require('playwright');
const base = 'http://127.0.0.1:4173/mocks/courses-page/index.html';
const out = process.argv[2] ?? `${__dirname}/screenshots`;
const shots = [];
for (const layout of ['groups', 'cards']) for (const [width, height] of [[1440, 900], [768, 1024], [390, 844]]) shots.push([`${layout}-${width}`, width, height, `?layout=${layout}`]);
shots.push(['empty-1440', 1440, 900, '?state=empty'], ['empty-390', 390, 844, '?state=empty'], ['groups-dark-1440', 1440, 900, '?layout=groups&scheme=dark']);
(async () => {
  const browser = await chromium.launch();
  for (const [name, width, height, query] of shots) {
    const isPhone = width < 500;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: isPhone, isMobile: isPhone });
    page.on('pageerror', (error) => console.log(name, 'ERROR', error.message));
    await page.goto(base + query, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${out}/${name}.png` });
    await page.close();
  }
  await browser.close();
})();
