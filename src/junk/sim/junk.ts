import { nextRandom } from '../../sim/rng.ts';
import { turnOf } from '../../sim/turns.ts';
import type { Vec } from '../../sim/types.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { DARK, KINDS, LOOT, PLACES } from '../data/things.ts';
import { countsOf, dist, middleOf, nearestOpen, roomOfStash, settle, sightOf, stashFor, stashOf } from './stash.ts';
import type { Input, JunkState, Player } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, lookX: 1, lookY: 0, tilt: 0, act: false, sing: false };
const DT = 1 / TICKS_PER_SECOND;

export const roundsOf = (players: number): number => Math.ceil(players / RULES.seekers(players));

export function createJunk(count: number, seed: number): JunkState {
  const holder = { rng: seed | 0 };
  const mix = <T>(list: T[]): T[] => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(nextRandom(holder) * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  };
  const order = mix(Array.from({ length: count }, (_, i) => i));
  // Prąd wysiada dopiero, gdy magazyn już się zna, więc nigdy na początku.
  const bright = mix(PLACES.map((_, i) => i).filter((i) => i !== DARK));
  const rounds = roundsOf(count);
  const route = rounds > bright.length ? [...bright.slice(0, rounds - 1), DARK] : bright.slice(0, rounds);
  const state: JunkState = {
    version: 2,
    tick: 0,
    phase: 'hide',
    phaseEndsAt: 0,
    huntAt: 0,
    round: 0,
    order,
    route,
    stash: 0,
    gone: [],
    loot: [],
    players: order.map((): Player => ({
      x: 0, y: 0, vx: 0, vy: 0, dirX: 1, dirY: 0, lookX: 1, lookY: 0, tilt: 0,
      kind: -1, foundAt: -1, actAt: -999, readyAt: 0, stunUntil: 0, loot: [], clinkAt: 0,
      noiseAt: -999, noise: 0, restX: 0, restY: 0, nextNoise: 0,
      points: 0, gained: 0, finds: 0, caught: 0, stole: 0, cheek: 0, socks: false, sick: 0,
    })),
    rng: holder.rng,
    events: [],
  };
  lay(state);
  return state;
}

/** Kto szuka w tej rundzie: dwie osoby albo więcej, a przy pięciu i siedmiu graczach na końcu jedna. */
export const seekersOf = (state: JunkState): number[] => turnOf(state.order, roundsOf(state.players.length), state.round);
export const seeks = (state: JunkState, id: number): boolean => seekersOf(state).includes(id);
/** Schowany, który jest teraz w grze. */
export const isHidden = (state: JunkState, id: number): boolean => !seeks(state, id) && state.players[id]!.foundAt < 0;
/** Znaleziony, który wyszedł już za okno i czeka na powrót. Nikt go nie widzi ani nie trafi. */
export const isOut = (state: JunkState, id: number): boolean => state.players[id]!.foundAt >= 0 && state.phase === 'hunt' && state.tick >= state.players[id]!.foundAt + RULES.found.dazed;
export const bodyOf = (p: Player): number => (p.kind < 0 ? RULES.found.radius : KINDS[p.kind]!.r);
/** Jest w sali: nie czeka za drzwiami ani za oknem. */
export const isIn = (state: JunkState, id: number): boolean => (seeks(state, id) ? state.phase !== 'hide' : !isOut(state, id));
/** Ile rzeczy uniesie. */
export const roomOf = (p: Player): number => (p.socks ? RULES.socks.most : RULES.loot.most);
export const worthOf = (loot: readonly number[]): number => loot.reduce((sum, kind) => sum + LOOT[kind]!.worth, 0);
/** Najbliższe okno i odległość do niego. */
export function exitBy(state: JunkState, x: number, y: number): { exit: number; far: number } {
  const all = roomOfStash(state.stash).exits.map((e) => dist(x, y, e.x, e.y));
  const far = Math.min(...all);
  return { exit: all.indexOf(far), far };
}

/** Nowa runda: inne miejsce. Schowani zaczynają przy drzwiach, już jako graty. */
function lay(state: JunkState): void {
  state.stash = stashFor(state.players.length, nextRandom(state), state.route[state.round]!);
  state.gone = [];
  state.loot = [];
  const { open, room } = stashOf(state.stash);
  const { door } = room;
  const free: Vec[] = [];
  open.forEach((on, cell) => {
    const at = middleOf(room, cell);
    const far = dist(at.x, at.y, door.x, door.y);
    if (on && far > RULES.start.near && far < RULES.start.far) free.push(at);
  });
  const taken: Vec[] = [];
  state.players.forEach((p, id) => {
    const boss = seeks(state, id);
    // Szukający stoją w drzwiach jeden obok drugiego.
    let at: Vec = { x: door.x, y: door.y + (seekersOf(state).indexOf(id) - (seekersOf(state).length - 1) / 2) * 0.9 };
    for (let tries = 0; !boss && tries < 40; tries++) {
      at = free[Math.floor(nextRandom(state) * free.length)]!;
      if (taken.every((o) => dist(o.x, o.y, at.x, at.y) > 0.9)) break;
    }
    taken.push(at);
    Object.assign(p, {
      x: at.x, y: at.y, vx: 0, vy: 0, dirX: 1, dirY: 0, lookX: 1, lookY: 0, tilt: 0,
      kind: boss ? -1 : common(state), foundAt: -1, actAt: -999, readyAt: 0, stunUntil: 0, loot: [], clinkAt: 0, noiseAt: -999, restX: at.x, restY: at.y, nextNoise: 0, gained: 0,
    });
  });
  const hiders = state.players.length - seekersOf(state).length;
  for (let i = 0; i < hiders + RULES.loot.spare; i++) drop(state, 0);
  state.phase = 'hide';
  state.phaseEndsAt = state.tick + RULES.hideTicks;
}

/** Losowy pospolity grat z tego miejsca. */
function common(state: JunkState): number {
  const often = countsOf(state.stash).flatMap(([, to], kind) => (to >= 5 ? [kind] : []));
  return often[Math.floor(nextRandom(state) * often.length)]!;
}

/** Kładzie nową rzecz gdzieś daleko od okien i od innych. */
function drop(state: JunkState, wait: number): void {
  const { open, room } = stashOf(state.stash);
  const { apart, fromExit, prize } = RULES.loot;
  let at: Vec = room.door;
  for (let tries = 0; tries < 60; tries++) {
    const cell = Math.floor(nextRandom(state) * open.length);
    if (!open[cell]) continue;
    at = middleOf(room, cell);
    if (at.x > room.door.x + 2 && exitBy(state, at.x, at.y).far > fromExit && state.loot.every((o) => dist(o.x, o.y, at.x, at.y) > apart)) break;
  }
  const roll = nextRandom(state);
  const kind = roll < prize ? 2 : roll < 0.6 ? 0 : 1;
  state.loot.push({ ...at, kind, at: state.tick + wait });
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
    if (state.round + 1 >= roundsOf(state.players.length)) {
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
      // Za oknem można się już rozglądać.
      if (isOut(state, id)) turn(state, p, id, input);
      return;
    }
    turn(state, p, id, input);
    move(state, p, id, input);
    if (input.act && state.tick >= p.readyAt) act(state, id);
  });
  bump(state);
  state.players.forEach((p, id) => isIn(state, id) && settle(stash, state.gone, p, bodyOf(p)));
  if (state.phase === 'hide') {
    if (state.tick >= state.phaseEndsAt) open(state);
    return;
  }
  state.players.forEach((p, id) => {
    if (seeks(state, id)) return;
    if (p.foundAt >= 0) return comeBack(state, id);
    steal(state, id);
    noises(state, id, inputs[id]?.sing === true);
  });
  if (state.tick >= state.phaseEndsAt) close(state);
}

/** Drzwi się otwierają i kwatermistrze wchodzą. Zepsuta grochówka zatrzymuje na progu. */
function open(state: JunkState): void {
  state.phase = 'hunt';
  state.huntAt = state.tick;
  const bosses = seekersOf(state);
  state.phaseEndsAt = state.tick + RULES.huntTicks(bosses.length);
  for (const p of state.players) Object.assign(p, { restX: p.x, restY: p.y, nextNoise: state.tick + RULES.noise.still });
  for (const id of bosses) {
    const p = state.players[id]!;
    p.stunUntil = state.tick + p.sick * 3 * TICKS_PER_SECOND;
    p.sick = 0;
  }
  state.events.push({ type: 'hunt' });
}

function close(state: JunkState): void {
  for (const p of state.players) p.vx = p.vy = 0;
  state.phase = 'show';
  state.phaseEndsAt = state.tick + RULES.showTicks;
  state.events.push({ type: 'show' });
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
  if (seeks(state, id)) return RULES.seeker.speed;
  return state.phase === 'hide' ? RULES.hider.rush : RULES.hider.creep * (1 - p.loot.length * RULES.loot.slow);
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
  if (seeks(state, id)) return shoot(state, id);
  const pal = palAt(state, id);
  if (pal >= 0) return kick(state, id, pal);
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

/** Schowany kolega tuż przed nosem, którego można kopnąć w trakcie szukania. Albo -1. */
export function palAt(state: JunkState, id: number): number {
  if (state.phase !== 'hunt') return -1;
  const p = state.players[id]!;
  let best = -1;
  let least: number = RULES.kick.reach;
  state.players.forEach((o, other) => {
    if (other === id || !isHidden(state, other)) return;
    const [dx, dy] = [o.x - p.x, o.y - p.y];
    const far = Math.sqrt(dx * dx + dy * dy);
    const gap = far - bodyOf(p) - bodyOf(o);
    if (gap < least && far > 1e-6 && (dx * p.lookX + dy * p.lookY) / far > 0.5) [best, least] = [other, gap];
  });
  return best;
}

/** Kopniak w kolegę: chwieje się, brzęczy i gubi jedną rzecz pod nogi tego, kto kopnął. */
function kick(state: JunkState, id: number, whom: number): void {
  const [p, o] = [state.players[id]!, state.players[whom]!];
  p.actAt = state.tick;
  p.readyAt = state.tick + RULES.kick.again;
  const kind = o.loot.pop() ?? -1;
  if (kind >= 0) {
    const cell = nearestOpen(stashOf(state.stash), { x: p.x + (o.x - p.x) * 0.25, y: p.y + (o.y - p.y) * 0.25 });
    const at = cell < 0 ? { x: p.x, y: p.y } : middleOf(roomOfStash(state.stash), cell);
    state.loot.push({ ...at, kind, at: state.tick + 18 });
  }
  state.events.push({ type: 'kick', player: id, whom, lost: kind });
}

export type Hit = { far: number; thing: number; whom: number };
/** W co trafi śrut: pierwszy grat albo gracz na drodze, a `far` to odległość do niego, do regału albo do ściany. */
export function hitOf(state: JunkState, id: number): Hit {
  const { x, y, lookX, lookY, tilt } = state.players[id]!;
  const { eye, range, slack } = RULES.seeker;
  const { racks, things, room: { w, h } } = stashOf(state.stash);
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
    if (other === id || !isIn(state, other)) return;
    offer(p.x, p.y, bodyOf(p), p.kind < 0 ? 1.9 : KINDS[p.kind]!.h, -1, other);
  });
  return hit;
}

function shoot(state: JunkState, id: number): void {
  const p = state.players[id]!;
  p.actAt = state.tick;
  p.readyAt = state.tick + RULES.seeker.again;
  const { far, thing, whom } = hitOf(state, id);
  state.events.push({ type: 'shot', player: id, far });
  if (whom < 0 && thing < 0) return;
  if (whom < 0) {
    state.gone.push(thing);
    p.readyAt = state.tick + RULES.seeker.fine;
    state.events.push({ type: 'wrong', player: id, thing });
    return;
  }
  const o = state.players[whom]!;
  if (o.kind < 0) {
    // Drugi szukający dostaje śrutem i przez chwilę stoi, a znaleziony i tak już ma ręce w górze.
    if (!seeks(state, whom) || state.tick < o.stunUntil) return;
    o.stunUntil = state.tick + RULES.seeker.pellet;
    state.events.push({ type: 'pellet', player: id, whom });
    return;
  }
  // Odzyskany łup też jest coś wart, więc z pełnymi rękami wpada się drożej.
  const points = RULES.points.found + worthOf(o.loot);
  for (const _ of o.loot) drop(state, RULES.loot.again);
  Object.assign(o, { foundAt: state.tick, kind: -1, stunUntil: state.tick + RULES.found.dazed, vx: 0, vy: 0, loot: [] });
  o.caught++;
  p.finds++;
  p.readyAt = state.tick + RULES.seeker.caught;
  gain(state, id, points);
  state.events.push({ type: 'found', player: id, whom, points });
}

/** Znaleziony wychodzi, a po chwili wchodzi oknem, które jest najdalej od szukających. */
function comeBack(state: JunkState, id: number): void {
  const p = state.players[id]!;
  const since = state.tick - p.foundAt;
  if (since === RULES.found.dazed) {
    const bosses = seekersOf(state).map((boss) => state.players[boss]!);
    const { w, h, exits } = roomOfStash(state.stash);
    const safe = exits.map((e) => Math.min(...bosses.map((b) => dist(b.x, b.y, e.x, e.y))) + nextRandom(state));
    const { x, y } = exits[safe.indexOf(Math.max(...safe))]!;
    // Pół metra od ściany, tyłem do okna.
    const at = { x: Math.max(-w + 0.6, Math.min(w - 0.6, x)), y: Math.max(-h + 0.6, Math.min(h - 0.6, y)) };
    const side = Math.abs(x) >= w;
    const [dirX, dirY] = side ? [x > 0 ? -1 : 1, 0] : [0, y > 0 ? -1 : 1];
    Object.assign(p, { ...at, dirX, dirY });
  }
  if (since < RULES.found.back) return;
  Object.assign(p, { foundAt: -1, kind: common(state), readyAt: state.tick + 20, restX: p.x, restY: p.y, nextNoise: state.tick + RULES.noise.still });
  state.events.push({ type: 'back', player: id });
}

/** Podnosi to, na czym stoi, a przy oknie wyrzuca wszystko na zewnątrz. */
function steal(state: JunkState, id: number): void {
  const p = state.players[id]!;
  if (p.loot.length < roomOf(p)) {
    const at = state.loot.findIndex((l) => state.tick >= l.at && dist(l.x, l.y, p.x, p.y) < bodyOf(p) + RULES.loot.touch);
    if (at >= 0) {
      const { kind } = state.loot.splice(at, 1)[0]!;
      p.loot.push(kind);
      p.clinkAt = state.tick + RULES.loot.clink;
      state.events.push({ type: 'pick', player: id, kind });
    }
  }
  if (!p.loot.length) return;
  const { exit, far } = exitBy(state, p.x, p.y);
  if (far > RULES.exit.reach) return;
  const points = worthOf(p.loot);
  gain(state, id, points);
  p.stole += p.loot.length;
  state.events.push({ type: 'out', player: id, exit, count: p.loot.length, points });
  for (const _ of p.loot) drop(state, RULES.loot.again);
  p.loot = [];
}

/** Łup brzęczy w ruchu, a kto za długo stoi, nie wytrzymuje. Za gwizd tuż przy kwatermistrzu jest punkt. */
function noises(state: JunkState, id: number, sing: boolean): void {
  const { noise, points, loot, socks } = RULES;
  const p = state.players[id]!;
  if (dist(p.x, p.y, p.restX, p.restY) > noise.far) Object.assign(p, { restX: p.x, restY: p.y, nextNoise: Math.max(p.nextNoise, state.tick + noise.still) });
  if (p.loot.length && state.tick >= p.clinkAt && p.vx * p.vx + p.vy * p.vy > 0.5) {
    p.clinkAt = state.tick + Math.round(loot.clink * (p.socks ? socks.clink : 1));
    state.events.push({ type: 'clink', player: id, count: p.loot.length });
  }
  const own = sing && state.tick >= p.noiseAt + noise.again;
  if (!own && state.tick < p.nextNoise) return;
  const paid = own && seekersOf(state).some((boss) => dist(p.x, p.y, state.players[boss]!.x, state.players[boss]!.y) < noise.near);
  if (paid) {
    gain(state, id, points.cheek);
    p.cheek++;
  }
  p.noiseAt = state.tick;
  p.noise = Math.floor(nextRandom(state) * noise.count);
  p.nextNoise = Math.max(p.nextNoise, state.tick + noise.next);
  state.events.push({ type: 'noise', player: id, own, paid });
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
