const { chromium } = require('playwright');
(async () => {
  const S = process.argv[2] || '.', url = process.argv[3] || 'http://localhost:5199/one-bullet/';
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: S + '/s1-menu.png' });
  await p.click('button[data-act=general][value="5"]');
  await p.click('button[data-act=play]');
  await p.waitForTimeout(1200);
  await p.screenshot({ path: S + '/s2-count.png' });
  await p.waitForTimeout(2300);
  // Biega, rozgląda się i strzela. W trybie przechwyconej myszy liczy się sam ruch, nie położenie.
  const locked = await p.evaluate(() => document.pointerLockElement !== null);
  const keys = ['KeyW', 'KeyD', 'KeyW', 'KeyA'];
  let x = 520;
  for (let i = 0; i < 12; i++) {
    const k = keys[i % 4];
    await p.keyboard.down(k);
    x += i % 3 ? 260 : -340;
    await p.mouse.move(x, 320 + (i % 2) * 30, { steps: 6 });
    await p.mouse.down(); await p.mouse.up();
    if (i % 4 === 3) await p.keyboard.press('Space');
    await p.waitForTimeout(550);
    if (i % 4 === 0) await p.screenshot({ path: S + `/s3-play${i}.png` });
    await p.keyboard.up(k);
  }
  await p.screenshot({ path: S + '/s4-play.png' });
  const clock1 = await p.textContent('.clock');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(900);
  const c2 = await p.textContent('.clock');
  await p.waitForTimeout(1200);
  const c3 = await p.textContent('.clock');
  await p.screenshot({ path: S + '/s5-pause.png' });
  await p.click('button[data-act=resume]');
  // Bez karty graficznej duże okno spowalnia grę kilka razy, więc na końcówkę meczu czekamy w małym.
  await p.setViewportSize({ width: 320, height: 200 });
  await p.waitForSelector('.panel.is-results table', { state: 'attached', timeout: 420000 });
  await p.setViewportSize({ width: 960, height: 600 });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: S + '/s6-results.png' });
  await p.click('[data-act=podium]');
  await p.waitForTimeout(3000);
  await p.screenshot({ path: S + '/s6-podium.png' });
  await p.click('button[data-act=play]');
  await p.waitForTimeout(700);
  const again = await p.textContent('.clock');
  await p.reload(); await p.waitForTimeout(400);
  const kept = await p.getAttribute('button[data-act=general][value="5"]', 'aria-pressed');
  console.log(JSON.stringify({ locked, clock1, pausedA: c2, pausedB: c3, again, kept, errors }));
  await b.close();
})();
