import { nextRandom } from '../../sim/rng.ts';
import { RULES, TRAITS } from '../data/rules.ts';
import { LABELS, THINGS, tierOf, TIERS } from '../data/things.ts';
import { askOf, canRaise, dealNow, deed, IDLE_INPUT, isDucking, offersOf, spareOf } from './auction.ts';
import type { AuctionState, Input } from './types.ts';

export type BotSkill = {
  /** Na ile wierzy etykiecie kogoś, kogo jeszcze nie zna. */
  trust: number;
  /** O ile myli się przy liczeniu, co ile jest warte. */
  blur: number;
  /** Do jakiej części szacowanej wartości licytuje. */
  shade: number;
  /** Jak często patrzy w historię sprzedawcy i sprawdza tę cechę, na której kłamstwo się wyda. */
  read: number;
  /** Jak często uchyla się przed butem i jak chętnie sam rzuca. */
  dodge: number;
  throws: number;
  /** Do sprawdzania zasad: gracz, który umie tylko jedno. */
  trick?: 'idle' | 'honest' | 'liar' | 'greedy' | 'blind' | 'seller' | 'peaceful' | 'oracle';
};

export type BotMind = {
  skill: BotSkill;
  rng: number;
  phaseAt: number;
  /** Jak często mówi prawdę. Każdy bot ma swój charakter na całą partię, więc da się go poznać. */
  honest: number;
  /** W której rundzie chce sprzedać skarb. */
  treasure: number;
  steps: Input[];
  actAt: number;
  /** Ile najwyżej da za skrzynie od lewej. Liczy to raz, na początku licytacji. */
  limits: number[];
  reads: boolean;
  raiseAt: number[];
  shoe: number;
  duckAt: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => {
  const mind: BotMind = { skill, rng: seed | 0, phaseAt: -1, honest: 0, treasure: 0, steps: [], actAt: 0, limits: [], reads: false, raiseAt: [], shoe: 0, duckAt: -1 };
  mind.honest = 0.1 + nextRandom(mind) * 0.6;
  mind.treasure = Math.floor(nextRandom(mind) * RULES.rounds);
  return mind;
};

const slip = (mind: BotMind): number => nextRandom(mind) + nextRandom(mind) - 1;

/** Jak często bot spodziewa się łapówki przy kłamstwie. */
const BRIBED = 0.35;

/** Co może leżeć pod tą etykietą, jeśli nie to, co na niej stoi: tylko graty i rzeczy średnie, bo skarbu nikt nie chowa. */
const BEHIND = THINGS.map((_, label) => LABELS.flatMap((labels, item) => (item !== label && tierOf(item) > 0 && labels.includes(label) ? [item] : [])));
const behind = (label: number): number[] => BEHIND[label]!;

/** Ile według bota warta jest skrzynia po tej stronie. Zna etykietę, historię sprzedawcy i własne sprawdzenia, a prawdy nie. */
function estimate(mind: BotMind, state: AuctionState, player: number, side: number): number {
  const seller = offersOf(state, player)[side]!;
  const { label, item: real } = dealNow(state, seller);
  if (mind.skill.trick === 'oracle') return THINGS[real]!.value;
  const tier = tierOf(label);
  const { sales } = state.players[seller]!;
  let odds = tier === 2 ? 1 : mind.skill.trust;
  if (tier < 2 && mind.reads) {
    for (const sale of sales) {
      if (sale.buyer < 0) continue;
      odds = sale.item === sale.label ? odds + (0.8 - odds) * 0.2 : odds * 0.8;
      // Każdy ma tylko jeden skarb i jedną rzecz średnią, więc drugi skarb tej samej osoby jest na pewno zmyślony.
      if (tierOf(sale.item) === tier) odds = 0;
    }
  }
  const mine = state.players[player]!.looks.filter((look) => look.side === side);
  const fits = (item: number, from = 0) => mine.slice(from).every(({ trait, value }) => THINGS[item]!.traits[trait] === value);
  const fakes = behind(label);
  // Pierwsza odpowiedź magazyniera bywa kupiona. Następne są już prawdziwe.
  const left = fakes.filter((item) => fits(item));
  const bribed = fakes.filter((item) => fits(item, 1));
  if (!fits(label)) odds = 0;
  else if (mine.length && fakes.length) {
    // Zgodność mówi tym więcej, im mniej podróbek by ją przeszło.
    const passed = ((1 - odds) * ((1 - BRIBED) * left.length + BRIBED * bribed.length)) / fakes.length;
    odds = odds / (odds + passed);
  }
  const from = left.length ? left : bribed.length ? bribed : fakes.length ? fakes : TIERS[2]!;
  const junk = from.reduce((sum, item) => sum + THINGS[item]!.value, 0) / from.length;
  return odds * THINGS[label]!.value + (1 - odds) * Math.max(0, junk);
}

/** Co zapakować i co napisać na wierzchu. */
function packing(mind: BotMind, state: AuctionState, player: number): Input[] {
  const { skill } = mind;
  const { stock, bribes } = state.players[player]!;
  const tiers = stock.map(tierOf);
  const has = (tier: number) => tiers.indexOf(tier);
  const truth = nextRandom(mind) < mind.honest;
  let slot = state.round === mind.treasure && has(0) >= 0 ? has(0) : truth && has(1) >= 0 ? has(1) : Math.max(0, tiers.lastIndexOf(2));
  let lie = tiers[slot] === 2 || (tiers[slot] === 1 && !truth);
  if (skill.trick === 'honest') [slot, lie] = [0, false];
  if (skill.trick === 'liar') [slot, lie] = [stock.length - 1, true];
  // Kto kłamie z głową, nie udaje drugi raz skarbu, skoro wszyscy widzieli, jak sprzedaje pierwszy.
  const shown = state.players[player]!.sales.some((sale) => sale.buyer >= 0 && tierOf(sale.item) === 0);
  const label = !lie ? 0 : shown && nextRandom(mind) < skill.read ? 3 : 1 + Math.floor(nextRandom(mind) * 3);
  const bribe = lie && bribes > 0 && nextRandom(mind) < (state.round + 1) / RULES.rounds;
  return [deed('item', slot), ...(label ? [deed('label', label)] : []), ...(bribe ? [deed('bribe')] : []), deed('ready')];
}

/** Którą cechę sprawdzić: tę, na której odpada najwięcej podróbek, przy droższej z niepewnych skrzyń. */
function checking(mind: BotMind, state: AuctionState, player: number): Input {
  const mine = state.players[player]!.looks;
  let best = { score: -1, which: 0 };
  offersOf(state, player).forEach((seller, side) => {
    const { label } = dealNow(state, seller);
    const fakes = behind(label).filter((item) => mine.every((look) => look.side !== side || THINGS[item]!.traits[look.trait] === look.value));
    TRAITS.forEach((_, trait) => {
      if (mine.some((look) => look.side === side && look.trait === trait)) return;
      const caught = fakes.filter((item) => THINGS[item]!.traits[trait] !== THINGS[label]!.traits[trait]).length / Math.max(1, fakes.length);
      const score = mind.reads ? caught * estimate(mind, state, player, side) + nextRandom(mind) : nextRandom(mind);
      if (score > best.score) best = { score, which: side * TRAITS.length + trait };
    });
  });
  return deed('check', best.which);
}

export function botInput(mind: BotMind, state: AuctionState, player: number): Input {
  const { skill } = mind;
  const me = state.players[player]!;
  if (skill.trick === 'idle' || state.phase === 'over' || state.phase === 'open') return IDLE_INPUT;
  if (mind.phaseAt !== state.phaseAt) {
    mind.phaseAt = state.phaseAt;
    mind.actAt = state.tick + 150 + nextRandom(mind) * 260;
    mind.reads = nextRandom(mind) < skill.read;
    mind.limits = offersOf(state, player).map((_, side) => (skill.trick === 'greedy' ? 1e6 : estimate(mind, state, player, side) * (skill.shade + slip(mind) * skill.blur)));
    mind.raiseAt = mind.limits.map(() => state.tick + 40 + nextRandom(mind) * 200);
    if (state.phase === 'pack') mind.steps = packing(mind, state, player);
  }
  if (state.phase === 'pack') {
    if (state.tick < mind.actAt || !mind.steps.length) return IDLE_INPUT;
    mind.actAt = state.tick + 30 + nextRandom(mind) * 60;
    return mind.steps.shift()!;
  }
  if (state.phase === 'look') {
    if (!me.left || skill.trick === 'blind' || state.tick < mind.actAt) return IDLE_INPUT;
    mind.actAt = state.tick + 60 + nextRandom(mind) * 120;
    return checking(mind, state, player);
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
  if (skill.trick === 'seller') return IDLE_INPUT;
  // Najpierw ta skrzynia, na której zostaje większy zysk.
  const offers = offersOf(state, player).map((seller, side) => {
    const deal = dealNow(state, seller);
    const limit = mind.limits[side]!;
    return { side, deal, limit, gain: limit - askOf(deal) };
  }).sort((a, b) => b.gain - a.gain);
  for (const { side, deal, gain, limit } of offers) {
    if (deal.leader === player || deal.done) {
      mind.raiseAt[side] = state.tick + 25 + nextRandom(mind) * 130;
      continue;
    }
    if (gain < 0) continue;
    const late = deal.endsAt - state.tick < 45;
    // Butem opłaca się rzucić, gdy rywal prowadzi, a cena jest jeszcze dużo niższa od tego, ile warta jest skrzynia.
    if (me.boots && skill.trick !== 'peaceful' && deal.leader >= 0 && deal.price > THINGS[deal.label]!.value * 0.3 && deal.price < limit * 0.75 && nextRandom(mind) < skill.throws * 0.02) return deed('boot', side);
    if (canRaise(state, player, side) && (state.tick >= mind.raiseAt[side]! || late)) return deed('raise', side);
  }
  // Kto nie ma już za co licytować, rzuca czasem ze złości.
  if (me.boots && skill.trick !== 'peaceful' && spareOf(state, player) < 50 && nextRandom(mind) < skill.throws * 0.0015) return deed('boot', Math.floor(nextRandom(mind) * offers.length));
  return IDLE_INPUT;
}
