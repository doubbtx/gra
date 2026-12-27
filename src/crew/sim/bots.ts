import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import { fits, flightTo, wayTo, type Garden } from './garden.ts';
import { barrelOf, groundOf, heightAt, IDLE_INPUT, isDown, isLoaded, isSafe, keysOf, leaderOf, seatOf, speedOf } from './crew.ts';
import type { CrewState, Input, Mind, Tank, Vec } from './types.ts';

export type BotSkill = {
  /** Pomyłka w bok, w metrach na metr, i w ocenie odległości, w metrach. */
  noise: number;
  range: number;
  /** Ile ticków działonowy zwleka ze strzałem i ile mija między klawiszami przy ładowaniu. */
  react: readonly [min: number, max: number];
  key: readonly [min: number, max: number];
  /** Jak dobrze wyprzedza jadący cel: 1 to idealnie. */
  lead: number;
  /** Co ile ticków się zastanawia. */
  think: number;
  /** Jak często kierowca staje, żeby działonowy mógł trafić, i jak często taranuje, gdy może. */
  halt: number;
  ram: number;
};
export type BotMind = Mind & { skill: BotSkill };

export const createMind = (seed: number): Mind => ({ rng: seed | 0, thinkAt: 0, wayX: 0, wayY: 0, side: 1, target: -1, ramUntil: 0, stuck: 0, backUntil: 0, halt: false, error: 0, errorAt: 0, range: 0, fireAt: 0, keyAt: 0 });
export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, ...createMind(seed) });

export function botInput(mind: BotMind, state: CrewState, player: number): Input {
  if (state.phase !== 'play') return IDLE_INPUT;
  const { tank, role } = seatOf(state, player);
  return role === 'driver' ? drive(mind, mind.skill, state, tank) : gun(mind, mind.skill, state, tank);
}

const far = (a: Vec, b: Vec) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
const seen = (garden: Garden, a: Vec, b: Vec) => flightTo(garden, a.x, a.y, b.x, b.y) === 1;

/** Na kogo jechać i do kogo strzelać: blisko, słaby, tyłem albo prowadzi. */
function prey(state: CrewState, me: Tank, index: number, garden: Garden, sight: boolean): number {
  const leader = leaderOf(state);
  let best = -1;
  let least = Infinity;
  state.tanks.forEach((t, i) => {
    if (i === index || isDown(state, t)) return;
    let cost = far(me, t) + t.health * 3 - (i === leader ? 7 : 0) + (isSafe(state, t) ? 15 : 0);
    if (sight) cost += seen(garden, me, t) ? 0 : 60;
    if (cost >= least) return;
    least = cost;
    best = i;
  });
  return best;
}

/** Kierowca: dojeżdża do rywala, krąży wokół niego, taranuje i jeździ po skrzynie. */
export function drive(mind: Mind, skill: BotSkill, state: CrewState, index: number): Input {
  const me = state.tanks[index]!;
  const { tick } = state;
  if (isDown(state, me)) return IDLE_INPUT;
  if (tick < mind.backUntil) return { ...IDLE_INPUT, left: -1, right: mind.side > 0 ? -0.2 : -1, ...(mind.side > 0 ? {} : { left: -0.2 }) };
  const garden = groundOf(state);
  if (tick >= mind.thinkAt) {
    mind.thinkAt = tick + skill.think;
    plan(mind, skill, state, index, garden);
  }
  const target = state.tanks[mind.target];
  const ramming = tick < mind.ramUntil && target && !isDown(state, target);
  const goal = ramming ? { x: target.x, y: target.y } : { x: mind.wayX, y: mind.wayY };
  const d = far(me, goal) || 1;
  const ahead = ((goal.x - me.x) * me.dirX + (goal.y - me.y) * me.dirY) / d;
  const side = ((goal.y - me.y) * me.dirX - (goal.x - me.x) * me.dirY) / d;
  // Działo nabite, a cel na widoku: staje, żeby lufa przestała się bujać.
  if (mind.halt && !ramming && isLoaded(state, index)) return IDLE_INPUT;
  const steer = ahead < 0 ? Math.sign(side) || 1 : Math.max(-1, Math.min(1, side * 2.2));
  const gas = d < 1.2 ? 0 : ahead > 0.75 ? 1 : ahead > 0.2 ? 0.55 : 0;
  if (gas > 0.5 && Math.abs(speedOf(me)) < 1.2) mind.stuck++;
  else mind.stuck = 0;
  if (mind.stuck > 45) {
    mind.stuck = 0;
    mind.backUntil = tick + 45;
    mind.side = -mind.side;
    mind.thinkAt = 0;
  }
  // Na zakręcie jedna gąsienica zwalnia, a w miejscu kręci się w drugą stronę.
  const lever = (turn: number) => Math.max(-1, Math.min(1, gas + turn * (gas ? 1.1 : 0.8) - (gas ? Math.abs(turn) * 0.45 : 0)));
  return { ...IDLE_INPUT, left: lever(steer), right: lever(-steer), boost: Boolean(ramming) && ahead > 0.93 && d < 17 };
}

function plan(mind: Mind, skill: BotSkill, state: CrewState, index: number, garden: Garden): void {
  const me = state.tanks[index]!;
  const { tick } = state;
  mind.halt = false;
  const go = (goal: Vec) => {
    const way = wayTo(garden, me.x, me.y, goal.x, goal.y);
    mind.wayX = way.x;
    mind.wayY = way.y;
  };
  const crate = (kind: 'ammo' | 'repair', reach: number): Vec | null => {
    let best: Vec | null = null;
    for (const c of state.crates) {
      const spot = garden.crossings[c.spot]!;
      if (c.kind !== kind || c.backAt || far(me, spot) >= reach) continue;
      reach = far(me, spot);
      best = spot;
    }
    return best;
  };
  const supply = (me.health < RULES.tank.health && crate('repair', me.health === 1 ? 70 : 28)) || (me.ammo < 2 && crate('ammo', 60)) || (me.ammo < 4 && crate('ammo', 14));
  if (supply) return go(supply);
  mind.target = prey(state, me, index, garden, false);
  const foe = state.tanks[mind.target];
  if (!foe) return go({ x: garden.width / 2, y: garden.height / 2 });
  const d = far(me, foe);
  if (d > 30 || !seen(garden, me, foe)) return go(foe);
  if (tick >= me.boostAt && d < 20 && !isSafe(state, foe) && nextRandom(mind) < skill.ram && fits(garden, me.x, me.y, foe.x, foe.y)) {
    mind.ramUntil = tick + 110;
    return go(foe);
  }
  mind.halt = d < 34 && nextRandom(mind) < skill.halt;
  // Między strzałami krąży wokół celu, żeby trudniej było trafić.
  if (nextRandom(mind) < 0.12) mind.side = -mind.side;
  const [nx, ny] = [(foe.x - me.x) / d, (foe.y - me.y) / d];
  const close = Math.max(-6, Math.min(6, d - 18));
  const ring = (side: number): Vec => ({ x: me.x - ny * side * 9 + nx * close, y: me.y + nx * side * 9 + ny * close });
  let goal = ring(mind.side);
  const open = ({ x, y }: Vec) => x > 3 && y > 3 && x < garden.width - 3 && y < garden.height - 3 && fits(garden, me.x, me.y, x, y);
  if (!open(goal)) {
    mind.side = -mind.side;
    goal = ring(mind.side);
  }
  go(open(goal) ? goal : foe);
}

/** Działonowy: wybiera cel, wyprzedza go i strzela, gdy lufa jest na miejscu. */
export function gun(mind: Mind, skill: BotSkill, state: CrewState, index: number): Input {
  const me = state.tanks[index]!;
  const { tick } = state;
  if (isDown(state, me)) return IDLE_INPUT;
  const garden = groundOf(state);
  if (tick >= mind.thinkAt) {
    mind.thinkAt = tick + skill.think;
    const target = prey(state, me, index, garden, true);
    if (target !== mind.target) mind.fireAt = Math.max(mind.fireAt, tick + between(mind, skill.react));
    mind.target = target;
  }
  const foe = state.tanks[mind.target];
  if (!foe || isDown(state, foe)) return press(mind, skill, state, index, { ...IDLE_INPUT, lookX: me.dirX, lookY: me.dirY, lift: 0.1 });
  if (tick >= mind.errorAt) {
    mind.errorAt = tick + 50;
    mind.error = (nextRandom(mind) * 2 - 1) * skill.noise;
    mind.range = (nextRandom(mind) * 2 - 1) * skill.range;
  }
  const { speed } = RULES.shell;
  const time = (far(me, foe) / speed) * skill.lead;
  const spot = { x: foe.x + (foe.dirX * speedOf(foe) + foe.pushX) * time, y: foe.y + (foe.dirY * speedOf(foe) + foe.pushY) * time };
  const d = far(me, spot) || 1;
  const [nx, ny] = [(spot.x - me.x) / d, (spot.y - me.y) / d];
  const lookX = nx - ny * mind.error;
  const lookY = ny + nx * mind.error;
  // Lufa w górę o tyle, żeby pocisk spadł na wieżę. Odległość ocenia na oko.
  const guess = Math.max(6, d + mind.range);
  const lift = (1.2 - heightAt(0, guess)) / guess;
  const input: Input = { ...IDLE_INPUT, lookX, lookY, lift };
  if (!isLoaded(state, index)) return press(mind, skill, state, index, input);
  const barrel = barrelOf(state, me);
  const off = Math.abs(barrel.x * lookY - barrel.y * lookX);
  const level = Math.abs(barrel.lift - lift) * d;
  input.fire = tick >= mind.fireAt && !isSafe(state, foe) && barrel.x * lookX + barrel.y * lookY > 0 && off < 0.8 / d && level < 0.7 && d < 40 && seen(garden, me, spot);
  if (input.fire) mind.fireAt = tick + between(mind, skill.react);
  return input;
}

/** Ładuje klawisz po klawiszu, w swoim tempie. */
function press(mind: Mind, skill: BotSkill, state: CrewState, index: number, input: Input): Input {
  const { ammo, step } = state.tanks[index]!;
  if (state.tick < mind.keyAt || !ammo) return input;
  mind.keyAt = state.tick + between(mind, skill.key);
  mind.fireAt = Math.max(mind.fireAt, state.tick + Math.floor(skill.react[0] / 2));
  return { ...input, [(['w', 'a', 's', 'd'] as const)[keysOf(state, index)[step]!]!]: true };
}

const between = (holder: { rng: number }, [min, max]: readonly [number, number]) => min + Math.floor(nextRandom(holder) * (max - min + 1));
