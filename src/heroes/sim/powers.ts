import { BLINK, CLAP, FIST, GHOST, LASER, MAGNET, POWERS, REWIND, SPEED, THIEF } from '../data/powers.ts';
import { RULES } from '../data/rules.ts';
import { CHUNK, townOf } from '../data/town.ts';
import { facing, gap, hurt, isFree, isRunning, isSafe, NOBODY, pickTarget, powerOf, recover, throwOff } from './heroes.ts';
import { chunkAt, crush, long, look, touch, type Vec } from './town.ts';
import type { HeroesState, Input, Player } from './types.ts';

const wayTo = (from: Vec, to: Vec): Vec => {
  const d = gap(from, to) || 1;
  return { x: (to.x - from.x) / d, y: (to.y - from.y) / d, z: (to.z - from.z) / d };
};

/** Naciśnięcie klawisza mocy. */
export function startPower(state: HeroesState, p: Player, id: number, input: Input): void {
  const power = powerOf(state, p);
  if (power < 0 || power === LASER || state.tick < p.ready || state.tick < p.until || state.tick < p.on) return;
  const wait = POWERS[power]!.wait;
  // Cofnąć się można zawsze, także w locie przez budynki. Reszta wymaga wolnych rąk.
  if (power === REWIND) {
    if (p.how === 'gone' || p.how === 'drop' || p.past.length < 4) return;
    const [x, y, z, hp] = p.past as [number, number, number, number];
    if (p.how !== 'fly') recover(state, p, id);
    Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, hp: Math.max(p.hp, hp), stun: 0, charge: 0, lunge: 0, past: [], bonus: state.tick + RULES.rewind.ticks, ready: state.tick + wait, safe: Math.max(p.safe, state.tick + 12) });
    state.events.push({ type: 'power', player: id, power });
    return;
  }
  if (!isFree(state, p)) return;
  p.charge = 0;
  let target = NOBODY;
  if (power === MAGNET) {
    target = pickTarget(state, id, RULES.magnet.reach, RULES.magnet.cone);
    if (target < 0 || isSafe(state, state.players[target]!)) return;
  }
  if (power === THIEF) {
    target = pickTarget(state, id, RULES.thief.reach, RULES.thief.cone);
    if (target < 0) return;
  }
  p.ready = state.tick + wait;
  state.events.push({ type: 'power', player: id, power });
  if (power === FIST) p.on = state.tick + RULES.fist.windup;
  if (power === CLAP) p.on = state.tick + RULES.clap.windup;
  if (power === SPEED) {
    p.until = state.tick + RULES.speed.ticks;
    p.ran = 0;
    [p.dx, p.dy, p.dz] = [p.ax, p.ay, p.az];
  }
  if (power === GHOST) {
    p.until = state.tick + RULES.ghost.ticks;
    p.ready = p.until + wait;
  }
  if (power === THIEF) {
    p.target = target;
    p.blow = -1;
    p.lunge = state.tick + 16;
    p.wait = p.lunge + 10;
    p.swung = state.tick;
  }
  if (power === BLINK) blink(state, p, id);
  if (power === MAGNET) {
    const q = state.players[target]!;
    if (input.go < 0) {
      throwOff(state, q, id, wayTo(p, q), RULES.magnet.away);
      hurt(state, target, id, RULES.magnet.damage);
    } else {
      throwOff(state, q, id, wayTo(q, p), RULES.magnet.speed);
      q.tow = id;
    }
  }
}

/** Ląduje za plecami tego, na kogo patrzy, i patrzy na niego. */
function blink(state: HeroesState, p: Player, id: number): void {
  const rule = RULES.blink;
  const target = pickTarget(state, id, rule.reach, rule.cone);
  const q = state.players[target];
  if (q) {
    const flat = long(q.ax, q.ay) || 1;
    [p.x, p.y, p.z] = [q.x - (q.ax / flat) * rule.behind, q.y - (q.ay / flat) * rule.behind, q.z + 0.4];
    [p.ax, p.ay, p.az] = [q.ax / flat, q.ay / flat, 0];
    p.bonus = state.tick + rule.ticks;
    p.wait = Math.min(p.wait, state.tick);
  } else {
    const wall = look(state, p, { x: p.ax, y: p.ay, z: p.az }, rule.alone);
    const far = wall ? Math.max(0, wall.far - 2) : rule.alone;
    p.x += p.ax * far;
    p.y += p.ay * far;
    p.z = Math.max(RULES.field.ground, p.z + p.az * far);
  }
  p.vx = p.vy = p.vz = 0;
  for (let i = 0; i < 4; i++) {
    const hit = touch(state, p.x, p.y, p.z, RULES.body);
    if (!hit) break;
    p.x += hit.nx * hit.deep;
    p.y += hit.ny * hit.deep;
    p.z += hit.nz * hit.deep;
  }
}

/** To, co moc robi w każdym ticku: laser i koniec zamachu. */
export function powerStep(state: HeroesState, p: Player, id: number, input: Input): void {
  const power = powerOf(state, p);
  if (power === LASER) return laser(state, p, id, input);
  if (state.tick !== p.on || p.how !== 'fly') return;
  const rule = power === FIST ? RULES.fist : power === CLAP ? RULES.clap : null;
  if (!rule) return;
  state.events.push({ type: 'blast', player: id, power });
  const ahead = { x: p.ax, y: p.ay, z: p.az };
  state.players.forEach((q, other) => {
    const d = gap(p, q);
    if (other === id || isSafe(state, q) || d > rule.reach || (d > 4 && facing(p, q, d) < rule.cone)) return;
    // Pięść wyrzuca tam, gdzie się patrzy, a fala na wszystkie strony.
    throwOff(state, q, id, power === FIST ? ahead : wayTo(p, q), rule.throws);
    state.events.push({ type: 'hit', player: other, by: id, power: power === FIST ? 1 : 0.4, heavy: power === FIST });
    hurt(state, other, id, rule.damage);
  });
  // Pięść wybija to, co ma przed sobą, a fala zrywa najwyższe piętra.
  const near = townOf(state.town).buildings.flatMap((b, i) => {
    const found: { b: number; bit: number; cost: number }[] = [];
    for (let bit = 0; bit < b.w * b.d * b.h; bit++) {
      if (!(state.masks[i]! & (1 << bit))) continue;
      const spot = chunkAt(b, bit);
      const d = gap(p, spot);
      const roof = !(state.masks[i]! & (1 << (bit + b.w * b.d)));
      if (d > rule.reach + 3 || facing(p, spot, d) < rule.cone || (power === CLAP && (!roof || spot.z < CHUNK.tall))) continue;
      found.push({ b: i, bit, cost: d });
    }
    return found;
  }).sort((a, b) => a.cost - b.cost);
  for (const { b, bit } of near.slice(0, power === FIST ? 2 : RULES.clap.roofs)) if (state.masks[b]! & (1 << bit)) crush(state, b, bit, ahead);
}

/** Promień z oczu: pali pierwszego na drodze, a ściany topi. */
function laser(state: HeroesState, p: Player, id: number, input: Input): void {
  const rule = RULES.laser;
  if (!input.power || !isFree(state, p) || p.energy < 1 || (state.tick - p.on > 1 && p.energy < 12)) {
    if (state.tick - p.on > rule.rest) p.energy = Math.min(rule.energy, p.energy + rule.back);
    p.melt = 0;
    return;
  }
  if (state.tick - p.on > 1) state.events.push({ type: 'power', player: id, power: LASER });
  p.on = state.tick;
  p.energy--;
  p.charge = 0;
  const way = { x: p.ax, y: p.ay, z: p.az };
  const wall = look(state, p, way, rule.reach);
  const floor = way.z < -0.01 ? (0 - p.z) / way.z : rule.reach;
  let far = Math.min(rule.reach, floor, wall ? wall.far : rule.reach);
  let whom = NOBODY;
  state.players.forEach((q, other) => {
    if (other === id || isSafe(state, q)) return;
    const along = (q.x - p.x) * way.x + (q.y - p.y) * way.y + (q.z - p.z) * way.z;
    if (along < 1 || along > far) return;
    if (long(q.x - p.x - way.x * along, q.y - p.y - way.y * along, q.z - p.z - way.z * along) < rule.wide) [far, whom] = [along, other];
  });
  p.reach = far;
  if (whom >= 0) {
    p.melt = 0;
    hurt(state, whom, id, rule.damage);
  } else if (wall && far === wall.far && ++p.melt >= rule.melt) {
    p.melt = 0;
    crush(state, wall.b, wall.bit, way);
  }
}

/** Bieg z mocą prędkości. Zwraca, czy to ona teraz prowadzi. */
export function drive(state: HeroesState, p: Player, id: number): boolean {
  if (!isRunning(state, p)) return false;
  const rule = RULES.speed;
  p.dx += (p.ax - p.dx) * rule.turn;
  p.dy += (p.ay - p.dy) * rule.turn;
  p.dz += (p.az - p.dz) * rule.turn;
  const size = long(p.dx, p.dy, p.dz) || 1;
  [p.vx, p.vy, p.vz] = [(p.dx / size) * rule.speed, (p.dy / size) * rule.speed, (p.dz / size) * rule.speed];
  state.players.forEach((q, other) => {
    if (other === id || p.ran & (1 << other) || isSafe(state, q) || gap(p, q) > rule.touch) return;
    p.ran |= 1 << other;
    q.stun = Math.max(q.stun, state.tick + rule.stun);
    q.charge = 0;
    state.events.push({ type: 'hit', player: other, by: id, power: 0.4, heavy: false });
    hurt(state, other, id, rule.damage);
  });
  return true;
}

/** Magnes ciągnie, aż rywal znajdzie się tuż przed nami. */
export function tug(state: HeroesState, p: Player, id: number): void {
  const rule = RULES.magnet;
  const q = state.players[p.tow];
  if (!q || q.how === 'gone' || q.how === 'drop' || state.tick - p.since > rule.ticks || gap(p, q) < rule.near) {
    const close = q && gap(p, q) < rule.near + 1;
    recover(state, p, id);
    p.vx = p.vy = p.vz = 0;
    if (close) {
      p.mercy = 0;
      p.stun = state.tick + rule.stun;
    }
    return;
  }
  const way = wayTo(p, q);
  [p.vx, p.vy, p.vz] = [way.x * rule.speed, way.y * rule.speed, way.z * rule.speed];
}
