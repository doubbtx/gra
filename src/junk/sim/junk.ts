import { nextRandom } from '../../sim/rng.ts';
import type { Vec } from '../../sim/types.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { KINDS } from '../data/things.ts';
import { dist, DOOR, middleOf, settle, sightOf, stashOf } from './stash.ts';
import type { Input, JunkState, Player } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, lookX: 1, lookY: 0, tilt: 0, act: false, sing: false };
const DT = 1 / TICKS_PER_SECOND;

export function createJunk(count: number, seed: number): JunkState {
  const holder = { rng: seed | 0 };
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(holder) * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const state: JunkState = {
    version: 1,
    tick: 0,
    phase: 'hide',
    phaseEndsAt: 0,
    huntAt: 0,
    round: 0,
    order,
    stash: 0,
    gone: [],
    kicks: [],
    players: order.map((): Player => ({
      x: 0, y: 0, vx: 0, vy: 0, dirX: 1, dirY: 0, lookX: 1, lookY: 0, tilt: 0,
      kind: -1, foundAt: -1, actAt: -999, readyAt: 0, stunUntil: 0, noiseAt: -999, noise: 0, nextNoise: 0,
      points: 0, gained: 0, finds: 0, caught: 0, cheek: 0, tips: 0, peg: false, sick: 0,
    })),
    rng: holder.rng,
    events: [],
  };
  lay(state);
  return state;
}

/** Kto szuka w tej rundzie. */
export const seekerOf = (state: JunkState): number => state.order[state.round]!;
/** Schowany, którego jeszcze nie znaleziono. */
export const isHidden = (state: JunkState, id: number): boolean => id !== seekerOf(state) && state.players[id]!.foundAt < 0;
export const bodyOf = (p: Player): number => (p.kind < 0 ? RULES.found.radius : KINDS[p.kind]!.r);
/** Szuka już, a nie czeka za drzwiami. */
export const isIn = (state: JunkState, id: number): boolean => id !== seekerOf(state) || state.phase !== 'hide';

/** Nowa runda: inny magazyn. Schowani zaczynają tuż przy drzwiach, już jako graty, więc kto zostanie na miejscu, wpada pierwszy. */
function lay(state: JunkState): void {
  state.stash = Math.floor(nextRandom(state) * 2147483647);
  state.gone = [];
  state.kicks = [];
  const { open } = stashOf(state.stash);
  const free: Vec[] = [];
  open.forEach((on, cell) => {
    const at = middleOf(cell);
    const far = dist(at.x, at.y, DOOR.x, DOOR.y);
    if (on && far > RULES.start.near && far < RULES.start.far) free.push(at);
  });
  const taken: Vec[] = [];
  state.players.forEach((p, id) => {
    const seeks = id === seekerOf(state);
    let at: Vec = DOOR;
    for (let tries = 0; !seeks && tries < 40; tries++) {
      at = free[Math.floor(nextRandom(state) * free.length)]!;
      if (taken.every((o) => dist(o.x, o.y, at.x, at.y) > 0.9)) break;
    }
    taken.push(at);
    Object.assign(p, {
      x: at.x, y: at.y, vx: 0, vy: 0, dirX: 1, dirY: 0, lookX: 1, lookY: 0, tilt: 0,
      kind: seeks ? -1 : Math.floor(nextRandom(state) * 5), foundAt: -1, actAt: -999, readyAt: 0, stunUntil: 0, noiseAt: -999, nextNoise: 0, gained: 0,
    });
  });
  state.phase = 'hide';
  state.phaseEndsAt = state.tick + RULES.hideTicks;
}

/** Miejsca: punkty, potem ilu znalazł, a potem kto rzadziej wpadł. */
export function placesOf(state: JunkState): number[] {
  const worth = state.players.map((p) => p.points * 10000 + p.finds * 100 - p.caught);
  return worth.map((own) => 1 + worth.filter((other) => other > own).length);
}

export function step(state: JunkState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  const stash = stashOf(state.stash);
  if (state.phase === 'show') {
    if (state.tick < state.phaseEndsAt) return;
    if (state.round + 1 >= state.players.length) {
      state.phase = 'over';
      state.events.push({ type: 'over' });
      return;
    }
    state.round++;
    lay(state);
    state.events.push({ type: 'round' });
    return;
  }
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    if (state.tick < p.stunUntil || !isIn(state, id)) {
      p.vx = p.vy = 0;
      return;
    }
    turn(state, p, id, input);
    move(state, p, id, input);
    if (input.act && state.tick >= p.readyAt) act(state, id);
  });
  bump(state);
  state.players.forEach((p, id) => isIn(state, id) && settle(stash, state.gone, p, bodyOf(p)));
  if (state.phase === 'hunt') noises(state, inputs);
  if (state.phase === 'hide') {
    if (state.tick >= state.phaseEndsAt) open(state);
    return;
  }
  state.kicks = state.kicks.filter((k) => state.tick < k.at + RULES.found.blame);
  const all = state.players.every((_, id) => !isHidden(state, id));
  if (all || state.tick >= state.phaseEndsAt) close(state, all);
}

/** Drzwi się otwierają i kwatermistrz wchodzi. Zepsuta grochówka zatrzymuje go na progu. */
function open(state: JunkState): void {
  state.phase = 'hunt';
  state.huntAt = state.tick;
  state.phaseEndsAt = state.tick + RULES.huntTicks(state.players.length);
  const { noise, peg } = RULES;
  for (const p of state.players) p.nextNoise = state.tick + Math.round((noise.first + nextRandom(state) * noise.every * 0.5) * (p.peg ? peg.every : 1));
  const seeker = state.players[seekerOf(state)]!;
  seeker.stunUntil = state.tick + seeker.sick * 3 * TICKS_PER_SECOND;
  seeker.sick = 0;
  state.events.push({ type: 'hunt' });
}

/** Koniec szukania: punkty za przetrwane części rundy i pokazanie wszystkich. */
function close(state: JunkState, all: boolean): void {
  state.players.forEach((_, id) => isHidden(state, id) && gain(state, id, 3 * RULES.points.third));
  if (all) gain(state, seekerOf(state), RULES.points.all);
  for (const p of state.players) p.vx = p.vy = 0;
  state.phase = 'show';
  state.phaseEndsAt = state.tick + RULES.showTicks;
  state.events.push({ type: 'show', all });
}

function gain(state: JunkState, id: number, points: number): void {
  state.players[id]!.points += points;
  state.players[id]!.gained += points;
}

function turn(state: JunkState, p: Player, id: number, { lookX, lookY, tilt }: Input): void {
  const long = Math.sqrt(lookX * lookX + lookY * lookY);
  if (long > 0.01) [p.lookX, p.lookY] = [lookX / long, lookY / long];
  p.tilt = tilt;
  if (!isHidden(state, id)) [p.dirX, p.dirY] = [p.lookX, p.lookY];
}

export function topOf(state: JunkState, id: number): number {
  const p = state.players[id]!;
  if (id === seekerOf(state)) return RULES.seeker.speed;
  if (p.foundAt >= 0) return RULES.found.speed;
  return state.phase === 'hide' ? RULES.hider.rush * (p.peg ? RULES.peg.rush : 1) : RULES.hider.creep;
}

function move(state: JunkState, p: Player, id: number, { moveX, moveY }: Input): void {
  const size = Math.sqrt(moveX * moveX + moveY * moveY);
  const top = topOf(state, id) * Math.min(1, size);
  const [wx, wy] = size > 0.1 ? [(moveX / size) * top, (moveY / size) * top] : [0, 0];
  const [dx, dy] = [wx - p.vx, wy - p.vy];
  const far = Math.sqrt(dx * dx + dy * dy);
  const by = far > RULES.gain * DT ? (RULES.gain * DT) / far : 1;
  p.vx += dx * by;
  p.vy += dy * by;
  p.x += p.vx * DT;
  p.y += p.vy * DT;
  if (isHidden(state, id) && size > 0.1) [p.dirX, p.dirY] = [moveX / size, moveY / size];
}

function act(state: JunkState, id: number): void {
  const p = state.players[id]!;
  if (id === seekerOf(state)) return shoot(state, id);
  if (p.foundAt >= 0) return kick(state, id);
  const like = likeAt(state, id);
  if (like < 0 || like === p.kind) return;
  p.kind = like;
  p.actAt = state.tick;
  p.readyAt = state.tick + (state.phase === 'hide' ? RULES.hider.change : RULES.hider.changeAgain);
  state.events.push({ type: 'change', player: id });
}

/** Grat, w który schowany zmieni się po kliknięciu: ten najbliżej kierunku patrzenia. Oddaje jego rodzaj albo -1. */
export function likeAt(state: JunkState, id: number): number {
  const at = modelAt(state, id);
  return at < 0 ? -1 : stashOf(state.stash).things[at]!.kind;
}
/** Numer tego grata, albo -1. */
export function modelAt(state: JunkState, id: number): number {
  const p = state.players[id]!;
  const { reach, narrow } = RULES.hider;
  let best = -1;
  let most: number = narrow;
  stashOf(state.stash).things.forEach((t, i) => {
    if (state.gone.includes(i)) return;
    const [dx, dy] = [t.x - p.x, t.y - p.y];
    const far = Math.sqrt(dx * dx + dy * dy);
    if (far > reach || far < 1e-6) return;
    const score = (dx * p.lookX + dy * p.lookY) / far - far * 0.02;
    if (score > most) [best, most] = [i, score];
  });
  return best;
}

export type Hit = { far: number; thing: number; whom: number };
/** W co trafi śrut: pierwszy grat albo gracz na drodze, a `far` to odległość do niego, do regału albo do ściany. */
export function hitOf(state: JunkState): Hit {
  const id = seekerOf(state);
  const { x, y, lookX, lookY, tilt } = state.players[id]!;
  const { eye, range, slack } = RULES.seeker;
  const { racks, things } = stashOf(state.stash);
  const { w, h } = RULES.hall;
  const wall = Math.min(range, Math.abs(lookX) > 1e-6 ? ((lookX > 0 ? w : -w) - x) / lookX : range, Math.abs(lookY) > 1e-6 ? ((lookY > 0 ? h : -h) - y) / lookY : range);
  const hit: Hit = { far: wall * sightOf(racks, x, y, x + lookX * wall, y + lookY * wall), thing: -1, whom: -1 };
  // Śrut leci w podłogę, gdy celuje się pod nogi.
  if (tilt < 0) hit.far = Math.min(hit.far, -eye / tilt);
  const offer = (cx: number, cy: number, r: number, tall: number, thing: number, whom: number) => {
    const [dx, dy] = [cx - x, cy - y];
    const along = dx * lookX + dy * lookY;
    const off2 = dx * dx + dy * dy - along * along;
    const wide = r + slack;
    if (along <= 0 || off2 >= wide * wide) return;
    const half = Math.sqrt(wide * wide - off2);
    let near = Math.max(0, along - half);
    const top = tall + slack;
    if (eye + tilt * near > top) {
      // Z góry: śrut wpada przez wieko, o ile zdąży opaść, zanim minie grat.
      if (tilt >= 0) return;
      near = (top - eye) / tilt;
      if (near > along + half) return;
    }
    if (near < hit.far) Object.assign(hit, { far: near, thing, whom });
  };
  things.forEach((t, i) => state.gone.includes(i) || offer(t.x, t.y, KINDS[t.kind]!.r, KINDS[t.kind]!.h, i, -1));
  state.players.forEach((p, other) => {
    if (other === id) return;
    offer(p.x, p.y, bodyOf(p), p.kind < 0 ? 1.9 : KINDS[p.kind]!.h, -1, other);
  });
  return hit;
}

function shoot(state: JunkState, id: number): void {
  const p = state.players[id]!;
  p.actAt = state.tick;
  p.readyAt = state.tick + RULES.seeker.again;
  const { far, thing, whom } = hitOf(state);
  state.events.push({ type: 'shot', player: id, far });
  if (whom >= 0 && state.players[whom]!.foundAt >= 0) {
    // Znaleziony dostaje śrutem i przez chwilę nie przeszkadza.
    const o = state.players[whom]!;
    if (state.tick < o.stunUntil) return;
    o.stunUntil = state.tick + RULES.found.pellet;
    state.events.push({ type: 'pellet', player: id, whom });
    return;
  }
  if (whom < 0 && thing < 0) return;
  // Kto to kopnął, ten ma punkt, obojętnie, czy zdradził kolegę, czy nabrał kwatermistrza.
  const tip = state.kicks.find((k) => k.thing === thing && k.whom === whom)?.by ?? -1;
  if (tip >= 0) {
    gain(state, tip, RULES.points.tip);
    state.players[tip]!.tips++;
  }
  state.kicks = state.kicks.filter((k) => k.thing !== thing || k.whom !== whom);
  if (whom >= 0) {
    const o = state.players[whom]!;
    const whole = state.phaseEndsAt - state.huntAt;
    gain(state, whom, Math.floor((3 * (state.tick - state.huntAt)) / whole) * RULES.points.third);
    Object.assign(o, { foundAt: state.tick, kind: -1, stunUntil: state.tick + RULES.found.dazed, readyAt: state.tick + RULES.found.dazed, vx: 0, vy: 0 });
    o.caught++;
    p.finds++;
    gain(state, id, RULES.points.found);
    state.events.push({ type: 'found', player: id, whom, tip });
    return;
  }
  state.gone.push(thing);
  state.phaseEndsAt = Math.max(state.tick + 1, state.phaseEndsAt - RULES.seeker.fine);
  state.events.push({ type: 'wrong', player: id, thing, tip });
}

/** Co kopnie znaleziony, gdy teraz kliknie: grat albo schowany, ten bliżej. */
export function footAt(state: JunkState, id: number): { thing: number; whom: number } {
  const p = state.players[id]!;
  const best = { thing: -1, whom: -1 };
  let least: number = RULES.found.reach;
  const offer = (x: number, y: number, r: number, thing: number, whom: number) => {
    const [dx, dy] = [x - p.x, y - p.y];
    const far = Math.sqrt(dx * dx + dy * dy);
    // To, na co się patrzy, wygrywa z tym, co stoi za plecami.
    const score = far - r - (far > 1e-6 ? ((dx * p.lookX + dy * p.lookY) / far) * 0.25 : 0);
    if (far - r < RULES.found.reach && score < least) {
      least = score;
      Object.assign(best, { thing, whom });
    }
  };
  stashOf(state.stash).things.forEach((t, i) => state.gone.includes(i) || offer(t.x, t.y, KINDS[t.kind]!.r, i, -1));
  state.players.forEach((o, other) => isHidden(state, other) && offer(o.x, o.y, bodyOf(o), -1, other));
  return best;
}

function kick(state: JunkState, id: number): void {
  const p = state.players[id]!;
  const { thing, whom } = footAt(state, id);
  p.actAt = state.tick;
  if (thing < 0 && whom < 0) {
    p.readyAt = state.tick + 30;
    state.events.push({ type: 'miss', player: id });
    return;
  }
  p.readyAt = state.tick + RULES.found.again;
  state.kicks = [...state.kicks.filter((k) => k.thing !== thing || k.whom !== whom), { by: id, thing, whom, at: state.tick }];
  state.events.push({ type: 'kick', player: id, thing, whom });
}

/** Schowany hałasuje sam z siebie albo z własnej woli. Za bezczelność tuż przy kwatermistrzu jest punkt. */
function noises(state: JunkState, inputs: readonly Input[]): void {
  const { noise, points, peg } = RULES;
  const seeker = state.players[seekerOf(state)]!;
  state.players.forEach((p, id) => {
    if (!isHidden(state, id)) return;
    const own = inputs[id]?.sing === true && state.tick >= p.noiseAt + noise.again;
    if (!own && state.tick < p.nextNoise) return;
    const paid = own && dist(p.x, p.y, seeker.x, seeker.y) < noise.near;
    if (paid) {
      gain(state, id, points.cheek);
      p.cheek++;
    }
    p.noiseAt = state.tick;
    p.noise = Math.floor(nextRandom(state) * noise.count);
    const every = state.phaseEndsAt - state.tick < noise.last ? noise.late : noise.every;
    p.nextNoise = state.tick + Math.round(every * (p.peg ? peg.every : 1));
    state.events.push({ type: 'noise', player: id, own, paid });
  });
}

/** Nikt przez nikogo nie przechodzi. Grat udaje grat, więc odsuwa się ten, kto nim nie jest. */
function bump(state: JunkState): void {
  const { players } = state;
  for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
    if (!isIn(state, i) || !isIn(state, j)) continue;
    const [a, b] = [players[i]!, players[j]!];
    const least = bodyOf(a) + bodyOf(b);
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const far = Math.sqrt(dx * dx + dy * dy);
    if (far >= least) continue;
    const [nx, ny] = far > 1e-6 ? [dx / far, dy / far] : [1, 0];
    const deep = least - far;
    const share = isHidden(state, i) === isHidden(state, j) ? 0.5 : isHidden(state, i) ? 0 : 1;
    a.x -= nx * deep * share;
    a.y -= ny * deep * share;
    b.x += nx * deep * (1 - share);
    b.y += ny * deep * (1 - share);
  }
}

