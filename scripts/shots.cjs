// Zrzuty z jednej minigry w wybranych sekundach. Zegar gry idzie tak szybko, jak da radę komputer, a ziarno jest stałe, więc to samo polecenie daje te same obrazki.
// Użycie: node scripts/shots.cjs <adres> <katalog> "<kroki>" [--size 1280x720] [--seed 11] [--density 1]
// Krok to sekunda gry i czynność, a kroki dzieli średnik:
//   node scripts/shots.cjs http://localhost:5173/downhill/ /tmp/zjazd "0 snap start; 6 down KeyD; 7 snap skret; 7 up KeyD; 8 press Space; 8.3 snap skok; 9 move 640 300; 9.1 click; 9.3 snap petarda"
// Czynności: snap <nazwa>, down <klawisz>, up <klawisz>, press <klawisz>, move <x> <y>, click, right, log <wyrażenie w stronie>, set <kod w stronie>.
// Na serwerze `npm run dev` strona ma window.game, czyli partię: `set game.state.players[game.me].x = 4000` ustawia scenę, którą trudno wygrać ręcznie.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [url, out, steps, ...rest] = process.argv.slice(2);
  const option = (name, other) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : other);
  const [width, height] = option('--size', '1280x720').split('x').map(Number);
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(option('--density', 1)) });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack.slice(0, 400)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  await page.addInitScript((seed) => {
    localStorage.setItem('gra-dzwiek:1', 'off');
    Element.prototype.requestPointerLock = () => {};
    let s = seed;
    Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let now = 0;
    const queue = [];
    window.requestAnimationFrame = (f) => queue.push(f);
    performance.now = () => now;
    // Między zrzutami nic się nie rysuje, bo bez karty graficznej to rysowanie trwa najdłużej.
    const gl = WebGL2RenderingContext.prototype;
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) {
      const real = gl[name];
      gl[name] = function (...args) { if (!window.dry || !this.canvas.isConnected) return real.apply(this, args); };
    }
    window.tickTo = (end) => { while (now < end - 0.01) { now += 1000 / 60; for (const f of queue.splice(0)) f(now); } };
  }, Number(option('--seed', 11)));
  await page.route('**/src/game/minigame.ts*', async (route) => {
    const answer = await route.fetch();
    route.fulfill({ response: answer, body: (await answer.text()).replace('return round;', 'return (window.game = round);') });
  });
  await page.goto(url);
  await page.waitForSelector('[data-act=play]', { timeout: 60000 });
  await page.click('[data-act=play]');
  const zero = await page.evaluate(() => performance.now());
  const run = (seconds) => page.evaluate((end) => { window.dry = true; window.tickTo(end - 70); window.dry = false; window.tickTo(end); }, zero + seconds * 1000);
  const button = (n) => page.evaluate((n) => { for (const c of document.querySelectorAll('canvas')) c.dispatchEvent(new PointerEvent('pointerdown', { button: n, bubbles: true, clientX: window.at?.[0] ?? 0, clientY: window.at?.[1] ?? 0 })); }, n);
  for (const step of steps.split(/;(?=\s*[\d.]+ )/).map((s) => s.trim()).filter(Boolean)) {
    const [at, what, ...args] = step.split(' ');
    await run(Number(at));
    if (what === 'snap') await page.screenshot({ path: `${out}/${args[0]}.png`, animations: 'disabled' });
    else if (what === 'down') await page.keyboard.down(args[0]);
    else if (what === 'up') await page.keyboard.up(args[0]);
    else if (what === 'press') await page.keyboard.press(args[0]);
    else if (what === 'move') { await page.evaluate((to) => { window.at = to; }, args.map(Number)); await page.mouse.move(Number(args[0]), Number(args[1])); }
    else if (what === 'click') await button(0);
    else if (what === 'right') await button(2);
    else if (what === 'log') console.log(at, await page.evaluate(args.join(' ')));
    else if (what === 'set') await page.evaluate(`{ ${args.join(' ')} }`);
    else throw new Error(`Nieznana czynność: ${what}`);
  }
  console.log('błędy', JSON.stringify(errors));
  await browser.close();
})().catch((e) => { console.log('PADŁO', e.message.slice(0, 600)); process.exit(1); });
