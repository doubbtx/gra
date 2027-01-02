import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { aimOf, far, flightOf, IDLE_INPUT, isUp, nearestSpot, nextTo, soundOf } from './fog.ts';
import type { FogState, Input, Player, Point } from './types.ts';

/** Co bot wie o jednym błysku: gdzie jego zdaniem stoi tamto działo i od kiedy może w nie celować. */
type Clue = { id: number; spot: number; from: number; at: number; /** Kogo słychać, gdy to skrzypienie, a nie błysk. */ cart?: number };
export type BotMind = {
  rng: number;
  skill: BotSkill;
  clues: Clue[];
  /** Stanowiska, z których ktoś niedawno strzelał, i kiedy. */
  known: { spot: number; at: number }[];
  seen: number;
  /** W co teraz celuje i dokąd pcha. */
  goal: Point | null;
  clue: number;
  go: number;
  soft: boolean;
  shots: number;
  /** Gwizd, na który już zareagował. */
  heard: number;
  waitUntil: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed | 0, skill, clues: [], known: [], seen: 0, goal: null, clue: -1, go: -1, soft: false, shots: 0, heard: 0, waitUntil: 0 });

const chance = (mind: BotMind, part: number) => nextRandom(mind) < part;
const pick = <T>(mind: BotMind, list: readonly T[]): T => list[Math.floor(nextRandom(mind) * list.length)]!;
/** Od -1 do 1, najczęściej blisko zera. */
const wobble = (mind: BotMind) => nextRandom(mind) + nextRandom(mind) - 1;

export function botInput(mind: BotMind, state: FogState, id: number): Input {
  const me = state.players[id]!;
  const { skill } = mind;
  const { tick } = state;
  if (state.phase !== 'fight' || skill.way === 'idle') return IDLE_INPUT;
  if (!isUp(me)) {
    Object.assign(mind, { goal: null, clue: -1, go: -1, shots: me.shots });
    return IDLE_INPUT;
  }
  listen(mind, state, me, id);
  const input = { ...IDLE_INPUT, dirX: me.dx, dirY: me.dy, reach: me.reach };

  // Gwizd: pcha, dokąd się da, jeśli zdąży zareagować.
  const shell = state.flights.find((f) => f.what === 'shell' && f.by !== id && f.land - tick < RULES.shell.whistle - 14 && f.id > mind.heard && far({ x: f.toX, y: f.toY }, me) < RULES.blast.hear);
  if (shell) {
    mind.heard = shell.id;
    if (me.to < 0 && chance(mind, skill.dodge)) leave(mind, state, me, { x: shell.toX, y: shell.toY });
  }
  // Po własnym strzale ucieka albo zostaje i ładuje.
  if (me.shots > mind.shots) {
    mind.shots = me.shots;
    mind.goal = null;
    mind.clue = -1;
    if (chance(mind, skill.scoot)) leave(mind, state, me, null);
    if (me.crackers && chance(mind, skill.trick)) mind.waitUntil = -1;
  }
  if (mind.go >= 0) {
    if (me.to < 0 && me.from === mind.go) mind.go = -1;
    else {
      const to = state.spots[mind.go]!;
      const d = far(to, me) || 1;
      Object.assign(input, { moveX: (to.x - me.x) / d, moveY: (to.y - me.y) / d, soft: mind.soft });
    }
  }
  if (skill.way === 'runner' && mind.go < 0 && me.to < 0) leave(mind, state, me, null);

  // Dopóki działo nie jest gotowe, bierze zawsze najświeższy błysk, a stary porzuca.
  const busy = me.to >= 0 || mind.go >= 0;
  if ((!mind.goal || me.load > 0) && !busy && me.load < 50) choose(mind, state, me, id);
  const { goal } = mind;
  if (!goal) {
    // Obraca się w stronę najświeższego błysku, zanim jeszcze dojdzie huk.
    const last = mind.clues.at(-1);
    const flash = last && tick - last.at > 15 ? state.flashes.find((one) => one.id === last.id) : undefined;
    if (flash) Object.assign(input, { dirX: flash.glowX - me.x, dirY: flash.glowY - me.y });
    return turned(input);
  }
  const d = far(goal, me) || 1;
  Object.assign(input, { dirX: (goal.x - me.x) / d, dirY: (goal.y - me.y) / d, reach: d });
  const ready = far(aimOf(state, me), goal) < 0.1;
  if (mind.waitUntil < 0 && me.crackers && ready) {
    input.trick = true;
    mind.waitUntil = 0;
    mind.goal = null;
  } else if (ready && !me.load && me.to < 0 && mind.go < 0 && tick >= mind.waitUntil) input.act = true;
  return input;
}

/** Kierunek długości 1, bo tyle mieści się w rozkazie. */
function turned(input: Input): Input {
  const size = Math.sqrt(input.dirX * input.dirX + input.dirY * input.dirY) || 1;
  return { ...input, dirX: input.dirX / size, dirY: input.dirY / size };
}

/** Zapamiętuje każdy cudzy błysk. Gdy dojdzie huk, wie, przy którym stanowisku to było, mniej więcej. */
function listen(mind: BotMind, state: FogState, me: Player, id: number): void {
  for (const flash of state.flashes) {
    if (flash.id <= mind.seen) continue;
    mind.seen = flash.id;
    if (flash.by === id) continue;
    const deaf = mind.skill.way === 'deaf' && flash.kind !== 'sneeze';
    const true_ = far(flash, me);
    const glow = { x: flash.glowX - me.x, y: flash.glowY - me.y };
    const size = Math.sqrt(glow.x * glow.x + glow.y * glow.y) || 1;
    const count = deaf ? 1 + nextRandom(mind) * 6 : Math.max(0.6, true_ + wobble(mind) * mind.skill.count);
    // Drugi raz z tego samego miejsca: kto pamięta, ten nie musi już liczyć.
    const again = mind.known.find(({ spot, at }) => {
      const way = { x: state.spots[spot]!.x - me.x, y: state.spots[spot]!.y - me.y };
      const d = Math.sqrt(way.x * way.x + way.y * way.y);
      return state.tick - at < 13 * 60 && state.tick - at > 60 && d > 0.3 && (way.x * glow.x + way.y * glow.y) / (d * size) > 0.997;
    });
    if (again && !deaf && chance(mind, mind.skill.memory)) {
      mind.clues.push({ id: flash.id, spot: again.spot, from: flash.at + mind.skill.slow, at: flash.at });
      again.at = state.tick;
      continue;
    }
    const spot = flash.kind === 'sneeze' ? nearestSpot(state.spots, flash) : nearestSpot(state.spots, { x: me.x + (glow.x / size) * count, y: me.y + (glow.y / size) * count }, me.from);
    mind.clues.push({ id: flash.id, spot, from: flash.at + (deaf ? 20 : soundOf(true_)) + mind.skill.slow, at: flash.at });
    if (!deaf) mind.known = [...mind.known.filter((one) => one.spot !== spot), { spot, at: flash.at }].slice(-9);
  }
  // Skrzypienie z bliska: dokąd tamten pcha, słychać coraz dokładniej.
  for (const e of state.events) {
    if (e.type !== 'squeak' || e.by === id || mind.skill.way === 'deaf' || far(e, me) > RULES.squeak.hear) continue;
    const old = mind.clues.find((clue) => clue.cart === e.by && state.tick - clue.at < 90);
    if (!old && !chance(mind, mind.skill.ear)) continue;
    mind.clues = [...mind.clues.filter((clue) => clue !== old), { id: -2 - state.tick, spot: nearestSpot(state.spots, e, me.from), from: state.tick + mind.skill.slow, at: state.tick, cart: e.by }];
  }
  mind.clues = mind.clues.filter((clue) => state.tick - clue.at < 12 * 60);
}

/** Najświeższy i najbliższy błysk, a bez niego strzał w ciemno, zanim szeregowy kichnie. */
function choose(mind: BotMind, state: FogState, me: Player, id: number): void {
  const { tick, spots } = state;
  const ready = mind.skill.way === 'blind' ? [] : mind.clues.filter((clue) => clue.from <= tick);
  /** Ile sekund minie od błysku do upadku pocisku. */
  const lands = (clue: Clue) => {
    const spot = spots[clue.spot]!;
    const d = far(spot, me) || 1;
    const facing = ((spot.x - me.x) * me.dx + (spot.y - me.y) * me.dy) / d;
    return tick + 4 + Math.max(me.load, (1 - facing) * 30, Math.abs(d - me.reach) / RULES.crank.reach) + flightOf(d) - clue.at;
  };
  const best = ready.length ? ready.reduce((a, b) => (lands(b) < lands(a) ? b : a)) : null;
  if (best && best.id === mind.clue && mind.goal) return;
  // Zaraz po strzale tamten jeszcze ładuje i stoi. Gdy pocisk doleci później, pewnie już go tam nie ma.
  const gone = best !== null && lands(best) > RULES.shell.load + (RULES.blast.kill / RULES.push.fast) * 1.1;
  if (best && lands(best) < 9 * 60) {
    if (gone && !chance(mind, 1 - mind.skill.patience)) return void (mind.clues = mind.clues.filter((clue) => clue !== best));
    const around = nextTo(spots, best.spot).filter((i) => i !== me.from);
    mind.goal = spots[gone && around.length && chance(mind, mind.skill.guess) ? pick(mind, around) : best.spot]!;
    mind.clue = best.id;
    return;
  }
  if (me.load || mind.goal) return;
  // Bez pewnego błysku czeka. W ciemno strzela rzadko albo gdy szeregowy zaraz kichnie.
  if (mind.skill.way !== 'blind' && (tick - state.fightAt < 60 + id * 25 || (me.sneezeAt - tick > RULES.sneeze.warn && !chance(mind, 0.002)))) return;
  mind.goal = pick(mind, spots.filter((_, i) => i !== me.from));
}

/** Wybiera sąsiednie stanowisko, przy gwizdach takie, które jest dalej od miejsca upadku. */
function leave(mind: BotMind, state: FogState, me: Player, danger: Point | null): void {
  const { spots } = state;
  const around = nextTo(spots, me.from);
  if (!around.length) return;
  mind.go = danger ? around.reduce((a, b) => (side(spots[b]!, me, danger) < side(spots[a]!, me, danger) ? b : a)) : pick(mind, around);
  mind.soft = !danger && chance(mind, mind.skill.quiet);
}
/** Im mniej, tym bardziej w przeciwną stronę niż miejsce upadku. */
function side(spot: Point, me: Point, danger: Point): number {
  const [a, b] = [far(spot, me) || 1, far(danger, me) || 1];
  return ((spot.x - me.x) * (danger.x - me.x) + (spot.y - me.y) * (danger.y - me.y)) / (a * b);
}
