import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import type { BotSkill } from '../data/bots.ts';
import { cowAt, homing, IDLE_INPUT, kindOf, targetOf, trackIn, trainAt, truckAt } from './downhill.ts';
import { bendAt, firstFrom, forkAt, halfAt, openAt, type Thing, type Track } from './track.ts';
import type { DownhillState, Input } from './types.ts';

export type BotMind = {
  skill: BotSkill;
  rng: number;
  /** Kiedy znów pomyśli i dokąd teraz jedzie. */
  next: number;
  goal: number;
  /** Dokąd skacze: w bok i do przodu. */
  side: number;
  lean: number;
  /** Rzeczy, które już ocenił: numer i czy je zauważył. */
  seen: { id: number; ok: boolean; off: number }[];
  /** Ostatni napastnik, na którego już zareagował. */
  foe: number;
  /** Którą stroną rozjazdu jedzie. */
  way: number;
  fork: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, next: 0, goal: 0, side: 0, lean: 0, seen: [], foe: -1, way: 0, fork: -1 });

export function botInput(mind: BotMind, state: DownhillState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (skill.way === 'idle' || state.phase !== 'race' || p.place || p.how === 'down') {
    if (state.phase === 'grid') Object.assign(mind, { seen: [], fork: -1, next: 0 });
    return IDLE_INPUT;
  }
  const track = trackIn(state);
  const input: Input = { ...IDLE_INPUT };
  const steer = () => {
    const off = mind.goal - p.x;
    input.move = Math.abs(off) < 0.35 ? 0 : Math.max(-1, Math.min(1, off));
  };
  if (p.how === 'air') {
    const cart = state.carts[p.aim];
    if (!cart || cart.kind < 0) return Object.assign(input, { move: mind.side, lean: mind.lean });
    // Celuje w locie tym lepiej, im lepszy.
    const way = homing(p, cart);
    const [dx, dy] = [way.x - p.vx, way.y - p.v];
    if (Math.abs(dx) > 0.6 + skill.miss * 2) input.move = Math.sign(dx);
    if (Math.abs(dy) > 1 + skill.miss * 3) input.lean = Math.sign(dy);
    return input;
  }
  if (state.tick >= mind.next) {
    mind.next = state.tick + Math.max(2, Math.round(skill.slow * (0.7 + nextRandom(mind) * 0.6)));
    think(mind, state, track, id);
  }
  steer();
  if (p.how === 'slide') return grab(mind, state, id, input);
  const cart = state.carts[p.cart]!;

  // Szlaban: podskok w miejscu. Kto go nie zauważył, dostaje w łeb.
  const over = ahead(track, p.y, 24, (it) => it.kind === 'bar' && Math.abs(p.x - it.x) < it.w + 0.3);
  if (over && glimpse(mind, over).ok) {
    const time = (over.y - p.y) / Math.max(5, p.v);
    if (time < 0.5 + glimpse(mind, over).off * 0.12 && time > 0.1) return hop(mind, input, 0, 0);
  }
  if (skill.way === 'slider') return hop(mind, input, nextRandom(mind) < 0.5 ? -1 : 1, 0);
  // Ktoś leci prosto na niego: odbić w bok albo samemu wyskoczyć.
  const foe = state.players.findIndex((o, i) => i !== id && o.how === 'air' && o.aim === p.cart && state.tick - o.since > 10);
  if (foe >= 0 && mind.foe !== foe) {
    mind.foe = foe;
    if (nextRandom(mind) < skill.dodge) {
      // Podskok w ostatniej chwili: napastnik siada, a właściciel spada mu na głowę.
      if (nextRandom(mind) < 0.5) return hop(mind, input, 0, 0);
      mind.goal = p.x + (state.players[foe]!.x < p.x ? 3 : -3);
      mind.next = state.tick + 25;
    }
  } else if (foe < 0) mind.foe = -1;

  if (cart.fuse && cart.hot <= state.tick) {
    const clear = !ahead(track, p.y, 34, (it) => (it.kind === 'rock' || it.kind === 'truck' || it.kind === 'cow' || it.kind === 'gap') && Math.abs(it.x - p.x) < 2.4);
    const calm = Math.abs(bendAt(track, p.y + 20)) < 0.009 && Math.abs(mind.goal - p.x) < 1.2;
    if (skill.way === 'hasty' || (nextRandom(mind) < 0.03 && (nextRandom(mind) > skill.plan || (clear && calm)))) input.fire = true;
  }
  if (skill.way !== 'driver' && state.tick % 6 === id % 6 && p.wound <= state.tick && p.numb <= state.tick && cart.hot <= state.tick) jump(mind, state, track, id, input);
  return input;
}

function hop(mind: BotMind, input: Input, side: number, lean: number): Input {
  [mind.side, mind.lean] = [side, lean];
  return Object.assign(input, { move: side, lean, jump: true });
}
function ahead(track: Track, y: number, far: number, want: (it: Thing) => boolean): Thing | undefined {
  for (let i = firstFrom(track, y); i < track.things.length; i++) {
    const it = track.things[i]!;
    if (it.y > y + far) return undefined;
    if (want(it)) return it;
  }
  return undefined;
}
/** Czy zauważył tę rzecz i o ile się myli. Zdania nie zmienia. */
function glimpse(mind: BotMind, it: Thing): { ok: boolean; off: number } {
  let seen = mind.seen.find((s) => s.id === it.id);
  if (!seen) {
    seen = { id: it.id, ok: nextRandom(mind) < mind.skill.wary, off: (nextRandom(mind) * 2 - 1) * mind.skill.miss };
    mind.seen.push(seen);
    if (mind.seen.length > 24) mind.seen.shift();
  }
  return seen;
}

/** Wybiera, którędy jechać: liczy koszt kilku miejsc w poprzek drogi i bierze najtańsze. */
function think(mind: BotMind, state: DownhillState, track: Track, id: number): void {
  const p = state.players[id]!;
  const { skill } = mind;
  const half = halfAt(track, p.y + 8) - 1.2;
  const fork = forkAt(track, p.y + skill.sight);
  if (fork && mind.fork !== fork.from) {
    mind.fork = fork.from;
    mind.way = nextRandom(mind) < skill.plan ? fork.short : -fork.short;
  }
  const cart = p.how === 'ride' ? state.carts[p.cart]! : null;
  const hurt = cart ? kindOf(cart).hp - cart.hp : 0;
  let turn = 0;
  for (let y = 6; y < skill.sight; y += 3) turn += bendAt(track, p.y + y) * 3;
  let [best, least] = [p.x, Infinity];
  for (let n = 0; n <= 10; n++) {
    const x = -half + (half * 2 * n) / 10;
    let cost = Math.abs(x - p.x) * 0.5 + Math.abs(x) * 0.08 - x * turn * 2.5 * skill.plan;
    if (openAt(track, p.y + 10) && Math.sign(x) === openAt(track, p.y + 10) && Math.abs(x) > half - 1.3) cost += 6;
    if (fork && (Math.sign(x - fork.x) !== mind.way || Math.abs(x - fork.x) < 2.6)) cost += 9;
    for (let i = firstFrom(track, p.y - 130); i < track.things.length; i++) {
      const it = track.things[i]!;
      if (it.y > p.y + skill.sight) break;
      if (it.y < p.y + 1 && it.kind !== 'truck' && it.kind !== 'gap') continue;
      const seen = glimpse(mind, it);
      const off = Math.abs(x - it.x - seen.off);
      const near = 1 - (it.y - p.y) / (skill.sight * 1.6);
      if (it.kind === 'rock' && off < 2.1) cost += seen.ok ? 14 * near : 0;
      else if (it.kind === 'bale' && off < 1.8 && !state.gone.includes(it.id)) cost += seen.ok ? 2.5 * near : 0;
      else if (it.kind === 'crate' && cart && !state.gone.includes(it.id)) cost -= !cart.fuse && off < 1.3 ? 6 * skill.plan : 0;
      else if (it.kind === 'bar' && off < it.w + 0.7) cost += seen.ok ? 1.5 : 0;
      else if (it.kind === 'ramp' && off < it.w - 0.3) cost -= seen.ok && ahead(track, it.y - 1, 9, (o) => o.kind === 'gap' || o.kind === 'train') ? 10 : 0;
      else if (it.kind === 'gap' && it.y > p.y && off < it.w) {
        const way = track.things.find((o) => (o.kind === 'plank' || o.kind === 'ramp') && Math.abs(o.y - it.y) < 4 && Math.abs(o.x - x) < o.w - 0.35);
        if (!way) cost += seen.ok ? 30 : 0;
      } else if (it.kind === 'cow' && seen.ok) {
        const cow = cowAt(it, state.tick + Math.round(((it.y - p.y) / Math.max(8, p.v)) * 60));
        if (Math.abs(x - cow.x - seen.off) < 2.3) cost += 12;
      } else if (it.kind === 'train' && seen.ok && it.y - p.y < 30) {
        // Przed pociągiem zostaje skocznia.
        const left = trainAt(it, state.tick + Math.round(((it.y - p.y) / Math.max(8, p.v)) * 60));
        const ramp = track.things.find((o) => o.kind === 'ramp' && Math.abs(o.y - it.y) < 9);
        if (left > 0 && !(ramp && Math.abs(x - ramp.x) < ramp.w - 0.3)) cost += 16;
      } else if (it.kind === 'truck') {
        const y = truckAt(state, it);
        if (y < p.y - 6 || y > p.y + skill.sight) continue;
        if (off < RULES.truck.wide + 1) cost += it.up && off < 0.9 ? -3 * skill.plan : p.z > 1.5 ? 0 : 11;
      }
    }
    for (const other of state.carts) if (other.kind >= 0 && other.y > p.y + 2 && other.y < p.y + 12 && Math.abs(other.x - x) < 1.4) cost += other.v < p.v - 1 ? 3 : -0.5;
    if (cost < least) [best, least] = [x, cost];
  }
  if (p.how === 'slide') {
    const free = state.carts.filter((c) => c.kind >= 0 && c.driver < 0 && c.y > p.y - 14 && c.y < p.y + 8).sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0];
    if (free) best = free.x;
  }
  mind.goal = Math.max(-half, Math.min(half, best + (nextRandom(mind) * 2 - 1) * skill.miss * 0.4));
  // Rozbity wózek kusi, żeby się przesiąść.
  mind.lean = hurt;
}

/** Na hełmie: łapie pusty wózek, a gdy obok jedzie cudzy, wskakuje. */
function grab(mind: BotMind, state: DownhillState, id: number, input: Input): Input {
  const p = state.players[id]!;
  if (state.tick - p.since < RULES.slide.wait || state.tick % 8 !== id % 8) return input;
  for (const [side, lean] of [[0, 1], [-1, 0], [1, 0], [0, -1]] as const) {
    const aim = targetOf(state, id, side, lean);
    if (aim < 0) continue;
    const cart = state.carts[aim]!;
    if (cart.driver >= 0 && state.players[cart.driver]!.place) continue;
    if (nextRandom(mind) < 0.15 + mind.skill.greed * 0.5) return hop(mind, input, side, lean);
  }
  return input;
}

/** Cudzy fotel bierze się wtedy, gdy jest lepszy: z przodu, cały, z petardą, a własny już się sypie. */
function jump(mind: BotMind, state: DownhillState, track: Track, id: number, input: Input): void {
  const p = state.players[id]!;
  const cart = state.carts[p.cart]!;
  const { skill } = mind;
  const hopper = skill.way === 'hopper';
  // Nad dziurą, pociągiem i szlabanem nie skacze się do cudzego wózka.
  if (!hopper && ahead(track, p.y, 32, (it) => it.kind === 'gap' || it.kind === 'train' || it.kind === 'bar')) return;
  let [best, worth, way] = [-1, 0, [0, 0] as readonly [number, number]];
  for (const side of [-1, 0, 1] as const) {
    for (const lean of [-1, 0, 1] as const) {
      if (!side && !lean) continue;
      const aim = targetOf(state, id, side, lean);
      if (aim < 0) continue;
      const other = state.carts[aim]!;
      if (other.driver >= 0 && (state.players[other.driver]!.place || state.tick - state.players[other.driver]!.seated < RULES.grace + 20)) continue;
      const gain = (other.y - p.y) * 0.22 + (other.hp / kindOf(other).hp - cart.hp / kindOf(cart).hp) * 2.2 + (Number(other.fuse) - Number(cart.fuse)) * 1.1 + (other.v - cart.v) * 0.25 + (kindOf(other).top - kindOf(cart).top) * 0.3 + (other.driver >= 0 ? 0.3 : 0);
      if (hopper || gain > worth) [best, worth, way] = [aim, gain, [side, lean]];
    }
  }
  if (best < 0) {
    if (hopper && nextRandom(mind) < 0.3) hop(mind, input, nextRandom(mind) < 0.5 ? -1 : 1, 0);
    return;
  }
  if (hopper || nextRandom(mind) < skill.greed * Math.min(1, Math.max(0, worth - 1.1 * skill.plan) * 0.5) * 0.35) hop(mind, input, way[0], way[1]);
}
