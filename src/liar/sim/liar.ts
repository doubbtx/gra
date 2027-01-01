import { COOK, deckOf, RULES } from '../data/rules.ts';
import type { Input, Lay, LiarState, Player } from './types.ts';

export const IDLE_INPUT: Input = { touch: 0, over: 0, lay: false, call: false, kick: false, whom: 0 };

/** Liczba od 0 do 1 z ziarna w stanie. */
function random(state: LiarState): number {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return state.rng / 4294967296;
}
const pick = (state: LiarState, count: number): number => Math.floor(random(state) * count);

export const fits = (state: { rank: number }, card: number): boolean => card === COOK || card === state.rank;
export const isLie = (state: { rank: number }, lay: Lay): boolean => lay.cards.some((card) => !fits(state, card));
export const lastLay = (state: LiarState): Lay | null => state.pile.at(-1) ?? null;
/** Kto gra w tym rozdaniu, a nie leży pod stołem i nie siedzi w latrynie. */
export const isHere = (p: Player): boolean => !p.out && !p.away;
export const cardsOf = (p: Player): number => p.hand.filter((card) => card >= 0).length;
export const bitsOf = (mask: number): number[] => [0, 1, 2, 3, 4].filter((slot) => mask & (1 << slot));
/** Kto może teraz krzyknąć „Sprawdzam!”: tylko ten, na kogo przyszła kolej, i tylko o tym, kto kładł tuż przed nim. Gdy nikt nie ma już kart, sąsiad ostatniego. Albo -1. */
export function judgeOf(state: LiarState): number {
  const last = lastLay(state);
  if (state.phase !== 'turn' || !last) return -1;
  const id = state.turn >= 0 ? state.turn : after(state, last.player, isHere);
  return id === last.player ? -1 : id;
}
export const canCall = (state: LiarState, id: number): boolean => judgeOf(state) === id;
/** Kto może zgłosić „Ściema!”: reszta stołu, także ci pod nim. Decyduje i tak tylko ten, kto ma kolej. */
export const canDoubt = (state: LiarState, id: number): boolean => judgeOf(state) >= 0 && judgeOf(state) !== id && lastLay(state)!.player !== id && !state.players[id]!.away;
export const canLay = (state: LiarState, id: number): boolean =>
  state.phase === 'turn' && state.turn === id && state.tick >= state.players[id]!.numb && state.tick - (lastLay(state)?.tick ?? -999) >= RULES.flyTicks;
/** Kogo można teraz kopnąć: kto coś ma w ręku albo właśnie położył. */
export const canKick = (state: LiarState, id: number, whom: number): boolean => {
  const target = state.players[whom];
  return state.phase === 'turn' && state.players[id]!.kicks > 0 && !state.players[id]!.away && !!target && whom !== id && isHere(target) && (cardsOf(target) > 0 || lastLay(state)?.player === whom);
};
/** Ile kart leży na stole i ile w talii pasuje. Gdy leży więcej, ktoś na pewno skłamał. */
export const claimed = (state: LiarState): number => state.pile.reduce((sum, lay) => sum + lay.cards.length, 0);

export function createLiar(players: number, seed: number): LiarState {
  const state: LiarState = {
    tick: 0, phase: 'deal', phaseAt: 0, phaseEndsAt: 0, endsAt: RULES.playTicks, events: [], rng: seed >>> 0, deal: 0, rank: 0, deck: 0, good: 0, turn: 0, pile: [], past: null, check: null,
    players: Array.from({ length: players }, (): Player => ({
      hand: [], touch: 0, over: 0, bare: [], numb: 0, kicks: RULES.kick.each, pulls: 0, bullet: 0, out: false, points: 0, caught: 0, hits: 0, wrong: 0, lies: 0, kicked: 0, ace: false, sick: 0, away: false, napped: -999, doubt: false, nose: 0,
    })),
  };
  for (let i = 0; i < 5; i++) random(state);
  for (const p of state.players) p.bullet = 1 + pick(state, RULES.chambers);
  state.turn = pick(state, players);
  state.rank = pick(state, 3);
  // Karty rozdaje dopiero pierwszy tick, bo as z rękawa i grochówka przychodzą zaraz po utworzeniu.
  return state;
}

/** Następna osoba przy stole, która pasuje. Zaczyna od sąsiada, a kończy na niej samej. */
function after(state: LiarState, id: number, good: (p: Player) => boolean): number {
  for (let i = 1; i <= state.players.length; i++) {
    const next = (id + i) % state.players.length;
    if (good(state.players[next]!)) return next;
  }
  return -1;
}

function deal(state: LiarState): void {
  state.deal++;
  for (const p of state.players) p.away = !p.out && state.deal <= p.sick;
  // Gdy przy stole nie ma z kim grać, latryna musi poczekać.
  if (state.players.filter(isHere).length < 2) for (const p of state.players) p.away = false;
  const alive = state.players.filter(isHere);
  if (!isHere(state.players[state.turn]!)) state.turn = after(state, state.turn, isHere);
  const { cooks, each } = deckOf(alive.length);
  const deck = [...Array<number>(cooks).fill(COOK), ...[0, 1, 2].flatMap((rank) => Array<number>(each).fill(rank))];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = pick(state, i + 1);
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  if (state.deal > 1) state.rank = (state.rank + 1 + pick(state, 2)) % 3;
  state.deck = deck.length;
  state.good = cooks + each;
  state.pile = [];
  state.check = null;
  for (const p of state.players) {
    Object.assign(p, { hand: !isHere(p) ? [] : deck.splice(0, RULES.hand), touch: 0, over: 0, bare: [], numb: 0, doubt: false });
    p.kicks = RULES.kick.each + (p.ace && !p.out ? 1 : 0);
  }
  for (const p of alive) {
    if (!p.ace || p.hand.includes(COOK)) continue;
    // As z rękawa: kucharz przychodzi od kogoś innego, więc talia dalej się zgadza.
    const giver = alive.find((q) => !q.ace && q.hand.includes(COOK));
    if (!giver) continue;
    const slot = pick(state, RULES.hand);
    giver.hand[giver.hand.indexOf(COOK)] = p.hand[slot]!;
    p.hand[slot] = COOK;
  }
  enter(state, 'deal', state.past ? RULES.showTicks + RULES.dealTicks : RULES.dealTicks);
  state.events.push({ type: 'deal' });
}

function enter(state: LiarState, phase: LiarState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

/** Koniec rozdania: karty idą odkryte na środek, a kto przemycił fałszywe, dostaje za nie więcej. Złapany ruch nic nie daje. */
function settle(state: LiarState): void {
  const gains = state.players.map(() => 0);
  const { pile, rank, check } = state;
  const counted = check?.lie ? pile.slice(0, -1) : pile;
  for (const { player, cards } of counted) {
    const lies = cards.filter((card) => !fits(state, card)).length;
    gains[player]! += (cards.length - lies) * RULES.points.card + lies * RULES.points.lie;
    state.players[player]!.lies += lies;
  }
  gains.forEach((gain, id) => (state.players[id]!.points += gain));
  state.past = { rank, pile, gains };
}

function finish(state: LiarState): void {
  settle(state);
  for (const p of state.players) if (!p.out) p.points += RULES.points.alive;
  enter(state, 'over', 0);
  state.events.push({ type: 'over' });
}

/** Kto teraz kładzie. `from` to osoba, po której przychodzi kolej. */
function pass(state: LiarState, from: number): void {
  state.turn = after(state, from, (p) => isHere(p) && cardsOf(p) > 0);
  enter(state, 'turn', state.turn < 0 ? RULES.lastTicks : state.pile.length ? RULES.turnTicks : RULES.firstTicks);
}

function lay(state: LiarState, id: number, mask: number): void {
  const p = state.players[id]!;
  const slots = bitsOf(mask).slice(0, RULES.most);
  const cards = slots.map((slot) => p.hand[slot]!);
  // Karta, którą wszyscy już widzieli, zostaje odkryta także na stole. Najpierw ta, która zdradza kłamstwo.
  const seen = slots.filter((slot) => p.bare.some((b) => b.slot === slot)).map((slot) => p.hand[slot]!);
  const known = seen.find((card) => !fits(state, card)) ?? seen[0];
  // Kolejność na stole nic nie zdradza.
  for (let i = cards.length - 1; i > 0; i--) {
    const j = pick(state, i + 1);
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  for (const slot of slots) p.hand[slot] = -1;
  p.touch = 0;
  p.bare = p.bare.filter(({ slot }) => p.hand[slot]! >= 0);
  state.pile.push({ player: id, cards, tick: state.tick, took: state.tick - state.phaseAt, bare: known === undefined ? -1 : cards.indexOf(known) });
  state.events.push({ type: 'lay', player: id, count: cards.length });
  for (const q of state.players) q.doubt = false;
  pass(state, id);
}

function kick(state: LiarState, id: number, whom: number): void {
  const p = state.players[id]!;
  const target = state.players[whom]!;
  const last = lastLay(state);
  p.kicks--;
  p.kicked++;
  if (p.out) p.points += RULES.points.shin;
  // Świeżo położone karty podskakują razem ze stołem, więc przewraca się jedna z nich. Inaczej wypada karta z ręki, najpierw taka, której dotyka.
  const table = last?.player === whom && last.bare < 0;
  if (table) last.bare = pick(state, last.cards.length);
  else {
    const held = target.hand.flatMap((card, slot) => (card >= 0 ? [slot] : []));
    const touched = held.filter((slot) => target.touch & (1 << slot));
    const from = touched.length ? touched : held;
    if (from.length) {
      const slot = from[pick(state, from.length)]!;
      target.bare = [...target.bare.filter((b) => b.slot !== slot), { slot, until: state.tick + RULES.kick.shows }];
    }
    target.touch = 0;
    target.numb = state.tick + RULES.kick.numb;
    if (state.turn === whom) state.phaseEndsAt += RULES.kick.numb;
  }
  state.events.push({ type: 'kick', player: id, on: whom, hand: !table });
}

function call(state: LiarState, by: number): void {
  const last = lastLay(state)!;
  const lie = isLie(state, last);
  state.check = { by, on: last.player, lie, loser: lie ? last.player : by, dead: false };
  enter(state, 'check', RULES.check.ends);
  state.events.push({ type: 'call', player: by, on: last.player });
}

/** Odkrywanie kart, wyrok i rewolwer. */
function judge(state: LiarState): void {
  const check = state.check!;
  const last = lastLay(state)!;
  const at = state.tick - state.phaseAt;
  const { flip, each, verdict, gun, dark, shot } = RULES.check;
  if (at >= flip && (at - flip) % each === 0 && (at - flip) / each < last.cards.length) state.events.push({ type: 'flip', card: (at - flip) / each });
  if (at === verdict) {
    const [by, on] = [state.players[check.by]!, state.players[check.on]!];
    if (check.lie) {
      by.points += RULES.points.caught;
      by.hits++;
      on.caught++;
    } else {
      on.points += RULES.points.innocent;
      by.wrong++;
    }
    for (const p of state.players) {
      if (!p.doubt) continue;
      p.points += check.lie ? RULES.points.nose : RULES.points.fuss;
      if (check.lie) p.nose++;
    }
    state.events.push({ type: 'verdict', lie: check.lie, on: check.on, by: check.by });
  }
  if (at === gun) state.events.push({ type: 'gun', player: check.loser });
  if (at === dark) state.events.push({ type: 'dark', player: check.loser });
  if (at === shot) {
    const loser = state.players[check.loser]!;
    loser.pulls++;
    check.dead = loser.out = loser.pulls === loser.bullet;
    state.events.push({ type: check.dead ? 'shot' : 'click', player: check.loser });
  }
  if (state.tick < state.phaseEndsAt) return;
  if (state.players.filter((p) => !p.out).length < 2 || state.tick >= state.endsAt) return finish(state);
  next(state);
}

/** Nowe rozdanie zaczyna osoba po tej, która kładła ostatnia, żeby wszyscy mieli tyle samo ruchów. */
function next(state: LiarState): void {
  const from = lastLay(state)?.player ?? state.turn;
  settle(state);
  state.turn = after(state, from, (p) => !p.out);
  deal(state);
}

export function step(state: LiarState, inputs: readonly Input[]): void {
  if (state.phase === 'over') return;
  state.events = [];
  state.tick++;
  if (state.tick === 1) {
    deal(state);
    state.events.push({ type: 'start' });
    return;
  }
  for (const [id, p] of state.players.entries()) {
    p.bare = p.bare.filter((b) => b.until > state.tick);
    if (!isHere(p) || state.phase === 'check' || state.tick < p.numb) continue;
    const { touch, over } = inputs[id] ?? IDLE_INPUT;
    const mask = bitsOf(touch).filter((slot) => p.hand[slot]! >= 0).slice(0, RULES.most).reduce((sum, slot) => sum | (1 << slot), 0);
    if (mask !== p.touch) state.events.push({ type: 'touch', player: id });
    p.touch = mask;
    p.over = over > 0 && p.hand[over - 1]! >= 0 ? over : 0;
  }
  if (state.phase === 'check') return judge(state);
  if (state.phase === 'deal') {
    if (state.tick >= state.phaseEndsAt) enter(state, 'turn', RULES.firstTicks);
    return;
  }
  if (state.tick === state.endsAt - 900) state.events.push({ type: 'last' });
  for (const [id, input] of inputs.entries()) if (input.kick && canKick(state, id, input.whom)) kick(state, id, input.whom);
  const by = judgeOf(state);
  if (by >= 0 && inputs[by]?.call) return call(state, by);
  for (const [id, input] of inputs.entries()) {
    if (!input.call || !canDoubt(state, id)) continue;
    state.players[id]!.doubt = !state.players[id]!.doubt;
    state.events.push({ type: 'doubt', player: id, on: state.players[id]!.doubt });
  }
  if (state.tick >= state.endsAt) return finish(state);
  const { turn } = state;
  if (turn < 0) {
    if (state.tick >= state.phaseEndsAt) next(state);
    return;
  }
  const p = state.players[turn]!;
  if (inputs[turn]?.lay && p.touch && canLay(state, turn)) return lay(state, turn, p.touch);
  if (state.tick < state.phaseEndsAt) return;
  // Kto się zagapił, ten traci kolejkę i punkty, ale kart nikt za niego nie kładzie.
  p.points += RULES.points.nap;
  p.napped = state.tick;
  state.events.push({ type: 'nap', player: turn });
  pass(state, turn);
}

export function placesOf(state: LiarState): number[] {
  // Przy równych punktach wyżej jest żywy, a potem ten, kto więcej razy trafnie sprawdził.
  const worth = state.players.map((p) => p.points * 100 + (p.out ? 0 : 50) + Math.min(49, p.hits));
  return worth.map((w) => 1 + worth.filter((other) => other > w).length);
}
