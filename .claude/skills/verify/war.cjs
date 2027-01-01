// Cała wojna z losowanymi wynikami, aż do apelu z medalami i ostatniego obrazu.
// Użycie: node .claude/skills/verify/war.cjs <katalog-na-zrzuty> http://localhost:5199/ [rozkazy|apel]
// `rozkazy` klika przez dwie pierwsze rundy, `apel` przelatuje całą wojnę bez rozkazów. Każde trwa około minuty i można puścić oba naraz.
const { chromium } = require('playwright');
(async () => {
  const [out, url, part = ''] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  // Bez karty graficznej od razu na najniższej jakości, bo gra i tak by do niej zeszła.
  if (!process.env.PRETTY) await page.addInitScript(() => localStorage.setItem('gra-jakosc:1', '5'));
  // PLAYERS=16 rozgrywa wojnę w tyle osób, a bez tego jest ich osiem.
  if (process.env.PLAYERS) await page.addInitScript((players) => localStorage.setItem('mapa-prowincji:2', JSON.stringify({ general: 1, players, level: 1 })), Number(process.env.PLAYERS));
  const errors = [];
  process.on('exit', (code) => code && console.log('błędy', JSON.stringify(errors)));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (name) => page.screenshot({ path: `${out}/wojna-${name}.png` });
  await page.goto(url);
  await page.click('[data-act=war]');
  if (part === 'apel') await page.setViewportSize({ width: 480, height: 300 });
  await page.click('[data-act=start]');
  // Rozkazy klika się po kolei w to, co świeci: budowa, pobór i atak, tak jak zrobiłby to człowiek.
  const orders = async (round) => {
    for (const act of ['build', 'recruit', 'march']) {
      const box = await page.locator('#board').boundingBox();
      for (let i = 0; i < 90 && !(await page.locator(act === 'march' ? '.odds' : `.tool[data-act=${act}]:not(:disabled)`).count()); i++) {
        await page.mouse.click(box.x + 180 + ((i * 137) % 920), box.y + 110 + ((i * 71) % 360));
      }
      if (act === 'march' ? !(await page.locator('.odds').count()) : !(await page.locator(`.tool[data-act=${act}]:not(:disabled)`).count())) continue;
      if (act !== 'march') await page.locator(`.tool[data-act=${act}]:not(:disabled)`).first().click();
      if (round === 1) await shot(`0${act}`);
      if (act !== 'build') await page.click('[data-act=confirm]');
    }
    if (round < 3) await shot(`0rozkazy${round}`);
    console.log('rozkazy', (await page.locator('.plan li:not(.empty) span').allTextContents()).join(' | '));
  };
  const show = async (round) => {
    for (let i = 0; i < (round === 1 ? 4 : 1); i++) {
      await page.waitForTimeout(1100);
      await shot(`0pokaz${round}-${i}`);
    }
  };
  let fast = false;
  for (let round = 1; round <= (part === 'rozkazy' ? 2 : 8); round++) {
    await page.click('[data-act=draw]', { timeout: 60000 });
    await page.waitForSelector('.plan');
    // Rozkazy tylko na początku, bo szukanie prowincji na oślep trwa.
    if (round < 3 && part !== 'apel') await orders(round);
    await page.click('[data-act=ready]');
    if (round < 3 && part !== 'apel') await show(round);
    // Bez karty graficznej duże okno rysuje się wolno, więc środek wojny leci w małym.
    if (round === 3) await page.setViewportSize({ width: 480, height: 300 });
    if (!fast) await page.click('[data-act=faster]');
    fast = true;
    console.log('runda', round);
  }
  if (part === 'rozkazy') {
    console.log('błędy', JSON.stringify(errors));
    return browser.close();
  }
  await page.waitForSelector('.apel', { timeout: 60000 });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(700);
  await shot('1apel');
  // Napisy na pasku mówią, w którym miejscu jest apel.
  const band = (words) => page.waitForFunction((words) => document.querySelector('.apel .award')?.textContent.includes(words), words, { timeout: 60000 });
  await band('Na pocieszenie');
  await page.waitForTimeout(500);
  await shot('2pocieszenie');
  await band('Złoty medal');
  await page.waitForTimeout(500);
  await shot('3zloty');
  await band('Potęga:');
  await shot('4zlota-plyta');
  await page.waitForSelector('.apel.done', { timeout: 60000 });
  await page.waitForTimeout(900);
  await shot('5wynik');
  await page.locator('.stand').first().hover({ position: { x: 60, y: 200 } });
  await page.waitForTimeout(300);
  await shot('6kartka');
  await page.click('[data-act=evening]');
  await page.waitForTimeout(1900);
  await shot('7podsumowanie');
  await page.click('[data-act=start]');
  await page.waitForSelector('[data-act=draw]', { timeout: 30000 });
  await page.waitForTimeout(500);
  console.log('nowa wojna:', await page.textContent('.round'), 'apel zniknął:', !(await page.locator('.apel').count()));
  console.log('błędy', JSON.stringify(errors));
  await browser.close();
})().catch((e) => {
  console.log('PADŁO', e.message);
  process.exit(1);
});
