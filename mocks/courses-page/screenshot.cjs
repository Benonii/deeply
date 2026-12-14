const { chromium } = require('playwright');

const base = 'http://127.0.0.1:4173/mocks/courses-page/index.html';
const outputFolder = process.argv[2] ?? `${__dirname}/screenshots`;
const shots = [
  ['list-1440', 1440, 900, ''],
  ['list-768', 768, 1024, ''],
  ['list-390', 390, 844, ''],
  ['list-dark-1440', 1440, 900, '?scheme=dark'],
  ['boxes-1440', 1440, 900, '?frame=boxes'],
  ['boxes-768', 768, 1024, '?frame=boxes'],
  ['boxes-390', 390, 844, '?frame=boxes'],
  ['boxes-dark-1440', 1440, 900, '?frame=boxes&scheme=dark'],
  ['filter-started-1440', 1440, 900, '?filter=started'],
  ['search-1440', 1440, 900, '?search=index'],
  ['search-390', 390, 844, '?search=index'],
  ['nomatch-390', 390, 844, '?search=kubernetes'],
  ['empty-1440', 1440, 900, '?state=empty'],
  ['loading-1440', 1440, 900, '?state=loading']
];

(async () => {
  const browser = await chromium.launch();
  for (const [name, width, height, query] of shots) {
    const isPhone = width < 500;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: isPhone, isMobile: isPhone });
    page.on('pageerror', (error) => console.log(name, 'ERROR', error.message));
    await page.goto(`${base}${query}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${outputFolder}/${name}.png` });
    await page.close();
  }
  await browser.close();
})();
