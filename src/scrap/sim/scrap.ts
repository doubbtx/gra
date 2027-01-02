import { nextRandom } from '../../sim/rng.ts';
import {
  BASKET, BATTERY, CANNON, CHASSIS, CLAWS, COIL, COMBOS, DIESEL, DRILL, ELECTRIC, ENGINE, FIST, FLAME, FRONT, GUN, HARPOON, HOVER, MAGNET, MINES, MOONSHINE, MORTAR, OIL, PARTS, PLATE, PROD, RACE,
  REAR, ROCKET, ROOF, RUBBER, SAW, SHEETS, SIDES, SLOTS, SMOKE, SOUP, SPIKES, SPRING, TOOLS, TRACKS, TRACTOR, TYRES, WATER, WEDGE,
} from '../data/parts.ts';
import { DRIVE, RULES as R } from '../data/rules.ts';
import { BARREL, MACHINES, nextYard, PRESS, BEAM, YARDS, yardsFor } from '../data/yards.ts';
import { light, lightAround, pressAt, run } from './machines.ts';
import { roll, swing } from './contact.ts';
import type { Cause, Input, Player, ScrapState, Spot } from './types.ts';

export const IDLE_INPUT: Input = { gas: 0, steer: 0, x: 0, y: 1, roof: false, front: false, rear: false, pick: 0, done: false };

type Point = { x: number; y: number };
export const gap = (a: Point, b: Point): number => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
const clamp = (value: number, least: number, most: number): number => Math.max(least, Math.min(most, value));

/** Mały obrót kierunku bez funkcji trygonometrycznych. W prawo jest dodatni. */
export function turn(p: { hx: number; hy: number }, angle: number): void {
  const t = angle / 2;
  const down = 1 + t * t;
  const cos = (1 - t * t) / down;
  const sin = (2 * t) / down;
  const { hx, hy } = p;
  const x = hx * cos + hy * sin;
  const y = hy * cos - hx * sin;
  const long = Math.sqrt(x * x + y * y);
  p.hx = x / long;
  p.hy = y / long;
}

// ——— Co ma auto ———

export const has = (p: Player, slot: number, part: number): boolean => p.car[slot] === part && p.parts[slot]! > 0;
export const driveOf = (p: Player) => DRIVE[p.car[CHASSIS]!]!;
/** Masa z częściami, które jeszcze się trzymają. */
export function massOf(p: Player): number {
  let mass = PARTS[CHASSIS]![p.car[CHASSIS]!]!.mass + (p.kit ? R.kit.mass : 0) + (has(p, ENGINE, DIESEL) ? R.diesel.mass : 0);
  for (let slot = FRONT; slot < SLOTS.length; slot++) if (p.parts[slot]! > 0) mass += PARTS[slot]![p.car[slot]!]!.mass;
  return mass;
}
/** O ile części zwalniają to podwozie. Ciężarówka prawie nie czuje ich wagi, a łazik bardzo. */
const loadOf = (p: Player): number => (has(p, ENGINE, DIESEL) ? 1 : PARTS[CHASSIS]![p.car[CHASSIS]!]!.mass / massOf(p));
export const fullHp = (p: Player): number => driveOf(p).hp * (p.car[ENGINE] === RACE ? R.race.hp : 1);
export const fullEnergy = (p: Player): number => (p.car[ENGINE] === BATTERY ? R.battery.full : R.energy.full);
/** Jak bardzo jest rozbity, od zera do jedynki. Od tego zależy silnik na bimber. */
const battered = (p: Player): number => clamp(1 - p.hp / fullHp(p), 0, 1);
export const floats = (p: Player): boolean => p.car[CHASSIS] === HOVER;
export const isIn = (p: Player): boolean => p.how === 'drive';
/** Tył odpadł i widać bak. */
export const bare = (p: Player): boolean => p.parts[REAR]! <= 0;
/** Może jechać i używać broni. */
export const awake = (state: ScrapState, p: Player): boolean => isIn(p) && state.tick >= p.tipped && state.tick >= p.stun;
/** Wisi na elektromagnesie albo leci. Nic z ziemi go nie dosięgnie. */
export const aloft = (state: ScrapState, p: Player): boolean => state.tick < p.airUntil;
/** Można go trafić. */
export const open = (state: ScrapState, p: Player): boolean => isIn(p) && !aloft(state, p);

// ——— Złomowisko ———

/** Wszystko, w co się wjeżdża: sterty, słupy zgniatarki i oś kręcioły. Słup jest maszyną, więc widok rysuje go osobno. */
const piles = YARDS.map((yard) => [
  ...yard.piles.map(([x, y, r]) => ({ x, y, r, heap: true })),
  ...yard.machines.flatMap(({ kind, x, y, hx, hy }) => {
    const { long, wide } = MACHINES[kind]!;
    if (kind === BEAM) return [{ x, y, r: 1, heap: false }];
    if (kind !== PRESS) return [];
    return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({ x: x + hx * a! * long + hy * b! * (wide + 0.5), y: y + hy * a! * long - hx * b! * (wide + 0.5), r: 0.45, heap: false }));
  }),
]);
export const pilesOf = (state: ScrapState) => piles[state.yard]!;
/** Połowa boku całego placu, zanim ruszy prasa. */
export const wholeOf = (state: { yard: number }): number => YARDS[state.yard]!.half;
/** Połowa boku placu. W ostatnich sekundach bitwy ściany zjeżdżają się jak prasa. */
export function halfOf(state: ScrapState): number {
  const { half, squeezed } = YARDS[state.yard]!;
  if (state.phase !== 'fight' && state.phase !== 'rest') return half;
  const left = state.phase === 'rest' ? 0 : state.phaseEndsAt - state.tick;
  const k = clamp(1 - left / R.yard.squeezeTicks, 0, 1);
  return half - (half - squeezed) * k;
}
/** Sterta, którą prasa już zgarnęła, nikomu nie przeszkadza. */
export const standing = (pile: { x: number; y: number; r: number }, half: number): boolean => Math.max(Math.abs(pile.x), Math.abs(pile.y)) < half;

/** Dym, w którym stoi ten punkt. */
export const smokeAt = (state: ScrapState, at: Point): Spot | undefined => state.spots.find((s) => s.kind === 'smoke' && state.tick < s.until && gap(s, at) < s.r);

/** Pierwsza rzecz na drodze promienia: gracz, sterta albo ściana. */
export function ray(state: ScrapState, x: number, y: number, dx: number, dy: number, range: number, skip: number, wide = 0): { d: number; player: number; barrel: number } {
  let best = { d: range, player: -1, barrel: -1 };
  const ring = (cx: number, cy: number, r: number, player: number, barrel = -1) => {
    const along = (cx - x) * dx + (cy - y) * dy;
    if (along < 0) return;
    const off = (cx - x) * dy - (cy - y) * dx;
    if (Math.abs(off) >= r) return;
    const d = along - Math.sqrt(r * r - off * off);
    if (d < best.d && d > -r) best = { d: Math.max(0, d), player, barrel };
  };
  const half = halfOf(state);
  for (const pile of pilesOf(state)) if (standing(pile, half)) ring(pile.x, pile.y, pile.r, -1);
  state.barrels.forEach((barrel, k) => ring(barrel.x, barrel.y, BARREL.r, -1, k));
  state.players.forEach((p, id) => {
    if (id === skip || !open(state, p)) return;
    for (const side of [1, -1]) ring(p.x + p.hx * R.car.long * side, p.y + p.hy * R.car.long * side, R.car.r + wide, id);
  });
  for (const [at, way] of [[x, dx], [y, dy]] as const) {
    if (Math.abs(way) < 1e-6) continue;
    const d = ((way > 0 ? half : -half) - at) / way;
    if (d >= 0 && d < best.d) best = { d, player: -1, barrel: -1 };
  }
  return best;
}

// ——— Początek ———

function shuffled(state: { rng: number }, size: number): number[] {
  const list = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const k = Math.floor(nextRandom(state) * (i + 1));
    [list[i], list[k]] = [list[k]!, list[i]!];
  }
  return list;
}

/** Po trzy części na miejsce. Zawsze da się z nich złożyć co najmniej dwa połączenia. */
function drawOffer(state: { rng: number }): number[][] {
  const wanted = shuffled(state, COMBOS.length).slice(0, 2).flatMap((i) => COMBOS[i]!.parts);
  return PARTS.map((list, slot) => {
    const must = [...new Set(wanted.filter(([at]) => at === slot).map(([, part]) => part))];
    const rest = shuffled(state, list.length).filter((part) => !must.includes(part));
    return [...must, ...rest].slice(0, 3).sort((a, b) => a - b);
  });
}

export function createScrap(players: number, seed: number): ScrapState {
  const state: ScrapState = {
    tick: 0, phase: 'build', phaseEndsAt: R.buildTicks, startedAt: R.buildTicks + R.readyTicks, battle: 0, rng: seed | 0, yard: 0,
    offer: [], players: [], shots: [], spots: [], junk: [], machines: [], barrels: [], events: [],
  };
  state.yard = yardsFor(players);
  for (let skip = Math.floor(nextRandom(state) * 4); skip > 0; skip--) state.yard = nextYard(state.yard);
  state.offer = drawOffer(state);
  for (let id = 0; id < players; id++) {
    const car = state.offer.map((three) => three[Math.floor(nextRandom(state) * 3)]!);
    state.players.push({
      x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 1, spin: 0, ax: 0, ay: 1, how: 'drive', since: 0, hp: 1, car, parts: [...R.partHp], energy: R.energy.full, waits: [0, 0, 0, 0],
      hop: false, grab: -1, grabUntil: 0, gripped: 0, grind: 0, blind: 0, flatAt: 0, ball: { x: 0, y: 0, vx: 0, vy: 0, at: 0 },
      roof: false, front: false, wet: 0, oily: 0, burning: 0, stun: 0, tipped: 0, boost: 0, steady: 0, stall: 0, cranked: 0, crankAt: 0, stallAt: 0, space: false, hooked: -1, rope: 0, held: -1, by: -1, byAt: -R.credit, foe: -1, lit: -1,
      base: [...car], changed: [], done: false, swaps: SLOTS.length, lockAt: R.buildTicks, airAt: 0, airUntil: 0, airBy: -1, kit: false, points: 0, wrecks: 0, torn: 0, survived: 0, falls: 0, dealt: 0, crushed: 0,
    });
  }
  lineUp(state);
  return state;
}

/** Wszyscy stoją w kręgu, przodem do środka, z całymi autami. */
function lineUp(state: ScrapState): void {
  const count = state.players.length;
  // Miejsca na obwodzie kwadratu, bo krąg wymagałby sinusów.
  const edge = wholeOf(state) - 7;
  const shift = nextRandom(state);
  const order = shuffled(state, count);
  const { machines, barrels } = YARDS[state.yard]!;
  const taken = [...pilesOf(state), ...barrels.map(([x, y]) => ({ x, y, r: BARREL.r })), ...machines.flatMap((m) => m.buttons.map(([x, y]) => ({ x, y, r: 1 })))];
  state.players.forEach((p, id) => {
    const along = (((order[id]! + shift) / count) * 4) % 4;
    const side = Math.floor(along);
    const t = (along - side) * 2 - 1;
    const [x, y] = ([[t, 1], [1, -t], [-t, -1], [-1, t]] as const)[side]!;
    const far = Math.sqrt(x * x + y * y);
    const long = edge / Math.max(1, far * 0.86);
    Object.assign(p, { x: x * long, y: y * long, vx: 0, vy: 0, hx: -x / far, hy: -y / far, ax: -x / far, ay: -y / far, spin: 0 });
    // Odsunięcie od jednej rzeczy może wepchnąć na drugą, więc idzie kilka razy.
    for (let again = 0; again < 4; again++) for (const pile of taken) {
      const d = gap(p, pile);
      const least = pile.r + 3;
      if (d < least) {
        p.x = pile.x + ((p.x - pile.x) / (d || 1)) * least;
        p.y = pile.y + ((p.y - pile.y) / (d || 1)) * least;
      }
    }
    Object.assign(p, {
      how: 'drive', since: state.tick, hp: fullHp(p), parts: [...R.partHp], energy: fullEnergy(p), waits: [0, 0, 0, 0], roof: false, front: false,
      hop: false, grab: -1, grabUntil: 0, gripped: 0, grind: 0, blind: 0, flatAt: 0, ball: { x: p.x - p.hx * (2.4 + R.ball.chain), y: p.y - p.hy * (2.4 + R.ball.chain), vx: 0, vy: 0, at: 0 },
      wet: 0, oily: 0, burning: 0, stun: 0, tipped: 0, boost: 0, steady: 0, stall: 0, cranked: 0, crankAt: 0, stallAt: 0, space: false, hooked: -1, rope: 0, held: -1, by: -1, byAt: state.tick - R.credit, lit: -1, airAt: 0, airUntil: 0, airBy: -1,
    });
  });
  state.machines = machines.map(({ hx, hy }) => ({ by: -1, at: -1, next: 0, hx, hy, hits: state.players.map(() => 0) }));
  state.barrels = barrels.map(([x, y]) => ({ x, y, at: 0, by: -1 }));
  state.shots = [];
  state.spots = [];
  state.junk = [];
}

/** Miejsce w tabeli. Przy równych punktach liczą się wraki, potem oderwane części, a na końcu zadane obrażenia. */
export function placesOf(state: ScrapState): number[] {
  const worth = (p: Player) => [p.points, p.wrecks, p.torn, Math.round(p.dealt)];
  const better = (a: Player, b: Player) => {
    const [x, y] = [worth(a), worth(b)];
    const i = x.findIndex((value, k) => value !== y[k]);
    return i >= 0 && x[i]! > y[i]!;
  };
  return state.players.map((p) => 1 + state.players.filter((other) => better(other, p)).length);
}

// ——— Składanie ———

function build(state: ScrapState, inputs: readonly Input[]): void {
  state.players.forEach((p, id) => {
    const { pick, done } = inputs[id] ?? IDLE_INPUT;
    if (p.done || state.tick >= p.lockAt) return;
    const slot = Math.floor((pick - 1) / 3);
    const part = pick > 0 ? state.offer[slot]?.[(pick - 1) % 3] : undefined;
    if (part !== undefined && p.car[slot] !== part) {
      p.car[slot] = part;
      p.changed = p.changed.filter((at) => at !== slot);
      if (part !== p.base[slot]) p.changed.push(slot);
      // Ponad limit: najstarsza zmiana się cofa.
      if (p.changed.length > p.swaps) {
        const back = p.changed.shift()!;
        p.car[back] = p.base[back]!;
      }
      p.hp = fullHp(p);
      state.events.push({ type: 'pick', player: id, slot });
    }
    if (done) {
      p.done = true;
      state.events.push({ type: 'done', player: id });
    }
  });
  if (state.players.every((p) => p.done)) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + 30);
}

function openSwap(state: ScrapState): void {
  const places = placesOf(state);
  const last = Math.max(...places);
  state.battle++;
  state.yard = nextYard(state.yard);
  state.players.forEach((p, id) => {
    const behind = places[id] === last && last > 1;
    Object.assign(p, { base: [...p.car], changed: [], done: false, swaps: behind ? R.swapsLast : R.swaps, lockAt: state.tick + R.swapTicks + (behind ? R.swapExtra : 0) });
  });
  lineUp(state);
}

// ——— Obrażenia ———

/** Gdzie na aucie jest miejsce, w które trafiono: przód, tył albo bok. */
function slotOf(p: Player, x: number, y: number): number {
  const d = gap(p, { x, y }) || 1;
  const facing = ((x - p.x) * p.hx + (y - p.y) * p.hy) / d;
  return facing > 0.6 ? FRONT : facing < -0.6 ? REAR : SIDES;
}

export function credit(state: ScrapState, p: Player): number {
  return p.by >= 0 && state.tick - p.byAt < R.credit ? p.by : -1;
}

/** Trafienie z miejsca (x, y). `by` ujemne to ściana albo własna głupota. */
export function hurt(state: ScrapState, id: number, by: number, damage: number, cause: Cause, x: number, y: number, { share = R.partShare, body = 1, pierce = false }: { share?: number; body?: number; pierce?: boolean } = {}): void {
  const p = state.players[id]!;
  if (!isIn(p) || state.phase !== 'fight') return;
  if (by >= 0 && by !== id) {
    p.by = by;
    p.byAt = state.tick;
  }
  const side = slotOf(p, x, y);
  // Bok zasłania dach, a przód silnik. Gdy osłona odpadnie, psuje się to, co za nią.
  const slot = side === SIDES && p.parts[SIDES]! <= 0 ? ROOF : side === FRONT && p.parts[FRONT]! <= 0 ? ENGINE : side;
  let force = damage * (state.tick < p.tipped ? R.wedge.hurt : 1);
  if (side === FRONT && !pierce) force *= R.front;
  if (side === SIDES && has(p, SIDES, SHEETS)) force *= R.sheets.side;
  const hot = cause === 'flame' || cause === 'fire';
  if ((hot || cause === 'prod' || cause === 'coil') && has(p, SIDES, RUBBER)) force *= R.rubber.take;
  if (hot && has(p, ENGINE, MOONSHINE)) force *= R.moonshine.fire;
  const tank = side === REAR && by >= 0 && bare(p);
  if (tank) force = Math.min(R.tank.most, force * R.tank.more);
  else if (side === REAR) force *= R.rear * (has(p, REAR, PLATE) ? R.plate.rear : 1);
  const before = p.hp;
  p.hp -= force * body;
  if (by >= 0 && by !== id) {
    const q = state.players[by]!;
    const scored = Math.floor(q.dealt / R.points.damage);
    const took = before - Math.max(0, p.hp);
    q.dealt += took;
    if (has(q, SIDES, BASKET) && isIn(q)) q.hp = Math.min(fullHp(q), q.hp + took * R.basket.back);
    q.points += Math.floor(q.dealt / R.points.damage) - scored;
  }
  if (by >= 0 && by !== id && force >= R.stall.force) stall(state, id, by);
  if (force >= 1) state.events.push({ type: 'hit', player: id, by, damage: force, cause, x, y, tank });
  if (p.parts[slot]! > 0) {
    p.parts[slot]! -= force * share;
    if (p.parts[slot]! <= 0) tear(state, id, slot, x, y);
  }
  if (p.hp <= 0) wreck(state, id);
}

/** Gasi silnik. Broń działa dalej, bo bierze prąd z akumulatora. */
function stall(state: ScrapState, id: number, by: number): void {
  const p = state.players[id]!;
  const { tick } = state;
  if (p.stall || tick < p.stallAt || p.hp <= 0) return;
  Object.assign(p, { stall: tick + R.stall.ticks, cranked: 0, crankAt: tick, boost: 0 });
  state.events.push({ type: 'stall', player: id, by });
}

/** O ile ticków ruch korbą w tej chwili mija się z rytmem. Ujemne to za wcześnie. */
export const offBeat = (p: Player, tick: number): number => tick - p.crankAt - R.stall.beat;

/** Korba przy zgaszonym silniku. */
function crank(state: ScrapState, p: Player, id: number, pressed: boolean): void {
  const { tick } = state;
  const { good, near, times, kick, again } = R.stall;
  const off = offBeat(p, tick);
  // Kto właśnie trzymał Spację, temu pierwszy odruch nic nie psuje.
  if (pressed && tick >= p.crankAt && (p.cranked || off > good - R.stall.beat)) {
    const even = Math.abs(off) <= good;
    p.cranked = even ? p.cranked + 1 : Math.abs(off) <= near ? p.cranked : Math.max(0, p.cranked - 1);
    p.crankAt = Math.abs(off) <= near ? tick : tick + kick;
    state.events.push({ type: 'crank', player: id, good: even });
  }
  if (p.cranked < times && tick < p.stall) return;
  Object.assign(p, { stall: 0, stallAt: tick + again });
  state.events.push({ type: 'running', player: id });
}

function tear(state: ScrapState, id: number, slot: number, x: number, y: number): void {
  const p = state.players[id]!;
  p.parts[slot] = 0;
  if (slot === ROOF) {
    p.hooked = -1;
    p.roof = false;
  }
  if (slot === FRONT) {
    p.front = false;
    p.grab = -1;
  }
  const by = credit(state, p);
  if (by >= 0) {
    state.players[by]!.points += R.points.part;
    state.players[by]!.torn++;
  }
  const d = gap(p, { x, y }) || 1;
  state.events.push({ type: 'tear', player: id, slot, by, vx: (p.x - x) / d, vy: (p.y - y) / d });
}

function wreck(state: ScrapState, id: number): void {
  const p = state.players[id]!;
  const by = credit(state, p);
  Object.assign(p, { how: 'wreck', since: state.tick, hp: 0, stall: 0, roof: false, front: false, hooked: -1, held: -1, grab: -1, burning: 0 });
  p.falls++;
  p.waits[ROOF] = state.tick + R.crane.first;
  if (by >= 0) {
    const q = state.players[by]!;
    q.points += R.points.wreck;
    q.wrecks++;
    if (q.foe === id) {
      q.points += R.points.revenge;
      q.foe = -1;
      state.events.push({ type: 'revenge', player: by, whom: id });
    }
    p.foe = by;
  }
  state.events.push({ type: 'wreck', player: id, by }, { type: 'boom', x: p.x, y: p.y, what: 'wreck' });
}

export function shove(p: Player, x: number, y: number, force: number): void {
  const mass = massOf(p);
  p.vx += (x * force) / mass;
  p.vy += (y * force) / mass;
}

/** Wybuch: boli i rozrzuca. Zwraca, ilu trafił. */
export function blast(state: ScrapState, x: number, y: number, r: number, damage: number, knock: number, by: number, cause: Cause, skip = -1): number {
  let hits = 0;
  state.players.forEach((p, id) => {
    const d = gap(p, { x, y });
    if (!open(state, p) || id === skip || d > r + R.car.r) return;
    const near = clamp(1.25 - d / (r + R.car.r), 0.35, 1);
    const [dx, dy] = d > 0.05 ? [(p.x - x) / d, (p.y - y) / d] : [p.hx, p.hy];
    shove(p, dx, dy, knock * near);
    p.spin += (dx * p.hy - dy * p.hx) * 0.05 * near;
    hurt(state, id, by, damage * near, cause, x, y);
    if (id !== by) hits++;
  });
  return hits;
}

// ——— Broń ———

const pay = (p: Player, cost: number): boolean => {
  if (p.energy < cost) return false;
  p.energy -= cost;
  return true;
};

/** Wysysa prąd. Do zera: gaśnie silnik. */
function drain(state: ScrapState, id: number, by: number, much: number): void {
  const p = state.players[id]!;
  p.energy = Math.max(0, p.energy - much);
  if (!p.energy) stall(state, id, by);
}

/** Auta przed maską, w tym zasięgu od jej czubka. */
export function touching(state: ScrapState, id: number, reach: number): number[] {
  const p = state.players[id]!;
  const tip = { x: p.x + p.hx * R.car.nose, y: p.y + p.hy * R.car.nose };
  return state.players.flatMap((q, other) => {
    if (other === id || !open(state, q)) return [];
    const near = [1, -1].some((side) => gap(tip, { x: q.x + q.hx * R.car.long * side, y: q.y + q.hy * R.car.long * side }) < R.car.r + reach);
    return near ? [other] : [];
  });
}

/** Cel w stożku, najbliższy. Przez sterty i dym nie sięga. */
export function inCone(state: ScrapState, id: number, x: number, y: number, range: number, cone: number): number {
  const p = state.players[id]!;
  let best = -1;
  let least = range;
  state.players.forEach((q, other) => {
    if (other === id || !open(state, q) || smokeAt(state, q)) return;
    const d = gap(p, q);
    if (d >= least || ((q.x - p.x) * x + (q.y - p.y) * y) / (d || 1) < cone) return;
    if (ray(state, p.x, p.y, (q.x - p.x) / (d || 1), (q.y - p.y) / (d || 1), d, id).player !== other) return;
    least = d;
    best = other;
  });
  return best;
}

function roof(state: ScrapState, id: number, on: boolean): void {
  const p = state.players[id]!;
  const { tick } = state;
  p.roof = false;
  p.held = -1;
  // Zza grochówki też widać, tylko źle. Woda z własnej armatki zmywa ją z szyby.
  if (!on || p.parts[ROOF]! <= 0) return;
  const kind = p.car[ROOF];
  const { ax, ay } = p;
  const from = { x: p.x + ax * 1.2, y: p.y + ay * 1.2 };
  const ready = tick >= p.waits[ROOF]!;
  if (kind === CANNON && ready && pay(p, R.cannon.cost)) {
    p.waits[ROOF] = tick + R.cannon.wait;
    state.shots.push({ kind: 'shell', by: id, ...from, vx: ax * R.cannon.speed, vy: ay * R.cannon.speed, left: R.cannon.range / R.cannon.speed });
    shove(p, -ax, -ay, R.cannon.recoil);
    state.events.push({ type: 'fire', player: id, roof: CANNON });
  }
  if (kind === GUN) {
    p.roof = p.energy >= R.gun.cost;
    if (ready && pay(p, R.gun.cost)) {
      p.waits[ROOF] = tick + R.gun.wait;
      const off = (nextRandom(state) + nextRandom(state) - 1) * R.gun.spread;
      const long = Math.sqrt(1 + off * off);
      const [x, y] = [(ax + ay * off) / long, (ay - ax * off) / long];
      const hit = ray(state, p.x, p.y, x, y, R.gun.range, id);
      const at = { x: p.x + x * hit.d, y: p.y + y * hit.d };
      state.events.push({ type: 'fire', player: id, roof: GUN }, { type: 'ray', player: id, ...from, tx: at.x, ty: at.y, hit: hit.player >= 0 });
      if (hit.player >= 0) hurt(state, hit.player, id, R.gun.damage, 'gun', p.x, p.y);
      if (hit.barrel >= 0) light(state, hit.barrel, id);
    }
  }
  if (kind === WATER && pay(p, R.water.cost)) {
    p.roof = true;
    const target = inCone(state, id, ax, ay, R.water.range, R.water.cone);
    for (const spot of state.spots) {
      const d = gap(p, spot);
      if ((spot.kind === 'fire' || spot.kind === 'oil') && d < R.water.range && (d < spot.r || ((spot.x - p.x) * ax + (spot.y - p.y) * ay) / d > R.water.cone)) spot.until -= spot.kind === 'fire' ? 30 : 8;
    }
    p.burning = Math.min(p.burning, tick + 20);
    if (tick < p.blind) p.blind -= 5;
    if (target >= 0) {
      const q = state.players[target]!;
      shove(q, ax, ay, R.water.push);
      q.burning = 0;
      if (tick < q.blind) q.blind -= 8;
      // Po oleju woda spływa, ale go zmywa.
      if (tick < q.oily) q.oily -= 4;
      else q.wet = tick + R.water.wet;
      hurt(state, target, id, R.water.damage, 'water', p.x, p.y);
    }
  }
  if (kind === MAGNET && pay(p, R.magnet.cost)) {
    p.roof = true;
    const target = inCone(state, id, ax, ay, R.magnet.range, R.magnet.cone);
    p.held = target;
    if (target >= 0) {
      const q = state.players[target]!;
      pull(p, q, R.magnet.pull);
      // Magnes wyrywa harpun, nieważne czyj.
      for (const [other, one] of state.players.entries()) if (one.hooked === target || (other === target && one.hooked >= 0)) one.hooked = -1;
      hurt(state, target, id, R.magnet.tear, 'hook', p.x, p.y, { share: 1, body: 0.15 });
    }
  }
  if (kind === HARPOON && ready && p.hooked < 0 && pay(p, R.harpoon.cost)) {
    p.waits[ROOF] = tick + R.harpoon.wait;
    state.shots.push({ kind: 'hook', by: id, ...from, vx: ax * R.harpoon.speed, vy: ay * R.harpoon.speed, left: R.harpoon.range / R.harpoon.speed });
    state.events.push({ type: 'fire', player: id, roof: HARPOON });
  }
  if (kind === SOUP && ready && pay(p, R.soup.cost)) {
    p.waits[ROOF] = tick + R.soup.wait;
    state.shots.push({ kind: 'soup', by: id, ...from, vx: ax * R.soup.speed, vy: ay * R.soup.speed, left: R.soup.range / R.soup.speed });
    state.events.push({ type: 'fire', player: id, roof: SOUP });
  }
  if (kind === MORTAR && ready && pay(p, R.mortar.cost)) {
    p.waits[ROOF] = tick + R.mortar.wait;
    const at = mortarAt(state, id);
    state.junk.push({ by: id, ...at, at: tick + R.mortar.fall, look: -1 });
    shove(p, -ax, -ay, 0.03);
    state.events.push({ type: 'fire', player: id, roof: MORTAR });
  }
  if (kind === COIL && ready && p.energy >= R.coil.cost) {
    const first = inCone(state, id, ax, ay, R.coil.range, R.coil.cone);
    if (first < 0) {
      // Trzymany w powietrzu iskrzy, ale nic nie kosztuje.
      p.roof = true;
      return;
    }
    pay(p, R.coil.cost);
    p.waits[ROOF] = tick + R.coil.wait;
    const path = [first];
    while (path.length <= R.coil.hops) {
      const from = state.players[path.at(-1)!]!;
      let next = -1;
      let near: number = R.coil.hop;
      state.players.forEach((q, other) => {
        if (other === id || path.includes(other) || !open(state, q)) return;
        const d = gap(from, q);
        if (d < near) [next, near] = [other, d];
      });
      if (next < 0) break;
      path.push(next);
    }
    state.events.push({ type: 'arc', player: id, path });
    path.forEach((other, i) => {
      const q = state.players[other]!;
      const k = (tick < q.wet ? R.coil.wet : 1) * (i ? R.coil.fade : 1);
      drain(state, other, id, R.coil.drain * k);
      if (tick < q.wet) q.stun = Math.max(q.stun, tick + R.coil.stun);
      const at = i ? state.players[path[i - 1]!]! : p;
      hurt(state, other, id, R.coil.damage * k, 'coil', at.x, at.y);
    });
  }
}

/** Gdzie spadnie pocisk z moździerza: trochę przed celem, a gdy nikogo nie ma, to dwadzieścia metrów przed lufą. Sterty mu nie przeszkadzają. */
export function mortarAt(state: ScrapState, id: number): Point {
  const p = state.players[id]!;
  const { ax, ay } = p;
  const half = halfOf(state) - 1;
  let at = { x: p.x + ax * R.mortar.blind, y: p.y + ay * R.mortar.blind };
  let best = 0;
  state.players.forEach((q, other) => {
    if (other === id || !open(state, q) || smokeAt(state, q)) return;
    const d = gap(p, q);
    const aim = ((q.x - p.x) * ax + (q.y - p.y) * ay) / (d || 1);
    if (d < R.mortar.least || d > R.mortar.range || aim < R.mortar.cone || aim <= best) return;
    best = aim;
    at = { x: q.x + q.vx * R.mortar.fall * R.mortar.lead, y: q.y + q.vy * R.mortar.fall * R.mortar.lead };
  });
  return { x: clamp(at.x, -half, half), y: clamp(at.y, -half, half) };
}

/** Ciągnie `q` przed maskę `p`, a `p` trochę do niego, każdego według masy. */
function pull(p: Player, q: Player, force: number): void {
  const goal = { x: p.x + p.hx * 3, y: p.y + p.hy * 3 };
  const d = gap(goal, q);
  if (d < 0.4) return;
  const [x, y] = [(goal.x - q.x) / d, (goal.y - q.y) / d];
  const strong = p.car[CHASSIS] === TRACTOR;
  shove(q, x, y, force * 1.5 * (strong ? R.tractor.pull : 1));
  shove(p, -x, -y, force * 0.35 * (strong ? R.tractor.own : 1));
}

function front(state: ScrapState, id: number, on: boolean): void {
  const p = state.players[id]!;
  const { tick } = state;
  p.front = false;
  if (p.parts[FRONT]! <= 0) return;
  const kind = p.car[FRONT];
  if (kind === CLAWS) return claws(state, id, on);
  if (kind === DRILL) p.grind = Math.max(0, p.grind - 1);
  if (kind === SPIKES && p.hooked >= 0 && touching(state, id, 0.9).includes(p.hooked)) hurt(state, p.hooked, id, R.skewer, 'ram', p.x, p.y);
  if (!on) return;
  if (kind === SAW && pay(p, R.saw.cost)) {
    p.front = true;
    for (const other of touching(state, id, R.saw.reach)) {
      const q = state.players[other]!;
      hurt(state, other, id, R.saw.damage * (p.held === other ? R.pinned : 1), 'saw', p.x + p.hx * R.car.nose, p.y + p.hy * R.car.nose);
      // Piła trzyma: trudniej się wyrwać.
      q.vx = p.vx + (q.vx - p.vx) * R.saw.drag;
      q.vy = p.vy + (q.vy - p.vy) * R.saw.drag;
    }
  }
  if (kind === DRILL && pay(p, R.drill.cost)) {
    p.front = true;
    for (const other of touching(state, id, R.drill.reach)) {
      const q = state.players[other]!;
      p.grind = Math.min(R.drill.ticks, p.grind + 2);
      const damage = R.drill.damage + (R.drill.more * p.grind) / R.drill.ticks;
      hurt(state, other, id, damage * (p.held === other ? R.pinned : 1), 'drill', p.x + p.hx * R.car.nose, p.y + p.hy * R.car.nose, { pierce: true });
      q.vx = p.vx + (q.vx - p.vx) * R.drill.drag;
      q.vy = p.vy + (q.vy - p.vy) * R.drill.drag;
    }
  }
  if (kind === FIST && tick >= p.waits[FRONT]! && pay(p, R.fist.cost)) {
    p.waits[FRONT] = tick + R.fist.wait;
    state.events.push({ type: 'punch', player: id });
    const tip = { x: p.x + p.hx * (R.car.nose + 1.4), y: p.y + p.hy * (R.car.nose + 1.4) };
    for (const other of touching(state, id, R.fist.reach)) {
      const q = state.players[other]!;
      shove(q, p.hx, p.hy, R.fist.knock);
      q.spin = clamp(q.spin + ((tip.x - q.x) * p.hy - (tip.y - q.y) * p.hx) * 0.06, -0.12, 0.12);
      hurt(state, other, id, R.fist.damage, 'fist', tip.x, tip.y);
    }
    shove(p, -p.hx, -p.hy, R.fist.recoil);
    pressAt(state, tip, 0.8, id);
    lightAround(state, tip, 1, id);
  }
  if (kind === FLAME && pay(p, R.flame.cost)) {
    p.front = true;
    const inside = (at: Point, more = 0) => {
      const d = gap(p, at);
      return d < R.flame.range + more && ((at.x - p.x) * p.hx + (at.y - p.y) * p.hy) / (d || 1) > R.flame.cone;
    };
    state.players.forEach((q, other) => {
      if (other === id || !open(state, q) || !inside(q, R.car.r)) return;
      const d = gap(p, q);
      if (ray(state, p.x, p.y, (q.x - p.x) / d, (q.y - p.y) / d, d, id).player !== other) return;
      ignite(state, other, id);
      hurt(state, other, id, R.flame.damage, 'flame', p.x, p.y);
    });
    for (const spot of state.spots) if (spot.kind === 'oil' && inside(spot, spot.r)) kindle(state, spot, id);
    state.barrels.forEach((barrel, k) => inside(barrel) && light(state, k, id));
  }
  if (kind === PROD && tick >= p.waits[FRONT]! && p.energy >= R.prod.cost) {
    const near = touching(state, id, R.prod.reach);
    p.front = true;
    if (!near.length) return;
    pay(p, R.prod.cost);
    p.waits[FRONT] = tick + R.prod.wait;
    for (const other of near) {
      const q = state.players[other]!;
      const wet = tick < q.wet;
      const k = wet ? R.prod.wet : 1;
      q.stun = Math.max(q.stun, tick + R.prod.stun * k * (has(q, SIDES, RUBBER) ? R.rubber.take : 1));
      drain(state, other, id, R.prod.drain * k);
      state.events.push({ type: 'zap', player: other, by: id, wet });
      hurt(state, other, id, R.prod.damage * k, 'prod', p.x, p.y);
    }
  }
}

/** Szczypce trzymają, dopóki trzyma się przycisk. Złapany nie jedzie, ale strzelać może. */
function claws(state: ScrapState, id: number, on: boolean): void {
  const p = state.players[id]!;
  const { tick } = state;
  if (p.grab >= 0) {
    const q = state.players[p.grab]!;
    if (!on || tick >= p.grabUntil || !open(state, q) || !open(state, p) || tick < q.boost || gap(p, q) > 7 || !pay(p, R.claws.hold)) {
      if (open(state, q)) shove(q, p.hx, p.hy, R.claws.throw);
      p.grab = -1;
      p.waits[FRONT] = tick + R.claws.wait;
      return;
    }
    p.front = true;
    const far = R.car.nose + 1.9;
    q.vx = p.vx + (p.x + p.hx * far - q.x) * R.claws.pull;
    q.vy = p.vy + (p.y + p.hy * far - q.y) * R.claws.pull;
    q.gripped = tick + 2;
    hurt(state, p.grab, id, R.claws.damage, 'claws', p.x + p.hx * R.car.nose, p.y + p.hy * R.car.nose);
    return;
  }
  if (!on || tick < p.waits[FRONT]! || p.energy < R.claws.cost) return;
  p.front = true;
  const [other] = touching(state, id, R.claws.reach).filter((k) => state.players[k]!.gripped < tick);
  if (other === undefined) return;
  pay(p, R.claws.cost);
  p.grab = other;
  p.grabUntil = tick + R.claws.ticks;
  state.events.push({ type: 'grab', player: other, by: id });
}

export function ignite(state: ScrapState, id: number, by: number): void {
  const p = state.players[id]!;
  if (state.tick < p.wet) {
    p.wet -= 6;
    return;
  }
  p.burning = state.tick + R.flame.burn * (has(p, SIDES, RUBBER) ? R.rubber.take : 1);
  p.lit = by;
}

/** Olej się zapala, a od niego każda kałuża, która go dotyka. */
export function kindle(state: ScrapState, spot: Spot, by: number): void {
  spot.kind = 'fire';
  spot.by = by;
  spot.since = state.tick;
  spot.until = Math.min(spot.until, state.tick + 420);
  state.events.push({ type: 'ignite', x: spot.x, y: spot.y });
  for (const other of state.spots) if (other.kind === 'oil' && gap(other, spot) < other.r + spot.r) kindle(state, other, by);
}

function rear(state: ScrapState, id: number): void {
  const p = state.players[id]!;
  const { tick } = state;
  if (p.parts[REAR]! <= 0 || tick < p.waits[REAR]!) return;
  const kind = p.car[REAR]!;
  const back = { x: p.x - p.hx * 3.2, y: p.y - p.hy * 3.2 };
  const drop = (spot: 'oil' | 'mine' | 'smoke', r: number, ticks: number) => state.spots.push({ kind: spot, by: id, ...back, r, since: tick, until: tick + ticks });
  const use = (cost: number, wait: number) => {
    if (!pay(p, cost)) return false;
    p.waits[REAR] = tick + wait;
    state.events.push({ type: 'rear', player: id, rear: kind });
    return true;
  };
  if (kind === OIL && use(R.oil.cost, R.oil.wait)) drop('oil', R.oil.r, R.oil.ticks);
  if (kind === MINES && use(R.mines.cost, R.mines.wait)) {
    const mine = state.spots.filter((s) => s.kind === 'mine' && s.by === id);
    if (mine.length >= R.mines.most) mine[0]!.until = tick;
    drop('mine', R.mines.r, R.mines.ticks);
  }
  if (kind === SMOKE && use(R.smoke.cost, R.smoke.wait)) {
    state.spots.push({ kind: 'smoke', by: id, x: p.x, y: p.y, r: R.smoke.r, since: tick, until: tick + R.smoke.ticks });
    for (const q of state.players) if (q.hooked === id) q.hooked = -1;
  }
  if (kind === ROCKET && use(R.rocket.cost, R.rocket.wait)) {
    p.boost = tick + R.rocket.ticks;
    state.players.forEach((q, other) => {
      if (other === id || !open(state, q) || gap(q, { x: p.x - p.hx * R.rocket.burn, y: p.y - p.hy * R.rocket.burn }) > 3.4) return;
      ignite(state, other, id);
      hurt(state, other, id, R.rocket.heat, 'flame', p.x, p.y);
    });
  }
  if (kind === SPRING && use(R.spring.cost, R.spring.wait)) {
    Object.assign(p, { hop: true, airAt: tick, airUntil: tick + R.spring.ticks, airBy: id, hooked: -1, grab: -1 });
    p.vx += p.hx * R.spring.push;
    p.vy += p.hy * R.spring.push;
  }
  if (kind === TOOLS && use(R.tools.cost, R.tools.wait)) {
    p.hp = Math.min(fullHp(p), p.hp + R.tools.hp);
    let worst = -1;
    for (let slot = FRONT; slot < SLOTS.length; slot++) if (p.parts[slot]! < R.partHp[slot]! * R.tools.part && (worst < 0 || p.parts[slot]! < p.parts[worst]!)) worst = slot;
    if (worst >= 0) p.parts[worst] = R.partHp[worst]! * R.tools.part;
    state.events.push({ type: 'fix', player: id, slot: worst });
  }
}

// ——— Ruch ———

function drive(state: ScrapState, id: number, input: Input): void {
  const p = state.players[id]!;
  const { tick } = state;
  const { top, acc, turn: bend, grip, pivot } = driveOf(p);
  const broken = p.parts[ENGINE]! <= 0;
  const wild = has(p, ENGINE, MOONSHINE) ? battered(p) : 0;
  const choked = has(p, ENGINE, ELECTRIC) && tick < p.wet ? R.electric.wet : 1;
  const race = has(p, ENGINE, RACE);
  const up = tick >= p.tipped;
  const live = awake(state, p) && state.phase === 'fight';
  const load = loadOf(p);
  const gas = live && tick >= p.gripped && !p.stall ? clamp(input.gas, -1, 1) : 0;
  const steer = live && tick >= p.gripped && !(p.stall && pivot) ? clamp(input.steer, -1, 1) : 0;
  let along = p.vx * p.hx + p.vy * p.hy;
  let side = p.vx * p.hy - p.vy * p.hx;
  const slick = tick < p.oily && p.car[CHASSIS] !== TRACKS && !floats(p);
  const boosted = tick < p.boost;
  if (up) {
    const most = top * (0.72 + 0.28 * load) * (boosted ? R.rocket.top : 1) * (broken ? 0.82 : 1) * (race ? R.race.top : 1) * (1 + wild * R.moonshine.top) * (0.6 + 0.4 * choked);
    const push = acc * (0.55 + 0.45 * load) * (slick ? 0.45 : 1) * (broken ? 0.75 : 1) * (race ? R.race.acc : 1) * (has(p, ENGINE, DIESEL) ? R.diesel.acc : 1) * (1 + wild * R.moonshine.acc) * choked;
    if (gas * along < 0) along += clamp(-along, -push * 2.4, push * 2.4);
    else if (gas && Math.abs(along) < most * (gas < 0 ? 0.55 : 1)) along += gas * push;
    else along *= gas ? 0.985 : 0.988;
    if (boosted) along += R.rocket.push;
    side *= 1 - (slick ? R.oil.grip : grip);
    const pace = pivot ? 1 : clamp(along / 0.09, -1, 1);
    turn(p, steer * bend * pace * (slick ? 1.25 : 1) * (0.7 + 0.3 * load) + p.spin);
  } else {
    along *= 0.955;
    side *= 0.955;
    turn(p, p.spin);
  }
  p.spin *= slick ? 0.965 : 0.9;
  p.vx = p.hx * along + p.hy * side;
  p.vy = p.hy * along - p.hx * side;
  p.x += p.vx;
  p.y += p.vy;
}

export const ends = (p: Player): Point[] => [1, -1].map((side) => ({ x: p.x + p.hx * R.car.long * side, y: p.y + p.hy * R.car.long * side }));

/** Uderzenie w coś, co się nie rusza. (nx, ny) to kierunek od przeszkody. */
function bounce(state: ScrapState, id: number, at: Point, nx: number, ny: number, deep: number, wall: number): void {
  const p = state.players[id]!;
  p.x += nx * deep;
  p.y += ny * deep;
  const into = -(p.vx * nx + p.vy * ny) + wall;
  if (into <= 0) return;
  const soft = has(p, SIDES, TYRES);
  const back = 1 + (soft ? R.tyres.bounce : R.ram.bounce);
  p.vx += nx * into * back;
  p.vy += ny * into * back;
  const arm = (at.x - p.x) * ny - (at.y - p.y) * nx;
  p.spin = clamp(p.spin - arm * into * 0.12, -0.12, 0.12);
  if (into < R.ram.least * 1.9) return;
  state.events.push({ type: 'bump', player: id, other: -1, power: into, x: at.x - nx * R.car.r, y: at.y - ny * R.car.r });
  hurt(state, id, credit(state, p), Math.min(R.ram.wall, (into - R.ram.least * 1.9) * R.ram.power * 0.45 * (soft ? R.tyres.wall : 1)), 'wall', at.x - nx * R.car.r, at.y - ny * R.car.r);
}

function bounds(state: ScrapState, id: number): void {
  const p = state.players[id]!;
  const half = halfOf(state);
  const yard = YARDS[state.yard]!;
  const moving = state.phase === 'fight' && half < yard.half ? (yard.half - yard.squeezed) / R.yard.squeezeTicks : 0;
  for (const side of [0, 1]) {
    const at = () => ends(p)[side]!;
    for (const pile of pilesOf(state)) {
      if (!standing(pile, half)) continue;
      const end = at();
      const d = gap(end, pile);
      const deep = pile.r + R.car.r - d;
      if (deep > 0) bounce(state, id, end, (end.x - pile.x) / (d || 1), (end.y - pile.y) / (d || 1), deep, 0);
    }
    state.barrels.forEach((barrel, k) => {
      const end = at();
      const d = gap(end, barrel);
      const deep = BARREL.r + R.car.r - d;
      if (deep <= 0) return;
      const [nx, ny] = [(end.x - barrel.x) / (d || 1), (end.y - barrel.y) / (d || 1)];
      // Kto w beczkę walnie, a nie tylko się otrze, ten wylatuje razem z nią.
      if (-(p.vx * nx + p.vy * ny) > BARREL.speed) light(state, k, Math.max(credit(state, p), -1) < 0 ? id : credit(state, p));
      bounce(state, id, end, nx, ny, deep, 0);
    });
    for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const end = at();
      const deep = R.car.r - (end.x * nx + end.y * ny + half);
      if (deep > 0) bounce(state, id, end, nx, ny, deep, moving);
    }
  }
}

function collide(state: ScrapState, one: number, two: number): void {
  const a = state.players[one]!;
  const b = state.players[two]!;
  if (a.grab === two || b.grab === one) return;
  if (gap(a, b) > 2 * (R.car.long + R.car.r)) return;
  let best = { deep: 0, x: 0, y: 0, nx: 0, ny: 0 };
  for (const s of ends(a)) for (const t of ends(b)) {
    const d = gap(s, t);
    const deep = 2 * R.car.r - d;
    if (deep > best.deep) best = { deep, x: (s.x + t.x) / 2, y: (s.y + t.y) / 2, nx: (t.x - s.x) / (d || 1), ny: (t.y - s.y) / (d || 1) };
  }
  if (!best.deep) return;
  const { deep, x, y, nx, ny } = best;
  const [ma, mb] = [massOf(a), massOf(b)];
  const all = ma + mb;
  a.x -= (nx * deep * mb) / all;
  a.y -= (ny * deep * mb) / all;
  b.x += (nx * deep * ma) / all;
  b.y += (ny * deep * ma) / all;
  const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (speed <= 0) return;
  const soft = has(a, SIDES, TYRES) || has(b, SIDES, TYRES);
  const impulse = ((1 + (soft ? R.tyres.bounce : R.ram.bounce)) * speed * ma * mb) / all;
  a.vx -= (nx * impulse) / ma;
  a.vy -= (ny * impulse) / ma;
  b.vx += (nx * impulse) / mb;
  b.vy += (ny * impulse) / mb;
  const twist = (p: Player, mass: number, way: number) => {
    const arm = (x - p.x) * ny - (y - p.y) * nx;
    p.spin = clamp(p.spin + (way * arm * impulse * 0.16) / mass, -0.13, 0.13);
  };
  twist(a, ma, -1);
  twist(b, mb, 1);
  if (speed < R.ram.least) return;
  state.events.push({ type: 'bump', player: one, other: two, power: speed, x, y });
  const facing = [(nx * a.hx + ny * a.hy) > 0.72, -(nx * b.hx + ny * b.hy) > 0.72] as const;
  const force = (speed - R.ram.least) * R.ram.power;
  const strike = (id: number, other: number, nose: boolean, theirs: boolean, share: number) => {
    const p = state.players[id]!;
    const q = state.players[other]!;
    // Kto jedzie przodem, ten boli, a nie jego.
    let damage = force * share * 2 * (nose ? R.ram.nose : 1);
    if (theirs && has(q, FRONT, SPIKES)) damage = damage * R.ram.spikes + R.ram.spikesFlat;
    if (nose && has(p, FRONT, SPIKES)) damage *= R.ram.spikesTake;
    if (has(p, SIDES, TYRES)) damage *= R.tyres.take;
    if (theirs && has(q, FRONT, WEDGE) && speed > (nose ? R.wedge.head : R.wedge.speed) && massOf(p) < massOf(q) * R.wedge.mass && state.tick >= p.steady) {
      p.tipped = state.tick + R.wedge.ticks;
      p.steady = p.tipped + R.wedge.safe;
      p.hooked = -1;
      damage += R.wedge.damage;
      state.events.push({ type: 'flip', player: id, by: other });
    }
    hurt(state, id, other, Math.min(R.ram.most, damage), 'ram', x, y);
  };
  strike(one, two, facing[0], facing[1], mb / all);
  strike(two, one, facing[1], facing[0], ma / all);
}

// ——— To, co leży i leci ———

function fly(state: ScrapState): void {
  const half = halfOf(state);
  state.shots = state.shots.filter((shot) => {
    const speed = Math.sqrt(shot.vx * shot.vx + shot.vy * shot.vy);
    const [x, y] = [shot.vx / speed, shot.vy / speed];
    const hit = ray(state, shot.x, shot.y, x, y, speed, shot.by, 0.2);
    shot.x += x * hit.d;
    shot.y += y * hit.d;
    shot.left--;
    const stopped = hit.d < speed - 1e-6;
    if (shot.kind === 'shell' && (stopped || shot.left <= 0)) {
      state.events.push({ type: 'boom', x: shot.x, y: shot.y, what: 'shell' });
      if (hit.player >= 0) {
        shove(state.players[hit.player]!, x, y, R.cannon.knock);
        hurt(state, hit.player, shot.by, R.cannon.damage, 'shell', shot.x - x, shot.y - y);
      }
      blast(state, shot.x, shot.y, R.cannon.radius, R.cannon.splash, R.cannon.knock * 0.6, shot.by, 'shell', hit.player);
      for (const spot of state.spots) if (spot.kind === 'oil' && gap(spot, shot) < spot.r + 1) kindle(state, spot, shot.by);
      lightAround(state, shot, R.cannon.radius, shot.by);
      pressAt(state, shot, 1, shot.by);
      return false;
    }
    if (shot.kind === 'soup' && (stopped || shot.left <= 0)) {
      state.events.push({ type: 'splat', player: hit.player, x: shot.x, y: shot.y });
      if (hit.player >= 0) {
        const q = state.players[hit.player]!;
        q.blind = Math.max(q.blind, state.tick + R.soup.blind);
        shove(q, x, y, R.soup.knock);
        hurt(state, hit.player, shot.by, R.soup.damage, 'soup', shot.x - x, shot.y - y);
      }
      return false;
    }
    if (shot.kind === 'hook' && stopped) {
      const by = state.players[shot.by]!;
      if (hit.player >= 0 && isIn(by) && by.parts[ROOF]! > 0) {
        by.hooked = hit.player;
        by.rope = state.tick + R.harpoon.ticks;
        state.events.push({ type: 'hook', player: hit.player, by: shot.by });
        hurt(state, hit.player, shot.by, R.harpoon.damage, 'hook', shot.x - x, shot.y - y);
      }
      return false;
    }
    return shot.left > 0 && Math.max(Math.abs(shot.x), Math.abs(shot.y)) <= half;
  });
  state.players.forEach((p, id) => {
    if (p.hooked < 0) return;
    const q = state.players[p.hooked]!;
    if (!isIn(p) || !isIn(q) || state.tick > p.rope || gap(p, q) > R.harpoon.range + 6) {
      p.hooked = -1;
      state.events.push({ type: 'snap', player: id });
    } else pull(p, q, R.harpoon.pull);
  });
}

function lie(state: ScrapState): void {
  const { tick } = state;
  for (const spot of state.spots) {
    if (tick >= spot.until || spot.kind === 'smoke') continue;
    state.players.forEach((p, id) => {
      if (!open(state, p) || floats(p)) return;
      const near = gap(p, spot);
      if (spot.kind === 'mine') {
        if (tick - spot.since < R.mines.arm || near > R.car.r + 1 || tick >= spot.until) return;
        spot.until = tick;
        state.events.push({ type: 'boom', x: spot.x, y: spot.y, what: 'mine' });
        blast(state, spot.x, spot.y, spot.r, R.mines.damage, R.mines.knock, spot.by, 'mine');
        return;
      }
      if (near > spot.r + 0.5) return;
      if (spot.kind === 'oil' && p.car[CHASSIS] !== TRACKS) {
        // Pierwszy wjazd zakręca autem.
        if (tick >= p.oily) p.spin += (nextRandom(state) < 0.5 ? -1 : 1) * 0.035;
        p.oily = tick + R.oil.oily;
        p.wet = 0;
        if (spot.by !== id && tick - p.byAt > 60) Object.assign(p, { by: spot.by, byAt: tick });
      }
      if (spot.kind === 'fire') {
        ignite(state, id, spot.by);
        hurt(state, id, spot.by, R.burn.spot, 'fire', p.x, p.y, { share: 0.3 });
      }
      // Płonący, który wjedzie w olej, podpala go pod sobą.
      if (spot.kind === 'oil' && tick < p.burning) kindle(state, spot, p.lit);
    });
  }
  state.spots = state.spots.filter((spot) => tick < spot.until);
  state.players.forEach((p, id) => {
    if (!isIn(p) || tick >= p.burning) return;
    hurt(state, id, p.lit, tick < p.oily ? R.burn.oily : R.burn.damage, 'fire', p.x, p.y, { share: 0.3 });
  });
}

/** Rozbity siedzi w dźwigu: ma cień na placu i co kilka sekund zrzuca złom. */
function crane(state: ScrapState, id: number, input: Input): void {
  const p = state.players[id]!;
  const half = halfOf(state);
  if (p.how === 'wreck') {
    p.vx *= 0.93;
    p.vy *= 0.93;
    p.x += p.vx;
    p.y += p.vy;
    if (state.tick - p.since >= 75) Object.assign(p, { how: 'crane', since: state.tick, vx: 0, vy: 0, spin: 0 });
    return;
  }
  const whole = wholeOf(state);
  const goal = { x: clamp(input.x, -1, 1) * whole, y: clamp(input.y, -1, 1) * whole };
  const d = gap(p, goal);
  const go = Math.min(d, R.crane.speed);
  if (d > 0.01) {
    p.x += ((goal.x - p.x) / d) * go;
    p.y += ((goal.y - p.y) / d) * go;
  }
  p.x = clamp(p.x, -half, half);
  p.y = clamp(p.y, -half, half);
  if (!input.roof || state.tick < p.waits[ROOF]!) return;
  p.waits[ROOF] = state.tick + R.crane.wait;
  state.junk.push({ by: id, x: p.x, y: p.y, at: state.tick + R.crane.fall, look: Math.floor(nextRandom(state) * 4) });
  state.events.push({ type: 'drop', player: id, x: p.x, y: p.y });
}

function fall(state: ScrapState): void {
  state.junk = state.junk.filter((junk) => {
    if (state.tick < junk.at) return true;
    if (junk.look < 0) {
      state.events.push({ type: 'boom', x: junk.x, y: junk.y, what: 'mortar' });
      blast(state, junk.x, junk.y, R.mortar.r, R.mortar.damage, R.mortar.knock, junk.by, 'mortar');
      for (const spot of state.spots) if (spot.kind === 'oil' && gap(spot, junk) < spot.r + 1) kindle(state, spot, junk.by);
      lightAround(state, junk, R.mortar.r, junk.by);
      pressAt(state, junk, 1, junk.by);
      return false;
    }
    const near = state.players.filter((p, id) => id !== junk.by && open(state, p) && gap(p, junk) < R.crane.r + R.car.r);
    for (const p of near) p.stun = Math.max(p.stun, state.tick + R.crane.stun);
    const hits = blast(state, junk.x, junk.y, R.crane.r, R.crane.damage, R.crane.knock, junk.by, 'junk');
    state.players[junk.by]!.points += hits * R.points.junk;
    state.players[junk.by]!.crushed += hits;
    lightAround(state, junk, R.crane.r, junk.by);
    pressAt(state, junk, R.crane.r, junk.by);
    state.events.push({ type: 'junk', x: junk.x, y: junk.y, hits, by: junk.by });
    return false;
  });
}

/** Wisi: leci tam, dokąd go niesie, i nic nie zrobi z kołami. */
function hang(state: ScrapState, p: Player): void {
  p.x += p.vx;
  p.y += p.vy;
  // Na magnesie zwalnia, a w skoku leci dalej, tylko nie za ścianę.
  if (!p.hop) {
    p.vx *= 0.97;
    p.vy *= 0.97;
  }
  const edge = halfOf(state) - R.car.nose;
  p.x = clamp(p.x, -edge, edge);
  p.y = clamp(p.y, -edge, edge);
  turn(p, p.spin);
  p.oily = Math.min(p.oily, state.tick);
}

// ——— Tick ———

function fight(state: ScrapState, inputs: readonly Input[]): void {
  const { tick } = state;
  if (tick === state.phaseEndsAt - R.yard.squeezeTicks) state.events.push({ type: 'squeeze' });
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    if (!isIn(p)) return crane(state, id, input);
    if (has(p, ENGINE, ELECTRIC)) p.energy += tick < p.wet ? 0 : R.energy.regen * (R.electric.regen - 1);
    p.energy = Math.min(fullEnergy(p), p.energy + R.energy.regen * (p.kit ? R.kit.regen : 1));
    const long = Math.sqrt(input.x * input.x + input.y * input.y);
    if (long > 0.1) {
      p.ax = input.x / long;
      p.ay = input.y / long;
    }
    const pressed = input.rear && !p.space;
    p.space = input.rear;
    const dead = p.stall > 0;
    if (dead) crank(state, p, id, pressed);
    const live = awake(state, p);
    roof(state, id, live && input.roof);
    if (!isIn(p)) return;
    front(state, id, live && input.front);
    if (live && input.rear && !dead && !aloft(state, p)) rear(state, id);
    if (aloft(state, p)) return hang(state, p);
    drive(state, id, input);
    // Rakieta podpala to, co z tyłu.
    if (tick < p.boost) for (const spot of state.spots) if (spot.kind === 'oil' && gap(spot, { x: p.x - p.hx * R.rocket.burn, y: p.y - p.hy * R.rocket.burn }) < spot.r) kindle(state, spot, id);
  });
  for (let a = 0; a < state.players.length; a++) for (let b = a + 1; b < state.players.length; b++) if (open(state, state.players[a]!) && open(state, state.players[b]!)) collide(state, a, b);
  state.players.forEach((p, id) => open(state, p) && bounds(state, id));
  state.players.forEach((_, id) => {
    roll(state, id);
    swing(state, id);
  });
  run(state);
  fly(state);
  lie(state);
  fall(state);
  const left = state.players.filter(isIn).length;
  if (left <= 1) state.phaseEndsAt = Math.min(state.phaseEndsAt, tick + 45);
}

function rest(state: ScrapState): void {
  state.players.forEach((p, id) => {
    if (!isIn(p)) return;
    p.points += R.points.alive;
    p.survived++;
    p.roof = p.front = false;
    state.events.push({ type: 'alive', player: id });
  });
  state.phase = 'rest';
  state.phaseEndsAt = state.tick + R.restTicks;
  state.events.push({ type: 'rest' });
}

export function step(state: ScrapState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'build') build(state, inputs);
  if (state.phase === 'fight') fight(state, inputs);
  if (state.phase === 'rest') state.players.forEach((p, id) => isIn(p) && (drive(state, id, IDLE_INPUT), bounds(state, id)));
  if (state.tick < state.phaseEndsAt) return;
  const { phase } = state;
  if (phase === 'build') {
    lineUp(state);
    state.phase = 'ready';
    state.phaseEndsAt = state.tick + R.readyTicks;
    state.events.push({ type: 'ready', battle: state.battle });
  } else if (phase === 'ready') {
    state.phase = 'fight';
    if (!state.battle) state.startedAt = state.tick;
    state.phaseEndsAt = state.tick + R.fightTicks;
    state.events.push({ type: 'start' });
  } else if (phase === 'fight') rest(state);
  else if (state.battle >= R.battles - 1) {
    state.phase = 'over';
    state.events.push({ type: 'over' });
  } else {
    openSwap(state);
    state.phase = 'build';
    state.phaseEndsAt = Math.max(...state.players.map((p) => p.lockAt));
  }
}
