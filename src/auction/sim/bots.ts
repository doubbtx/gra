import { nextRandom } from '../../sim/rng.ts';
import { RULES, VALUES } from '../data/rules.ts';
import { THINGS } from '../data/things.ts';
import { IDLE_INPUT, inGrace, isDucking, kindOf, lotNow, mayBe, traitOf, worth } from './auction.ts';
import type { AuctionState, Input } from './types.ts';

export type BotSkill = {
  /** Jak często korzysta z własnej wskazówki. */
  clue: number;
  /** O ile myli się przy liczeniu, co ile jest warte. */
  blur: number;
  /** Do jakiej części szacowanej wartości licytuje. */
  shade: number;
  /** Czy zgaduje z tego, kto trzyma i kto puścił. */
  read: number;
  /** Jak często uchyla się przed butem i jak chętnie sam rzuca. */
  dodge: number;
  throws: number;
  /** Na ile na początku wierzy szeptom. */
  trust: number;
  /** Jak chętnie podbija cudze, gdy i tak ktoś za niego zapłaci. */
  push: number;
  /** Do sprawdzania zasad: gracz, który umie tylko jedno. */
  trick?: 'idle' | 'greedy' | 'blind' | 'deaf' | 'peaceful' | 'pusher';
};

export type BotMind = {
  skill: BotSkill;
  rng: number;
  crate: number;
  blur: number;
  uses: boolean;
  /** Jak często mówi prawdę. Każdy bot ma swój charakter na całą partię, więc da się go poznać. */
  honest: number;
  trust: number[];
  whisperAt: number;
  limit: number;
  thinkAt: number;
  shoe: number;
  duckAt: number;
  learned: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => {
  const mind: BotMind = { skill, rng: seed | 0, crate: -1, blur: 0, uses: true, honest: 0, trust: [], whisperAt: 0, limit: 0, thinkAt: 0, shoe: 0, duckAt: -1, learned: -1 };
  mind.honest = 0.1 + nextRandom(mind) * 0.85;
  return mind;
};

const slip = (mind: BotMind): number => nextRandom(mind) + nextRandom(mind) - 1;

/** Ile dla gracza, który zna tylko cechę `kind`, warta jest skrzynia, w której leży `item`. */
function guessFrom(items: readonly number[], item: number, kind: number): number {
  const same = items.filter((other) => kind < 0 || THINGS[other]!.traits[kind] === THINGS[item]!.traits[kind]);
  return same.reduce((sum, other) => sum + THINGS[other]!.value, 0) / same.length;
}

/** Ile według bota warta jest ta skrzynia. */
function estimate(mind: BotMind, state: AuctionState, player: number): number {
  const { items } = lotNow(state);
  const { skill } = mind;
  const weights: number[] = items.map((item) => (skill.trick !== 'blind' && mind.uses && !mayBe(state, player, item) ? 0 : 1));
  state.players.forEach((other, id) => {
    if (id === player) return;
    const kind = kindOf(state, id);
    if (other.whisper?.to === player && kind >= 0 && skill.trick !== 'deaf') {
      const trust = mind.trust[id] ?? skill.trust;
      items.forEach((item, i) => (weights[i]! *= THINGS[item]!.traits[kind] === other.whisper!.claim ? trust : (1 - trust) / (VALUES[kind]! - 1)));
    }
    if (!skill.read || state.phase !== 'bid' || inGrace(state)) return;
    const { price } = state;
    items.forEach((item, i) => {
      const cap = guessFrom(items, item, kind) * 0.8;
      let like = 1;
      if (other.up) {
        const over = (cap - price) / 70;
        like = 0.5 + (0.5 * over) / (1 + Math.abs(over));
      } else {
        // Kto wcale nie podniósł tabliczki albo szybko ją opuścił, ten wie coś złego.
        const off = (cap - Math.max(RULES.startPrice, other.leftAt)) / 90;
        like = 1 / (1 + (cap < 40 && other.leftAt < 40 ? 0 : off * off));
      }
      weights[i]! *= Math.max(0.12, like);
    });
  });
  const total = weights.reduce((a, b) => a + b, 0);
  return total > 0 ? items.reduce((sum, item, i) => sum + worth(state.crate, item) * weights[i]!, 0) / total : 0;
}

export function botInput(mind: BotMind, state: AuctionState, player: number): Input {
  const { skill } = mind;
  const me = state.players[player]!;
  if (skill.trick === 'idle' || state.phase === 'over') return IDLE_INPUT;
  if (mind.crate !== state.crate) {
    mind.crate = state.crate;
    mind.blur = slip(mind) * skill.blur;
    mind.uses = nextRandom(mind) < skill.clue;
    mind.whisperAt = state.tick + 60 + nextRandom(mind) * 280;
    mind.thinkAt = 0;
  }
  if (state.phase === 'open') {
    if (mind.learned === state.crate || state.tick <= state.phaseAt + RULES.lidTicks) return IDLE_INPUT;
    mind.learned = state.crate;
    state.players.forEach((other, id) => {
      const kind = kindOf(state, id);
      if (other.whisper?.to !== player || kind < 0) return;
      const before = mind.trust[id] ?? skill.trust;
      mind.trust[id] = other.whisper.claim === traitOf(state, kind) ? before + (0.92 - before) * 0.4 : before * 0.45;
    });
    return IDLE_INPUT;
  }
  if (state.phase === 'show') {
    const kind = kindOf(state, player);
    if (me.whisper || kind < 0 || state.tick < mind.whisperAt) return IDLE_INPUT;
    const truth = traitOf(state, kind);
    const lie = (truth + 1 + Math.floor(nextRandom(mind) * (VALUES[kind]! - 1))) % VALUES[kind]!;
    const to = (player + 1 + Math.floor(nextRandom(mind) * (state.players.length - 1))) % state.players.length;
    return { ...IDLE_INPUT, act: true, aim: to, claim: nextRandom(mind) < mind.honest ? truth : lie };
  }

  // Licytacja: co kilka ticków liczy od nowa, bo ktoś mógł w międzyczasie puścić.
  const others = state.players.flatMap((p, id) => (p.up && id !== player ? [id] : []));
  if (state.tick >= mind.thinkAt) {
    mind.thinkAt = state.tick + 10 + Math.floor(nextRandom(mind) * 8);
    const value = estimate(mind, state, player) * (1 + mind.blur);
    const pushing = others.length > 1 && !inGrace(state) ? skill.push * 0.4 : 0;
    mind.limit = value * (skill.shade + pushing);
    if (skill.trick === 'greedy') mind.limit = 1e6;
    if (skill.trick === 'pusher') mind.limit = others.length > 1 || inGrace(state) ? value * 1.6 + 60 : 0;
  }
  const hold = state.price < mind.limit;

  const shoe = state.shoes.find((s) => s.to === player);
  if (shoe && shoe.landsAt !== mind.shoe) {
    mind.shoe = shoe.landsAt;
    mind.duckAt = nextRandom(mind) < skill.dodge ? shoe.landsAt - 8 - Math.floor(nextRandom(mind) * 16) : -1;
  }
  const duck = mind.duckAt > 0 && state.tick >= mind.duckAt && !isDucking(state, me);
  if (duck) mind.duckAt = -1;

  if (skill.trick === 'peaceful' || !me.boots || inGrace(state) || !others.length || state.tick < me.throwAt) return { ...IDLE_INPUT, hold, duck };
  // Butem opłaca się rzucić, gdy został jeden rywal, a cena jest jeszcze niska. Kto odpadł, rzuca czasem ze złości.
  const good = me.up && others.length <= 3 && state.price < mind.limit * 0.75;
  const act = nextRandom(mind) < skill.throws * (good ? 0.03 : me.up ? 0 : 0.004);
  return { ...IDLE_INPUT, hold, duck, act, aim: others[Math.floor(nextRandom(mind) * others.length)]! };
}
