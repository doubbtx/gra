// Zrzuty z jednej minigry w wybranych sekundach. Zegar gry idzie tak szybko, jak da radę komputer, a ziarno jest stałe, więc to samo polecenie daje te same obrazki.
// Użycie: node scripts/shots.cjs <adres> <katalog> "<kroki>" [--size 1280x720] [--seed 11] [--density 1]
// Krok to sekunda gry i czynność, a kroki dzieli średnik:
//   node scripts/shots.cjs http://localhost:5173/swap/ /tmp/zamiana "0 snap start; 6 down KeyD; 7 snap skret; 7 up KeyD; 8 press Space; 8.3 snap skok; 9 move 640 300; 9.1 click; 9.3 snap petarda"
// Czynności: snap <nazwa>, down <klawisz>, up <klawisz>, press <klawisz>, move <x> <y>, click, right, log <wyrażenie w stronie>, set <kod w stronie>.
// `bot` oddaje człowieka botowi, a `film <nazwa> <sekundy>` zapisuje po 15 klatek na sekundę gry (`scripts/films.sh`). Gdy kamera idzie za myszą,
// `bot lookX,lookY -1` obraca ją tam, gdzie patrzy bot: najpierw dwa pola rozkazu (trzecie to wysokość), a potem, w którą stronę kręci mysz.
// Przy celowniku na ekranie jest `bot x,z = 1500`, gdzie liczba to siła ruchu myszy, a przy celowaniu w miejsce na polu `bot lookX,lookY @ 3`. `beat KeyD 80` wciska klawisz co 80 ticków gry.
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
    else if (what === 'beat') await page.evaluate(([code, every]) => {
      const real = window.game.advance.bind(window.game);
      let n = 0;
      window.game.advance = (input) => {
        if (++n % Number(every) === 0) for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
        return real(input);
      };
    }, args);
    else if (what === 'bot') await page.evaluate(([pair, way, gain]) => {
      const round = window.game;
      const { rules } = round;
      let asked = null;
      round.rules = { ...rules, think: (mind, state, id) => { const order = rules.think(mind, state, id); if (id === round.me) asked = order; return order; } };
      const real = round.advance.bind(round);
      const mouse = { x: innerWidth / 2, y: innerHeight / 2, goal: null, until: 0 };
      round.advance = (input) => {
        const events = real(null);
        if (way === '@' && input && asked) {
          const [x, y] = pair.split(',');
          // Bot patrzy w cel tylko w chwili strzału, więc mysz zostaje tam jeszcze przez sekundę.
          if (asked.act || round.state.tick > mouse.until) Object.assign(mouse, { goal: [asked[x], asked[y]], until: round.state.tick + (asked.act ? 70 : 0) });
          mouse.x = Math.max(0, Math.min(innerWidth, mouse.x + (mouse.goal[0] - input[x]) * gain));
          mouse.y = Math.max(0, Math.min(innerHeight, mouse.y + (mouse.goal[1] - input[y]) * gain));
          window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: mouse.x, clientY: mouse.y }));
          return events;
        }
        if (pair && input && asked) {
          const [x, y, up] = pair.split(',');
          const push = (x, y) => { const e = new PointerEvent('pointermove', { bubbles: true }); Object.defineProperty(e, 'movementX', { value: x }); Object.defineProperty(e, 'movementY', { value: y }); window.dispatchEvent(e); };
          if (way === '=') { push((asked[x] - input[x]) * gain, (input[y] - asked[y]) * gain); return events; }
          const off = Math.atan2(input[x] * asked[y] - input[y] * asked[x], input[x] * asked[x] + input[y] * asked[y]);
          const rise = (order) => order[up] / (Math.hypot(order[x], order[y]) || 1);
          push(Number(way) * Math.max(-40, Math.min(40, off * 45)), up ? Math.max(-25, Math.min(25, (rise(input) - rise(asked)) * 45)) : 0);
        }
        return events;
      };
    }, args);
    else if (what === 'film') {
      fs.mkdirSync(`${out}/${args[0]}`, { recursive: true });
      for (let i = 0; i < Number(args[1]) * 15; i++) {
        await page.evaluate((end) => window.tickTo(end), zero + (Number(at) + i / 15) * 1000);
        await page.screenshot({ path: `${out}/${args[0]}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
      }
    }
    else if (what === 'set') await page.evaluate(`{ ${args.join(' ')} }`);
    else throw new Error(`Nieznana czynność: ${what}`);
  }
  console.log('błędy', JSON.stringify(errors));
  await browser.close();
})().catch((e) => { console.log('PADŁO', e.message.slice(0, 600)); process.exit(1); });
