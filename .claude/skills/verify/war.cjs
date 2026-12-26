// Cała wojna z losowanymi wynikami, aż do apelu z medalami i tabeli.
// Użycie: node .claude/skills/verify/war.cjs <katalog-na-zrzuty> http://localhost:5199/
const { chromium } = require('playwright');
(async () => {
  const [out, url] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (name) => page.screenshot({ path: `${out}/wojna-${name}.png` });
  await page.goto(url);
  await page.click('[data-act=start]');
  let fast = false;
  for (let round = 1; round <= 8; round++) {
    await page.click('[data-act=draw]', { timeout: 60000 });
    await page.click('[data-act=ready]');
    if (!fast) await page.click('[data-act=faster]');
    fast = true;
    console.log('runda', round);
  }
  await page.waitForSelector('.apel', { timeout: 60000 });
  await page.waitForTimeout(700);
  await shot('1apel');
  await page.waitForSelector('.apel .chest .medal');
  await shot('2pocieszenie');
  await page.waitForSelector('.apel .stack .gold', { timeout: 30000 });
  await shot('3zloty');
  await page.waitForSelector('.apel .won', { timeout: 30000 });
  await shot('4zwyciezca');
  await page.waitForSelector('table.end');
  await page.waitForTimeout(900);
  await shot('5tabela');
  await page.click('[data-act=start]');
  await page.waitForSelector('[data-act=draw]', { timeout: 30000 });
  console.log('nowa wojna:', await page.textContent('.round'), 'apel zniknął:', !(await page.locator('.apel').count()));
  console.log('błędy', JSON.stringify(errors));
  await browser.close();
})().catch((e) => {
  console.log('PADŁO', e.message);
  process.exit(1);
});
