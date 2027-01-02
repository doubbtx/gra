// Dziwna runda i zakład: dwie rundy z wylosowanym wynikiem, w trzeciej zakład i granie z utrudnieniem, a potem wynik zakładu na mapie.
// Które utrudnienie wypadnie, zależy od losu. Samą minigrę z wybranym otwiera adres z ?twist=dark.
// Użycie: node strange.cjs <katalog-na-zrzuty> <adres>
const { chromium } = require('playwright');
(async () => {
  const [out, url] = process.argv.slice(2), t0 = Date.now(), log = (...x) => console.log(Math.round((Date.now() - t0) / 1000) + 's', ...x);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1100, height: 680 } }); const errors = [];
  p.on('pageerror', (e) => errors.push(e.stack.slice(0, 400))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (n) => p.screenshot({ path: `${out}/${n}.png` });
  await p.goto(url); await p.waitForSelector('[data-act=war]'); await p.click('[data-act=war]');
  await p.click('[data-act=players][value="6"]'); await p.click('[data-act=start]');
  for (let round = 1; round < 3; round++) {
    await p.click('[data-act=draw]', { timeout: 60000 }); await p.click('[data-act=ready]', { timeout: 30000 }); await p.click('[data-act=faster]', { timeout: 3000 }).catch(() => {});
  }
  await p.waitForSelector('.stamp', { timeout: 60000 }); const stamp = await p.textContent('.stamp b'); log('karta', await p.textContent('.draw h1'), '|', stamp);
  await p.click('[data-act=bet]'); await p.click('[data-act=loser] >> nth=1'); await p.waitForTimeout(400); log('zakład', (await p.textContent('.slip')).replace(/\s+/g, ' ')); await shot('1karta');
  await p.click('[data-act=play]'); await p.waitForFunction(() => !document.querySelector('.shot') && !document.querySelector('.draw'), null, { timeout: 40000 }); await p.waitForTimeout(700); await shot('2start');
  await p.keyboard.down('KeyA'); await p.waitForTimeout(3000); await p.keyboard.up('KeyA'); await shot('3gra');
  await p.keyboard.press('Escape'); await p.waitForTimeout(500); await p.click('[data-act=leave]'); await p.waitForSelector('[data-act=ready]', { timeout: 20000 }); await p.waitForTimeout(900); await shot('4mapa');
  log('zostało po utrudnieniu', await p.evaluate(() => document.querySelectorAll('.blackout, .twist').length), '|', await p.evaluate(() => [...document.querySelectorAll('.tip')].map((e) => e.textContent).join(' ')));
  log('błędy', JSON.stringify(errors)); await b.close();
})().catch((e) => { console.log('PADŁO', e.message.slice(0, 600)); process.exit(1); });
