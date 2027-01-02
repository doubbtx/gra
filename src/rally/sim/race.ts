import { nextRandom } from '../../sim/rng.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { CROWD } from '../data/track.ts';
import { VEHICLES, type Vehicle } from '../data/vehicles.ts';
import { rotate, slipOf, steerTo } from './drive.ts';
import { roll, tyres } from './tyres.ts';
import { cornerAt, edgeAt, gapAt, groundAt, highAt, isOpen, nearest, pointAt, slopeAt, trackOf } from './track.ts';
import type { Cause, Flying, Input, Point, Racer, RallyState, Shell, Track } from './types.ts';

const DT = 1 / TICKS_PER_SECOND;
export const IDLE_INPUT: Input = { steer: 0, gas: 0, hand: false, use: false, aimX: 0, aimY: 0, pick: -1 };
/** Kto minął metę, zjeżdża z drogi powoli i nikomu już nie przeszkadza. */
const PARADE_SPEED = 11;

export const vehicleOf = (r: Racer): Vehicle => VEHICLES[r.vehicle]!;
export const speedOf = (r: Racer): number => Math.sqrt(r.vx * r.vx + r.vy * r.vy);
export const isBoosted = (state: RallyState, r: Racer): boolean => state.tick < r.boostUntil;
export const isSpun = (state: RallyState, r: Racer): boolean => state.tick < r.spunUntil;
/** Czy jeszcze jedzie: ani nie minął mety, ani się nie rozleciał. */
export const inRace = (r: Racer): boolean => r.finishedAt < 0 && r.wreckedAt < 0;
/** Czy właśnie spada w przepaść. Wtedy nie da się go trafić ani potrącić. */
export const isDown = (r: Racer): boolean => r.z < 0;
/** Jak bardzo pojazd jest rozbity: 0 to najwyżej rysy, 1 blacha, 2 ogień pod maską, 3 wrak. */
export const stageOf = (r: Racer): number => (r.health <= 0 ? 3 : RULES.stages.filter((least) => r.health < least).length);
/** Numer broni w `part`. Niższe to koła. */
export const WEAPON = 4;
/** Czy jedzie bez koła albo bez gąsienicy. */
export const isLame = (r: Racer): boolean => r.part >= 0 && r.part < WEAPON;
/** Jak to nazwać: czołg ma gąsienice zamiast kół. */
export const lostOf = (r: Racer, part = r.part): 'wheel' | 'belt' | 'weapon' => (part === WEAPON ? 'weapon' : vehicleOf(r).armour ? 'belt' : 'wheel');
/** Jak mocno i w którą stronę ściąga go brak koła, jako część pełnego skrętu. */
export const pullOf = (r: Racer): number => (isLame(r) ? (r.part % 2 ? 1 : -1) * RULES.parts.pull : 0);
/** Jaką część tego, co można stracić, już stracił. */
const wearOf = (r: Racer): number => Math.max(0, 1 - r.health - RULES.wear.free) / (1 - RULES.wear.free);
/** Od takiej prędkości jazda bokiem jest warta punktów. */
export const driftFrom = (r: Racer): number => vehicleOf(r).top * RULES.points.from;
export const lapOf = (track: Track, r: Racer): number => Math.min(track.laps, Math.max(1, Math.floor(r.travel / track.length) + 1));

export function createRally(track: Track, players: number, seed: number, course = 0): RallyState {
  const holder = { rng: seed | 0 };
  // Pola startowe losuje się, bo z przodu jest łatwiej.
  const slots = Array.from({ length: players }, (_, i) => i);
  for (let i = players - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(holder) * (i + 1));
    [slots[i], slots[j]] = [slots[j]!, slots[i]!];
  }
  // Na szerszej drodze stoi się w trzech kolumnach.
  const lanes = players >= CROWD ? 3 : 2;
  const racers = slots.map((slot, id): Racer => {
    const travel = -4 - slot * (RULES.gridRow / lanes);
    const side = (2 * (slot % lanes) - lanes + 1) * RULES.gridSide;
    const { x, y } = pointAt(track, travel, side);
    const at = Math.round((travel + track.length) / track.step) % track.marks.length;
    const { tx, ty } = track.marks[at]!;
    return {
      id, vehicle: id % VEHICLES.length, ready: false, x, y, hx: tx, hy: ty, vx: 0, vy: 0, steer: 0, z: 0, vz: 0, at, side, travel, downUntil: 0,
      charge: 0, spunUntil: 0, reelUntil: 0, mercyUntil: 0, yaw: 0, load: 0, wheel: 0, drift: 0, run: 0, near: false, pot: 0, mult: 1, linkUntil: 0, score: 0, boostUntil: 0, chokedUntil: 0, chokeSafeUntil: 0, aimX: 0, aimY: 0, left: 0, nextAt: 0, holes: 0, patchAt: 0, hooked: -1, hookUntil: 0, finishedAt: -1, flown: -1, hits: 0, struck: 0, health: 1, hurtBy: id, shovedUntil: 0, part: -1, chips: [0, 0, 0, 0, 0], wreckedAt: -1, wreckX: 0, wreckY: 0, post: -1,
    };
  });
  return { version: 6, course, tick: 0, phase: 'garage', phaseEndsAt: RULES.garageTicks, startedAt: 0, racers, shells: [], puddles: [], nextId: 1, events: [] };
}

/** Kolejność na drodze: kto dojechał wcześniej, potem kto jest dalej, a na końcu wraki, od ostatniego. */
export function roadOf(state: RallyState): number[] {
  const ahead = (a: Racer, b: Racer) => {
    if (a.finishedAt >= 0 && b.finishedAt >= 0 && a.finishedAt !== b.finishedAt) return a.finishedAt < b.finishedAt;
    if (a.finishedAt >= 0 !== b.finishedAt >= 0) return a.finishedAt >= 0;
    if (a.wreckedAt !== b.wreckedAt) return a.wreckedAt < 0 || (b.wreckedAt >= 0 && a.wreckedAt > b.wreckedAt);
    return a.travel > b.travel;
  };
  return state.racers.map((me) => 1 + state.racers.filter((other) => ahead(other, me)).length);
}

/** Premia za miejsce na mecie. Do ośmiu osób prosto z tabeli, a przy większej grupie tabela rozciąga się na wszystkich. */
export function prizeOf(place: number, players: number): number {
  const { finish } = RULES.points;
  if (players <= finish.length) return finish[place - 1]!;
  const at = ((place - 1) * (finish.length - 1)) / (players - 1);
  const low = Math.floor(at);
  return Math.round(finish[low]! + ((finish[low + 1] ?? 0) - finish[low]!) * (at - low));
}

/**
 * Wynik, jaki każdy miałby, gdyby wyścig skończył się teraz: zapisane punkty i premia za miejsce na drodze.
 * Wrak premii nie dostaje, a kto nie dojechał, ten tylko taką jej część, jaką część drogi prowadzącego przejechał. Stanie w miejscu nie daje więc nic.
 */
export function totalsOf(state: RallyState): number[] {
  const road = roadOf(state);
  const lead = Math.max(1, ...state.racers.map((r) => r.travel));
  return state.racers.map((r) => {
    const share = r.wreckedAt >= 0 ? 0 : r.finishedAt >= 0 ? 1 : Math.min(1, Math.max(0, r.travel / lead));
    return Math.round(r.score) + Math.round(prizeOf(road[r.id]!, state.racers.length) * share);
  });
}

/** Miejsca w grze. O nich decydują punkty, a nie sama meta. */
export function placesOf(state: RallyState): number[] {
  const totals = totalsOf(state);
  return totals.map((mine) => 1 + totals.filter((other) => other > mine).length);
}

export function step(state: RallyState, inputs: readonly Input[], track: Track): void {
  state.tick++;
  state.events = [];
  if (state.phase === 'over') return;
  if (state.phase === 'garage') return garage(state, inputs);
  if (state.phase === 'countdown') {
    if (state.tick < state.phaseEndsAt) {
      if ((state.phaseEndsAt - state.tick) % TICKS_PER_SECOND === 0) state.events.push({ type: 'count' });
      return;
    }
    state.phase = 'race';
    state.startedAt = state.tick;
    state.phaseEndsAt = state.tick + RULES.raceTicks;
    state.events.push({ type: 'go' });
  }

  const road = roadOf(state);
  for (const r of state.racers) {
    const input = inputs[r.id] ?? IDLE_INPUT;
    if (r.wreckedAt >= 0) {
      gunner(state, r, input, track);
      continue;
    }
    if (isDown(r)) {
      sink(state, r, track);
      continue;
    }
    reload(r, road[r.id]!, state.racers.length);
    if (r.finishedAt < 0) {
      aim(r, input);
      gadget(state, r, input);
    }
    drive(state, r, input, track);
  }
  for (const r of state.racers) pull(state, r);
  contacts(state);
  fly(state, track);
  puddles(state);
  for (const r of state.racers) if (r.wreckedAt < 0 && !isDown(r)) keepOnTrack(state, r, track);
  for (const r of state.racers) mend(state, r, track);
  for (const r of state.racers) if (inRace(r) && r.health <= 0) wreck(state, r, track);

  // Kto jeszcze leci ze skoczni na mecie, na tego się czeka.
  if (state.racers.some((r) => r.flown === 0) || (state.racers.some(inRace) && state.tick < state.phaseEndsAt)) return;
  for (const r of state.racers) bank(state, r);
  state.phase = 'over';
  state.events.push({ type: 'over' });
}

function garage(state: RallyState, inputs: readonly Input[]): void {
  for (const r of state.racers) {
    const input = inputs[r.id] ?? IDLE_INPUT;
    // Pojazd zmienia się także po „biorę”: na serwer sam klawisz może dojść wcześniej niż numer pojazdu. Zmiany zdania pilnuje garaż na ekranie.
    if (Number.isInteger(input.pick) && input.pick >= 0 && input.pick < VEHICLES.length) r.vehicle = input.pick;
    if (r.ready || !input.use) continue;
    r.ready = true;
    state.events.push({ type: 'ready', player: r.id });
  }
  // Chwila na zobaczenie, co wziął ostatni.
  if (state.racers.every((r) => r.ready)) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + TICKS_PER_SECOND / 2);
  if (state.tick < state.phaseEndsAt) return;
  state.phase = 'countdown';
  state.phaseEndsAt = state.tick + RULES.countdownTicks;
}

function reload(r: Racer, place: number, players: number): void {
  if (r.left > 0 || r.hooked >= 0) return;
  const slow = r.part === WEAPON ? RULES.parts.reload : 1;
  r.charge = Math.min(1, r.charge + (DT / vehicleOf(r).reload / slow) * (RULES.reloadPlayers / players) * (1 + (RULES.catchUp * (place - 1)) / (players - 1)));
}

/** Celownik w zasięgu sprzętu. Kto nie celuje, ten celuje przed maskę. */
function aim(r: Racer, input: Input): void {
  const reach = RULES.reach[vehicleOf(r).gadget];
  const [x, y] = [Number.isFinite(input.aimX) ? input.aimX : 0, Number.isFinite(input.aimY) ? input.aimY : 0];
  const far = Math.sqrt(x * x + y * y);
  if (far < 0.5) [r.aimX, r.aimY] = [r.hx * reach, r.hy * reach];
  else [r.aimX, r.aimY] = [(x / far) * Math.min(far, reach), (y / far) * Math.min(far, reach)];
}

function gadget(state: RallyState, r: Racer, input: Input): void {
  const { gadget: kind } = vehicleOf(r);
  if (isSpun(state, r)) {
    r.left = 0;
    return;
  }
  if (r.left > 0 && state.tick >= r.nextAt) {
    r.left--;
    r.nextAt = state.tick + (kind === 'gun' ? RULES.gun.every : RULES.soup.every);
    if (kind === 'gun') shoot(state, r);
    if (kind === 'soup') launch(state, r, kind);
  }
  if (!input.use || r.charge < 1) return;
  r.charge = 0;
  r.nextAt = state.tick;
  if (kind === 'gun') r.left = RULES.gun.shots;
  else if (kind === 'soup') r.left = RULES.soup.throws;
  else launch(state, r, kind);
}

/** Dokąd naprawdę celuje lufa. Popsuta strzela krzywo, za każdym razem trochę inaczej. */
function barrel(state: RallyState, r: Racer): { far: number; hx: number; hy: number } {
  const far = Math.sqrt(r.aimX * r.aimX + r.aimY * r.aimY);
  const way = { hx: r.aimX / far, hy: r.aimY / far };
  if (r.part === WEAPON) rotate(way, ((((state.tick * 7 + r.id * 5) % 13) - 6) / 6) * RULES.parts.crooked);
  return { far, ...way };
}

/** Która część pojazdu jest w tym miejscu: rogi to koła, a środek to broń. Między nimi nie ma przerw. */
export function partAt(r: Racer, x: number, y: number): number {
  const [dx, dy] = [x - r.x, y - r.y];
  const { radius, sides } = vehicleOf(r);
  const middle = radius * RULES.parts.middle;
  if (dx * dx + dy * dy < middle * middle) return WEAPON;
  return wheelAt(r, x, y, sides);
}

/** Najbliższe koło. */
function wheelAt(r: Racer, x: number, y: number, sides = vehicleOf(r).sides): number {
  const [dx, dy] = [x - r.x, y - r.y];
  return (!sides && dx * r.hx + dy * r.hy < 0 ? 2 : 0) + (dy * r.hx - dx * r.hy > 0 ? 1 : 0);
}

/** Urywa koło albo psuje broń. Naraz psuje się tylko jedna rzecz, żeby zawsze dało się jechać dalej. */
function breakOff(state: RallyState, r: Racer, by: number, part: number): void {
  if (r.part >= 0 || !inRace(r)) return;
  r.part = part;
  r.chips = [0, 0, 0, 0, 0];
  if (part === WEAPON) r.left = 0;
  state.events.push({ type: 'part', player: r.id, by, part });
}

/** W punkcie naprawy wszystko wraca na miejsce. Wystarczy przez niego przejechać. */
function mend(state: RallyState, r: Racer, track: Track): void {
  if (r.part < 0 || r.z !== 0 || !inRace(r) || !track.pits.some((p) => touches(p, r, RULES.pit.r))) return;
  r.part = -1;
  state.events.push({ type: 'fixed', player: r.id });
}

/** Wypuszcza coś w stronę celownika. */
function launch(state: RallyState, r: Racer, kind: Exclude<Flying, 'mortar'>): void {
  const { far, hx, hy } = barrel(state, r);
  // Rakieta i grochówka kończą lot w wycelowanym punkcie, a reszta dopiero na końcu zasięgu.
  const long = kind === 'rocket' || kind === 'soup' ? far : RULES.reach[kind];
  const ticks = Math.max(kind === 'soup' ? RULES.soup.least : 1, Math.round((long / RULES[kind].speed) * TICKS_PER_SECOND));
  state.shells.push({ id: state.nextId++, kind, by: r.id, x: r.x, y: r.y, hx, hy, speed: long / ticks / DT, at: r.at, since: state.tick, until: state.tick + ticks });
  state.events.push({ type: kind, player: r.id });
  if (kind !== 'cannon') return;
  r.vx -= hx * RULES.cannon.kick;
  r.vy -= hy * RULES.cannon.kick;
}

/** Kto pierwszy stoi na drodze kuli lecącej w tę stronę, jak daleko i w co dostanie. `far` to odległość celownika: na pojeździe wskazuje się nim koło albo broń. */
export function inSight(state: RallyState, r: Racer, hx: number, hy: number, far: number): { victim: Racer | null; least: number; part: number } {
  const { gun, reach } = RULES;
  let victim: Racer | null = null;
  let least: number = reach.gun;
  for (const other of state.racers) {
    if (other === r || !inRace(other) || isDown(other)) continue;
    const [dx, dy] = [other.x - r.x, other.y - r.y];
    const along = dx * hx + dy * hy;
    if (along <= 0 || along >= least || Math.abs(dx * hy - dy * hx) > vehicleOf(other).radius + gun.wide) continue;
    least = along;
    victim = other;
  }
  if (!victim) return { victim, least, part: -1 };
  const wide = vehicleOf(victim).radius + gun.wide;
  const aside = (victim.x - r.x) * hy - (victim.y - r.y) * hx;
  const half = Math.sqrt(Math.max(0, wide * wide - aside * aside));
  const along = Math.max(least - half, Math.min(least + half, far));
  return { victim, least, part: partAt(victim, r.x + hx * along, r.y + hy * along) };
}

/** Kula leci od razu do końca zasięgu albo do pierwszego pojazdu na swojej drodze. */
function shoot(state: RallyState, r: Racer): void {
  const { gun } = RULES;
  const { far, hx, hy } = barrel(state, r);
  const { victim, least, part } = inSight(state, r, hx, hy, far);
  const armour = !!victim && !!vehicleOf(victim).armour;
  state.events.push({ type: 'shot', player: r.id, victim: victim?.id ?? -1, x: r.x + hx * least, y: r.y + hy * least, armour });
  if (!victim || armour) return;
  victim.vx *= gun.slow;
  victim.vy *= gun.slow;
  hurt(state, victim, r.id, RULES.damage.shot);
  if (victim.part < 0 && ++victim.chips[part]! >= gun.chips) breakOff(state, victim, r.id, part);
  victim.holes++;
  victim.patchAt = state.tick + gun.patch;
  if (victim.holes >= gun.holes) knock(state, victim, r.id, 'gun', victim.x - r.x, victim.y - r.y);
}

/** Szarpie trafionym w bok, w tę stronę, w którą leciał cios (dx, dy), o ile dopiero co nie oberwał. Kierownicy mu nie zabiera. */
function knock(state: RallyState, r: Racer, by: number, cause: Cause, dx: number, dy: number): boolean {
  if (!inRace(r) || state.tick < r.mercyUntil) return false;
  const { speed, hold, side } = RULES.knock;
  const push = side[cause] * (vehicleOf(r).fragile ?? 1) * (dy * r.hx - dx * r.hy < 0 ? -1 : 1);
  r.vx = r.vx * speed - r.hy * push;
  r.vy = r.vy * speed + r.hx * push;
  r.reelUntil = state.tick + hold;
  r.mercyUntil = state.tick + RULES.mercyTicks;
  r.holes = 0;
  r.hooked = -1;
  r.boostUntil = 0;
  state.racers[by]!.hits++;
  r.struck++;
  drop(state, r, by);
  hurt(state, r, by, RULES.damage.knock[cause]);
  state.events.push({ type: 'knock', player: r.id, by, cause });
  return true;
}

/** Przesadzony poślizg: pojazd obraca się sam, bez pomocy rywala i bez ochrony na później. */
function lose(state: RallyState, r: Racer): void {
  drop(state, r, r.id);
  hurt(state, r, r.id, RULES.damage.spin);
  r.boostUntil = 0;
  r.spunUntil = state.tick + RULES.spinOut.ticks;
  r.vx *= RULES.spinOut.speed;
  r.vy *= RULES.spinOut.speed;
  state.events.push({ type: 'spin', player: r.id });
}

/** Zabiera część stanu pojazdu. Wrak robi się z niego dopiero na końcu ticku. */
function hurt(state: RallyState, r: Racer, by: number, amount: number): void {
  if (!inRace(r) || amount <= 0) return;
  const before = stageOf(r);
  const players = Math.max(RULES.minPlayers, state.racers.length);
  const few = ((RULES.damage.players + players) / (2 * players)) * Math.max(1, RULES.damage.meters / trackOf(state.course).goal);
  r.health = Math.max(0, r.health - (amount * few * (r.plated ? RULES.plates.damage : 1)) / vehicleOf(r).tough);
  r.hurtBy = by;
  const stage = stageOf(r);
  if (stage > before && stage < 3) state.events.push({ type: 'broken', player: r.id, stage });
}

/** Koniec jazdy: pojazd wylatuje za wał, a kierowca idzie do działa. Zapisane punkty zostają. */
function wreck(state: RallyState, r: Racer, track: Track): void {
  drop(state, r, r.hurtBy);
  r.wreckedAt = state.tick;
  // Wrak leży za wałem, więc nad przepaścią szuka go kawałek dalej.
  const side = r.side < 0 ? -1 : 1;
  let travel = r.travel;
  for (let i = 0; i < track.marks.length && isOpen(track, (r.at + i) % track.marks.length, side); i++) travel += track.step;
  const at = pointAt(track, travel, side * (track.half + track.verge + RULES.wreck.out));
  [r.wreckX, r.wreckY] = [at.x, at.y];
  r.vx = r.vy = r.yaw = r.z = r.vz = r.steer = r.wheel = r.load = r.charge = r.left = r.holes = 0;
  r.hooked = -1;
  r.spunUntil = r.reelUntil = r.chokedUntil = r.boostUntil = 0;
  state.events.push({ type: 'wreck', player: r.id, by: r.hurtBy });
}

/** Siada do działa na danym stanowisku, z lufą nad najbliższym kawałkiem drogi. */
function sit(state: RallyState, r: Racer, track: Track, post: number): void {
  const first = r.post < 0;
  r.post = post;
  ({ x: r.x, y: r.y } = track.posts[post]!);
  let least = Infinity;
  for (const m of track.marks) {
    const far = (m.x - r.x) * (m.x - r.x) + (m.y - r.y) * (m.y - r.y);
    if (far >= least) continue;
    least = far;
    [r.aimX, r.aimY] = [m.x - r.x, m.y - r.y];
  }
  r.nextAt = state.tick + RULES.mortar.move;
  state.events.push({ type: 'post', player: r.id, first });
}

/** Kto odpadł, strzela z działa przy torze. Klawisz skrętu przenosi go na sąsiednie stanowisko. */
function gunner(state: RallyState, r: Racer, input: Input, track: Track): void {
  const { mortar } = RULES;
  const n = track.posts.length;
  if (r.post < 0) {
    if (state.tick < r.wreckedAt + RULES.wreck.ticks) return;
    const far = (p: Point) => (p.x - r.wreckX) * (p.x - r.wreckX) + (p.y - r.wreckY) * (p.y - r.wreckY);
    sit(state, r, track, track.posts.reduce((best, p, i) => (far(p) < far(track.posts[best]!) ? i : best), 0));
    return;
  }
  const crew = state.racers.filter((other) => other.post >= 0).length;
  r.charge = Math.min(1, r.charge + DT / mortar.reload / (1 + mortar.crowd * (crew - 1)));
  // Liczy się samo wciśnięcie, żeby trzymany klawisz nie przelatywał przez wszystkie stanowiska.
  const way = input.steer > 0.5 ? 1 : input.steer < -0.5 ? -1 : 0;
  const pressed = way !== 0 && way !== r.steer;
  r.steer = way;
  if (state.tick < r.nextAt) return;
  if (pressed) return sit(state, r, track, (r.post + way + n) % n);

  const [x, y] = [Number.isFinite(input.aimX) ? input.aimX : 0, Number.isFinite(input.aimY) ? input.aimY : 0];
  const wide = Math.sqrt(x * x + y * y);
  if (wide > 0.5) {
    const want = Math.max(mortar.near, Math.min(track.reach, wide)) / wide;
    const [dx, dy] = [x * want - r.aimX, y * want - r.aimY];
    const k = Math.min(1, (mortar.turn * DT) / Math.max(1e-6, Math.sqrt(dx * dx + dy * dy)));
    r.aimX += dx * k;
    r.aimY += dy * k;
  }
  if (!input.use || r.charge < 1) return;
  r.charge = 0;
  const far = Math.max(1, Math.sqrt(r.aimX * r.aimX + r.aimY * r.aimY));
  const ticks = flightOf(far);
  state.shells.push({ id: state.nextId++, kind: 'mortar', by: r.id, x: r.x, y: r.y, hx: r.aimX / far, hy: r.aimY / far, speed: far / ticks / DT, at: 0, since: state.tick, until: state.tick + ticks });
  state.events.push({ type: 'mortar', player: r.id });
}

/** Ile ticków leci pocisk z działa przy torze na taką odległość. */
export const flightOf = (far: number): number => Math.round((RULES.mortar.least + far / RULES.mortar.speed) * TICKS_PER_SECOND);

/** Ile warte są punkty, których jeszcze nie zapisał. */
export const atStake = (r: Racer): number => Math.round(r.pot * r.mult);

function fresh(r: Racer): void {
  r.drift = r.run = r.pot = 0;
  r.mult = 1;
  r.near = false;
}

/** Zapisuje punkty na dobre. */
function bank(state: RallyState, r: Racer): void {
  const points = atStake(r);
  fresh(r);
  if (points <= 0) return;
  r.score += points;
  state.events.push({ type: 'bank', player: r.id, points });
}

/** Niezapisane punkty przepadają, a część bierze ten, kto trafił. */
function drop(state: RallyState, r: Racer, by: number): void {
  const points = atStake(r);
  fresh(r);
  if (points <= 0) return;
  const taken = by === r.id ? 0 : Math.round(points * RULES.points.steal);
  state.racers[by]!.score += taken;
  state.events.push({ type: 'lost', player: r.id, by, points, taken });
}

/** Przepchnięty rywal gubi część niezapisanych punktów, a bierze je ten, kto go pchnął. */
function skim(state: RallyState, r: Racer, by: number): void {
  const { shove } = RULES;
  if (state.tick < r.shovedUntil) return;
  r.shovedUntil = state.tick + shove.rest;
  const points = Math.round(atStake(r) * shove.steal);
  if (points <= 0) return;
  r.pot *= 1 - shove.steal;
  state.racers[by]!.score += points;
  state.events.push({ type: 'lost', player: r.id, by, points, taken: points });
}

/** Liczy punkty za tyle metrów trasy przejechanych bokiem. Mnożnik podbija tylko długi poślizg przez zakręt, w tę stronę, w którą skręca droga. */
function judge(state: RallyState, r: Racer, meters: number, room: number, bonus: number, track: Track): void {
  const { points } = RULES;
  const speed = speedOf(r);
  const { sin, cos } = slipOf(r);
  const deep = Math.abs(sin);
  const least = driftFrom(r) * (r.drift ? 0.9 : 1);
  const way = !isSpun(state, r) && r.z === 0 && cos > 0 && speed > least && deep > (r.drift ? points.end : points.start) ? Math.sign(sin) : 0;
  if (way && way !== r.drift) state.events.push({ type: 'drift', player: r.id });
  r.drift = way;
  r.near = !!way && room < points.near;
  if (way) {
    const cornering = cornerAt(track, r.at) * way > points.corner;
    const [shallow, full] = points.angle;
    const part = Math.min(1, (deep - points.end) / (points.deepest - points.end));
    const pace = speed / points.pace;
    const passed = Math.max(0, meters);
    if (cornering || r.pot === 0) r.linkUntil = state.tick + points.grace;
    const { style, most } = RULES.hills;
    const steep = Math.min(most, 1 + Math.max(0, -slopeAt(track, r.travel)) * style);
    r.pot += passed * steep * points.perMetre * (shallow! + (full! - shallow!) * part) * pace * pace * (r.near ? bonus : 1) * (cornering ? 1 : points.straight) * vehicleOf(r).handling.style;
    if (cornering) r.run += passed;
    const mult = Math.min(points.most, 1 + Math.floor(r.run / points.link));
    if (mult > r.mult) {
      r.mult = mult;
      state.events.push({ type: 'mult', player: r.id, mult });
    }
  }
  if (state.tick >= r.linkUntil && r.pot > 0) bank(state, r);
}

/** Czy jedzie w tunelu: tuż za kimś, w tę samą stronę. */
export function inDraft(state: RallyState, r: Racer): boolean {
  const { from, to, wide, least } = RULES.draft;
  const speed = speedOf(r);
  if (speed < least) return false;
  const [hx, hy] = [r.vx / speed, r.vy / speed];
  return state.racers.some((other) => {
    if (other === r || !inRace(other)) return false;
    const [dx, dy] = [other.x - r.x, other.y - r.y];
    const along = dx * hx + dy * hy;
    return along > from && along < to && Math.abs(dx * hy - dy * hx) < wide && other.vx * hx + other.vy * hy > least;
  });
}

function drive(state: RallyState, r: Racer, raw: Input, track: Track): void {
  const vehicle = vehicleOf(r);
  if (r.holes > 0 && state.tick >= r.patchAt) {
    r.holes--;
    r.patchAt = state.tick + RULES.gun.patch / 3;
  }
  const parade = r.finishedAt >= 0;
  // Za metą każdy od razu zwalnia i staje: tam, gdzie droga się kończy, jeden za drugim, a na pętli przy brzegach, żeby reszta miała którędy jechać.
  const parked = parade && r.travel > (track.end ? track.end - 16 - 6 * r.id : track.goal + 12 + 6 * (r.id >> 1));
  const aside = track.end ? 0 : (r.id % 2 ? 1 : -1) * (track.half - 1.2);
  const input = parade ? { steer: steerTo(r, pointAt(track, r.travel + 9, aside)), gas: parked ? 0 : 1, hand: parked } : raw;
  const spun = isSpun(state, r);
  const flying = r.z > 0;
  const ground = flying ? 'road' : groundAt(track, r, r.side);
  const towedBy = state.racers.some((other) => other.hooked === r.id);

  let factor = ground === 'road' ? 1 : vehicle[ground];
  if (isBoosted(state, r)) factor *= RULES.boost.top;
  else if (r.hooked >= 0) factor *= RULES.hook.top;
  if (inDraft(state, r)) factor *= RULES.draft.top;
  const slope = flying ? 0 : slopeAt(track, r.travel);
  factor *= 1 - RULES.hills.top * slope;
  if (towedBy) factor *= RULES.hook.slowTop;
  const worn = wearOf(r);
  const lame = !parade && isLame(r);
  const top = parade ? PARADE_SPEED : vehicle.top * factor * (1 - RULES.wear.top * worn) * (lame ? RULES.parts.top : 1);
  const push = (isBoosted(state, r) ? RULES.boost.accel : 1) * (1 - RULES.wear.accel * worn) * (r.plated ? RULES.plates.accel : 1);
  const gas = state.tick < r.chokedUntil ? Math.min(0, input.gas) : Math.max(-1, Math.min(1, input.gas));

  // Górka ciągnie w dół. Kto stoi, ten trzyma się na hamulcu.
  if (slope && !parade && speedOf(r) > RULES.crawl.speed) {
    const m = track.marks[r.at]!;
    r.vx -= m.tx * slope * RULES.gravity * RULES.hills.pull * DT;
    r.vy -= m.ty * slope * RULES.gravity * RULES.hills.pull * DT;
  }
  if (!flying && !spun) {
    const obeys = (1 - RULES.wear.steer * worn) * (lame && r.part < 2 ? RULES.parts.front : 1);
    const want = Math.max(-1, Math.min(1, input.steer)) * obeys + (lame ? pullOf(r) : 0);
    r.steer += (Math.max(-1, Math.min(1, want)) - r.steer) * RULES.steering;
    const { cos } = slipOf(r);
    if (speedOf(r) < RULES.crawl.speed || (cos <= 0 && r.vx * r.hx + r.vy * r.hy < 0 && !r.drift)) roll(r, gas, input.hand, top, ground);
    else if (cos < RULES.tyres.lost && state.tick >= r.reelUntil) lose(state, r);
    else tyres(r, gas, input.hand, top, push, ground);
  } else if (spun && !flying) {
    r.vx -= r.vx * 1.5 * DT;
    r.vy -= r.vy * 1.5 * DT;
    r.steer *= 0.9;
    r.yaw = r.wheel = 0;
    // Z obrotu wychodzi przodem do drogi, więc nikt nie musi zawracać.
    const m = track.marks[r.at]!;
    rotate(r, steerTo(r, { x: r.x + m.tx * 9, y: r.y + m.ty * 9 }) * 0.08);
  }
  const long = Math.sqrt(r.hx * r.hx + r.hy * r.hy);
  r.hx /= long;
  r.hy /= long;
  r.x += r.vx * DT;
  r.y += r.vy * DT;
}

/** Lot nad drogą, która sama idzie w górę albo w dół. `dropped` to tyle, o ile droga opadła w tym ticku. */
function flight(state: RallyState, r: Racer, dropped: number, track: Track): void {
  r.vz -= RULES.gravity * DT;
  r.z += r.vz * DT + dropped;
  if (r.z > 0) return;
  const m = track.marks[r.at]!;
  const along = r.vx * m.tx + r.vy * m.ty;
  state.events.push({ type: 'land', player: r.id, speed: Math.max(0, along * slopeAt(track, r.travel) - r.vz) });
  r.z = r.vz = 0;
  if (r.flown !== 0) return;
  // Skok na mecie mierzy się od progu.
  const { from, perMetre, most } = RULES.leap;
  r.flown = Math.max(0.1, r.travel - track.goal);
  const points = Math.round(Math.min(most, Math.max(0, r.flown - from) * perMetre));
  r.score += points;
  state.events.push({ type: 'flown', player: r.id, meters: r.flown, points });
}

/** Czy droga ucieka w dół tak szybko, że pojazd wyleci w powietrze. */
function crest(track: Track, r: Racer, along: number): boolean {
  if (along < RULES.jumpSpeed) return false;
  const { ahead, lift } = RULES.hills;
  const far = along * ahead;
  // Próg skoczni wyrzuca sam.
  if (track.end && r.travel < track.goal && r.travel + far > track.goal) return false;
  return highAt(track, r.travel) + slopeAt(track, r.travel) * far - (RULES.gravity * ahead * ahead) / 2 - highAt(track, r.travel + far) > lift;
}

/** Lina wyciągu: tył dociąga do przodu, a przód do tyłu. */
function pull(state: RallyState, r: Racer): void {
  if (r.hooked < 0) return;
  const { hook } = RULES;
  const other = state.racers[r.hooked]!;
  const dx = other.x - r.x;
  const dy = other.y - r.y;
  const far = Math.sqrt(dx * dx + dy * dy);
  if (!inRace(other) || !inRace(r) || isDown(other) || isDown(r)) {
    r.hooked = -1;
    return;
  }
  // Kto złapał kogoś za sobą, ten ciągnie go za darmo i nic z tego nie ma.
  const behind = dx * r.vx + dy * r.vy < 0;
  if (far < hook.near || state.tick >= r.hookUntil || (behind && far < hook.near * 2)) {
    r.hooked = -1;
    if (behind) return;
    // Z rozpędu wyprzedza tego, kogo złapał.
    r.boostUntil = state.tick + hook.slingTicks;
    state.events.push({ type: 'sling', player: r.id });
    return;
  }
  const share = Math.min(1.4, vehicleOf(r).mass / vehicleOf(other).mass);
  r.vx += (dx / far) * hook.pull * DT;
  r.vy += (dy / far) * hook.pull * DT;
  other.vx -= (dx / far) * hook.drag * share * DT;
  other.vy -= (dy / far) * hook.drag * share * DT;
}

function contacts(state: RallyState): void {
  const { racers } = state;
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const [a, b] = [racers[i]!, racers[j]!];
      if (!inRace(a) || !inRace(b) || isDown(a) || isDown(b) || Math.abs(a.z - b.z) > 1.3) continue;
      const [va, vb] = [vehicleOf(a), vehicleOf(b)];
      const need = va.radius + vb.radius;
      let nx = b.x - a.x;
      let ny = b.y - a.y;
      const far = Math.sqrt(nx * nx + ny * ny);
      if (far >= need) continue;
      if (far < 1e-6) [nx, ny] = [1, 0];
      else [nx, ny] = [nx / far, ny / far];
      const [wa, wb] = [vb.mass / (va.mass + vb.mass), va.mass / (va.mass + vb.mass)];
      const deep = need - far;
      a.x -= nx * deep * wa;
      a.y -= ny * deep * wa;
      b.x += nx * deep * wb;
      b.y += ny * deep * wb;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      // Kto wnosi w zderzenie większy pęd, ten przepycha.
      const won = va.mass * (a.vx * nx + a.vy * ny) >= -vb.mass * (b.vx * nx + b.vy * ny);
      const kick = closing * (1 + RULES.bounce);
      a.vx -= nx * kick * wa;
      a.vy -= ny * kick * wa;
      b.vx += nx * kick * wb;
      b.vy += ny * kick * wb;
      const [strong, weak] = won ? [a, b] : [b, a];
      if (closing > 1.5) state.events.push({ type: 'bump', player: strong.id, other: weak.id, speed: closing });
      dent(state, strong, weak, closing);
      if (closing > RULES.shove.least) {
        const far = closing * RULES.shove.push * vehicleOf(strong).mass / (va.mass + vb.mass) * (won ? 1 : -1);
        weak.vx += nx * far;
        weak.vy += ny * far;
        skim(state, weak, strong.id);
      }
      if (closing < RULES.ram.least) continue;
      ram(state, a, b, nx, ny);
      ram(state, b, a, -nx, -ny);
    }
  }
}

/** Zderzenie gniecie obu, ale mocniej tego, kto dał się przepchnąć, i tego, kto jest lżejszy. */
function dent(state: RallyState, strong: Racer, weak: Racer, closing: number): void {
  const { from, per, most, winner } = RULES.damage.bump;
  const whole = Math.min(most, Math.max(0, closing - from) * per) * 2;
  const share = vehicleOf(strong).mass / (vehicleOf(strong).mass + vehicleOf(weak).mass);
  hurt(state, weak, strong.id, whole * share);
  hurt(state, strong, weak.id, whole * (1 - share) * winner);
}

/** Rozpędzony czołg taranuje każdego, kogo dotknie. */
function ram(state: RallyState, r: Racer, victim: Racer, nx: number, ny: number): void {
  if (!vehicleOf(r).armour || vehicleOf(victim).armour) return;
  knock(state, victim, r.id, 'ram', nx, ny);
}

function fly(state: RallyState, track: Track): void {
  const limit = track.half + track.verge;
  state.shells = state.shells.filter((s) => {
    s.x += s.hx * s.speed * DT;
    s.y += s.hy * s.speed * DT;
    if (s.kind === 'mortar') {
      // Leci wysoko nad wszystkim i liczy się dopiero tam, gdzie spadnie.
      if (state.tick < s.until) return true;
      blast(state, s, s.kind);
      return false;
    }
    s.at = nearest(track, s, s.at);
    const m = track.marks[s.at]!;
    const out = Math.abs(-(s.x - m.x) * m.ty + (s.y - m.y) * m.tx) > limit;
    const done = state.tick >= s.until;
    if (s.kind === 'soup') {
      // Leci łukiem nad głowami i liczy się dopiero tam, gdzie spadnie.
      if (!done) return true;
      state.events.push({ type: 'splash', x: s.x, y: s.y });
      if (!out && !gapAt(track, s.at * track.step)) state.puddles.push({ id: state.nextId++, by: s.by, x: s.x, y: s.y, since: state.tick, until: state.tick + RULES.soup.life });
      return false;
    }
    const wide = s.kind === 'rocket' ? 0.4 : RULES[s.kind].wide;
    const hit = state.racers.find((r) => r.id !== s.by && inRace(r) && !isDown(r) && touches(s, r, vehicleOf(r).radius + wide));
    if (!hit && !out && !done) return true;
    if (s.kind === 'rocket') blast(state, s, s.kind);
    else if (hit && s.kind === 'hook') grab(state, s, hit);
    else if (hit && s.kind === 'potato') choke(state, s, hit);
    else if (hit && knock(state, hit, s.by, 'cannon', s.hx, s.hy)) {
      // Pocisk prosto w środek psuje broń, a z boku zabiera koło.
      const aside = (hit.x - s.x) * s.hy - (hit.y - s.y) * s.hx;
      const middle = Math.abs(aside) < vehicleOf(hit).radius * RULES.parts.middle;
      breakOff(state, hit, s.by, middle ? WEAPON : wheelAt(hit, s.x, s.y));
    }
    return false;
  });
}

/** Kartofel w rurze wydechowej. */
function choke(state: RallyState, s: Shell, victim: Racer): void {
  const { potato } = RULES;
  const armour = !!vehicleOf(victim).armour;
  if (!armour && state.tick < victim.chokeSafeUntil) return;
  state.events.push({ type: 'choke', player: victim.id, by: s.by, armour });
  if (armour) return;
  victim.vx *= potato.slow;
  victim.vy *= potato.slow;
  victim.boostUntil = 0;
  victim.chokedUntil = state.tick + potato.choke;
  victim.chokeSafeUntil = victim.chokedUntil + potato.mercy;
  drop(state, victim, s.by);
  hurt(state, victim, s.by, RULES.damage.choke);
}

const touches = (a: Point, b: Point, reach: number) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) < reach * reach;

function blast(state: RallyState, s: Shell, kind: 'rocket' | 'mortar'): void {
  const rules = RULES[kind];
  state.events.push({ type: 'boom', x: s.x, y: s.y });
  for (const r of state.racers) {
    if (r.id === s.by || !touches(s, r, rules.blast) || !knock(state, r, s.by, kind, r.x - s.x, r.y - s.y)) continue;
    breakOff(state, r, s.by, wheelAt(r, s.x, s.y));
    r.vz = rules.lift;
    r.z = Math.max(r.z, 0.01);
    if (kind !== 'mortar') continue;
    state.racers[s.by]!.score += RULES.mortar.prize;
    state.events.push({ type: 'prize', player: s.by, points: RULES.mortar.prize });
  }
}

function grab(state: RallyState, s: Shell, victim: Racer): void {
  const r = state.racers[s.by]!;
  if (isSpun(state, r) || !inRace(r)) return;
  r.hooked = victim.id;
  r.hookUntil = state.tick + RULES.hook.ticks;
  drop(state, victim, r.id);
  state.events.push({ type: 'hooked', player: r.id, victim: victim.id });
}

function puddles(state: RallyState): void {
  state.puddles = state.puddles.filter((p) => {
    if (state.tick >= p.until) return false;
    // Kucharz wie, gdzie wylał, więc sam się na swoim nie ślizga.
    const victim = state.racers.find((r) => r.id !== p.by && r.z === 0 && inRace(r) && touches(p, r, RULES.soup.r + 0.5));
    // Tył ucieka w tę stronę, z której kałuża była bliżej. Kto dopiero co oberwał, rozjeżdża ją bez szkody.
    if (victim) knock(state, victim, p.by, 'soup', p.x - victim.x, p.y - victim.y);
    return !victim;
  });
}

/** Wał albo przepaść po bokach, hopki, licznik metrów, okrążenia i meta. */
function keepOnTrack(state: RallyState, r: Racer, track: Track): void {
  const { length, marks } = track;
  r.at = nearest(track, r, r.at);
  const m = marks[r.at]!;
  const dx = r.x - m.x;
  const dy = r.y - m.y;
  r.side = -dx * m.ty + dy * m.tx;
  const s = r.side > 0 ? 1 : -1;
  const open = isOpen(track, r.at, s);
  const edge = edgeAt(track, r.at, s);
  const limit = edge - vehicleOf(r).radius;
  if (Math.abs(r.side) > limit && !open) {
    const over = r.side * s - limit;
    const [nx, ny] = [-m.ty * s, m.tx * s];
    r.x -= nx * over;
    r.y -= ny * over;
    r.side = limit * s;
    const out = r.vx * nx + r.vy * ny;
    if (out > 0) {
      r.vx -= nx * out * (1 + RULES.wallBounce);
      r.vy -= ny * out * (1 + RULES.wallBounce);
      r.vx *= RULES.wallScrub;
      r.vy *= RULES.wallScrub;
      if (out > 2.5) {
        state.events.push({ type: 'crash', player: r.id, speed: out });
        drop(state, r, r.id);
        const { from, per, most } = RULES.damage.crash;
        // Kogo dopiero co ktoś wypchnął na wał, tego wrak jest zasługą tamtego.
        hurt(state, r, state.tick < r.shovedUntil ? r.hurtBy : r.id, Math.min(most, (out - from) * per));
      }
    }
    // Wał sam prostuje maskę, żeby nikt nie jechał z nosem w worku z piaskiem.
    const facing = r.hx * m.tx + r.hy * m.ty;
    if (!isSpun(state, r) && r.hx * nx + r.hy * ny > -0.05) {
      rotate(r, (facing >= -0.3 ? -s : s) * RULES.wallTurn);
      r.yaw *= 0.7;
    }
  }

  const before = r.travel;
  let moved = r.at * track.step + dx * m.tx + dy * m.ty - (((before % length) + length) % length);
  if (moved > length / 2) moved -= length;
  if (moved < -length / 2) moved += length;
  r.travel = before + moved;
  if (r.z > 0) flight(state, r, highAt(track, before) - highAt(track, r.travel), track);
  if (r.finishedAt >= 0) return;
  judge(state, r, moved, limit - Math.abs(r.side), open ? RULES.points.brink : RULES.points.wall, track);

  const along = r.vx * m.tx + r.vy * m.ty;
  if (r.z === 0 && crest(track, r, along)) {
    r.vz = along * slopeAt(track, r.travel);
    r.z = 0.01;
    state.events.push({ type: 'jump', player: r.id });
  }
  for (const ramp of track.ramps) {
    if (r.z > 0 || along < RULES.jumpSpeed || (Math.abs(r.side) > track.half && !isGapRamp(track, ramp))) continue;
    const lap = Math.floor((r.travel - ramp) / length);
    if (lap === Math.floor((before - ramp) / length)) continue;
    r.vz = along * slopeAt(track, ramp) + Math.min(RULES.jumpMost, along * RULES.jumpLift);
    r.z = 0.01;
    state.events.push({ type: 'jump', player: r.id });
  }
  if (track.end && before < track.goal && r.travel >= track.goal) {
    // Próg skoczni to meta: kto go minie, ten już tylko leci.
    r.vz = Math.max(r.vz, along * slopeAt(track, track.goal) + Math.min(RULES.jumpMost, along * RULES.jumpLift));
    r.z = Math.max(r.z, 0.01);
    r.flown = 0;
    return finish(state, r);
  }
  const gone = open && Math.abs(r.side) > edge + vehicleOf(r).radius * RULES.fall.over;
  if (r.z === 0 && (gone || gapAt(track, r.travel))) return fall(state, r);

  const lap = Math.floor(r.travel / length);
  if (track.end || lap < 1 || lap <= Math.floor(before / length)) return;
  if (lap < track.laps) {
    state.events.push({ type: 'lap', player: r.id, lap });
    return;
  }
  finish(state, r);
}

function finish(state: RallyState, r: Racer): void {
  r.finishedAt = state.tick;
  r.hooked = -1;
  r.left = 0;
  bank(state, r);
  const place = state.racers.filter((other) => other.finishedAt >= 0).length;
  if (place === 1) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.finishTicks);
  state.events.push({ type: 'finish', player: r.id, place });
}

/** Hopka przed wyrwą zajmuje całą szerokość, razem z poboczem, żeby nikt nie wpadł do dziury przez to, że jechał brzegiem. */
export const isGapRamp = (track: Track, ramp: number): boolean => track.gaps.some((g) => g.from > ramp && g.from - ramp < 1);

/** Wypada z trasy. Jeśli ktoś go przed chwilą trafił albo przepchnął, to jego zasługa i jego nagroda. */
function fall(state: RallyState, r: Racer): void {
  const { fall: rules } = RULES;
  const by = state.tick < r.shovedUntil || state.tick < r.reelUntil ? r.hurtBy : r.id;
  drop(state, r, by);
  state.events.push({ type: 'fall', player: r.id, by });
  if (by !== r.id) {
    state.racers[by]!.hits++;
    state.racers[by]!.score += rules.prize;
    r.struck++;
    state.events.push({ type: 'prize', player: by, points: rules.prize });
  }
  hurt(state, r, by, RULES.damage.fall);
  r.z = -0.01;
  r.vz = r.left = r.holes = 0;
  r.hooked = -1;
  r.spunUntil = r.reelUntil = r.chokedUntil = r.boostUntil = 0;
  r.downUntil = state.tick + rules.ticks;
  r.mercyUntil = r.downUntil + rules.mercy;
}

/** Leci w dół, a po chwili wraca na środek drogi, trochę przed miejscem, w którym wypadł. */
function sink(state: RallyState, r: Racer, track: Track): void {
  const { fall: rules } = RULES;
  if (state.tick < r.downUntil) {
    r.vz -= RULES.gravity * DT;
    r.z = Math.max(-rules.deep, r.z + r.vz * DT);
    r.vx *= 0.98;
    r.vy *= 0.98;
    r.x += r.vx * DT;
    r.y += r.vy * DT;
    return;
  }
  const lap = ((r.travel % track.length) + track.length) % track.length;
  const gap = track.gaps.find((g) => g.to > lap && g.from - lap < rules.runUp);
  r.travel += gap ? gap.to - lap + rules.back : -rules.back;
  r.at = Math.round((((r.travel % track.length) + track.length) % track.length) / track.step) % track.marks.length;
  const m = track.marks[r.at]!;
  Object.assign(r, pointAt(track, r.travel, 0), { side: 0, hx: m.tx, hy: m.ty, vx: m.tx * rules.speed, vy: m.ty * rules.speed });
  r.z = r.vz = r.yaw = r.wheel = r.load = r.steer = r.downUntil = 0;
  state.events.push({ type: 'back', player: r.id });
}
