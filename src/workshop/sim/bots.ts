import { nextRandom } from '../../sim/rng.ts';
import { bayHall, BAYS } from '../data/hall.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { CRANK, dist, inHall, route, slotSpot, standBy } from './hall.ts';
import type { Input, Player, WorkshopState } from './types.ts';
import { bayOf, beatOf, deedAt, emptyFor, hammerAt, heapBy, IDLE_INPUT, isGone, isStunned, isWhole, partTarget, slotTarget, socketsOf, spotsOf, TARGET, taskOf, wireOf, zoneOf } from './workshop.ts';

export type BotSkill = { hands: number; slips: number; think: readonly [number, number]; eyes: number; care: number; greed: number; guard: number };
export type BotMind = {
  skill: BotSkill;
  rng: number;
  goal: Goal | null;
  /** Do kiedy bot się zastanawia i kiedy najpóźniej zmieni zdanie. */
  waitUntil: number;
  goalUntil: number;
  /** Punkt, do którego teraz idzie, i kiedy go policzył. */
  stepX: number;
  stepY: number;
  steppedAt: number;
  /** Ręce: kiedy zrobi następny ruch i czy ten ruch będzie zły. */
  handsAt: number;
  wrong: boolean;
  strokeAt: number;
  pull: number;
  round: number;
};
type Goal = { kind: 'part' | 'slot' | 'burst' | 'dig' | 'crank' | 'toss' | 'chase'; target: number; x: number; y: number };

export const createBot = (skill: BotSkill, seed: number): BotMind => {
  const mind: BotMind = { skill, rng: seed | 0, goal: null, waitUntil: 0, goalUntil: 0, stepX: 0, stepY: 0, steppedAt: -999, handsAt: 0, wrong: false, strokeAt: -1, pull: 0, round: -1 };
  for (let i = 0; i < 4; i++) nextRandom(mind);
  return mind;
};
const between = (mind: BotMind, [low, high]: readonly [number, number]): number => Math.round((low + (high - low) * nextRandom(mind)) * TICKS_PER_SECOND);

export function botInput(mind: BotMind, state: WorkshopState, player: number): Input {
  const p = state.players[player]!;
  if (state.phase !== 'play') {
    mind.goal = null;
    return IDLE_INPUT;
  }
  if (mind.round !== state.round) Object.assign(mind, { round: state.round, goal: null, waitUntil: state.tick + between(mind, mind.skill.think) });
  if (isStunned(state, p)) {
    mind.goal = null;
    mind.waitUntil = p.stunUntil + 6;
    return IDLE_INPUT;
  }
  const swat = fend(mind, state, p, player);
  if (swat) return swat;
  if (p.job) return p.job.kind === 'work' || p.job.kind === 'burst' ? work(mind, state, p, player) : { ...IDLE_INPUT, hold: true, lookX: p.dirX, lookY: p.dirY };
  if (state.tick < mind.waitUntil) return IDLE_INPUT;
  if (!mind.goal || state.tick > mind.goalUntil || !isGood(state, p, player, mind.goal)) {
    mind.goal = plan(mind, state, p, player);
    mind.goalUntil = state.tick + 4 * TICKS_PER_SECOND;
    mind.steppedAt = -999;
    if (!mind.goal) {
      mind.waitUntil = state.tick + 20;
      return IDLE_INPUT;
    }
  }
  return walk(mind, state, p, mind.goal, player);
}

/** Klucz w ruch, gdy ktoś grzebie przy pojeździe bota albo ucieka z częścią. */
function fend(mind: BotMind, state: WorkshopState, p: Player, player: number): Input | null {
  if (state.tick < p.swingReady) return null;
  const { skill } = mind;
  let [who, least] = [-1, RULES.bonk.reach - 0.2];
  state.players.forEach((o, i) => {
    if (i === player || state.tick < o.mercyUntil) return;
    const d = dist(p.x, p.y, o.x, o.y);
    const guilty = ((o.job?.kind === 'steal' || o.job?.kind === 'burst') && o.job.car === player) || (o.held >= 0 && o.heldFrom === player);
    // Czasem bot bije też tego, kto akurat niesie coś, czego jemu brakuje.
    const handy = o.held >= 0 && p.held < 0 && emptyFor(state, player, o.held) >= 0;
    if (d < least && (guilty ? nextRandom(mind) < skill.guard * 0.2 : handy && nextRandom(mind) < skill.greed * 0.02)) [who, least] = [i, d];
  });
  if (who < 0) return null;
  const o = state.players[who]!;
  if (p.held < 0 && o.held >= 0) mind.goal = null;
  return { ...IDLE_INPUT, lookX: o.x - p.x, lookY: o.y - p.y, swing: true };
}

/** Czy to, po co bot idzie, jeszcze ma sens. */
function isGood(state: WorkshopState, p: Player, player: number, goal: Goal): boolean {
  if (goal.kind === 'part') return p.held < 0 && state.parts.some((o) => partTarget(o.id) === goal.target);
  if (goal.kind === 'chase') return state.players.some((o) => isThief(o, player));
  if (goal.kind === 'toss') return p.held >= 0;
  if (goal.kind === 'crank') return isWhole(state.cars[player]!) && !isGone(state, player);
  if (goal.kind === 'dig') return p.held < 0;
  const { car, slot } = { car: Math.floor((goal.target - TARGET.slot) / 8), slot: (goal.target - TARGET.slot) % 8 };
  const at = state.cars[car]!.slots[slot]!;
  if (goal.kind === 'burst') return p.held < 0 && canPop(state, car, slot);
  if (car === player) return p.held < 0 ? at.on && at.tight < 1 : !at.on;
  return p.held < 0 && at.on && at.tight < 1 && !isGone(state, car) && emptyFor(state, player, spotsOf(state)[slot]!.type) >= 0;
}

const isThief = (o: Player, player: number): boolean => (o.job?.kind === 'steal' || o.job?.kind === 'burst') && o.job.car === player;
/** Czy w tym miejscu jest koło, które da się przepompować. */
const canPop = (state: WorkshopState, car: number, slot: number): boolean => {
  const at = state.cars[car]!.slots[slot]!;
  return !isGone(state, car) && at.on && at.tight >= 1 && at.over >= 0 && taskOf(spotsOf(state)[slot]!.type) === 'pump' && !state.players.some((o) => o.job?.kind === 'burst' && o.job.car === car);
};

function plan(mind: BotMind, state: WorkshopState, p: Player, player: number): Goal | null {
  const { skill } = mind;
  const car = state.cars[player]!;
  const bay = bayOf(state, player);
  const spots = spotsOf(state);
  const own = (slot: number): Goal => ({ kind: 'slot', target: slotTarget(player, slot), ...standBy(bay, spots[slot]!) });
  if (p.held >= 0) {
    const slot = isGone(state, player) ? -1 : emptyFor(state, player, p.held);
    return slot >= 0 ? own(slot) : { kind: 'toss', target: TARGET.none, x: p.x, y: p.y };
  }
  const left = (state.phaseEndsAt - state.tick) / TICKS_PER_SECOND;
  if (isGone(state, player)) return meddle(mind, state, p, player);

  // Złodziej przy własnym pojeździe: trzeba go pogonić.
  const thief = state.players.findIndex((o) => isThief(o, player));
  if (thief >= 0 && nextRandom(mind) < skill.guard) {
    const o = state.players[thief]!;
    if (dist(p.x, p.y, o.x, o.y) < 6) return { kind: 'chase', target: TARGET.none, x: o.x, y: o.y };
  }
  const loose = car.slots.flatMap((slot, i) => (slot.on && slot.tight < 1 ? [i] : []));
  const missing = car.slots.flatMap((slot, i) => (slot.on ? [] : [i]));
  const nearest = (list: readonly number[]) => [...list].sort((a, b) => cost(p, own(a)) - cost(p, own(b)))[0]!;
  const each = 2.4 + 2.2 * (1 - skill.hands);
  if (!missing.length) {
    // Dokręcać dalej czy już jechać? Każda dokręcona to punkt, ale pierwszy silnik też kosztuje.
    const spare = left - each - 6;
    const race = state.cars.some((o, i) => i !== player && isWhole(o)) && nextRandom(mind) < 0.25;
    if (!loose.length || spare < 0 || (loose.length < 2 && race)) return { kind: 'crank', target: TARGET.crank, ...inHall(bay, CRANK.x, CRANK.y + 0.6) };
    return own(nearest(loose));
  }
  // Nie zdąży już wyjechać: zostaje dokręcanie tego, co jest.
  if (loose.length && missing.length * 6 + 4 > left) return own(nearest(loose));

  const blur = (x: number) => x * (1 + (1 - skill.eyes) * (nextRandom(mind) * 1.6 - 0.8));
  let [best, least]: [Goal | null, number] = [null, Infinity];
  const offer = (goal: Goal, extra: number) => {
    const all = blur(cost(p, goal) + extra);
    if (all < least) [best, least] = [goal, all];
  };
  for (const part of state.parts) if (part.lands <= state.tick && missing.some((slot) => spots[slot]!.type === part.type)) offer({ kind: 'part', target: partTarget(part.id), x: part.x, y: part.y }, 0);
  state.cars.forEach((o, whose) => {
    if (whose === player || isGone(state, whose) || bayHall(state.players[whose]!.bay) !== bayHall(p.bay)) return;
    const owner = state.players[whose]!;
    const home = BAYS[owner.bay]!;
    const watched = dist(owner.x, owner.y, home.x, home.y) < 3.4 ? 3.2 : 0;
    for (const slot of missing) if (o.slots[slot]!.on && o.slots[slot]!.tight < 1) offer({ kind: 'slot', target: slotTarget(whose, slot), ...standBy(home, spots[slot]!) }, 1.1 + watched + (1 - skill.greed) * 6);
  });
  // Ktoś zaraz wyjedzie, a bot jeszcze nie: koło, które pęknie, zatrzyma tamtego na dłużej, niż zajmuje pompowanie.
  if (nextRandom(mind) < skill.greed * 0.5) {
    const wheel = state.cars.findIndex((o, whose) => whose !== player && bayHall(state.players[whose]!.bay) === bayHall(p.bay) && o.slots.filter((slot) => !slot.on).length < missing.length && o.slots.some((_, slot) => canPop(state, whose, slot)));
    const slot = wheel < 0 ? -1 : spots.findIndex((_, i) => canPop(state, wheel, i));
    if (slot >= 0) offer({ kind: 'burst', target: slotTarget(wheel, slot), ...standBy(bayOf(state, wheel), spots[slot]!) }, 3);
  }
  offer({ kind: 'dig', target: TARGET.heap, ...heapBy(p.x) }, RULES.dig.ticks / TICKS_PER_SECOND);
  // Luźne części same się nie obronią. Ostrożny bot najpierw je dokręci, zwłaszcza gdy ktoś się kręci obok.
  if (loose.length) {
    const near = state.players.some((o, i) => i !== player && dist(o.x, o.y, bay.x, bay.y) < 4.5);
    if (nextRandom(mind) < skill.care * (near ? 0.55 : 0.2) + loose.length * 0.03) return own(nearest(loose));
  }
  return best;
}

/** Kto już wyjechał, ten przeszkadza: kradnie najbliższą luźną część i wyrzuca ją gdzieś w kąt albo przepompowuje komuś koło. */
function meddle(mind: BotMind, state: WorkshopState, p: Player, player: number): Goal | null {
  let [best, least]: [Goal | null, number] = [null, Infinity];
  const spots = spotsOf(state);
  state.cars.forEach((o, whose) => {
    if (whose === player || isGone(state, whose) || bayHall(state.players[whose]!.bay) !== bayHall(p.bay)) return;
    const bay = bayOf(state, whose);
    o.slots.forEach((slot, i) => {
      const wheel = canPop(state, whose, i);
      if (!wheel && (!slot.on || slot.tight >= 1)) return;
      const goal: Goal = { kind: wheel ? 'burst' : 'slot', target: slotTarget(whose, i), ...standBy(bay, spots[i]!) };
      const all = cost(p, goal) * (0.7 + nextRandom(mind) * 0.6);
      if (all < least) [best, least] = [goal, all];
    });
  });
  return best;
}

/** Sekundy marszu. */
const cost = (p: Player, goal: Goal): number => (goal.kind === 'dig' ? Math.max(0, dist(p.x, p.y, goal.x, goal.y) - heapBy(p.x).r - 1) : route(p.x, p.y, goal.x, goal.y).far) / RULES.speed;

function walk(mind: BotMind, state: WorkshopState, p: Player, goal: Goal, player: number): Input {
  const { tick } = state;
  if (goal.kind === 'toss') {
    // Rzuca w kogoś, kto stoi blisko, a jak nie, to za siebie.
    const near = state.players.filter((o) => o !== p && dist(o.x, o.y, p.x, p.y) < 4.5).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
    mind.goal = null;
    const [x, y] = near && nextRandom(mind) < 0.4 + mind.skill.eyes * 0.5 ? [near.x - p.x, near.y - p.y] : [-p.dirX, -p.dirY];
    return { ...IDLE_INPUT, lookX: x, lookY: y, use: true };
  }
  let { x, y } = goal;
  if (goal.kind === 'chase') {
    const thief = state.players.find((o) => isThief(o, player));
    if (thief) ({ x, y } = thief);
  }
  const at = goal.target >= TARGET.slot && goal.target < TARGET.part ? slotSpot(BAYS[state.players[Math.floor((goal.target - TARGET.slot) / 8)]!.bay]!, spotsOf(state)[(goal.target - TARGET.slot) % 8]!) : { x, y };
  const near = goal.kind === 'dig' ? heapBy(p.x).r + 1.2 : goal.kind === 'part' ? 1.7 : goal.kind === 'chase' ? 1.2 : 0.35;
  if (dist(p.x, p.y, x, y) < near) {
    const aim = { ...IDLE_INPUT, lookX: at.x - p.x, lookY: at.y - p.y };
    const deed = goal.kind === 'chase' ? null : deedAt(state, player, goal.target);
    if (!deed || deed === 'throw') {
      mind.goal = null;
      mind.waitUntil = tick + 12;
      return aim;
    }
    if (deed === 'pick' || deed === 'steal') mind.waitUntil = tick + Math.round(between(mind, mind.skill.think) * 0.4);
    if (deed === 'fit' && nextRandom(mind) > mind.skill.care) mind.handsAt = -1;
    else mind.handsAt = tick + between(mind, [0.1, 0.35]);
    mind.strokeAt = -1;
    mind.goal = null;
    return { ...aim, target: goal.target, use: true, hold: true };
  }
  if (tick - mind.steppedAt > 9) {
    const next = route(p.x, p.y, x, y);
    Object.assign(mind, { stepX: next.x, stepY: next.y, steppedAt: tick });
  }
  const [dx, dy] = [mind.stepX - p.x, mind.stepY - p.y];
  const d = Math.max(0.01, Math.sqrt(dx * dx + dy * dy));
  if (d < 0.12) mind.steppedAt = -999;
  return { ...IDLE_INPUT, moveX: dx / d, moveY: dy / d, lookX: dx, lookY: dy };
}

/** Pompuje w rytm, na swoim kole albo na cudzym. Czasem wciska za szybko. */
function pump(mind: BotMind, state: WorkshopState, at: number, combo: number, still: Input): Input {
  const { skill } = mind;
  if (mind.strokeAt !== at) Object.assign(mind, { strokeAt: at, handsAt: at + Math.round(beatOf(combo) + (nextRandom(mind) < skill.slips ? -RULES.pump.near - 3 : (nextRandom(mind) * 2 - 1) * (4 + 11 * (1 - skill.hands)))) });
  return { ...still, use: state.tick + 1 >= mind.handsAt };
}

/** Dokręca część tak, jak umie: szybciej albo wolniej i czasem źle. */
function work(mind: BotMind, state: WorkshopState, p: Player, player: number): Input {
  const { skill } = mind;
  const { tick } = state;
  const job = p.job!;
  const still = { ...IDLE_INPUT, lookX: p.dirX, lookY: p.dirY };
  if (job.kind === 'burst') return tick < job.wait ? still : pump(mind, state, job.at, job.pull, still);
  if (job.kind !== 'work') return still;
  // Nie chce mu się dokręcać: idzie po następną część.
  if (mind.handsAt < 0) return tick - job.since > 15 ? { ...still, moveX: p.dirX < 0 ? 1 : -1 } : still;
  if (tick < job.wait || tick < mind.handsAt) return still;
  const slot = state.cars[player]!.slots[job.slot]!;
  const task = taskOf(spotsOf(state)[job.slot]!.type);
  if (task === 'turn') return { ...still, work: 0.09 + 0.15 * skill.hands };
  if (task === 'pump') return pump(mind, state, job.at, job.pull, still);
  // Nowy ruch: decyduje, czy będzie zły.
  if (mind.strokeAt !== job.at + job.wait) Object.assign(mind, { strokeAt: job.at + job.wait, wrong: nextRandom(mind) < skill.slips, pull: 0, handsAt: Math.max(tick, job.at) + between(mind, [0.32 - 0.2 * skill.hands, 0.95 - 0.55 * skill.hands]) });
  if (tick < mind.handsAt) return still;
  if (task === 'hit') {
    const off = Math.abs(hammerAt(tick, job.at, slot.tight));
    return { ...still, use: mind.wrong ? off > 0.3 && off < 0.5 : off < 0.16 };
  }
  if (task === 'wires') {
    const wire = wireOf(slot.tight);
    const right = socketsOf(job.seed, wire).indexOf(wire);
    return { ...still, use: true, work: mind.wrong ? (right + 1) % RULES.wires.sockets : right };
  }
  const zone = zoneOf(job.seed, slot.tight);
  if (mind.pull >= zone + (mind.wrong ? -0.09 : RULES.pull.width * 0.45)) {
    mind.pull = 0;
    // Po za krótkim pociągnięciu próbuje jeszcze raz.
    if (mind.wrong) Object.assign(mind, { wrong: false, handsAt: tick + 20 });
    return still;
  }
  mind.pull += 0.012 + 0.012 * skill.hands;
  return { ...still, hold: true, work: mind.pull };
}

