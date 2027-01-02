import { BOXES, CABIN, ENGINE, LEFT, RIGHT, RULES, skyFor, TAIL, type Sky } from '../data/rules.ts';
import type { Input, Player, PlanesState, Shot } from './types.ts';

export const IDLE_INPUT: Input = { x: 0, y: 0, z: 0, gas: 0, fire: false, roll: false, drop: false };

export type Vec = { x: number; y: number; z: number };
const { flight, field, gun } = RULES;

export const long = (x: number, y: number, z = 0): number => Math.sqrt(x * x + y * y + z * z);
export const gap = (a: Vec, b: Vec): number => long(a.x - b.x, a.y - b.y, a.z - b.z);
const clamp = (v: number, least: number, most: number): number => Math.max(least, Math.min(most, v));

/** Liczba od 0 do 1 z ziarna w stanie. */
function random(state: PlanesState): number {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return state.rng / 4294967296;
}

/** Niebo, na którym trwa ta bitwa. */
export const skyOf = (state: PlanesState): Sky => skyFor(state.players.length);

/** Miejsca na kole startowym i kierunki, bez sinusów. Druga ósemka jest dla dużej grupy. */
const RING: readonly (readonly [number, number])[] = [
  [0, 1], [1, 0], [0, -1], [-1, 0], [0.7071, 0.7071], [-0.7071, -0.7071], [0.7071, -0.7071], [-0.7071, 0.7071],
  [0.3827, 0.9239], [0.9239, -0.3827], [-0.3827, -0.9239], [-0.9239, 0.3827], [0.9239, 0.3827], [-0.9239, -0.3827], [0.3827, -0.9239], [-0.3827, 0.9239],
];
/** Ile z tych miejsc jest w użyciu. */
const placesFor = (players: number): number => (players > 8 ? 16 : 8);

/** Miejsce na kole, od którego do najbliższego lecącego jest najdalej. */
function freePlace(state: PlanesState, id: number): number {
  const places = placesFor(state.players.length);
  const { start } = skyOf(state);
  let best = id % places;
  let room = -1;
  RING.slice(0, places).forEach(([x, y], i) => {
    const spot = { x: x * start, y: y * start, z: RULES.start.height };
    const near = Math.min(...state.players.map((p, other) => (other === id || p.how === 'gone' ? 9999 : gap(p, spot))));
    if (near > room) [best, room] = [i, near];
  });
  return best;
}

/** Nowy samolot: na brzegu, skosem do środka. Lecąc prosto, nikt nie wpada od razu na nikogo, na balon ani w wiatr. */
function launch(p: Player, place: number, id: number, tick: number, start: number): void {
  const [x, y] = RING[place]!;
  Object.assign(p, {
    x: x * start, y: y * start, z: RULES.start.height + id * RULES.start.step,
    fx: -y * 0.866 - x * 0.5, fy: x * 0.866 - y * 0.5, fz: 0, tx: 0, ty: 0, tz: 0, bank: 0, v: flight.cruise,
    how: 'fly', since: tick, plane: p.plane + 1, hp: [...RULES.hp], safe: tick + RULES.safeTicks,
    heat: 0, jammed: 0, rolled: -9999, rollSide: 1, blind: 0, by: -1, byAt: -9999, bag: false,
  } satisfies Partial<Player>);
}

export function createPlanes(players: number, seed: number): PlanesState {
  const state: PlanesState = { tick: 0, phase: 'ready', phaseEndsAt: RULES.readyTicks, rng: seed >>> 0, players: [], shots: [], puffs: [], flour: skyFor(players).kitchens.map(() => 0), events: [] };
  const places = placesFor(players);
  const shift = Math.floor(random(state) * places);
  for (let id = 0; id < players; id++) {
    const p = { plane: 0, fixed: -9999, cut: -9999, cooler: false, points: 0, downs: 0, parts: 0, rams: 0, falls: 0 } as Player;
    launch(p, (id + shift) % places, id, 0, skyFor(players).start);
    p.safe = RULES.readyTicks + 60;
    state.players.push(p);
  }
  return state;
}

/** Osie samolotu: w prawo i w górę, razem z przechyłem. */
export function axesOf(p: Pick<Player, 'fx' | 'fy' | 'fz' | 'bank'>): { right: Vec; up: Vec } {
  const flat = long(p.fx, p.fy) || 1;
  const side = { x: p.fy / flat, y: -p.fx / flat, z: 0 };
  // Góra to „w prawo” razy przód, a przechył kładzie ją na bok.
  const top = { x: side.y * p.fz, y: -side.x * p.fz, z: side.x * p.fy - side.y * p.fx };
  const size = Math.sqrt(1 + p.bank * p.bank);
  const up = { x: (top.x + side.x * p.bank) / size, y: (top.y + side.y * p.bank) / size, z: (top.z + side.z * p.bank) / size };
  return { up, right: { x: p.fy * up.z - p.fz * up.y, y: p.fz * up.x - p.fx * up.z, z: p.fx * up.y - p.fy * up.x } };
}

/** Miejsce w układzie samolotu: w prawo, w górę i do tyłu. */
export function localOf(p: Player, spot: Vec, axes = axesOf(p)): readonly [number, number, number] {
  const [x, y, z] = [spot.x - p.x, spot.y - p.y, spot.z - p.z];
  const { right, up } = axes;
  return [x * right.x + y * right.y + z * right.z, x * up.x + y * up.y + z * up.z, -(x * p.fx + y * p.fy + z * p.fz)];
}

export const isRolling = (state: { tick: number }, p: Player): boolean => state.tick - p.rolled < RULES.roll.ticks;
export const canRoll = (state: { tick: number }, p: Player): boolean => p.how === 'fly' && state.tick - p.rolled >= RULES.roll.every;
export const isSafe = (state: { tick: number }, p: Player): boolean => state.tick < p.safe || isRolling(state, p);
export const isBlind = (state: { tick: number }, p: Player): boolean => state.tick < p.blind;
/** W chmurze nikogo nie widać, ani z zewnątrz, ani od środka. */
export const isHidden = (sky: Sky, spot: Vec): boolean => sky.clouds.some((cloud) => gap(cloud, spot) < RULES.cloud);
export const placesOf = (state: PlanesState): number[] => state.players.map((p) => 1 + state.players.filter((o) => o.points > p.points).length);

/** Gdzie trzeba celować, żeby pocisk spotkał się z celem. */
export function leadOf(p: Player, q: Player): Vec {
  let spot: Vec = q;
  // Dwa przybliżenia wystarczą: potem poprawka jest mniejsza niż samolot.
  for (let i = 0; i < 2; i++) {
    const t = gap(p, spot) / (gun.speed + p.v);
    spot = { x: q.x + q.fx * q.v * t, y: q.y + q.fy * q.v * t, z: q.z + q.fz * q.v * t };
  }
  return spot;
}

/** Największy skręt przy tej prędkości i tym, co jeszcze nie odpadło. */
export function turnOf(p: Player): number {
  const pace = p.v < flight.corner ? 0.55 + 0.45 * (p.v / flight.corner) : flight.corner / p.v;
  return flight.turn * pace * (p.how === 'wreck' ? RULES.wreck.turn : p.hp[TAIL] ? 1 : RULES.broken.tail);
}

export function step(state: PlanesState, inputs: readonly Input[]): void {
  if (state.phase === 'over') return;
  state.tick++;
  state.events = [];
  if (state.phase === 'ready' && state.tick >= state.phaseEndsAt) {
    state.phase = 'play';
    state.phaseEndsAt = state.tick + RULES.playTicks;
    state.events.push({ type: 'start' });
  }
  state.players.forEach((p, id) => {
    if (p.how === 'gone') {
      if (state.tick - p.since < RULES.goneTicks) return;
      launch(p, freePlace(state, id), 0, state.tick, skyOf(state).start);
      state.events.push({ type: 'spawn', player: id });
      return;
    }
    fly(state, p, id, inputs[id] ?? IDLE_INPUT);
  });
  for (const [id, p] of state.players.entries()) if (p.how !== 'gone') bump(state, p, id);
  state.shots = state.shots.filter((shot) => travel(state, shot));
  state.puffs = state.puffs.filter((puff) => puff.until > state.tick);
  if (state.phase === 'play' && state.tick >= state.phaseEndsAt) {
    state.phase = 'over';
    state.events.push({ type: 'over' });
  }
}

/** Dokąd samolot naprawdę ciągnie: tam, gdzie mysz, chyba że to za brzegiem, za wysoko albo w ziemię. */
function wish(p: Player, input: Input, sky: Sky): Vec {
  let { x, y, z } = input;
  let size = long(x, y, z);
  if (size < 0.1) [x, y, z, size] = [p.fx, p.fy, p.hp[ENGINE] ? 0 : p.fz, 1];
  [x, y, z] = [x / size, y / size, z / size];
  if (p.how === 'wreck') z = Math.min(z, 0.05) - 0.45;
  else if (!p.hp[ENGINE]) z = Math.min(z, -0.1);
  const far = long(p.x, p.y);
  if (far > sky.radius) {
    // Wiatr zawraca coraz mocniej, im dalej.
    const push = Math.min(1, (far - sky.radius) / (sky.hard - sky.radius));
    x -= (p.x / far) * push * 2.4;
    y -= (p.y / far) * push * 2.4;
  }
  if (p.z > field.ceiling - 30) z = Math.min(z, (field.ceiling - p.z) / 60);
  if (p.how === 'fly' && p.z + p.fz * p.v * flight.care < field.ground + 12) z = Math.max(z, 0.35 * (p.hp[ENGINE] ? 1 : 0.5));
  // Stromiej niż tyle się nie da, więc nadmiar zabiera się z góry, a kierunek w poziomie zostaje.
  const flat = long(x, y);
  const most = flat * 1.55;
  z = clamp(z, -most, most);
  size = long(x, y, z) || 1;
  return { x: x / size, y: y / size, z: z / size };
}

function fly(state: PlanesState, p: Player, id: number, input: Input): void {
  const want = wish(p, input, skyOf(state));
  const flat = long(p.fx, p.fy) || 1;
  const side = { x: p.fy / flat, y: -p.fx / flat };
  const top = { x: -p.fx * p.fz / flat, y: -p.fy * p.fz / flat, z: flat };
  // Skręt w bok i nos w górę liczą się osobno. Najkrótszą drogą do celu za plecami leciałoby się prosto w ziemię.
  const wide = long(want.x, want.y) || 1;
  const turn = (want.x * side.x + want.y * side.y) / wide;
  const ahead = (want.x * p.fx + want.y * p.fy) / wide / flat;
  const yaw = ahead > 0 ? turn : turn < 0 ? -1 : 1;
  const nose = want.z - p.fz;
  const size = long(yaw, nose);
  const most = turnOf(p);
  // Daleko od celu skręca pełną siłą, a przed samym celem coraz łagodniej, żeby się nie kołysać.
  const force = size < 1e-6 ? 0 : Math.min(most, size * 0.12) / size;
  p.tx += ((side.x * yaw + top.x * nose) * force - p.tx) * flight.grip;
  p.ty += ((side.y * yaw + top.y * nose) * force - p.ty) * flight.grip;
  p.tz += (top.z * nose * force - p.tz) * flight.grip;

  // Bez skrzydła samolot kładzie się na tę stronę i sam w nią skręca.
  const lean = (p.hp[LEFT] ? 0 : -1) + (p.hp[RIGHT] ? 0 : 1);
  const drift = p.how === 'wreck' ? 0 : lean * RULES.broken.lean;
  p.fx += p.tx + side.x * drift;
  p.fy += p.ty + side.y * drift;
  p.fz = clamp(p.fz + p.tz, -flight.steep, flight.steep);
  const now = long(p.fx, p.fy, p.fz);
  p.fx /= now;
  p.fy /= now;
  p.fz /= now;
  const sideways = p.tx * side.x + p.ty * side.y;
  p.bank += (clamp((sideways / flight.turn) * 1.9 + lean * 0.35, -2.4, 2.4) - p.bank) * 0.14;

  const wings = (p.hp[LEFT] ? 1 : RULES.broken.wing) * (p.hp[RIGHT] ? 1 : RULES.broken.wing);
  const goal = (p.hp[ENGINE] && p.how === 'fly' ? (input.gas > 0 ? flight.fast : input.gas < 0 ? flight.slow : flight.cruise) : RULES.broken.glide) * wings * (p.cooler ? RULES.cooler.speed : 1);
  p.v += (goal - p.v) * flight.pull - p.fz * flight.weight - (long(p.tx, p.ty, p.tz) / flight.turn) * flight.drag;
  p.v = clamp(p.v, flight.least, flight.most);
  if (p.how === 'wreck') p.v = Math.max(p.v, 1.3);

  // Kto bez ogona i skrzydła nie umie zawrócić, tego wiatr po prostu niesie z powrotem.
  const far = long(p.x, p.y);
  const sky = skyOf(state);
  const gust = far > sky.radius ? Math.min(1, (far - sky.radius) / (sky.hard - sky.radius)) : 0;
  p.x += p.fx * p.v - (gust * gust * flight.most * p.x) / (far || 1);
  p.y += p.fy * p.v - (gust * gust * flight.most * p.y) / (far || 1);
  p.z = Math.min(field.ceiling, p.z + p.fz * p.v);

  if (p.how === 'fly') {
    if (input.roll && canRoll(state, p)) {
      p.rolled = state.tick;
      p.rollSide = sideways < 0 ? -1 : 1;
      state.events.push({ type: 'roll', player: id });
    }
    if (isRolling(state, p)) {
      p.x += side.x * p.rollSide * RULES.roll.side;
      p.y += side.y * p.rollSide * RULES.roll.side;
    }
    shoot(state, p, id, input);
    supply(state, p, id, input);
  }
}

function shoot(state: PlanesState, p: Player, id: number, input: Input): void {
  p.heat = Math.max(0, p.heat - gun.cool * (p.cooler ? RULES.cooler.cool : 1));
  if (!input.fire || state.phase !== 'play' || state.tick < p.jammed || isRolling(state, p) || (state.tick + id) % gun.every) return;
  // Kto strzela, ten sam zrzeka się ochrony po starcie.
  p.safe = Math.min(p.safe, state.tick);
  p.heat += gun.heat;
  if (p.heat >= 100) {
    p.heat = 100;
    p.jammed = state.tick + gun.jam;
    state.events.push({ type: 'jam', player: id });
  }
  const { right, up } = axesOf(p);
  const loose = gun.spread + (gun.hotSpread - gun.spread) * (p.heat / 100) * (p.heat / 100);
  const [a, b] = [(random(state) * 2 - 1) * loose, (random(state) * 2 - 1) * loose];
  const speed = gun.speed + p.v;
  state.shots.push({
    x: p.x + p.fx * 8, y: p.y + p.fy * 8, z: p.z + p.fz * 8,
    vx: (p.fx + right.x * a + up.x * b) * speed, vy: (p.fy + right.y * a + up.y * b) * speed, vz: (p.fz + right.z * a + up.z * b) * speed,
    owner: id, left: gun.life,
  });
  state.events.push({ type: 'shot', player: id });
}

/** Worek z mąką i naprawa nad pasem. */
function supply(state: PlanesState, p: Player, id: number, input: Input): void {
  const from = p.bag ? -1 : skyOf(state).kitchens.findIndex((kitchen, i) => state.tick >= state.flour[i]! && gap(p, kitchen) < RULES.flour.reach);
  if (from >= 0) {
    p.bag = true;
    state.flour[from] = state.tick + RULES.flour.again;
    state.events.push({ type: 'bag', player: id });
  }
  if (p.bag && input.drop && state.phase === 'play') {
    p.bag = false;
    state.puffs.push({ x: p.x - p.fx * 16, y: p.y - p.fy * 16, z: p.z - p.fz * 16, owner: id, until: state.tick + RULES.flour.hangs });
    state.events.push({ type: 'drop', player: id });
  }
  for (const puff of state.puffs) {
    if (puff.owner === id || isBlind(state, p) || gap(p, puff) > RULES.flour.cloud) continue;
    p.blind = state.tick + RULES.flour.blind;
    state.events.push({ type: 'blind', player: id, by: puff.owner });
  }
  const { strip } = RULES;
  if (p.z < strip.below && Math.abs(p.x) < strip.wide && Math.abs(p.y) < strip.long && state.tick - p.fixed > strip.again) {
    const part = worstOf(p);
    if (part < 0) return;
    p.hp[part] = RULES.hp[part]!;
    p.fixed = state.tick;
    state.events.push({ type: 'fix', player: id, part });
  }
}

/** Najbardziej zepsuta część albo -1, gdy wszystko jest całe. */
export function worstOf(p: Player): number {
  let worst = -1;
  let left = 0.999;
  p.hp.forEach((hp, part) => {
    const share = hp / RULES.hp[part]!;
    if (share < left) [worst, left] = [part, share];
  });
  return worst;
}

/** Ziemia, balony, liny i spadające wraki. */
function bump(state: PlanesState, p: Player, id: number): void {
  if (p.how === 'gone') return;
  if (p.z < field.ground) {
    if (p.how === 'fly') fall(state, p, id);
    return smash(state, p, id);
  }
  if (p.how === 'wreck') {
    if (state.tick - p.since > RULES.wreck.ticks) return smash(state, p, id);
    const whom = state.players.findIndex((q, other) => other !== id && q.how === 'fly' && state.tick >= q.safe && gap(p, q) < RULES.wreck.reach);
    if (whom < 0) return;
    p.points += RULES.points.ram;
    p.rams++;
    state.events.push({ type: 'ram', player: id, whom });
    const q = state.players[whom]!;
    q.falls++;
    q.by = id;
    smash(state, q, whom);
    return smash(state, p, id);
  }
  // Kto o kogoś zawadzi, temu urywa skrzydło od tej strony. Drugiemu też.
  const other = state.players.findIndex((q, i) => i > id && q.how === 'fly' && !isSafe(state, q) && gap(p, q) < RULES.scrape.reach);
  if (other >= 0 && !isSafe(state, p) && state.tick - p.cut > RULES.balloon.again) {
    const q = state.players[other]!;
    const [mine, his] = [localOf(p, q)[0] < 0 ? LEFT : RIGHT, localOf(q, p)[0] < 0 ? LEFT : RIGHT];
    p.cut = q.cut = state.tick;
    // Nikt za to nie dostaje punktów, bo inaczej opłacałoby się wpadać na siebie zamiast strzelać.
    p.by = q.by = -1;
    hurt(state, p, id, mine, 99, -1);
    hurt(state, q, other, his, 99, -1);
    return;
  }
  for (const balloon of skyOf(state).balloons) {
    if (gap(p, balloon) < RULES.balloon.radius + 3) return fall(state, p, id);
    const away = long(p.x - balloon.x, p.y - balloon.y);
    if (p.z > balloon.z || away > RULES.balloon.cable || state.tick - p.cut < RULES.balloon.again) continue;
    const [side, , back] = localOf(p, { x: balloon.x, y: balloon.y, z: p.z });
    if (Math.abs(back) > 5 || isSafe(state, p)) continue;
    // Lina tnie to skrzydło, po którego stronie jest.
    p.cut = state.tick;
    hurt(state, p, id, side < 0 ? LEFT : RIGHT, 99, credit(state, p));
    return;
  }
}

/** Kto ostatnio trafił i jeszcze może na tym zarobić, albo -1. */
const credit = (state: PlanesState, p: Player): number => (state.tick - p.byAt < RULES.creditTicks ? p.by : -1);

export function hurt(state: PlanesState, p: Player, id: number, part: number, power: number, by: number): void {
  if (p.how !== 'fly' || !p.hp[part]) return;
  p.hp[part] = Math.max(0, p.hp[part]! - power);
  state.events.push({ type: 'hurt', player: id, by, part });
  if (p.hp[part]) return;
  if (by >= 0) {
    state.players[by]!.points += RULES.points.part;
    state.players[by]!.parts++;
  }
  state.events.push({ type: 'off', player: id, by, part });
  if (!p.hp[CABIN] || (!p.hp[LEFT] && !p.hp[RIGHT]) || p.hp.filter((hp) => !hp).length >= 3) fall(state, p, id);
}

/** Koniec latania: od teraz to wrak. */
function fall(state: PlanesState, p: Player, id: number): void {
  if (p.how !== 'fly') return;
  const by = credit(state, p);
  p.how = 'wreck';
  p.since = state.tick;
  p.falls++;
  p.bag = false;
  if (by >= 0) {
    state.players[by]!.points += RULES.points.down;
    state.players[by]!.downs++;
  }
  state.events.push({ type: 'down', player: id, by });
}

function smash(state: PlanesState, p: Player, id: number): void {
  p.how = 'gone';
  p.since = state.tick;
  p.bag = false;
  state.events.push({ type: 'crash', player: id });
}

/** Jak daleko od części jest punkt w układzie samolotu. */
function apart([x, y, z]: readonly [number, number, number], part: number): number {
  const { at, half } = BOXES[part]!;
  const out = (v: number, i: 0 | 1 | 2) => Math.max(0, Math.abs(v - at[i]) - half[i]);
  return long(out(x, 0), out(y, 1), out(z, 2));
}

/** Lot pocisku przez jeden tick. Zwraca fałsz, gdy trafił albo zgasł. */
function travel(state: PlanesState, shot: Shot): boolean {
  const steps = 3;
  for (const [id, p] of state.players.entries()) {
    if (id === shot.owner || p.how !== 'fly' || isSafe(state, p)) continue;
    if (Math.abs(p.x - shot.x) > 34 || Math.abs(p.y - shot.y) > 34 || Math.abs(p.z - shot.z) > 34) continue;
    const axes = axesOf(p);
    let best: number = gun.margin;
    let part = -1;
    for (let i = 1; i <= steps; i++) {
      const spot = localOf(p, { x: shot.x + (shot.vx * i) / steps, y: shot.y + (shot.vy * i) / steps, z: shot.z + (shot.vz * i) / steps }, axes);
      for (let k = 0; k < BOXES.length; k++) {
        // Przez dziurę po urwanej części pocisk przelatuje.
        if (!p.hp[k]) continue;
        const d = apart(spot, k);
        if (d < best) [best, part] = [d, k];
      }
    }
    if (part < 0) continue;
    p.by = shot.owner;
    p.byAt = state.tick;
    hurt(state, p, id, part, 1, shot.owner);
    return false;
  }
  shot.x += shot.vx;
  shot.y += shot.vy;
  shot.z += shot.vz;
  return --shot.left > 0 && shot.z > 0;
}
