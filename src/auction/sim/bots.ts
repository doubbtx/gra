import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import { kindOf, THINGS, USUAL_FOR } from '../data/things.ts';
import { canOffer, crateOf, deed, IDLE_INPUT, isDucking, isMine, itemsOf, offer, onTable, shownOf, worthOf } from './auction.ts';
import type { AuctionState, Input } from './types.ts';

export type BotSkill = {
  /** O ile myli się przy liczeniu tego, czego jeszcze nie widać. */
  blur: number;
  /** Do jakiej części szacowanej wartości licytuje. */
  shade: number;
  /** Na ile poznaje po pierwszych rzeczach, jak ktoś spakował resztę. 0 liczy tylko średnią z zapasu. */
  read: number;
  /** Po tylu tickach odpowiada na cudze podbicie. */
  slow: number;
  /** Jak często uchyla się przed butem, jak chętnie sam rzuca i jak często podbija własną skrzynię. */
  dodge: number;
  throws: number;
  shill: number;
  /** Do sprawdzania zasad: gracz, który umie tylko jedno. */
  trick?: 'idle' | 'greedy' | 'seller' | 'honest' | 'dump' | 'random' | 'peaceful' | 'naive' | 'oracle' | 'dear';
};

export type BotMind = {
  skill: BotSkill;
  rng: number;
  phaseAt: number;
  plan: readonly number[];
  actAt: number;
  /** Ile najwyżej da za tę skrzynię i ile rzeczy widział, gdy to liczył. */
  limit: number;
  seen: number;
  price: number;
  /** Jak bardzo się dziś myli. Losuje to raz na skrzynię, żeby nie zmieniał zdania co chwilę. */
  mood: number;
  shills: boolean;
  raiseAt: number;
  shoe: number;
  duckAt: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, phaseAt: -1, plan: [], actAt: 0, limit: 0, seen: -1, price: 0, mood: 0, shills: false, raiseAt: 0, shoe: 0, duckAt: -1 });

const slip = (mind: BotMind): number => nextRandom(mind) + nextRandom(mind) - 1;

/**
 * Jak ludzie pakują: kolejne rodzaje rzeczy, od wierzchu do dna. Przynęta pokazuje skarb i chowa pod nim kłopoty,
 * powolna trzyma najlepsze na dno, zwykła pokazuje od razu, że jest dobra, a wysypisko nawet nie udaje. Obok stoi, jak często bot tak robi.
 */
const STYLES: readonly (readonly [often: number, kinds: readonly number[]])[] = [
  [3, [0, 1, 3, 3, 2, 2]],
  [2, [1, 0, 3, 2, 2, 3]],
  [2, [1, 1, 3, 3, 2, 2]],
  [2, [0, 1, 1, 2, 2, 2]],
  [2, [2, 1, 2, 1, 0, 2]],
  [1, [2, 1, 3, 1, 3, 0]],
  [1, [1, 2, 0, 1, 2, 3]],
  [1, [3, 3, 2, 2, 2, 2]],
  [1, [3, 2, 1, 1, 0, 2]],
];
const ALL = STYLES.reduce((sum, [often]) => sum + often, 0);

/** Ile bot spodziewa się jeszcze po skrzyni, gdy widział już te rodzaje i ma takiego klienta. Zna tylko to, co widzą wszyscy, a ze stetoskopem także dno. */
function rest(mind: BotMind, shown: readonly number[], bottom: number, client: number): number {
  const usual = (kind: number) => USUAL_FOR[kind]![client]!;
  const hidden = RULES.slots - shown.length;
  if (hidden <= 0) return 0;
  const pool = RULES.stock.map((many, kind) => many - shown.filter((k) => k === kind).length - Number(bottom === kind));
  const left = pool.reduce((sum, many) => sum + Math.max(0, many), 0);
  const known = bottom < 0 ? 0 : usual(bottom);
  const plain = (pool.reduce((sum, many, kind) => sum + Math.max(0, many) * usual(kind), 0) / left) * (hidden - Number(bottom >= 0)) + known;
  if (!mind.skill.read) return plain;
  // Każdy sposób pakowania jest tym bardziej prawdopodobny, im lepiej pasuje do tego, co już wyszło.
  let [weights, sum] = [0.6, 0.6 * plain];
  for (const [often, kinds] of STYLES) {
    let fits = often;
    shown.forEach((kind, i) => (fits *= kind === kinds[i] ? 1 : 0.06));
    if (bottom >= 0 && kinds[RULES.slots - 1] !== bottom) fits *= 0.06;
    weights += fits;
    sum += fits * kinds.slice(shown.length).reduce((all, kind) => all + usual(kind), 0);
  }
  return plain + (sum / weights - plain) * mind.skill.read;
}

/** W jakiej kolejności chce pakować: rodzaje rzeczy od wierzchu do dna. */
function planned(mind: BotMind): readonly number[] {
  const { trick } = mind.skill;
  if (trick === 'honest') return [0, 1, 1, 2, 2, 2];
  if (trick === 'dump') return [3, 3, 2, 2, 2, 2];
  if (trick === 'dear') return [0, 1, 1, 2, 2, 3];
  let pick = nextRandom(mind) * ALL;
  return STYLES.find(([often]) => (pick -= often) < 0)?.[1] ?? STYLES[0]![1];
}

/** Następna rzecz do skrzyni. Z każdego rodzaju bierze najtańszą, bo na wierzchu i tak liczy się to, że jest. */
function packing(mind: BotMind, state: AuctionState, player: number): Input {
  const crate = crateOf(state, player);
  const slot = crate.slots.findIndex((item, i) => item < 0 && isMine(crate, player, i));
  if (slot < 0) return deed('ready');
  const free = crate.stock.flatMap((item, i) => (crate.slots.includes(i) ? [] : [{ i, far: Math.abs(kindOf(item) - mind.plan[slot]!) }]));
  return deed('put', free.reduce((best, one) => (one.far <= best.far ? one : best)).i);
}

export function botInput(mind: BotMind, state: AuctionState, player: number): Input {
  const { skill } = mind;
  const { trick } = skill;
  const me = state.players[player]!;
  if (trick === 'idle' || state.phase === 'over' || state.phase === 'spill') return IDLE_INPUT;
  if (mind.phaseAt !== state.phaseAt) {
    Object.assign(mind, { phaseAt: state.phaseAt, seen: -1, price: 0, mood: slip(mind), shills: nextRandom(mind) < skill.shill });
    mind.actAt = state.tick + 150 + nextRandom(mind) * 260;
    if (state.phase === 'pack') mind.plan = planned(mind);
  }
  if (state.phase === 'pack') {
    if (me.ready || trick === 'random' || state.tick < mind.actAt) return IDLE_INPUT;
    mind.actAt = state.tick + 35 + nextRandom(mind) * 70;
    return packing(mind, state, player);
  }

  const shoe = state.shoes.find(({ to }) => to === player);
  if (shoe && shoe.landsAt !== mind.shoe) {
    mind.shoe = shoe.landsAt;
    mind.duckAt = nextRandom(mind) < skill.dodge ? shoe.landsAt - 8 - Math.floor(nextRandom(mind) * 16) : -1;
  }
  if (mind.duckAt > 0 && state.tick >= mind.duckAt && !isDucking(state, me)) {
    mind.duckAt = -1;
    return deed('duck');
  }
  if (trick === 'seller') return IDLE_INPUT;
  const crate = onTable(state);
  const own = crate.owners.includes(player);
  if (mind.seen !== state.seen) {
    mind.seen = state.seen;
    const items = itemsOf(crate);
    const more = rest(mind, items.slice(0, state.seen).map(kindOf), me.stethoscope && state.seen < RULES.slots ? kindOf(items[RULES.slots - 1]!) : -1, me.client);
    mind.limit = (shownOf(state, player) + more) * skill.shade + mind.mood * skill.blur * (200 + Math.abs(more)) * (1 - state.seen / RULES.slots);
    if (trick === 'oracle') mind.limit = worthOf(crate, me.client) * 0.95;
    if (trick === 'naive') mind.limit = shownOf(state, player);
    if (trick === 'greedy') mind.limit = 1e6;
    // Własną skrzynię podbija tylko do połowy tego, co daliby inni, bo inaczej zostanie z nią sam.
    if (own) mind.limit = mind.shills && state.seen < 4 ? mind.limit * 0.45 : -1;
    mind.raiseAt = Math.max(mind.raiseAt, state.tick + skill.slow * (0.4 + nextRandom(mind)));
  }
  if (mind.price !== state.price) {
    mind.price = state.price;
    mind.raiseAt = state.tick + skill.slow * (0.4 + nextRandom(mind) * 1.6);
  }
  if (state.leader === player || state.tick < mind.raiseAt) return IDLE_INPUT;
  const gap = mind.limit - state.price;
  // Butem opłaca się rzucić, gdy rywal prowadzi, a cena jest jeszcze dużo niższa od tego, ile warta jest skrzynia.
  if (me.boots && !own && trick !== 'peaceful' && state.leader >= 0 && !crate.owners.includes(state.leader) && gap > 50 && state.price > 150 && nextRandom(mind) < skill.throws * 0.03) return deed('boot');
  const [small, big] = RULES.raises;
  if (gap >= big * 2 && canOffer(state, player, state.price + big) && nextRandom(mind) < 0.35) return offer(state, big);
  if (gap >= small && canOffer(state, player, state.price + small)) return offer(state, small);
  return IDLE_INPUT;
}

/** Ile naprawdę warte są rzeczy, dla testów i pomiaru. */
export const valueOf = (items: readonly number[]): number => items.reduce((sum, item) => sum + THINGS[item]!.value, 0);
