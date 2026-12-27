import { nextRandom } from '../../sim/rng.ts';
import { BOTTLES, CASE, RULES, TURNS } from '../data/rules.ts';
import { canCheck, canKick, canPack, clarityOf, findPay, fineOf, IDLE_INPUT, isBottle, isSnowy, ownerOf, roomOf, settle, SLOTS, thingOf, turnOf } from './smuggle.ts';
import type { Input, Place, SmuggleState } from './types.ts';

export type BotSkill = {
  eye: number;
  noise: number;
  tries: number;
  greed: number;
  react: readonly [sure: number, unsure: number];
  /** Tyle ticków układa jedną rzecz. */
  pace: readonly [min: number, max: number];
  /** Na próby: zawsze wiezie tyle butelek, nigdy nie kontroluje, kontroluje byle co albo wciska od razu, zanim coś zobaczy. */
  carry?: number;
  shy?: true;
  blind?: true;
  rush?: true;
};

export type BotMind = {
  skill: BotSkill;
  rng: number;
  /** Której chwili dotyczy to, co wymyślił. */
  turn: number;
  /** Rzeczy do włożenia, po kolei, i kiedy włoży następną. */
  plan: { slot: number; place: Place }[];
  nextAt: number;
  sent: number;
  /** Kiedy wciśnie Spację, albo -1. */
  hitAt: number;
  judged: boolean;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, turn: -1, plan: [], nextAt: 0, sent: 0, hitAt: -1, judged: false });

const between = (mind: BotMind, [min, max]: readonly [number, number]): number => Math.round(min + (max - min) * nextRandom(mind));
/** Pół na pół prawdopodobna pomyłka w obie strony, najczęściej mała. */
const slip = (mind: BotMind): number => nextRandom(mind) + nextRandom(mind) - 1;

/** Ile butelek i na jak dużo sposobów: raz nic, żeby ktoś się nabrał, raz ile wlezie. */
const LOADS = [0, 0, 0, 0, 1, 2, 2, 3, 3, 3];

function layOut(mind: BotMind, state: SmuggleState, player: number): BotMind['plan'] {
  const { skill } = mind;
  const p = state.players[player]!;
  const load = skill.carry ?? LOADS[Math.floor(nextRandom(mind) * LOADS.length)]!;
  const places: Place[] = p.places.map((place) => ({ ...place, inside: false }));
  const slots: number[] = [];
  for (let i = 0; i < load; i++) slots.push(i);
  const heap = Array.from({ length: SLOTS - BOTTLES }, (_, i) => BOTTLES + i);
  // Do butelek bierze to, co zasłania, a bez butelek to, co je udaje.
  const worth = (slot: number) => {
    const { stuff, like, dots } = thingOf(state, slot);
    const wide = dots.reduce((sum, [, , r]) => sum + r * r, 0) / 100;
    return (stuff === 'metal' ? wide * 1.5 : stuff === 'soft' ? wide * 0.6 : wide * 0.3) + (load ? 0 : like * 3) + nextRandom(mind) * (3 - skill.eye * 1.6);
  };
  const ranked = heap.map((slot) => ({ slot, worth: worth(slot) })).sort((a, b) => b.worth - a.worth);
  slots.push(...ranked.slice(0, Math.max(3, roomOf(p) - load - (nextRandom(mind) < 0.3 ? 1 : 0))).map(({ slot }) => slot));
  const lay = (slot: number, near: Place | null): Place => {
    const angle = Math.floor(nextRandom(mind) * TURNS);
    const spread = near ? 16 : 0;
    const x = near ? near.x + slip(mind) * spread : CASE.w * nextRandom(mind);
    const y = near ? near.y + slip(mind) * spread : CASE.h * nextRandom(mind);
    return { inside: true, angle, ...settle(thingOf(state, slot), x, y, angle) };
  };
  // Najpierw zasłony, potem to, co się pod nie wsuwa: tak długo przymierza, aż najmniej widać.
  const order = [...slots.filter((slot) => !isBottle(slot)), ...slots.filter(isBottle)];
  const covers: Place[] = [];
  for (const slot of order) {
    const bait = load === 0 && thingOf(state, slot).like > 0.3;
    let best: Place | null = null;
    let least = Infinity;
    for (let i = 0; i < (isBottle(slot) || bait ? skill.tries : 1); i++) {
      const near = covers.length && (isBottle(slot) || bait) ? covers[Math.floor(nextRandom(mind) * covers.length)]! : null;
      places[slot] = lay(slot, near);
      const seen = clarityOf(state, places, slot);
      // Przynęta ma wystawać w połowie, jakby ktoś chciał ją schować.
      const bad = bait ? Math.abs(seen - 0.5) : seen;
      if (bad >= least) continue;
      least = bad;
      best = places[slot]!;
    }
    places[slot] = best!;
    if (thingOf(state, slot).stuff === 'metal' || covers.length < 2) covers.push(best!);
  }
  return order.map((slot) => ({ slot, place: places[slot]! })).sort((a, b) => Number(isBottle(b.slot)) - Number(isBottle(a.slot)));
}

/** Patrzy na ekran i zgaduje: jaka jest szansa, że w walizce nie ma żadnej butelki. */
function judge(mind: BotMind, state: SmuggleState): number {
  const { eye, noise } = mind.skill;
  const { places } = state.players[ownerOf(state)]!;
  let none = 1;
  places.forEach((place, slot) => {
    if (!place.inside) return;
    const { like, stuff } = thingOf(state, slot);
    const seen = clarityOf(state, places, slot);
    const looks = isBottle(slot) ? 1 : like;
    // Im więcej wystaje, tym łatwiej poznać, co to. Czego nie pozna, to dla niego może być butelka albo nie.
    const known = nextRandom(mind) < eye * Math.min(1, seen * 1.7);
    const guess = seen < 0.12 || looks < 0.3 ? 0 : Math.max(0, Math.min(1, looks * (0.3 + seen * 0.4) + slip(mind) * noise));
    const real = known ? Number(isBottle(slot)) : guess;
    // Pod blachą zawsze może coś być.
    const under = stuff === 'metal' ? 0.2 : 0;
    none *= (1 - real) * (1 - under);
  });
  return none;
}

export function botInput(mind: BotMind, state: SmuggleState, player: number): Input {
  const { skill } = mind;
  const p = state.players[player]!;
  const turn = turnOf(state);
  const idle = { ...IDLE_INPUT, turn };
  if (state.phase === 'pack') {
    if (!canPack(state, player)) return idle;
    if (mind.turn !== turn) {
      mind.turn = turn;
      mind.plan = layOut(mind, state, player);
      mind.sent = 0;
      mind.nextAt = state.tick + between(mind, skill.pace);
    }
    if (state.tick >= mind.nextAt && mind.sent < mind.plan.length) {
      mind.sent++;
      mind.nextAt = state.tick + between(mind, skill.pace);
    }
    // Wszystko, co już położył, powtarza w kółko, tak jak ekran gracza.
    if (!mind.sent) return idle;
    const { slot, place } = mind.plan[state.tick % mind.sent]!;
    return { ...idle, slot, ...place, place: true, ready: mind.sent === mind.plan.length && state.tick >= mind.nextAt && !p.ready };
  }
  if (state.phase !== 'scan') return idle;
  if (mind.turn !== turn) {
    mind.turn = turn;
    mind.judged = false;
    mind.hitAt = -1;
    const loaded = p.places.some((place, slot) => place.inside && isBottle(slot));
    // Kopie częściej ten, kto coś wiezie, ale nie zawsze, żeby kopniak nic nie znaczył.
    if (canKick(state, player) && nextRandom(mind) < (loaded ? 0.5 : 0.3)) mind.hitAt = state.tick + Math.round(RULES.enterTicks * (0.5 + nextRandom(mind) * 0.7));
  }
  if (skill.rush && canCheck(state, player)) return { ...idle, show: turn, hit: state.tick === state.phaseAt + 3 };
  const full = state.phaseAt + RULES.enterTicks;
  if (!mind.judged && state.tick >= full && !isSnowy(state) && canCheck(state, player)) {
    mind.judged = true;
    const none = judge(mind, state);
    // Kto ma mniej kontroli niż walizek przed sobą, czeka na lepszą okazję.
    const left = state.queue.length - state.at - 1;
    const picky = Math.max(0, left - p.checks) * 2.2;
    const hope = (1 - none) * findPay(state) - none * fineOf(state);
    const wants = skill.shy ? false : skill.blind ? nextRandom(mind) < 0.4 : hope > skill.greed + picky;
    const sure = Math.max(0, Math.min(1, hope / findPay(state)));
    if (wants) mind.hitAt = state.tick + Math.round(skill.react[1] + (skill.react[0] - skill.react[1]) * sure + slip(mind) * 22);
  }
  return { ...idle, show: turn, hit: mind.hitAt >= 0 && state.tick === Math.max(mind.hitAt, state.phaseAt + 1) };
}
