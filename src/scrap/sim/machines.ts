import { RULES as R } from '../data/rules.ts';
import { BARREL, BEAM, BUTTON, GRILL, HOIST, LIFT, MACHINES, PRESS, SPIN, YARDS, type Machine } from '../data/yards.ts';
import { aloft, blast, gap, halfOf, hurt, ignite, isIn, kindle, massOf, shove, turn } from './scrap.ts';
import type { Player, ScrapState } from './types.ts';

type Point = { x: number; y: number };
export const machinesOf = (state: ScrapState): readonly Machine[] => YARDS[state.yard]!.machines;
/** Prasa, która dojechała do maszyny albo przycisku, już je zgarnęła. */
export const works = (state: ScrapState, at: Point): boolean => Math.max(Math.abs(at.x), Math.abs(at.y)) < halfOf(state) + 0.5;

/** `warn` to syrena przed startem, a `age` liczy się od wciśnięcia. */
export function phaseOf(state: ScrapState, k: number): { phase: 'idle' | 'warn' | 'on'; age: number } {
  const { at } = state.machines[k]!;
  const { warn, on } = MACHINES[machinesOf(state)[k]!.kind]!;
  const age = state.tick - at;
  return { phase: at < 0 || age >= warn + on ? 'idle' : age < warn ? 'warn' : 'on', age };
}

/** Czy to miejsce jest w zasięgu maszyny. */
export function inZone({ kind, x, y, hx, hy }: Machine, at: Point, more = 0): boolean {
  const { long, wide } = MACHINES[kind]!;
  if (kind === BEAM || kind === LIFT) return gap({ x, y }, at) < long + more;
  return Math.abs((at.x - x) * hx + (at.y - y) * hy) < long + more && Math.abs((at.x - x) * hy - (at.y - y) * hx) < wide + more;
}

function start(state: ScrapState, k: number, by: number): void {
  const machine = machinesOf(state)[k]!;
  const engine = state.machines[k]!;
  if (state.tick < engine.next || !works(state, machine)) return;
  Object.assign(engine, { by, at: state.tick, next: state.tick + MACHINES[machine.kind]!.wait });
  state.events.push({ type: 'machine', machine: k, by });
}

/** Wciska każdy przycisk w tym kole. */
export function pressAt(state: ScrapState, at: Point, r: number, by: number): void {
  machinesOf(state).forEach(({ buttons }, k) => {
    for (const [x, y] of buttons) if (works(state, { x, y }) && gap(at, { x, y }) < r + BUTTON) start(state, k, by);
  });
}

// ——— Beczki ———

export function light(state: ScrapState, k: number, by: number): void {
  const barrel = state.barrels[k]!;
  if (barrel.at) return;
  barrel.at = state.tick + BARREL.fuse;
  barrel.by = by;
}
export function lightAround(state: ScrapState, at: Point, r: number, by: number): void {
  state.barrels.forEach((barrel, k) => gap(barrel, at) < r + BARREL.r && light(state, k, by));
}

function barrels(state: ScrapState): void {
  const half = halfOf(state);
  state.barrels.forEach((barrel, k) => {
    for (const spot of state.spots) if (spot.kind === 'fire' && gap(spot, barrel) < spot.r) light(state, k, spot.by);
    if (Math.max(Math.abs(barrel.x), Math.abs(barrel.y)) > half - BARREL.r) light(state, k, -1);
  });
  const gone = state.barrels.filter((barrel) => barrel.at && state.tick >= barrel.at);
  if (!gone.length) return;
  state.barrels = state.barrels.filter((barrel) => !gone.includes(barrel));
  for (const { x, y, by } of gone) {
    state.events.push({ type: 'boom', x, y, what: 'barrel' });
    blast(state, x, y, BARREL.blast, BARREL.damage, BARREL.knock, by, 'barrel');
    lightAround(state, { x, y }, BARREL.blast + 1, by);
    for (const spot of state.spots) if (spot.kind === 'oil' && gap(spot, { x, y }) < spot.r + 2) kindle(state, spot, by);
  }
}

// ——— Maszyny ———

const standing = (state: ScrapState) => state.players.flatMap((p, id) => (isIn(p) && !aloft(state, p) ? [{ p, id }] : []));

function slam(state: ScrapState, machine: Machine, by: number, k: number): void {
  const { damage, stun } = MACHINES[PRESS]!;
  state.events.push({ type: 'slam', machine: k });
  for (const { p, id } of standing(state)) {
    if (!inZone(machine, p, 0.4)) continue;
    p.stun = Math.max(p.stun, state.tick + stun);
    p.vx = p.vy = 0;
    state.events.push({ type: 'crush', player: id, by });
    hurt(state, id, by, damage, 'machine', p.x, p.y);
  }
}

function burn(state: ScrapState, machine: Machine, by: number): void {
  for (const { p, id } of standing(state)) {
    if (!inZone(machine, p, 0.5)) continue;
    ignite(state, id, by);
    hurt(state, id, by, MACHINES[GRILL]!.damage, 'fire', p.x, p.y, { share: 0.4 });
  }
  for (const spot of state.spots) if (spot.kind === 'oil' && inZone(machine, spot, spot.r)) kindle(state, spot, by);
}

/** Belka kręci się w prawo i zmiata wszystko w drodze. */
function sweep(state: ScrapState, machine: Machine, k: number, age: number): void {
  const engine = state.machines[k]!;
  const { warn, on, long, wide, damage } = MACHINES[BEAM]!;
  const pace = Math.min(1, (age - warn) / 50, (warn + on - age) / 40);
  turn(engine, SPIN.speed * pace);
  for (const { p, id } of standing(state)) {
    if (state.tick - engine.hits[id]! < SPIN.again) continue;
    for (const side of [1, -1]) {
      const [x, y] = [p.x + p.hx * R.car.long * side - machine.x, p.y + p.hy * R.car.long * side - machine.y];
      const along = x * engine.hx + y * engine.hy;
      if (Math.abs(along) > long + R.car.r * 0.6 || Math.abs(x * engine.hy - y * engine.hx) > wide + R.car.r) continue;
      const way = along > 0 ? 1 : -1;
      const far = Math.abs(along) / long;
      engine.hits[id] = state.tick;
      shove(p, engine.hy * way, -engine.hx * way, SPIN.knock * (0.35 + 0.65 * far) * pace);
      p.spin = Math.max(-0.12, Math.min(0.12, p.spin + 0.08 * way * side));
      hurt(state, id, engine.by, damage * (0.5 + 0.5 * far) * pace, 'machine', p.x - engine.hy * way * 2, p.y + engine.hx * way * 2);
      break;
    }
  }
}

function hoist(state: ScrapState, machine: Machine, by: number, age: number): void {
  const { warn, on, long } = MACHINES[LIFT]!;
  for (const { p } of standing(state)) {
    const d = gap(p, machine);
    if (d > long) continue;
    if (age < warn) {
      if (d > 0.8) shove(p, (machine.x - p.x) / d, (machine.y - p.y) / d, HOIST.pull);
    } else if (age === warn) {
      const pull = Math.max(0, d - 1.3) / (d || 1) / 34;
      Object.assign(p, { airAt: state.tick, airUntil: state.tick + on, airBy: by, by, byAt: state.tick, vx: (machine.x - p.x) * pull, vy: (machine.y - p.y) * pull, spin: 0.012, hooked: -1 });
    }
  }
}

/** Kto wisiał, ten spada, a ci pod spodem dostają nim po dachu. */
function land(state: ScrapState, p: Player, id: number): void {
  const by = p.airBy;
  if (p.hop) {
    // Zeskok ze sprężyny: im cięższe auto, tym gorzej dla tego na dole.
    Object.assign(p, { hop: false, airUntil: 0, airBy: -1, spin: 0 });
    state.events.push({ type: 'land', player: id });
    blast(state, p.x, p.y, R.spring.r, R.spring.damage + R.spring.mass * massOf(p), R.spring.knock, id, 'land', id);
    lightAround(state, p, 1.6, id);
    return;
  }
  state.events.push({ type: 'land', player: id });
  Object.assign(p, { airUntil: 0, airBy: -1, vx: 0, vy: 0, spin: 0 });
  p.stun = Math.max(p.stun, state.tick + MACHINES[LIFT]!.stun);
  blast(state, p.x, p.y, 2, HOIST.under, 0.1, by, 'machine', id);
  hurt(state, id, by, MACHINES[LIFT]!.damage, 'machine', p.x, p.y);
}

export function run(state: ScrapState): void {
  for (const { p, id } of standing(state)) {
    // Przycisk wciska każde koło, więc wystarczy na niego najechać.
    pressAt(state, { x: p.x + p.hx * R.car.long, y: p.y + p.hy * R.car.long }, 0.5, id);
    pressAt(state, { x: p.x - p.hx * R.car.long, y: p.y - p.hy * R.car.long }, 0.5, id);
  }
  machinesOf(state).forEach((machine, k) => {
    const { phase, age } = phaseOf(state, k);
    const { by } = state.machines[k]!;
    if (phase === 'idle' || !works(state, machine)) return;
    if (machine.kind === LIFT) hoist(state, machine, by, age);
    if (phase === 'warn') return;
    if (machine.kind === PRESS && age === MACHINES[PRESS]!.warn) slam(state, machine, by, k);
    if (machine.kind === GRILL) burn(state, machine, by);
    if (machine.kind === BEAM) sweep(state, machine, k, age);
  });
  state.players.forEach((p, id) => isIn(p) && p.airUntil && state.tick >= p.airUntil && land(state, p, id));
  barrels(state);
}
