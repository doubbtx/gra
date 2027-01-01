import { nextRandom } from '../../sim/rng.ts';
import { CARTS, RULES } from '../data/rules.ts';
import { bendAt, dropAt, firstFrom, forkAt, halfAt, openAt, type Thing, type Track, trackOf } from './track.ts';
import type { Cart, DownhillState, GameEvent, Input, Player } from './types.ts';

export const IDLE_INPUT: Input = { move: 0, lean: 0, jump: false, fire: false };
const TICK = 1 / 60;
const PIT = -99;

export const trackIn = (state: DownhillState): Track => trackOf(state.seed, state.race, state.players.length > 8);
export const kindOf = (cart: Cart): (typeof CARTS)[number] => CARTS[Math.max(0, cart.kind)]!;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const toward = (v: number, to: number, by: number) => v + (to - v) * by;

/** Gdzie jest ciężarówka. Rusza, gdy zbliży się pierwszy wózek, i staje po `long` metrach. */
export function truckAt(state: DownhillState, it: Thing, tick = state.tick): number {
  const at = state.rolled.find(({ id }) => id === it.id)?.at;
  return at === undefined ? it.y : it.y + Math.min(it.long, (tick - at) * it.v * TICK);
}
/** Krowa chodzi tam i z powrotem w poprzek drogi. */
export function cowAt(it: Thing, tick: number): { x: number; way: number } {
  const whole = (it.w * 4 * 60) / it.v;
  const t = ((tick + it.id * 97) % whole) / whole;
  return { x: it.x + it.w * (t < 0.5 ? t * 4 - 1 : 3 - t * 4), way: t < 0.5 ? 1 : -1 };
}
/** Ile ticków jeszcze jedzie pociąg (dodatnie) albo za ile przyjedzie (ujemne). */
export function trainAt(it: Thing, tick: number): number {
  const t = (tick + it.id * 61) % it.v;
  return t < it.long ? it.long - t : t - it.v;
}

/** Wysokość tego, na czym coś stoi: droga, skocznia, klapa i dach ciężarówki albo dziura. */
export function floorAt(state: DownhillState, track: Track, y: number, x: number, z: number): number {
  let floor = 0;
  const { truck } = RULES;
  for (let i = firstFrom(track, y - 130); i < track.things.length; i++) {
    const it = track.things[i]!;
    if (it.y > y + 130) break;
    if (it.kind === 'ramp' && y > it.y - 7 && y <= it.y && Math.abs(x - it.x) < it.w) floor = Math.max(floor, (it.up * (y - it.y + 7)) / 7);
    if (it.kind === 'truck' && Math.abs(x - it.x) < truck.wide + 0.2) {
      const at = truckAt(state, it) - truck.long;
      if (it.up && y > at - truck.tail && y < at) floor = Math.max(floor, (truck.high * (y - at + truck.tail)) / truck.tail);
      // Na dach wchodzi tylko to, co już jest wysoko.
      if (y >= at && y < at + truck.long * 2 && z > truck.high - 0.8) floor = Math.max(floor, truck.high);
    }
    if (it.kind === 'gap' && y > it.y && y < it.y + it.long && Math.abs(x - it.x) < it.w && !track.things.some((p) => p.kind === 'plank' && Math.abs(p.y - it.y) < 1 && Math.abs(x - p.x) < p.w)) return PIT;
  }
  return floor;
}

/** Jaki rozpęd jest potrzebny, żeby wylądować w tym fotelu: w bok i do przodu, a `u` i `w` to ułamek tego, na co stać sprężynę. */
function shot(p: Player, cart: Cart): { x: number; y: number; u: number; w: number } {
  const jump = p.how === 'slide' ? RULES.lunge : RULES.leap;
  const more = p.spring ? RULES.spring.more : 1;
  const up = jump.up + Math.max(0, p.vz) * 0.5;
  const high = p.z + (p.how === 'slide' ? RULES.lunge.from : RULES.seat.high) - cart.z - RULES.seat.high;
  const time = (up + Math.sqrt(Math.max(0, up * up + 2 * RULES.gravity * high))) / RULES.gravity;
  const x = (cart.x - p.x) / time + cart.vx * 0.5;
  const y = (cart.y - p.y) / time + cart.v - p.v;
  return { x, y, u: x / (jump.side * more), w: y / ((y > 0 ? jump.ahead : jump.back) * more) };
}

/** Fotel, w który poleci ktoś skaczący w tę stronę, albo -1. Z tego rysuje się ramka, korzysta z tego skok i boty. */
export function targetOf(state: DownhillState, id: number, side: number, ahead: number): number {
  const p = state.players[id]!;
  const whole = side && ahead ? Math.SQRT2 : 1;
  let [best, least] = [-1, Infinity];
  state.carts.forEach((cart, i) => {
    if (cart.kind < 0 || cart.z < -0.5 || (p.how === 'ride' && i === p.cart)) return;
    const { u, w } = shot(p, cart);
    const far = Math.sqrt(u * u + w * w);
    // Liczy się zasięg i to, czy wózek jest mniej więcej po tej stronie, którą wskazuje gracz.
    const along = (u * side + w * ahead) / (whole * Math.max(0.01, far));
    if (far > 1 || along < RULES.seat.along) return;
    const cost = (1.7 - along) * (0.35 + far);
    if (cost < least) [best, least] = [i, cost];
  });
  return best;
}

const emptyCart = (): Cart => ({ kind: -1, x: 0, y: 0, z: 0, v: 0, vx: 0, vz: 0, hp: 0, fuse: false, hot: 0, driver: -1, last: -1 });
const roll = (state: DownhillState, n: number): number => Math.floor(nextRandom(state) * n);

export function createDownhill(players: number, seed: number): DownhillState {
  const state: DownhillState = {
    tick: 0, phase: 'grid', phaseAt: 0, phaseEndsAt: RULES.grid, race: 0, seed, rng: seed ^ 0x51ed270b, gone: [], rolled: [],
    carts: Array.from({ length: players + RULES.empty.extra }, emptyCart),
    players: Array.from({ length: players }, (): Player => ({
      how: 'ride', cart: -1, x: 0, y: 0, z: 0, v: 0, vx: 0, vz: 0, face: 1, since: 0, aim: -1, seated: 0, wound: 0, numb: 0, alone: 0,
      place: 0, gain: 0, points: 0, finishedAt: 0, steals: 0, robbed: 0, grabs: 0, rockets: 0, bars: 0, wrecks: 0, slid: 0, best: 0, spring: false, sick: 0,
    })),
    events: [],
  };
  lineUp(state);
  return state;
}

/** Ustawia wszystkich na starcie. W pierwszym biegu losowo, a w drugim ostatni ruszają z przodu. */
function lineUp(state: DownhillState): void {
  const { players, carts } = state;
  const order = players.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = roll(state, i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  if (state.race) order.sort((a, b) => players[a]!.points - players[b]!.points);
  const row = players.length > 8 ? 6 : 4;
  const kinds: number[] = [];
  carts.forEach((cart) => Object.assign(cart, emptyCart()));
  state.gone = [];
  state.rolled = [];
  order.forEach((id, slot) => {
    if (!kinds.length) for (const k of CARTS.keys()) kinds.splice(roll(state, kinds.length + 1), 0, k);
    const kind = kinds.pop()!;
    const many = Math.min(row, order.length - Math.floor(slot / row) * row);
    const place = { x: ((slot % row) - (many - 1) / 2) * 3.1, y: 14 - Math.floor(slot / row) * 4.5 };
    Object.assign(carts[id]!, emptyCart(), { ...place, kind, hp: CARTS[kind]!.hp, fuse: true, driver: id, last: id });
    Object.assign(players[id]!, { ...place, how: 'ride', cart: id, z: 0, v: 0, vx: 0, vz: 0, face: 1, since: state.tick, aim: -1, seated: 0, wound: state.tick + RULES.grid + RULES.leap.wind, numb: 0, alone: 0, place: 0, gain: 0, finishedAt: 0 });
  });
}

/** Kolejność w tej chwili: najpierw ci na mecie, potem według metrów. */
export function ranking(state: DownhillState): number[] {
  return state.players.map((_, i) => i).sort((a, b) => {
    const [p, q] = [state.players[a]!, state.players[b]!];
    return (p.place || 99) - (q.place || 99) || q.y - p.y || a - b;
  });
}

const say = (state: DownhillState, event: GameEvent): void => void state.events.push(event);

/** Wózek znika z trasy, a ten, kto w nim siedział, leci dalej sam. */
function wreck(state: DownhillState, at: number, why: 'hit' | 'train' | 'fall'): void {
  const cart = state.carts[at]!;
  const { driver } = cart;
  say(state, { type: 'wreck', cart: at, player: driver, why });
  if (driver >= 0) {
    const p = state.players[driver]!;
    p.wrecks++;
    if (why === 'hit') throwOut(state, driver, 0, 0.75);
    else knockDown(state, driver, why);
  }
  Object.assign(cart, { kind: -1, driver: -1 });
}
/** Wylatuje z fotela i ląduje na hełmie. */
function throwOut(state: DownhillState, id: number, side: number, keep: number): void {
  const p = state.players[id]!;
  const cart = p.how === 'ride' ? state.carts[p.cart] : undefined;
  if (cart) cart.driver = -1;
  Object.assign(p, { how: 'air', cart: -1, aim: -1, since: state.tick, v: p.v * keep, vx: side * 4.5, vz: 4.2, z: p.z + RULES.seat.high, numb: state.tick + 999 });
}
function knockDown(state: DownhillState, id: number, why: 'train' | 'fall'): void {
  const p = state.players[id]!;
  if (p.how === 'ride' && state.carts[p.cart]) state.carts[p.cart]!.driver = -1;
  Object.assign(p, { how: 'down', cart: -1, aim: -1, since: state.tick, v: 0, vx: 0, vz: 0 });
  say(state, { type: 'down', player: id, why });
}

/** Uderzenie, które zabiera koło. Ostatnie rozbija wózek. */
function hurt(state: DownhillState, at: number, what: 'rock' | 'cow' | 'wall' | 'truck', thing: number, keep: number): void {
  const cart = state.carts[at]!;
  cart.v *= keep;
  cart.hp -= cart.hot > state.tick ? RULES.rocket.harm : 1;
  say(state, { type: 'hit', cart: at, player: cart.driver, what, thing });
  if (cart.hp <= 0) wreck(state, at, 'hit');
}

/** Siada w fotelu. Kto siedział przedtem, ten wylatuje, chyba że sam dopiero co usiadł. */
function board(state: DownhillState, id: number, at: number): void {
  const p = state.players[id]!;
  const cart = state.carts[at]!;
  const on = cart.driver;
  // Kto tylko podskoczył nad swoim fotelem, ten spada złodziejowi na głowę.
  const mine = cart.last === id || p.cart === at;
  if (on >= 0) {
    const rival = state.players[on]!;
    if (state.tick - rival.seated < RULES.grace && !mine) {
      say(state, { type: 'bounce', player: id, on });
      Object.assign(p, { how: 'air', vz: 3.4, vx: (p.x >= cart.x ? 1 : -1) * 3.5, aim: -1, numb: state.tick + 999, z: cart.z + RULES.seat.high + 0.1 });
      return;
    }
    throwOut(state, on, p.x >= cart.x ? -1 : 1, 0.9);
    rival.robbed++;
    p.steals++;
  } else if (!mine) p.grabs++;
  say(state, { type: 'seat', player: id, cart: at, on, how: on >= 0 ? (mine ? 'return' : 'steal') : mine ? 'back' : 'grab' });
  cart.driver = id;
  cart.last = id;
  Object.assign(p, { how: 'ride', cart: at, aim: -1, since: state.tick, seated: state.tick, wound: mine ? p.wound : state.tick + RULES.leap.wind, numb: p.spring ? state.tick + RULES.spring.numb : 0, alone: 0 });
}

function leap(state: DownhillState, id: number, input: Input): void {
  const p = state.players[id]!;
  const sliding = p.how === 'slide';
  const jump = sliding ? RULES.lunge : RULES.leap;
  const own = sliding ? -1 : p.cart;
  let [side, ahead] = [Math.sign(input.move), Math.sign(input.lean)];
  let aim = side || ahead ? targetOf(state, id, side, ahead) : own;
  // Gdy nie ma do kogo albo sprężyna jeszcze się napina, zostaje podskok nad własnym fotelem.
  if (!sliding && (aim < 0 || state.tick < p.wound)) [side, ahead, aim] = [0, 0, own];
  if (own >= 0) state.carts[own]!.driver = -1;
  // Sprężyna sama dobiera siłę do tego, kogo wskazuje ramka. Ze ślizgu bez celu leci się po prostu w tę stronę.
  const push = aim >= 0 && aim !== own ? shot(p, state.carts[aim]!) : { x: p.vx * 0.5 + side * jump.side * 0.6, y: ahead > 0 ? jump.ahead * 0.6 : ahead < 0 ? -jump.back * 0.6 : 0 };
  Object.assign(p, {
    how: 'air', since: state.tick, aim,
    z: p.z + (sliding ? RULES.lunge.from : RULES.seat.high),
    vz: jump.up + Math.max(0, p.vz) * 0.5,
    vx: push.x,
    v: p.v + push.y,
    cart: own,
    numb: 0,
  });
  say(state, { type: 'leap', player: id, aim, on: aim >= 0 && aim !== own ? state.carts[aim]!.driver : -1, side: aim >= 0 && state.carts[aim]!.x < p.x ? 1 : -1 });
}

/** Prędkość, z jaką trzeba lecieć, żeby trafić w fotel. */
export function homing(p: Player, cart: Cart): { x: number; y: number } {
  const drop = Math.max(0, p.z - cart.z - RULES.seat.high);
  const left = Math.max(0.12, (p.vz + Math.sqrt(Math.max(0, p.vz * p.vz + 2 * RULES.gravity * drop))) / RULES.gravity);
  return { x: cart.vx + (cart.x - p.x) / left, y: cart.v + (cart.y - p.y) / left };
}

function fly(state: DownhillState, track: Track, id: number, input: Input): void {
  const p = state.players[id]!;
  const { leap: rule, seat } = RULES;
  const was = p.y;
  p.vz -= RULES.gravity * TICK;
  p.z += p.vz * TICK;
  let [dx, dy] = [p.vx, p.v];
  const target = p.aim >= 0 ? state.carts[p.aim]! : null;
  if (p.numb <= state.tick) {
    dx += Math.sign(input.move) * rule.steer;
    dy += Math.sign(input.lean) * rule.steer;
  }
  if (target && target.kind >= 0) {
    // Lot sam ściąga do fotela o tyle, ile poprawia gracz, więc trzymanie klawisza nie przerzuca za cel.
    const way = homing(p, target);
    dx += clamp(way.x - dx, -rule.pull, rule.pull);
    dy += clamp(way.y - dy, -rule.pull * 1.6, rule.pull * 1.6);
  }
  const half = halfAt(track, p.y) - 0.3;
  p.x += dx * TICK;
  p.y += dy * TICK;
  if (!openAt(track, p.y) || Math.abs(p.x) < half) p.x = clamp(p.x, -half, half);
  things(state, track, was, p.y, (it) => {
    // Kogo szlaban właśnie strącił, ten leci już pod nim.
    if (it.kind !== 'bar' || Math.abs(p.x - it.x) >= it.w || p.numb > state.tick) return;
    if (p.z > 0.2 && p.z < RULES.bar.clear) clobber(state, id, it.id);
    else if (p.z >= RULES.bar.clear) {
      p.bars++;
      say(state, { type: 'over', player: id, thing: it.id });
    }
  });
  if (p.how !== 'air') return;
  if (p.vz < 0) {
    let [best, near] = [-1, 1];
    state.carts.forEach((cart, i) => {
      if (cart.kind < 0 || p.z > cart.z + seat.high + 0.15 || p.z < cart.z - 0.3) return;
      const far = Math.max(Math.abs(cart.x - p.x) / seat.wide, Math.abs(cart.y - p.y) / seat.long);
      if (far < near) [best, near] = [i, far];
    });
    // Kto wyleciał, ten nie siada z powrotem po drodze.
    if (best >= 0 && p.numb <= state.tick) return board(state, id, best);
  }
  const floor = floorAt(state, track, p.y, p.x, p.z);
  if (p.z > floor || floor === PIT) return fall(state, track, id);
  Object.assign(p, { how: 'slide', z: floor, vz: 0, since: state.tick, cart: -1, aim: -1, alone: 0, numb: 0 });
  say(state, { type: 'helmet', player: id });
}
/** Poniżej drogi jest już tylko dno. */
function fall(state: DownhillState, track: Track, id: number): void {
  const p = state.players[id]!;
  if (p.z > -4) return;
  knockDown(state, id, 'fall');
  const gap = track.things.find((it) => it.kind === 'gap' && p.y > it.y - 2 && p.y < it.y + it.long + 4);
  if (gap) p.y = gap.y + gap.long + 2;
}

/** Szlaban w łeb: wózek jedzie dalej pusty. */
function clobber(state: DownhillState, id: number, thing: number): void {
  const p = state.players[id]!;
  const ridden = p.how === 'ride' ? p.z : p.z - RULES.seat.high;
  say(state, { type: 'bar', player: id, thing });
  throwOut(state, id, 0, RULES.bar.keep);
  Object.assign(p, { z: Math.max(0.3, ridden + 0.4), vz: 2.6 });
}

/** Wszystko, co leży między jednym metrem a drugim. Ciężarówki, krowy i mury mają własne sprawdzanie. */
function things(state: DownhillState, track: Track, from: number, to: number, each: (it: Thing) => void): void {
  for (let i = firstFrom(track, from); i < track.things.length; i++) {
    const it = track.things[i]!;
    if (it.y >= to) return;
    if (!state.gone.includes(it.id)) each(it);
  }
}

function slide(state: DownhillState, track: Track, id: number, input: Input): void {
  const p = state.players[id]!;
  const { slide: rule } = RULES;
  const was = p.y;
  if (p.v > rule.v) p.v = toward(p.v, rule.v, rule.lose);
  else p.v = toward(p.v, rule.v, 0.03);
  p.vx = toward(p.vx, Math.sign(input.move) * rule.steer, rule.turn);
  if (input.move) p.face = Math.sign(input.move);
  move(track, p);
  p.slid += p.y - was;
  const floor = floorAt(state, track, p.y, p.x, p.z);
  if (floor === PIT || p.z > floor + 0.02) {
    p.vz -= RULES.gravity * TICK;
    p.z += p.vz * TICK;
    if (p.z < 0 && floor === PIT) return fall(state, track, id);
    if (p.z <= floor) [p.z, p.vz] = [floor, 0];
  } else [p.z, p.vz] = [floor, 0];
  things(state, track, was, p.y, (it) => {
    if (it.kind === 'rock' && p.z < 0.9 && Math.abs(p.x - it.x) < 1.25) {
      p.v *= 0.5;
      p.vx = (p.x >= it.x ? 1 : -1) * 5;
      say(state, { type: 'hit', cart: -1, player: id, what: 'rock', thing: it.id });
    }
    if (it.kind === 'bale' && p.z < 1 && Math.abs(p.x - it.x) < 1.3) bale(state, it, -1, id, p);
  });
  // Pusty wózek łapie się samemu, w biegu.
  const free = state.tick - p.since < rule.grab ? -1 : state.carts.findIndex((c) => c.kind >= 0 && c.driver < 0 && Math.abs(c.y - p.y) < rule.reach && Math.abs(c.x - p.x) < rule.wide && Math.abs(c.z - p.z) < 0.8);
  if (free >= 0) return board(state, id, free);
  if (input.jump && p.z <= floor + 0.05 && state.tick - p.since >= rule.wait) leap(state, id, input);
}
function bale(state: DownhillState, it: Thing, cart: number, player: number, body: { v: number }): void {
  body.v *= RULES.hit.bale;
  state.gone.push(it.id);
  say(state, { type: 'hit', cart, player, what: 'bale', thing: it.id });
}

/** Ruch po drodze: skrót, ścinanie i wynoszenie na zakręcie i płot albo przepaść na krawędzi. Oddaje stronę, w którą uderzył. */
function move(track: Track, body: { x: number; y: number; z: number; v: number; vx: number }): number {
  const fork = forkAt(track, body.y);
  const was = body.y;
  const bend = bendAt(track, was);
  // Po wewnętrznej zakrętu jest bliżej.
  body.y += ((body.v * (fork && Math.sign(body.x - fork.x) === fork.short ? fork.rate : 1)) / (1 - body.x * bend)) * TICK;
  // Na zakręcie w prawo wynosi w lewo.
  body.x += (body.vx - body.v * body.v * bend * RULES.sling * (body.z > 0.3 ? 0 : 1)) * TICK;
  for (let i = firstFrom(track, body.y - 120); i < track.things.length; i++) {
    const it = track.things[i]!;
    if (it.y > body.y + 2) break;
    if (it.kind !== 'wall' || body.y > it.y + it.long || was < it.y) continue;
    const side = body.x >= it.x ? 1 : -1;
    if (Math.abs(body.x - it.x) < it.w + 0.6) body.x = it.x + side * (it.w + 0.6);
  }
  const half = halfAt(track, body.y) - 0.7;
  const side = body.x > half ? 1 : body.x < -half ? -1 : 0;
  if (!side || (openAt(track, body.y) === side && body.z < 0.5)) return 0;
  body.x = side * half;
  if (Math.sign(body.vx) === side) body.vx *= -0.25;
  return side;
}

function drive(state: DownhillState, track: Track, at: number, input: Input): void {
  const cart = state.carts[at]!;
  const kind = kindOf(cart);
  const p = cart.driver >= 0 ? state.players[cart.driver]! : null;
  const { drive: rule, rocket } = RULES;
  const was = cart.y;
  const hot = cart.hot > state.tick;
  const flying = cart.z > 0.05 && floorAt(state, track, cart.y, cart.x, cart.z) < cart.z - 0.05;
  const want = p && p.numb <= state.tick ? clamp(input.move, -1, 1) : 0;
  const full = (kind.top * (1 + (dropAt(track, cart.y) - 0.1) * rule.slope) - (kind.hp - cart.hp) * rule.hurt) * (p ? 1 : RULES.empty.pace);
  const goal = full + (hot ? rocket.more : 0) + (p && drafted(state, at) ? RULES.draft.more : 0) - Math.abs(want) * rule.scrub;
  // Pusty wózek sam trzyma się mniej więcej środka swojej strony, a kto długo ślizga się na hełmie, temu podjeżdża pod nogi.
  const { help } = RULES.empty;
  const lost = p ? undefined : state.players.find((o) => o.how === 'slide' && !o.place && state.tick - o.since > help.after && o.y > cart.y - 2 && o.y < cart.y + help.far);
  if (lost && cart.v < lost.v + RULES.empty.faster) cart.v = toward(cart.v, lost.v + RULES.empty.faster, 0.15);
  else cart.v = toward(cart.v, goal, hot && cart.v < goal ? 0.06 : cart.v < goal ? rule.gain : rule.lose);
  const lane = p ? 0 : (lost ? clamp((lost.x - cart.x) * 1.5, -help.v, help.v) : clamp(-cart.x * 0.25, -1.5, 1.5)) + cart.v * cart.v * bendAt(track, cart.y) * RULES.sling * 0.8;
  const grip = kind.grip * (hot ? rocket.turn : 1);
  cart.vx = toward(cart.vx, want * grip + lane, flying ? 0.02 : kind.turn);
  const side = move(track, cart);
  if (side) {
    cart.v *= RULES.hit.fence;
    if (state.tick % 12 === 0) say(state, { type: 'fence', cart: at, player: cart.driver, side });
  }
  // Wysokość: podjazdy podnoszą, a z krawędzi się leci.
  const floor = floorAt(state, track, cart.y, cart.x, cart.z);
  const half = halfAt(track, cart.y);
  const off = Math.abs(cart.x) > half - 0.2 && openAt(track, cart.y) === Math.sign(cart.x);
  if (!off && cart.z >= -0.5 && cart.z <= floor + 0.05) {
    const up = (floor - cart.z) * 60;
    if (up > 1 && cart.vz <= 0) say(state, { type: 'ramp', cart: at, player: cart.driver });
    if (cart.vz < -3) say(state, { type: 'land', cart: at, player: cart.driver, power: -cart.vz });
    cart.vz = Math.max(0, Math.min(8, up));
    cart.z = floor;
  } else {
    cart.vz -= RULES.gravity * TICK;
    cart.z += cart.vz * TICK;
    if (cart.z < floor && floor !== PIT && !off) {
      if (cart.vz < -3) say(state, { type: 'land', cart: at, player: cart.driver, power: -cart.vz });
      // Z dziury nie wjeżdża się na drugi brzeg.
      if (cart.z < floor - 0.9) return wreck(state, at, 'fall');
      [cart.z, cart.vz] = [floor, 0];
    }
    if (cart.z < -4) {
      const gap = track.things.find((it) => it.kind === 'gap' && cart.y > it.y - 2 && cart.y < it.y + it.long + 6);
      if (gap && p) p.y = gap.y + gap.long + 2;
      return wreck(state, at, 'fall');
    }
  }
  crash(state, track, at, was);
}

/** Czy ktoś jedzie tuż przed nim i rozpycha powietrze. */
export function drafted(state: DownhillState, at: number): boolean {
  const cart = state.carts[at]!;
  const { from, to, side } = RULES.draft;
  return state.carts.some((o, i) => i !== at && o.kind >= 0 && o.y - cart.y > from && o.y - cart.y < to && Math.abs(o.x - cart.x) < side);
}

/** Zderzenia wózka z tym, co stoi, chodzi i jeździ po drodze. */
function crash(state: DownhillState, track: Track, at: number, was: number): void {
  const cart = state.carts[at]!;
  const { truck, train, hit } = RULES;
  const wide = RULES.size.wide;
  things(state, track, was, cart.y, (it) => {
    if (cart.kind < 0) return;
    const dx = Math.abs(cart.x - it.x);
    if (it.kind === 'rock' && cart.z < 0.9 && dx < wide + 0.85) {
      cart.vx = (cart.x >= it.x ? 1 : -1) * 6;
      hurt(state, at, 'rock', it.id, hit.rock);
    } else if (it.kind === 'bale' && cart.z < 1.1 && dx < wide + 0.75) bale(state, it, at, cart.driver, cart);
    else if (it.kind === 'crate' && cart.driver >= 0 && !cart.fuse && cart.z < 1.5 && dx < wide + 0.9) {
      cart.fuse = true;
      state.gone.push(it.id);
      say(state, { type: 'load', player: cart.driver, cart: at, thing: it.id });
    } else if (it.kind === 'bar' && cart.driver >= 0 && dx < it.w && cart.z < 1.5) clobber(state, cart.driver, it.id);
    else if (it.kind === 'wall' && dx < it.w + wide) {
      cart.x = it.x + (cart.x >= it.x ? 1 : -1) * (it.w + 1);
      hurt(state, at, 'wall', it.id, 0.4);
    }
  });
  for (let i = firstFrom(track, cart.y - 130); i < track.things.length && cart.kind >= 0; i++) {
    const it = track.things[i]!;
    if (it.y > cart.y + 3) break;
    if (it.kind === 'cow' && !state.gone.includes(it.id) && Math.abs(cart.y - it.y) < 1.4 && was < it.y - 1.4 + cart.v * TICK && cart.z < 1.2) {
      const cow = cowAt(it, state.tick);
      if (Math.abs(cart.x - cow.x) < wide + 0.95) {
        cart.vx = (cart.x >= cow.x ? 1 : -1) * 5;
        hurt(state, at, 'cow', it.id, hit.cow);
      }
    }
    if (it.kind === 'train' && Math.abs(cart.y - it.y) < train.half && cart.z < train.high && trainAt(it, state.tick) > 0) {
      // Kto wpadł pod pociąg, ten wychodzi już po drugiej stronie torów.
      if (cart.driver >= 0) state.players[cart.driver]!.y = it.y + train.half + 1;
      return wreck(state, at, 'train');
    }
    if (it.kind === 'truck' && cart.z < truck.high - 0.8) {
      const y = truckAt(state, it);
      const dx = Math.abs(cart.x - it.x);
      const back = y - truck.long;
      if (dx > truck.wide + wide || cart.y < back - RULES.size.long || cart.y > y + truck.long + RULES.size.long) continue;
      // Kto jest już na klapie, tego nie ma co zatrzymywać.
      if (it.up && cart.z > 0.25 && dx < truck.wide + 0.2) continue;
      const speed = state.rolled.some(({ id }) => id === it.id) && y < it.y + it.long ? it.v : 0;
      if (was - truckAt(state, it, state.tick - 1) < -truck.long - RULES.size.long + 0.02 && dx < truck.wide + wide - 0.25) {
        cart.y = back - RULES.size.long - 0.05;
        const keep = Math.max(speed, 4) / Math.max(5, cart.v);
        cart.vx = (cart.x >= it.x ? 1 : -1) * 6;
        hurt(state, at, 'truck', it.id, Math.min(1, keep));
      } else {
        cart.x = it.x + (cart.x >= it.x ? 1 : -1) * (truck.wide + wide + 0.02);
        cart.vx = (cart.x >= it.x ? 1 : -1) * Math.max(1, Math.abs(cart.vx) * 0.3);
      }
    }
  }
}

/** Wózki obijają się o siebie: cięższy przepycha, a kto wjedzie w tył, oddaje swoją prędkość. */
function bumps(state: DownhillState): void {
  const { long, wide } = RULES.size;
  const { carts } = state;
  for (let i = 0; i < carts.length; i++) {
    const a = carts[i]!;
    if (a.kind < 0) continue;
    for (let j = i + 1; j < carts.length; j++) {
      const b = carts[j]!;
      if (b.kind < 0 || Math.abs(a.z - b.z) > 1.1) continue;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const over = wide * 2 - Math.abs(dx);
      const deep = long * 2 - Math.abs(dy);
      if (over <= 0 || deep <= 0) continue;
      const [ma, mb] = [kindOf(a).mass, kindOf(b).mass];
      const share = mb / (ma + mb);
      if (over < deep * 0.9) {
        const way = dx >= 0 ? 1 : -1;
        const push = (a.vx - b.vx) * way;
        a.x -= way * over * share;
        b.x += way * over * (1 - share);
        if (push <= 0) continue;
        a.vx -= way * push * share * 1.5;
        b.vx += way * push * (1 - share) * 1.5;
        if (push > 2) say(state, { type: 'bump', cart: i, on: j, power: push });
      } else {
        const way = dy >= 0 ? 1 : -1;
        const push = (a.v - b.v) * way;
        a.y -= way * deep * share;
        b.y += way * deep * (1 - share);
        if (push <= 0) continue;
        a.v -= way * push * share * 1.2;
        b.v += way * push * (1 - share) * 1.2;
        if (push > 2) say(state, { type: 'bump', cart: i, on: j, power: push });
      }
    }
  }
}

function fire(state: DownhillState, id: number): void {
  const p = state.players[id]!;
  const cart = state.carts[p.cart]!;
  if (!cart.fuse || cart.hot > state.tick) return;
  const { rocket } = RULES;
  cart.fuse = false;
  cart.hot = state.tick + rocket.ticks;
  p.rockets++;
  say(state, { type: 'fire', player: id, cart: p.cart });
  state.carts.forEach((other, i) => {
    const gap = cart.y - other.y;
    if (i === p.cart || other.kind < 0 || gap < 1 || gap > rocket.burn || Math.abs(other.x - cart.x) > rocket.side) return;
    other.v = Math.max(8, other.v - rocket.slow);
    if (other.driver >= 0) say(state, { type: 'burn', player: id, on: other.driver });
  });
}

/** Pusty wózek z bocznej drogi: dla tego, kto za długo ślizga się sam, i przy każdym zjeździe. */
function send(state: DownhillState, track: Track, y: number, x: number, v: number): void {
  const slot = state.carts.findIndex((c) => c.kind < 0);
  if (slot < 0 || y < 2 || y > track.length) return;
  const kind = roll(state, CARTS.length);
  const half = halfAt(track, y) - 1;
  Object.assign(state.carts[slot]!, emptyCart(), { kind, hp: CARTS[kind]!.hp, x: clamp(x, -half, half), y, v, fuse: true });
  say(state, { type: 'empty', cart: slot });
}

function race(state: DownhillState, inputs: readonly Input[]): void {
  const track = trackIn(state);
  const { players, carts } = state;
  const lead = players.reduce((most, p) => Math.max(most, p.y), 0);
  for (const it of track.things) {
    if (it.y > lead + 90) break;
    if (it.kind === 'truck' && it.y > lead && !state.rolled.some(({ id }) => id === it.id)) state.rolled.push({ id: it.id, at: state.tick });
    if (it.kind === 'side' && it.y < lead && !state.gone.includes(it.id)) {
      state.gone.push(it.id);
      send(state, track, it.y, Math.sign(it.x) * 20, 17);
    }
  }
  // Najpierw wózki, potem ci, którzy siedzą, lecą i się ślizgają.
  carts.forEach((cart, at) => {
    if (cart.kind < 0) return;
    const id = cart.driver;
    const held = id >= 0 && state.tick - state.phaseAt < players[id]!.sick * RULES.sick;
    if (held) return;
    drive(state, track, at, id >= 0 ? (inputs[id] ?? IDLE_INPUT) : IDLE_INPUT);
  });
  bumps(state);
  players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    if (p.how === 'ride') {
      const cart = carts[p.cart]!;
      Object.assign(p, { x: cart.x, y: cart.y, z: cart.z, v: cart.v, vx: cart.vx, vz: cart.vz });
      p.best = Math.max(p.best, cart.v);
      if (input.move) p.face = Math.sign(input.move);
      if (input.fire) fire(state, id);
      if (input.jump && p.numb <= state.tick) leap(state, id, input);
    } else if (p.how === 'air') fly(state, track, id, input);
    else if (p.how === 'slide') {
      slide(state, track, id, input);
      if (p.how === 'slide') struck(state, track, id);
    } else if (p.how === 'down' && state.tick - p.since >= RULES.down.ticks) {
      const half = halfAt(track, p.y) - 1.5;
      Object.assign(p, { how: 'slide', since: state.tick, x: clamp(p.x, -half, half), z: 0, v: RULES.down.v, alone: RULES.empty.after - 20 });
      say(state, { type: 'up', player: id });
    }
    if (p.how === 'slide') {
      const near = carts.some((c) => c.kind >= 0 && c.driver < 0 && c.y > p.y - 26 && c.y < p.y + 6);
      p.alone = near ? 0 : p.alone + 1;
      if (p.alone > RULES.empty.after) {
        p.alone = -60;
        send(state, track, p.y - RULES.empty.behind, -Math.sign(p.x || 1) * 2, p.v + RULES.empty.faster);
      }
    } else if (p.how !== 'down') p.alone = 0;
    if (!p.place && p.how !== 'down' && p.y >= track.length) {
      p.place = 1 + players.filter((o) => o.place > 0).length;
      p.finishedAt = state.tick;
      say(state, { type: 'home', player: id, place: p.place });
      if (p.place === 1) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.late);
    }
  });
  // Kto jest na mecie, hamuje na sianie. Z pustych wózków zostają tylko te, które ktoś może jeszcze złapać.
  const last = players.reduce((least, p) => (p.place ? least : Math.min(least, p.y)), Infinity);
  for (const cart of carts) {
    if (cart.kind < 0) continue;
    if (cart.y > track.length) cart.v = Math.max(0, cart.v - 0.28);
    if (cart.driver < 0 && (cart.y < last - 40 || cart.y > track.length + 20)) cart.kind = -1;
  }
  for (const p of players) if (p.place && p.how !== 'ride') p.v = Math.max(0, p.v - 0.25);
}

/** Pociąg, krowa i ciężarówka trafiają też tych na hełmie. */
function struck(state: DownhillState, track: Track, id: number): void {
  const p = state.players[id]!;
  for (let i = firstFrom(track, p.y - 130); i < track.things.length; i++) {
    const it = track.things[i]!;
    if (it.y > p.y + 3) return;
    if (it.kind === 'train' && Math.abs(p.y - it.y) < RULES.train.half && p.z < RULES.train.high && trainAt(it, state.tick) > 0) {
      knockDown(state, id, 'train');
      p.y = it.y + RULES.train.half + 1;
      return;
    }
    if (it.kind === 'truck' && p.z < RULES.truck.high - 0.8 && !(it.up && p.z > 0.25)) {
      const y = truckAt(state, it);
      const dx = p.x - it.x;
      // Na hełmie mieści się pod ciężarówką, tylko trochę zwalnia.
      if (Math.abs(dx) < RULES.truck.wide && Math.abs(p.y - y) < RULES.truck.long) p.v = Math.max(9, p.v * 0.99);
    }
  }
}

function score(state: DownhillState): void {
  const order = ranking(state);
  order.forEach((id, i) => {
    const p = state.players[id]!;
    p.place = i + 1;
    p.gain = state.players.length - p.place;
    p.points += p.gain;
  });
  enter(state, 'finish', RULES.finish);
  say(state, { type: 'score' });
}
function enter(state: DownhillState, phase: DownhillState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

export function step(state: DownhillState, inputs: readonly Input[]): void {
  state.tick++;
  state.events = [];
  if (state.phase === 'over') return;
  if (state.tick === 1) say(state, { type: 'grid', race: 0 });
  if (state.phase === 'grid') {
    const left = state.phaseEndsAt - state.tick;
    if (left > 0 && left <= 180 && left % 60 === 0) say(state, { type: 'beep', left: left / 60 });
    if (left > 0) return;
    enter(state, 'race', RULES.race);
    say(state, { type: 'go' });
  } else if (state.phase === 'finish') {
    // Na tabeli wszyscy jeszcze chwilę dojeżdżają.
    if (state.tick < state.phaseEndsAt) return race(state, []);
    if (state.race < RULES.races - 1) {
      state.race++;
      enter(state, 'grid', RULES.grid);
      lineUp(state);
      say(state, { type: 'grid', race: state.race });
      return;
    }
    state.phase = 'over';
    return say(state, { type: 'end' });
  }
  race(state, inputs);
  if (state.phase === 'race' && (state.tick >= state.phaseEndsAt || state.players.every((p) => p.place))) score(state);
}

/** Miejsca w całej partii. Przy remisie lepszy jest ten, kto był wyżej w ostatnim biegu. */
export function placesOf(state: DownhillState): number[] {
  const worth = (p: Player) => p.points * 100 + p.gain;
  return state.players.map((p) => 1 + state.players.filter((o) => worth(o) > worth(p)).length);
}
