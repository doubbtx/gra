import { type BotSkill, HABITS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { canCall, canDoubt, canKick, canLay, cardsOf, claimed, fits, IDLE_INPUT, lastLay, seenBy } from './liar.ts';
import type { Input, Lay, LiarState, Seen } from './types.ts';

export type BotMind = {
  skill: BotSkill;
  rng: number;
  /** Charakter: jak chętnie sprawdza i jak chętnie kłamie, od 0 do 1. */
  hunch: number;
  cheek: number;
  /** Co zrobi z ostatnim ruchem i kiedy. */
  judged: number;
  callAt: number;
  kickAt: number;
  doubtAt: number;
  /** Plan własnego ruchu: co położy, kiedy i co po drodze łapie. */
  planned: number;
  mask: number;
  layAt: number;
  touches: { at: number; mask: number }[];
  over: number;
  overAt: number;
};

export function createBot(skill: BotSkill, seed: number): BotMind {
  const mind: BotMind = { skill, rng: seed >>> 0, hunch: 0, cheek: 0, judged: -1, callAt: -1, kickAt: -1, doubtAt: -1, planned: -1, mask: 0, layAt: 0, touches: [], over: 0, overAt: 0 };
  for (let i = 0; i < 4; i++) random(mind);
  mind.hunch = random(mind);
  mind.cheek = random(mind);
  return mind;
}

function random(mind: BotMind): number {
  mind.rng = (Math.imul(mind.rng, 1664525) + 1013904223) >>> 0;
  return mind.rng / 4294967296;
}

/** Szansa, że z `hand` kart pasuje dokładnie `k`, gdy każda pasuje z szansą `p`. */
function chance(hand: number, k: number, p: number): number {
  let result = 1;
  for (let i = 0; i < k; i++) result = (result * p * (hand - i)) / (i + 1);
  for (let i = k; i < hand; i++) result *= 1 - p;
  return result;
}


/** Jak bardzo ten ruch wygląda na kłamstwo, od 0 do 1. Bot liczy z własnych kart i z tego, co leży na wierzchu. */
export function doubt(state: Seen, id: number, lay: Lay, skill: BotSkill): number {
  if (lay.bare >= 0 && !fits(state, lay.cards[lay.bare]!)) return 1;
  const me = state.players[id]!;
  const mine = state.pile.filter((l) => l.player === id).flatMap((l) => l.cards).concat(me.hand.filter((card) => card >= 0));
  const others = state.pile.filter((l) => l !== lay && l.player !== id);
  const before = others.reduce((sum, l) => sum + l.cards.length, 0);
  const free = state.good - mine.filter((card) => fits(state, card)).length;
  const known = lay.bare >= 0 ? 1 : 0;
  const count = lay.cards.length - known;
  if (!count) return 0;
  if (skill.counts && lay.cards.length > free) return 1;
  const p = skill.counts ? Math.max(0.03, Math.min(0.95, (free - before * 0.6 - known) / Math.max(1, state.deck - mine.length - before - known))) : 0.4;
  const hand = cardsOf(state.players[lay.player]!) + lay.cards.length - known;
  let has = 0;
  for (let k = count; k <= hand; k++) has += chance(hand, k, p);
  const truth = has * HABITS.honest[count]!;
  let lie = (1 - has) * HABITS.lying[count]!;
  // Kto długo się wahał, ten pewnie kłamie, a kto już raz wpadł, ma do tego skłonność.
  if (skill.reads) lie *= HABITS.slow.find(([after]) => lay.took >= after)![1] * (1 + 0.15 * state.players[lay.player]!.caught);
  return lie / Math.max(1e-6, truth + lie);
}

/** Ile warte jest życie: premia za przeżycie i to, co jeszcze można zarobić. Przy mniejszym stole kolej przychodzi częściej, więc zarabia się szybciej. */
const worth = (state: Seen): number => RULES.points.alive + Math.max(0, state.endsAt - state.tick) / (state.seats.length * 125);
const risk = (state: Seen, id: number): number => 1 / Math.max(1, RULES.chambers - state.players[id]!.pulls);

/** Postanawia, czy sprawdzić świeżo położone karty. */
function weigh(mind: BotMind, state: Seen, id: number, lay: Lay): void {
  const { skill } = mind;
  mind.callAt = mind.kickAt = mind.doubtAt = -1;
  // Kto nie ma kolei, może co najwyżej kopnąć, żeby następna osoba zobaczyła kartę.
  if (!canCall(state, id)) {
    if (lay.player !== id && lay.cards.length > 1 && canKick(state, id, lay.player) && random(mind) < 0.12) mind.kickAt = state.tick + 30 + Math.floor(random(mind) * 50);
    if (!canDoubt(state, id) || skill.odd === 'trusting') return;
    const p = doubt(state, id, lay, skill) + (random(mind) * 2 - 1) * skill.noise;
    const sure = skill.odd === 'blind' ? random(mind) < 0.5 : skill.odd === 'paranoid' ? p > 0.2 : p * RULES.points.nose + (1 - p) * RULES.points.fuss > skill.edge;
    if (sure) mind.doubtAt = state.tick + 20 + Math.floor(random(mind) * 60);
    return;
  }
  if (skill.odd === 'trusting') return;
  const wait = 34 + Math.floor(random(mind) * 110);
  if (skill.odd === 'blind') {
    if (random(mind) < 0.2) mind.callAt = state.tick + wait;
    return;
  }
  const p = Math.max(0, Math.min(1, doubt(state, id, lay, skill) + (random(mind) * 2 - 1) * skill.noise));
  const gain = p * RULES.points.caught;
  const loss = (1 - p) * (risk(state, id) * worth(state) * skill.fear * (0.7 + mind.hunch * 0.9) + RULES.points.innocent * 0.4);
  if (skill.odd === 'paranoid' ? p > 0.2 : gain > loss + skill.edge) mind.callAt = state.tick + wait;
  else if (p > 0.4 && lay.cards.length > 1 && canKick(state, id, lay.player) && random(mind) < 0.35) mind.kickAt = state.tick + 30 + Math.floor(random(mind) * 40);
}

/** Układa własny ruch: ile prawdziwych, ile fałszywych i jak długo się przy tym waha. */
function plan(mind: BotMind, state: Seen, id: number): void {
  const { skill } = mind;
  const p = state.players[id]!;
  const held = p.hand.flatMap((card, slot) => (card >= 0 ? [slot] : []));
  const good = held.filter((slot) => fits(state, p.hand[slot]!));
  // Karty, którą wszyscy widzą, nie da się wmówić.
  const bad = held.filter((slot) => !fits(state, p.hand[slot]!) && !p.bare.some((b) => b.slot === slot));
  // Im bliżej do liczby pasujących kart w talii, tym chętniej ktoś sprawdzi.
  const full = (claimed(state) + 1) / state.good;
  const death = risk(state, id) * worth(state) * skill.fear;
  let best = -Infinity;
  let [t, f] = [good.length ? 1 : 0, good.length || !bad.length ? 0 : 1];
  for (let a = 0; a <= Math.min(RULES.most, good.length); a++)
    for (let b = 0; a + b <= RULES.most && b <= bad.length; b++) {
      if (!a && !b) continue;
      if (skill.odd === 'honest' && b && good.length) continue;
      if (skill.odd === 'liar' && !b && bad.length) continue;
      if (skill.odd === 'one' && a + b > 1) continue;
      const caught = Math.min(0.95, (b ? HABITS.caught : HABITS.accused)[a + b]! * (0.6 + 0.8 * full));
      const value = b ? (1 - caught) * (a * RULES.points.card + b * RULES.points.lie) - caught * death + (mind.cheek - 0.5) * 0.5 : a + caught * RULES.points.innocent;
      const guess = value + (random(mind) - 0.5) * skill.noise * 5;
      if (guess > best) [best, t, f] = [guess, a, b];
    }
  const shuffle = (slots: number[]) => slots.map((slot) => ({ slot, by: random(mind) })).sort((x, y) => x.by - y.by).map(({ slot }) => slot);
  const chosen = good.length || bad.length ? [...shuffle(good).slice(0, t), ...shuffle(bad).slice(0, f)] : [held[0]!];
  mind.mask = chosen.reduce((sum, slot) => sum | (1 << slot), 0);
  // Kto kłamie, ten się waha: łapie kartę, odkłada i dopiero potem kładzie.
  const nervous = f > 0 && random(mind) < skill.tell;
  let at = state.tick + 40 + Math.floor(random(mind) * 40);
  mind.touches = [];
  if (nervous || random(mind) < 0.15) {
    const wrong = held[Math.floor(random(mind) * held.length)]!;
    mind.touches.push({ at, mask: 1 << wrong });
    at += 34 + Math.floor(random(mind) * 24);
    mind.touches.push({ at, mask: 0 });
    at += 18;
  }
  let mask = 0;
  for (const slot of shuffle(chosen)) {
    mask |= 1 << slot;
    mind.touches.push({ at, mask });
    at += 14 + Math.floor(random(mind) * 12);
  }
  mind.layAt = Math.min(state.phaseEndsAt - 30, at + 12 + Math.floor(random(mind) * (nervous ? 60 : 24)));
}

export function botInput(mind: BotMind, whole: LiarState, id: number): Input {
  const { skill } = mind;
  const state = seenBy(whole, id);
  const p = state.players[id]!;
  if (skill.odd === 'idle') return IDLE_INPUT;
  if (state.phase === 'deal') mind.judged = mind.planned = -1;
  if (state.phase !== 'turn') return IDLE_INPUT;
  const last = lastLay(state);
  if (last && mind.judged !== state.phaseAt) {
    mind.judged = state.phaseAt;
    weigh(mind, state, id, last);
    if (p.out) mind.kickAt = canKick(state, id, last.player) && random(mind) < 0.4 ? state.tick + 40 + Math.floor(random(mind) * 60) : -1;
  }
  // Komuś przewróciła się fałszywa karta. Teraz liczy się refleks.
  if (last && last.bare >= 0 && !fits(state, last.cards[last.bare]!) && skill.odd !== 'trusting' && canCall(state, id) && (mind.callAt < 0 || mind.callAt > state.tick + 45)) mind.callAt = state.tick + 18 + Math.floor(random(mind) * 40);
  const input = { ...IDLE_INPUT };
  if (last && mind.kickAt >= 0 && state.tick >= mind.kickAt) {
    mind.kickAt = -1;
    if (canKick(state, id, last.player)) Object.assign(input, { kick: true, whom: last.player });
  }
  if (mind.doubtAt >= 0 && state.tick >= mind.doubtAt) {
    mind.doubtAt = -1;
    input.call = canDoubt(state, id) && !p.doubt;
  }
  if (p.out || p.away) return input;
  if (mind.callAt >= 0 && state.tick >= mind.callAt) {
    mind.callAt = -1;
    input.call = canCall(state, id);
  }
  if (state.turn !== id) {
    // Między ruchami gładzi karty, żeby samo wahanie niczego nie zdradzało.
    if (state.tick >= mind.overAt) {
      mind.overAt = state.tick + 50 + Math.floor(random(mind) * 160);
      mind.over = random(mind) < 0.5 ? 0 : 1 + Math.floor(random(mind) * RULES.hand);
    }
    return { ...input, over: mind.over };
  }
  if (mind.planned !== state.phaseAt) {
    mind.planned = state.phaseAt;
    plan(mind, state, id);
  }
  // Po kopniaku zaczyna wybierać od nowa.
  if (state.tick < p.numb) mind.layAt = Math.max(mind.layAt, p.numb + 40);
  const mask = mind.touches.filter((t) => state.tick >= t.at).at(-1)?.mask ?? 0;
  return { ...input, touch: mask, lay: mind.callAt < 0 && state.tick >= mind.layAt && mask === mind.mask && canLay(state, id) };
}
