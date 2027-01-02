import { END } from '../data/ends.ts';
import { ARMS, BALL, BLINK, CLAP, FIST, GHOST, GIANT, LASER, MAGNET, POWERS, REGROW, REWIND, SPEED, THIEF, TOSS, TWINS } from '../data/powers.ts';
import { RULES } from '../data/rules.ts';
import { CHUNK, townOf } from '../data/town.ts';
import { finish, isWeak } from './grapple.ts';
import { facing, gap, has, hurt, isFree, isRunning, isSafe, NOBODY, pickTarget, powerOf, recover, throwOff } from './heroes.ts';
import { chunkAt, crush, long, look, touch, type Vec } from './town.ts';
import type { HeroesState, Input, Player } from './types.ts';

const wayTo = (from: Vec, to: Vec): Vec => {
  const d = gap(from, to) || 1;
  return { x: (to.x - from.x) / d, y: (to.y - from.y) / d, z: (to.z - from.z) / d };
};

/** Naciśnięcie klawisza mocy. */
export function startPower(state: HeroesState, p: Player, id: number, input: Input): void {
  const power = powerOf(state, p);
  // Drugie naciśnięcie puszcza trzymanego rywala od razu.
  if (has(state, p, ARMS)) p.until = state.tick;
  if (power < 0 || power === LASER || state.tick < p.ready || state.tick < p.until || state.tick < p.on) return;
  const wait = POWERS[power]!.wait;
  // Cofnąć się można zawsze, także w locie przez budynki. Reszta wymaga wolnych rąk.
  if (power === REWIND) {
    if (p.how === 'gone' || p.how === 'drop' || p.past.length < 4) return;
    const [x, y, z, hp] = p.past as [number, number, number, number];
    if (p.how !== 'fly') recover(state, p, id);
    Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, hp: Math.max(p.hp, hp), stun: 0, charge: 0, lunge: 0, past: [], bonus: state.tick + RULES.rewind.ticks, ready: state.tick + wait, safe: Math.max(p.safe, state.tick + RULES.rewind.safe) });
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
  if (power === ARMS) {
    target = pickTarget(state, id, RULES.arms.reach, RULES.arms.cone);
    if (target < 0 || isSafe(state, state.players[target]!)) return;
  }
  p.ready = state.tick + wait;
  p.mercy = 0;
  state.events.push({ type: 'power', player: id, power });
  if (power === TOSS) {
    // Kto ledwo żyje i stoi tuż przed nami, leci zamiast kawałka domu.
    const prey = nearWeak(state, p, id, RULES.grab.cone);
    if (prey >= 0) return finish(state, p, id, prey, END.hammer);
    grab(state, p, id);
  }
  if (power === ARMS) {
    const q = state.players[target]!;
    throwOff(state, q, id, wayTo(q, p), 0.1);
    q.tow = id;
    last(p, state.tick, RULES.arms.ticks, wait);
  }
  if (power === GIANT) last(p, state.tick, RULES.giant.ticks, wait);
  if (power === TWINS) {
    last(p, state.tick, RULES.twins.ticks, wait);
    // Dwa bity na kopie, a wyżej miejsce prawdziwego generała w szeregu: 0, 1 albo 2.
    p.twins = 6 + ((state.tick + id) % 3) * 8;
    const flat = long(p.ax, p.ay) || 1;
    [p.rowX, p.rowY] = [p.ay / flat, -p.ax / flat];
  }
  if (power === REGROW) {
    last(p, state.tick, RULES.regrow.ticks, wait);
    p.hp = Math.max(1, p.hp - RULES.regrow.costs);
  }
  if (power === FIST) p.on = state.tick + RULES.fist.windup;
  if (power === CLAP) p.on = state.tick + RULES.clap.windup;
  if (power === SPEED || power === BALL) {
    p.until = state.tick + (power === SPEED ? RULES.speed : RULES.ball).ticks;
    p.ran = 0;
    [p.dx, p.dy, p.dz] = [p.ax, p.ay, p.az];
  }
  if (power === GHOST) last(p, state.tick, RULES.ghost.ticks, wait);
  if (power === THIEF) {
    p.target = target;
    p.blow = -1;
    p.lunge = state.tick + 16;
    p.wait = p.lunge + 10;
    p.swung = state.tick;
  }
  if (power === BLINK && blink(state, p, id)) return;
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

/** Najbliższy, który ledwo żyje i jest na wyciągnięcie ręki, albo NOBODY. */
function nearWeak(state: HeroesState, p: Player, id: number, cone: number): number {
  const close = state.players.map((q, other) => ({ other, d: other !== id && isWeak(q) && !isSafe(state, q) && facing(p, q) > cone ? gap(p, q) : Infinity })).sort((a, b) => a.d - b.d)[0]!;
  return close.d < RULES.finish.close ? close.other : NOBODY;
}

/** Moc, która trwa. Odnawia się dopiero od końca. */
function last(p: Player, tick: number, ticks: number, wait: number): void {
  p.until = tick + ticks;
  p.ready = p.until + wait;
}

/** Wyrywa najbliższy kawał domu, a gdy żadnego nie ma w pobliżu, podnosi auto. */
function grab(state: HeroesState, p: Player, id: number): void {
  const rule = RULES.toss;
  let found: { b: number; bit: number; paint: number } | null = null;
  let least: number = rule.reach;
  townOf(state.town).buildings.forEach((b, i) => {
    for (let bit = 0; bit < b.w * b.d * b.h; bit++) {
      const d = state.masks[i]! & (1 << bit) ? gap(p, chunkAt(b, bit)) : Infinity;
      if (d < least) [least, found] = [d, { b: i, bit, paint: b.paint }];
    }
  });
  const piece = found as { b: number; bit: number; paint: number } | null;
  if (piece) crush(state, piece.b, piece.bit, { x: 0, y: 0, z: 1 });
  p.on = state.tick + rule.windup;
  state.thrown.push({ by: id, car: !piece, paint: piece ? piece.paint : id, go: p.on, x: p.x, y: p.y, z: p.z + rule.high, vx: 0, vy: 0, vz: 0 });
}

/** Wszystko, co ktoś trzyma nad głową albo czym już rzucił. */
export function fly(state: HeroesState): void {
  const rule = RULES.toss;
  state.thrown = state.thrown.filter((thing) => {
    const p = state.players[thing.by]!;
    const smash = () => {
      state.events.push({ type: 'smash', x: thing.x, y: thing.y, z: thing.z, car: thing.car });
      return false;
    };
    if (state.tick < thing.go) {
      // Kto dostał w trakcie zamachu, ten upuszcza.
      if (p.how !== 'fly' || p.on !== thing.go) return smash();
      [thing.x, thing.y, thing.z] = [p.x, p.y, p.z + rule.high];
      return true;
    }
    if (state.tick === thing.go) {
      [thing.vx, thing.vy, thing.vz] = [p.ax * rule.speed, p.ay * rule.speed, p.az * rule.speed + rule.up];
      [thing.x, thing.y, thing.z] = [p.x + p.ax * 2, p.y + p.ay * 2, p.z + p.az * 2 + 1];
    }
    thing.x += thing.vx;
    thing.y += thing.vy;
    thing.z += thing.vz;
    thing.vz -= rule.fall;
    const speed = long(thing.vx, thing.vy, thing.vz) || 1;
    const way = { x: thing.vx / speed, y: thing.vy / speed, z: thing.vz / speed };
    const hit = state.players.findIndex((q, other) => other !== thing.by && !isSafe(state, q) && gap(q, thing) < rule.wide);
    if (hit >= 0) {
      state.events.push({ type: 'hit', player: hit, by: thing.by, power: 0.7, heavy: true });
      throwOff(state, state.players[hit]!, thing.by, way, rule.throws);
      hurt(state, hit, thing.by, rule.damage);
      return smash();
    }
    const wall = touch(state, thing.x, thing.y, thing.z, 1.4);
    if (wall) {
      crush(state, wall.b, wall.bit, way);
      const next = touch(state, thing.x + way.x * 3, thing.y + way.y * 3, thing.z + way.z * 3, 1.4);
      if (next) crush(state, next.b, next.bit, way);
      return smash();
    }
    return thing.z < 1 || state.tick - thing.go > rule.ticks ? smash() : true;
  });
}

/** Ląduje za plecami tego, na kogo patrzy, i patrzy na niego. A kto ledwo żyje, w tym ląduje w środku: wtedy zwraca `true`. */
function blink(state: HeroesState, p: Player, id: number): boolean {
  const rule = RULES.blink;
  const target = pickTarget(state, id, rule.reach, rule.cone);
  const q = state.players[target];
  if (q && isWeak(q) && !isSafe(state, q) && gap(p, q) < RULES.finish.blink) {
    [p.x, p.y, p.z] = [q.x, q.y, q.z];
    finish(state, p, id, target, END.inside);
    return true;
  }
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
  return false;
}

/** To, co moc robi w każdym ticku: laser i koniec zamachu. */
export function powerStep(state: HeroesState, p: Player, id: number, input: Input): void {
  const power = powerOf(state, p);
  if (power === LASER) return laser(state, p, id, input);
  if (has(state, p, REGROW)) p.hp = Math.min(RULES.hp, p.hp + RULES.regrow.heals);
  // Po locie z armaty kręci się w głowie.
  if (power === BALL && state.tick === p.until && p.how === 'fly') p.stun = Math.max(p.stun, state.tick + RULES.ball.dazed);
  if (state.tick !== p.on || p.how !== 'fly') return;
  const rule = power === FIST ? RULES.fist : power === CLAP ? RULES.clap : null;
  if (!rule) return;
  state.events.push({ type: 'blast', player: id, power });
  const ahead = { x: p.ax, y: p.ay, z: p.az };
  // Najbliższego, który ledwo żyje, wykańcza, a resztę tylko rozrzuca.
  const ending = nearWeak(state, p, id, rule.cone);
  if (ending >= 0) finish(state, p, id, ending, power === FIST ? END.pile : END.clap);
  state.players.forEach((q, other) => {
    const d = gap(p, q);
    if (other === id || other === ending || isSafe(state, q) || d > rule.reach || (d > 4 && facing(p, q, d) < rule.cone)) return;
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
    if (far < RULES.finish.close && isWeak(state.players[whom]!)) return finish(state, p, id, whom, END.eyes);
    hurt(state, whom, id, rule.damage);
  } else if (wall && far === wall.far && ++p.melt >= rule.melt) {
    p.melt = 0;
    crush(state, wall.b, wall.bit, way);
  }
}

/** Bieg z mocą prędkości albo lot żywej kuli. Zwraca, czy to ona teraz prowadzi. */
export function drive(state: HeroesState, p: Player, id: number): boolean {
  if (!isRunning(state, p)) return false;
  const ball = has(state, p, BALL);
  const rule = ball ? RULES.ball : RULES.speed;
  p.dx += (p.ax - p.dx) * rule.turn;
  p.dy += (p.ay - p.dy) * rule.turn;
  p.dz += (p.az - p.dz) * rule.turn;
  const size = long(p.dx, p.dy, p.dz) || 1;
  const way = { x: p.dx / size, y: p.dy / size, z: p.dz / size };
  [p.vx, p.vy, p.vz] = [way.x * rule.speed, way.y * rule.speed, way.z * rule.speed];
  // Na pierwszym, który ledwo żyje, bieg się kończy.
  const prey = state.players.findIndex((q, other) => other !== id && isWeak(q) && !isSafe(state, q) && gap(p, q) <= rule.touch);
  if (prey >= 0) {
    p.until = state.tick - 1;
    finish(state, p, id, prey, ball ? END.carpet : END.slices);
    return true;
  }
  state.players.forEach((q, other) => {
    if (other === id || p.ran & (1 << other) || isSafe(state, q) || gap(p, q) > rule.touch) return;
    p.ran |= 1 << other;
    state.events.push({ type: 'hit', player: other, by: id, power: ball ? 0.6 : 0.4, heavy: ball });
    if (ball) throwOff(state, q, id, way, RULES.ball.throws);
    else {
      q.stun = Math.max(q.stun, state.tick + RULES.speed.stun);
      q.charge = 0;
    }
    hurt(state, other, id, rule.damage);
  });
  return true;
}

/** Gumowe ręce trzymają rywala przed celownikiem, a na końcu nim ciskają. */
function swing(state: HeroesState, p: Player, id: number, q: Player): void {
  const rule = RULES.arms;
  if (q.how !== 'fly' || state.tick < q.stun) {
    q.until = Math.min(q.until, state.tick);
    return recover(state, p, id);
  }
  const by = p.tow;
  if (state.tick >= q.until) {
    if (isWeak(p)) return finish(state, q, by, id, END.rubber);
    state.events.push({ type: 'hit', player: id, by, power: 0.6, heavy: true });
    q.ready = Math.min(q.ready, state.tick + POWERS[ARMS]!.wait);
    throwOff(state, p, by, { x: q.ax, y: q.ay, z: q.az }, rule.throws);
    return hurt(state, id, by, rule.damage);
  }
  const [x, y, z] = [q.x + q.ax * rule.near - p.x, q.y + q.ay * rule.near - p.y, Math.max(RULES.field.ground + 0.5, q.z + q.az * rule.near) - p.z];
  const far = long(x, y, z) || 1;
  const pace = Math.min(rule.speed, far * 0.4) / far;
  [p.vx, p.vy, p.vz] = [x * pace, y * pace, z * pace];
}

/** Magnes ciągnie, aż rywal znajdzie się tuż przed nami. */
export function tug(state: HeroesState, p: Player, id: number): void {
  const rule = RULES.magnet;
  const q = state.players[p.tow];
  if (q && powerOf(state, q) === ARMS) return swing(state, p, id, q);
  if (!q || q.how === 'gone' || q.how === 'drop' || state.tick - p.since > rule.ticks || gap(p, q) < rule.near) {
    const close = q && gap(p, q) < rule.near + 1;
    recover(state, p, id);
    p.vx = p.vy = p.vz = 0;
    if (close && isWeak(p) && isFree(state, q)) return finish(state, q, state.players.indexOf(q), id, END.metal);
    if (close) {
      p.mercy = 0;
      p.stun = state.tick + rule.stun;
    }
    return;
  }
  const way = wayTo(p, q);
  [p.vx, p.vy, p.vz] = [way.x * rule.speed, way.y * rule.speed, way.z * rule.speed];
}
