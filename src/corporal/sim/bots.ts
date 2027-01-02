import { nextRandom } from '../../sim/rng.ts';
import { COVERS, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { brakeOf, IDLE_INPUT, isJailed, preyOf, speedOf, topOf } from './corporal.ts';
import type { CorporalState, Input, Player } from './types.ts';
import { far2, isLit, isWet, reachOf } from './yard.ts';

export type BotSkill = {
  /** Po ilu tickach zauważa, że kapral się odwraca, i o ile się to waha. */
  react: number;
  shaky: number;
  /** Jak szybko biega wobec prędkości, z której jeszcze zdąży stanąć. */
  bold: number;
  /** Ile skrzynek bierze naraz. */
  load: number;
  /** Szansa na tick, że pchnie kogoś, na kogo patrzy kapral, i że kopnie wiadro, gdy inni biegną. */
  fight: number;
  prank: number;
  /** Jak często rusza się dalej w cieniu osłony, gdy kapral patrzy, i czy omija wiadra. */
  hide: number;
  dodge: number;
  /** Dziwactwa do pomiarów: biegnie i nie patrzy, stoi, skrada się cały czas, nie pcha albo tylko pcha. */
  trick?: 'blind' | 'idle' | 'sneak' | 'gentle' | 'bully';
};

export type BotMind = { skill: BotSkill; rng: number; lane: number; mark: number; react: number; bold: number; hides: boolean; back: boolean };

export const createBot = (skill: BotSkill, seed: number): BotMind => {
  const mind: BotMind = { skill, rng: seed | 0, lane: 0, mark: -1, react: skill.react, bold: skill.bold, hides: false, back: false };
  mind.lane = nextRandom(mind);
  return mind;
};

/** Którędy bot chodzi: `lane` to część szerokości placu. */
const laneOf = (mind: BotMind, state: CorporalState): number => 1 + mind.lane * (state.h - 2);

export function botInput(mind: BotMind, state: CorporalState, id: number): Input {
  const { skill } = mind;
  const me = state.players[id]!;
  const { guard } = state;
  if (state.phase !== 'play' || isJailed(state, me) || skill.trick === 'idle') return IDLE_INPUT;
  if (guard.since !== mind.mark) {
    // Za każdym razem trochę inna uwaga, bo inaczej bot nigdy by się nie pomylił.
    mind.mark = guard.since;
    mind.react = skill.react + (nextRandom(mind) + nextRandom(mind) - 1) * skill.shaky;
    mind.bold = skill.bold * (0.85 + nextRandom(mind) * 0.3);
    mind.hides = nextRandom(mind) < skill.hide;
  }
  const act = me.x > RULES.home && state.tick >= me.readyAt && wantsShove(mind, state, id);
  const goal = goalOf(mind, state, id);
  if (!goal) return { ...IDLE_INPUT, act };
  const way = steer(mind, state, me, goal);

  const since = state.tick - guard.since;
  const alert = (guard.mode === 'turn' && since >= mind.react) || guard.mode === 'look' || (guard.mode === 'back' && since < mind.react * 0.6);
  if (alert && skill.trick !== 'blind') {
    // W cieniu osłony można iść dalej, byle nie wyjść na światło.
    const ahead = [0, 0.6, 1.1].every((far) => !isLit(state, me.x + way.x * far, me.y + way.y * far));
    return ahead && mind.hides && guard.mode === 'look' ? { ...way, sneak: true, act } : { ...IDLE_INPUT, act };
  }
  if (skill.trick === 'sneak') return { ...way, sneak: true, act };
  // Zaraz po odwróceniu jest bezpiecznie, a potem biegnie tylko tak szybko, żeby zdążyć stanąć.
  const spare = guard.mode === 'away' ? Math.max(0, RULES.watch.calm[0] * RULES.watch.hurry - since) : 0;
  // Przed kałużą bystry zwalnia, bo w niej nie zahamuje.
  const slick = skill.dodge > 0 && [0.2, 0.9].some((far) => isWet(state.puddles, me.x + way.x * far, me.y + way.y * far)) ? 0.55 : 1;
  const pace = Math.max(1.6, slick * brakeOf(me) * ((RULES.watch.warn + RULES.seen.grace + spare - mind.react) / TICKS_PER_SECOND) * mind.bold);
  const coast = skill.trick !== 'blind' && speedOf(me) > Math.min(pace, topOf(me) + 0.1);
  return coast ? { ...IDLE_INPUT, act } : { ...way, sneak: false, act };
}

function goalOf(mind: BotMind, state: CorporalState, id: number): { x: number; y: number } | null {
  const me = state.players[id]!;
  const { skill } = mind;
  const left = (state.phaseEndsAt - state.tick) / TICKS_PER_SECOND;
  if (skill.trick === 'bully') {
    const near = state.players.filter((p, other) => other !== id && !isJailed(state, p) && p.x > RULES.home).sort((a, b) => gap(a, me) - gap(b, me))[0];
    return near && gap(near, me) > 1.4 ? near : null;
  }
  if (me.x < RULES.home) {
    mind.back = false;
    if (left < 6) return null;
  }
  if (me.crates >= skill.load) mind.back = true;
  // Gdy czas ucieka, wraca z tym, co ma.
  if (me.crates && left < me.x / 2.4 + 2) mind.back = true;
  if (me.crates < RULES.load.most) {
    const found = state.loose.filter((c) => gap(c, me) < 3.5).sort((a, b) => gap(a, me) - gap(b, me))[0];
    if (found) return found;
  }
  if (mind.back && me.crates) return { x: 1.2, y: me.y * 0.6 + laneOf(mind, state) * 0.4 };
  mind.back = false;
  // Skrzynki leżą po obu stronach kaprala.
  const lane = laneOf(mind, state);
  const y = lane < state.h / 2 ? Math.min(state.h / 2 - 1.9, lane) : Math.max(state.h / 2 + 1.9, lane);
  return me.x > RULES.shop + 0.4 ? null : { x: RULES.shop + 0.8, y };
}

const gap = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.sqrt(far2(a, b));

/** Kierunek do celu z ominięciem osłon i wiader. */
function steer(mind: BotMind, state: CorporalState, me: Player, goal: { x: number; y: number }): { x: number; y: number } {
  let to = goal;
  let first = 1;
  for (const cover of state.covers) {
    const reach = reachOf(me, goal, cover, 0.5);
    if (reach >= first) continue;
    first = reach;
    const { w, h } = COVERS[cover.kind];
    const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sy) => ({ x: cover.x + sx * (w / 2 + 0.7), y: cover.y + sy * (h / 2 + 0.7) })));
    const long = (c: { x: number; y: number }) => gap(me, c) + gap(c, goal) + (reachOf(me, c, cover, 0.45) < 1 ? 50 : 0) + (c.y < 0.5 || c.y > state.h - 0.5 ? 50 : 0) + (gap(me, c) < 0.25 ? 50 : 0);
    to = corners.reduce((best, c) => (long(c) < long(best) ? c : best));
  }
  let [x, y] = [to.x - me.x, to.y - me.y];
  const far = Math.sqrt(x * x + y * y) || 1;
  [x, y] = [x / far, y / far];
  for (const b of mind.skill.dodge ? state.buckets : []) {
    const [gx, gy] = [b.x - me.x, b.y - me.y];
    const along = gx * x + gy * y;
    const side = gx * -y + gy * x;
    if (along < 0.2 || along > 2.4 || Math.abs(side) > 0.95) continue;
    const turn = (side > 0 ? -1 : 1) * mind.skill.dodge;
    [x, y] = [x - y * turn, y + x * turn];
    const size = Math.sqrt(x * x + y * y);
    [x, y] = [x / size, y / size];
    break;
  }
  return { x, y };
}

function wantsShove(mind: BotMind, state: CorporalState, id: number): boolean {
  const { skill } = mind;
  if (skill.trick === 'gentle') return false;
  const { guard } = state;
  const me = state.players[id]!;
  const whom = preyOf(state, id);
  if (whom >= 0) {
    const other = state.players[whom]!;
    const watched = guard.mode === 'look' ? state.tick < guard.until - 20 : guard.mode === 'turn' && state.tick - guard.since > Math.max(20, mind.react);
    return watched && isLit(state, other.x, other.y) && nextRandom(mind) < skill.fight;
  }
  // Wiadro kopie, gdy sam ledwo idzie, a kilku innych biegnie.
  if (guard.mode !== 'away' || speedOf(me) > 2.4) return false;
  if (!state.buckets.some((b) => gap(b, me) < RULES.shove.reach)) return false;
  const running = state.players.filter((p, other) => other !== id && !isJailed(state, p) && p.x > RULES.home && speedOf(p) > 3.4).length;
  return running >= 2 && nextRandom(mind) < skill.prank;
}
