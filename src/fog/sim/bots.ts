import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { far, flightOf, IDLE_INPUT, isClear, sees } from './fog.ts';
import type { FogState, Input, Player } from './types.ts';

type Spot = { x: number; y: number };
/** Ślad: gdzie i kiedy coś błysnęło albo skrzypnęło, i jak bardzo to wygląda na działo. */
type Clue = Spot & { at: number; sure: number; who: number; vx: number; vy: number };
export type BotMind = { rng: number; skill: BotSkill; clues: Clue[]; goal: Spot | null; goalUntil: number; hurry: number; aimAt: number; aim: Spot | null; duckFor: number; duck: Spot | null; duckUntil: number; trickAt: number };

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed | 0, skill, clues: [], goal: null, goalUntil: 0, hurry: 0, aimAt: 0, aim: null, duckFor: -1, duck: null, duckUntil: 0, trickAt: 0 });

/** Bot wie tyle, ile widać i słychać na jego ekranie. */
export function botInput(mind: BotMind, state: FogState, id: number): Input {
  const { skill } = mind;
  const me = state.players[id]!;
  if (skill.way === 'idle' || state.phase !== 'fight') {
    if (state.phase === 'ready') Object.assign(mind, { clues: [], goal: null, aim: null, aimAt: 0 });
    return IDLE_INPUT;
  }
  listen(mind, state, id, me);
  if (me.out) return pilot(mind, state, id, me);
  const input: Input = { ...IDLE_INPUT, lookX: me.x + me.ax * 9, lookY: me.y + me.ay * 9 };
  move(mind, state, me, input);
  fight(mind, state, me, input);
  return input;
}

function listen(mind: BotMind, state: FogState, id: number, me: Player): void {
  const { tick } = state;
  const clue = (spot: Spot, sure: number, who = -1, vx = 0, vy = 0) => mind.clues.push({ x: spot.x, y: spot.y, at: tick, sure, who, vx, vy });
  for (const e of state.events) {
    if (e.type === 'flash' && e.by !== id) clue(e, 1);
    if (e.type === 'sneeze' && e.by !== id) clue(e, 1);
    if (e.type === 'take' && e.by !== id) clue(e, 1);
    if (e.type === 'squeak' && e.by !== id && far(e, me) < RULES.squeak.hear) {
      // Dwa skrzypnięcia obok siebie mówią, dokąd ktoś jedzie.
      const old = mind.clues.find((c) => c.sure === 0.75 && tick - c.at < 60 && far(c, e) < 4.5);
      if (old) mind.clues = mind.clues.filter((c) => c !== old);
      const late = old ? Math.max(8, tick - old.at) : 1;
      clue(e, 0.75, -1, old ? (e.x - old.x) / late : 0, old ? (e.y - old.y) / late : 0);
    }
  }
  // Kogo widać, tego śledzi się co chwilę.
  if (tick % 6 === 0) {
    state.players.forEach((p, other) => {
      if (other === id || p.out || !sees(state, id, p)) return;
      mind.clues = mind.clues.filter((c) => c.who !== other);
      clue(p, 1.8, other, p.vx, p.vy);
    });
  }
  mind.clues = mind.clues.filter((c) => tick - c.at < (c.who >= 0 ? 100 : 260));
}

function wander(mind: BotMind, state: FogState, from: Spot, reach: number): Spot {
  const spot = { x: from.x + (nextRandom(mind) * 2 - 1) * reach, y: from.y + (nextRandom(mind) * 2 - 1) * reach };
  return { x: Math.max(1.5, Math.min(state.w - 1.5, spot.x)), y: Math.max(1.5, Math.min(state.h - 1.5, spot.y)) };
}

function move(mind: BotMind, state: FogState, me: Player, input: Input): void {
  const { skill } = mind;
  const { tick } = state;
  if (skill.way === 'spammer' || skill.way === 'static') return;
  // Świst nad głową: pocisk widać dopiero pod koniec lotu.
  const shell = state.flights.find((f) => f.what === 'shell' && f.land - tick < RULES.shell.seen - skill.slow * 0.35 && far({ x: f.toX, y: f.toY }, me) < RULES.blast.graze * (f.big ? RULES.blast.big : 1) + 0.6);
  if (shell && mind.duckFor !== shell.at * 100 + shell.by) {
    mind.duckFor = shell.at * 100 + shell.by;
    const [dx, dy] = [me.x - shell.toX, me.y - shell.toY];
    const d = Math.sqrt(dx * dx + dy * dy);
    const away = d > 0.2 ? { x: dx / d, y: dy / d } : { x: me.ay, y: -me.ax };
    if (nextRandom(mind) < skill.dodge) Object.assign(mind, { duck: away, duckUntil: shell.land + 6 });
  }
  if (mind.duck && tick < mind.duckUntil) return void Object.assign(input, { moveX: mind.duck.x, moveY: mind.duck.y });
  const { crate } = state;
  if (!mind.goal && crate && crate.landAt - tick < 120 && far(crate, me) < 16 && nextRandom(mind) < skill.greed * 0.05) Object.assign(mind, { goal: { x: crate.x, y: crate.y }, goalUntil: tick + 420, hurry: 0 });
  if (!mind.goal && tick >= mind.goalUntil) {
    if (skill.way === 'camper' || nextRandom(mind) < 0.006) Object.assign(mind, { goal: wander(mind, state, me, 8), goalUntil: tick + 240, hurry: skill.way === 'loud' ? tick + 999 : 0 });
  }
  if (!mind.goal) return;
  const [dx, dy] = [mind.goal.x - me.x, mind.goal.y - me.y];
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.7 || tick >= mind.goalUntil) return void (mind.goal = null);
  Object.assign(input, { moveX: dx / d, moveY: dy / d, soft: tick >= mind.hurry });
}

function fight(mind: BotMind, state: FogState, me: Player, input: Input): void {
  const { skill } = mind;
  const { tick } = state;
  if (skill.way === 'camper') return;
  const ready = tick >= me.loadAt && tick >= me.stun;
  const blind = skill.way === 'spammer' || skill.way === 'blind';
  if (blind) {
    if (ready) fire(mind, state, me, input, { x: nextRandom(mind) * state.w, y: nextRandom(mind) * state.h });
    return;
  }
  // Petarda daleko od siebie, gdy i tak czeka się na przeładowanie albo na ruch rywali.
  if (me.crackers && tick >= mind.trickAt && !isClear(state)) {
    mind.trickAt = tick + 300 + Math.floor(nextRandom(mind) * 300);
    if (nextRandom(mind) < skill.trick) {
      const to = wander(mind, state, me, 15);
      if (far(to, me) > 7) return void Object.assign(input, { lookX: to.x, lookY: to.y, trick: true });
    }
  }
  if (!ready) return void (mind.aimAt = 0);
  const best = mind.clues.reduce<Clue | null>((top, c) => (!top || worth(c, tick) > worth(top, tick) ? c : top), null);
  if (best && worth(best, tick) > 0.35) {
    if (!mind.aimAt) mind.aimAt = tick + Math.round(skill.slow * (0.6 + nextRandom(mind) * 0.8));
    if (tick >= mind.aimAt) return fire(mind, state, me, input, lead(mind, state, me, best));
    return;
  }
  // Zaraz kichnie, więc lepiej strzelić w miejsce, gdzie ktoś był, niż zdradzić się za darmo.
  const late = me.sneezeAt - tick < 90;
  const old = mind.clues.at(-1);
  if (late) fire(mind, state, me, input, old ? { x: old.x, y: old.y } : { x: nextRandom(mind) * state.w, y: nextRandom(mind) * state.h });
}

const worth = (c: Clue, tick: number): number => c.sure * (1 - (tick - c.at) / 280);

/** Gdzie tamten będzie, gdy pocisk doleci. */
function lead(mind: BotMind, state: FogState, me: Player, c: Clue): Spot {
  const { skill } = mind;
  const late = state.tick - c.at + flightOf(far(me, c));
  let spot = { x: c.x, y: c.y };
  if (c.who >= 0 || c.vx || c.vy) spot = { x: c.x + c.vx * late * 0.8, y: c.y + c.vy * late * 0.8 };
  else if (nextRandom(mind) < skill.guess) spot = wander(mind, state, c, Math.min(5.5, late * 0.04));
  return wander(mind, state, spot, skill.blur);
}

function fire(mind: BotMind, state: FogState, me: Player, input: Input, at: Spot): void {
  const { skill } = mind;
  Object.assign(input, { lookX: at.x, lookY: at.y, act: true });
  mind.aimAt = 0;
  // Salwę w miejsce, w którym nikogo nie było, pamięta się jako sprawdzoną.
  mind.clues = mind.clues.filter((c) => far(c, at) > 4);
  if (skill.way === 'static' || skill.way === 'spammer' || nextRandom(mind) >= skill.scoot) return;
  const goal = wander(mind, state, me, 9);
  Object.assign(mind, { goal, goalUntil: state.tick + 200, hurry: state.tick + (nextRandom(mind) < skill.quiet ? 75 : 200) });
}

/** Z balonu: leci za śladami, a nad działem rzuca racę albo worek. */
function pilot(mind: BotMind, state: FogState, id: number, me: Player): Input {
  const { tick } = state;
  const input: Input = { ...IDLE_INPUT, lookX: me.x, lookY: me.y };
  const below = state.players.find((p, other) => other !== id && !p.out && far(p, me) < 2.2);
  const best = mind.clues.at(-1);
  if (!mind.goal || tick >= mind.goalUntil) Object.assign(mind, { goal: best ? { x: best.x, y: best.y } : wander(mind, state, { x: state.w / 2, y: state.h / 2 }, state.w / 2), goalUntil: tick + 110 });
  const goal = below ?? mind.goal!;
  const [dx, dy] = [goal.x - me.x, goal.y - me.y];
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > 0.4) Object.assign(input, { moveX: dx / d, moveY: dy / d });
  if (tick < me.loadAt) return input;
  if (below && !isClear(state)) input.act = nextRandom(mind) < 0.2 * mind.skill.trick + 0.02;
  if (!input.act && (below || nextRandom(mind) < 0.004)) input.trick = nextRandom(mind) < 0.05;
  return input;
}
