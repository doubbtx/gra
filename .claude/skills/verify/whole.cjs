// Cała gra: menu, losowanie, minigra do końca albo poddanie się, powrót na mapę i następna runda.
// Użycie: node whole.cjs <katalog-na-zrzuty> <adres> <nazwa minigry> [quit]
const { chromium } = require('playwright');
(async () => {
  const [out, url, want, how] = process.argv.slice(2), id = want.split(' ')[0].toLowerCase() + (how || ''), t0 = Date.now();
  const log = (...x) => console.log(Math.round((Date.now() - t0) / 1000) + 's', ...x);
  // Ziarno wojny, w której szukana minigra wypada od razu. Liczą je te same zasady, których używa gra.
  const { createCampaign } = await import('../../../src/campaign/sim/campaign.ts'), { MINIGAMES } = await import('../../../src/campaign/data/minigames.ts');
  const index = MINIGAMES.findIndex((m) => m.name.includes(want)); if (index < 0) throw new Error(`nie ma minigry „${want}”`);
  let seed = 1 + Math.floor(Math.random() * 1e6); while (createCampaign(6, seed).minigame !== index) seed++;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1100, height: 680 } }); const errors = [];
  p.on('pageerror', (e) => errors.push(e.stack.slice(0, 400))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (n) => p.screenshot({ path: `${out}/${id}-${n}.png` });
  await p.goto(url); await p.waitForSelector('[data-act=war]'); await p.waitForTimeout(800); await shot('1menu'); await p.click('[data-act=other][value="1"]'); await p.click('[data-act=war]'); await p.waitForTimeout(700); await shot('1wojna');
  // Wojna losuje się przy każdej zmianie liczby graczy.
  await p.evaluate((value) => { window.luck = Math.random; Math.random = () => value; }, (seed + 0.5) / 2 ** 31);
  await p.click('[data-act=players][value="6"]'); await p.click('[data-act=start]'); await p.waitForTimeout(500); await p.evaluate(() => { Math.random = window.luck; }); await shot('2reel');
  await p.waitForSelector('[data-act=draw]'); const name = await p.textContent('.draw h1'); log('wylosowano', name); if (!name.includes(want)) throw new Error(`miała wypaść minigra „${want}”`);
  await shot('3zasady'); await p.click('[data-act=play]'); await p.waitForTimeout(200); await shot('4przejscie');
  await p.waitForFunction(() => !document.querySelector('.shot') && !document.querySelector('.draw'), null, { timeout: 40000 }); await p.waitForTimeout(500); await shot('5start');
  log('gra', await p.evaluate(() => ({ canvases: [...document.querySelectorAll('canvas')].map((c) => c.id), chips: document.querySelectorAll('.chips li').length, styles: document.querySelectorAll('body style').length })));
  await p.keyboard.down('KeyW'); await p.waitForTimeout(3500); await p.keyboard.up('KeyW'); await shot('6gra');
  if (how === 'quit') { await p.keyboard.press('Escape'); await p.waitForTimeout(700); await shot('7pauza'); await p.click('[data-act=leave]'); }
  else { await p.setViewportSize({ width: 300, height: 200 }); await p.waitForSelector('[data-act=podium]:not([disabled])', { timeout: 420000 }); await p.setViewportSize({ width: 1100, height: 680 }); await p.waitForTimeout(1200); await shot('7wyniki');
    log('wyniki', await p.evaluate(() => [...document.querySelectorAll('tr.me td')].map((c) => c.textContent.trim()).join('|')));
    await p.click('[data-act=podium]'); await p.waitForTimeout(3000); await shot('7podium'); await p.click('[data-act=leave]'); }
  await p.waitForSelector('[data-act=ready]', { timeout: 20000 }); await p.waitForTimeout(900); await shot('8rozkazy');
  log('mapa', await p.textContent('.round'), '| zdjęcia:', await p.locator('.album li :is(canvas, img)').count(), '| ranking:', await p.locator('.rank li').count());
  await p.click('[data-act=ready]'); await p.click('[data-act=faster]', { timeout: 3000 }).catch(() => {}); await p.waitForSelector('[data-act=draw]', { timeout: 60000 }); log('następna', await p.textContent('.draw h1'), await p.textContent('.round'));
  log('błędy', JSON.stringify(errors)); await b.close();
})().catch((e) => { console.log('PADŁO', e.message.slice(0, 600)); process.exit(1); });
