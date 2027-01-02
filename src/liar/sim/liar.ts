import { COOK, deckOf, RULES, tablesFor } from '../data/rules.ts';
import type { GameEvent, Input, Lay, LiarState, Player, Seen, Table } from './types.ts';

export const IDLE_INPUT: Input = { touch: 0, over: 0, lay: false, call: false, kick: false, whom: 0 };

/** Liczba od 0 do 1 z ziarna w stanie. */
function random(state: LiarState): number {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return state.rng / 4294967296;
}
const pick = (state: LiarState, count: number): number => Math.floor(random(state) * count);

export const fits = (state: { rank: number }, card: number): boolean => card === COOK || card === state.rank;
export const isLie = (state: { rank: number }, lay: Lay): boolean => lay.cards.some((card) => !fits(state, card));
export const lastLay = (state: { pile: Lay[] }): Lay | null => state.pile.at(-1) ?? null;
/** Kto gra w tym rozdaniu, a nie leży pod stołem i nie siedzi w latrynie. */
export const isHere = (p: Player): boolean => !p.out && !p.away;
export const cardsOf = (p: Player): number => p.hand.filter((card) => card >= 0).length;
export const bitsOf = (mask: number): number[] => [0, 1, 2, 3, 4].filter((slot) => mask & (1 << slot));
/** Przy którym stole siedzi ta osoba. */
export const tableOf = (state: LiarState, id: number): Table => state.tables.find((t) => t.seats.includes(id)) ?? state.tables[0]!;
const view = (state: LiarState, table: Table): Seen => {
  const { tick, endsAt, bellAt, closing, players } = state;
  return { ...table, tick, endsAt, bellAt, closing, players, phase: state.phase === 'over' ? 'over' : table.phase };
};
/** Partia widziana oczami jednej osoby: jej stół i nic więcej. */
export const seenBy = (state: LiarState, id: number): Seen => view(state, tableOf(state, id));
/** Czy na stole leżą odkryte karty z poprzedniego rozdania. */
export const isShowing = (state: Seen): boolean => !!state.past && (state.phase === 'done' || (state.phase === 'deal' && state.tick - state.phaseAt < RULES.showTicks));
/** Kto może teraz krzyknąć „Sprawdzam!”: tylko ten, na kogo przyszła kolej, i tylko o tym, kto kładł tuż przed nim. Gdy nikt nie ma już kart albo zadzwonił dzwonek, sąsiad ostatniego. Albo -1. */
export function judgeOf(state: Seen): number {
  const last = lastLay(state);
  if (state.phase !== 'turn' || !last) return -1;
  const id = state.turn >= 0 ? state.turn : after(state, last.player, isHere);
  return id === last.player ? -1 : id;
}
export const canCall = (state: Seen, id: number): boolean => judgeOf(state) === id;
/** Kto może zgłosić „Ściema!”: reszta stołu, także ci pod nim. Decyduje i tak tylko ten, kto ma kolej. */
export const canDoubt = (state: Seen, id: number): boolean => judgeOf(state) >= 0 && judgeOf(state) !== id && lastLay(state)!.player !== id && !state.players[id]!.away;
export const canLay = (state: Seen, id: number): boolean =>
  state.phase === 'turn' && state.turn === id && state.tick >= state.players[id]!.numb && state.tick - (lastLay(state)?.tick ?? -999) >= RULES.flyTicks;
/** Kogo można teraz kopnąć: kto coś ma w ręku albo właśnie położył. */
export const canKick = (state: Seen, id: number, whom: number): boolean => {
  const target = state.players[whom];
  return state.phase === 'turn' && state.players[id]!.kicks > 0 && !state.players[id]!.away && !!target && whom !== id && state.seats.includes(whom) && isHere(target) && (cardsOf(target) > 0 || lastLay(state)?.player === whom);
};
/** Ile kart leży na stole i ile w talii pasuje. Gdy leży więcej, ktoś na pewno skłamał. */
export const claimed = (state: { pile: Lay[] }): number => state.pile.reduce((sum, lay) => sum + lay.cards.length, 0);

export function createLiar(players: number, seed: number): LiarState {
  const state: LiarState = {
    tick: 0, phase: 'play', phaseEndsAt: RULES.playTicks, endsAt: RULES.playTicks, events: [], rng: seed >>> 0, bellAt: 0, closing: false, tables: [], seated: [],
    players: Array.from({ length: players }, (): Player => ({
      hand: [], touch: 0, over: 0, bare: [], numb: 0, kicks: RULES.kick.each, pulls: 0, bullet: 0, out: false, points: 0, caught: 0, hits: 0, wrong: 0, lies: 0, kicked: 0, ace: false, sick: 0, away: false, napped: -999, doubt: false, nose: 0,
    })),
  };
  for (let i = 0; i < 5; i++) random(state);
  for (const p of state.players) p.bullet = 1 + pick(state, RULES.chambers);
  // Karty rozdaje dopiero pierwszy tick, bo as z rękawa i grochówka przychodzą zaraz po utworzeniu.
  seat(state);
  return state;
}

/** Sadza wszystkich od nowa. Od siedmiu żywych osób stołów jest kilka i dobiera się je tak, żeby każdy trafiał na kogoś innego niż przedtem. */
function seat(state: LiarState): void {
  const ids = state.players.map((_, id) => id);
  const living = ids.filter((id) => !state.players[id]!.out);
  const count = tablesFor(living.length);
  /** Im mniej, tym lepiej. Najbardziej liczy się to, czy ktoś w ogóle już z kimś siedział. */
  const again = (a: number, b: number): number => {
    const met = state.seated.filter((where) => where[a] === where[b]).length;
    return met ? 8 + met : 0;
  };
  let where = ids.map(() => 0);
  let least = Infinity;
  for (let n = 0; count > 1 && n < RULES.tries; n++) {
    const order = [...living];
    shuffle(state, order);
    // Kto leży pod stołem, też się przesiada: kopie i zgłasza ściemę komu innemu.
    const tried = ids.map(() => 0);
    [...order, ...ids.filter((id) => !living.includes(id))].forEach((id, i) => (tried[id] = i % count));
    let cost = 0;
    for (const a of living) for (const b of living) if (a < b && tried[a] === tried[b]) cost += again(a, b);
    if (cost < least) [least, where] = [cost, tried];
  }
  state.seated.push(where);
  state.tables = Array.from({ length: count }, (_, table): Table => {
    const seats = ids.filter((id) => where[id] === table);
    return { seats, phase: 'deal', phaseAt: state.tick, phaseEndsAt: state.tick, deal: 0, rank: pick(state, 3), deck: 0, good: 0, turn: seats[pick(state, seats.length)]!, pile: [], past: null, check: null };
  });
  state.closing = false;
  // Dzwoni zawsze o równych porach, a krótkiej końcówki się nie dzieli.
  const next = (Math.floor((state.tick + RULES.shiftTicks / 2) / RULES.shiftTicks) + 1) * RULES.shiftTicks;
  state.bellAt = count > 1 ? Math.min(state.endsAt, next) : state.endsAt;
}

function shuffle<T>(state: LiarState, list: T[]): void {
  for (let i = list.length - 1; i > 0; i--) {
    const j = pick(state, i + 1);
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
}

type Happening = GameEvent extends infer E ? (E extends { table: number } ? Omit<E, 'table'> : never) : never;
const tell = (state: LiarState, table: Table | null, event: Happening): void => void state.events.push({ ...event, table: table ? state.tables.indexOf(table) : -1 } as GameEvent);
const sitting = (state: LiarState, table: Table): Player[] => table.seats.map((id) => state.players[id]!);

/** Następna osoba przy stole, która pasuje. Zaczyna od sąsiada, a kończy na niej samej. */
function after({ seats, players }: Pick<Seen, 'seats' | 'players'>, id: number, good: (p: Player) => boolean): number {
  const from = seats.indexOf(id);
  for (let i = 1; i <= seats.length; i++) {
    const next = seats[(from + i) % seats.length]!;
    if (good(players[next]!)) return next;
  }
  return -1;
}

function deal(state: LiarState, table: Table): void {
  const all = sitting(state, table);
  table.deal++;
  for (const p of all) {
    p.away = !p.out && p.sick > 0;
    p.sick = Math.max(0, p.sick - 1);
  }
  // Gdy przy stole nie ma z kim grać, latryna musi poczekać.
  if (all.filter(isHere).length < 2) for (const p of all) p.away = false;
  const alive = all.filter(isHere);
  if (!isHere(state.players[table.turn]!)) table.turn = after({ seats: table.seats, players: state.players }, table.turn, isHere);
  const { cooks, each } = deckOf(alive.length);
  const deck = [...Array<number>(cooks).fill(COOK), ...[0, 1, 2].flatMap((rank) => Array<number>(each).fill(rank))];
  shuffle(state, deck);
  if (table.deal > 1) table.rank = (table.rank + 1 + pick(state, 2)) % 3;
  table.deck = deck.length;
  table.good = cooks + each;
  table.pile = [];
  table.check = null;
  for (const p of all) {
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
  enter(state, table, 'deal', table.past ? RULES.showTicks + RULES.dealTicks : RULES.dealTicks);
  tell(state, table, { type: 'deal' });
}

function enter(state: LiarState, table: Table, phase: Table['phase'], ticks: number): void {
  table.phase = phase;
  table.phaseAt = state.tick;
  table.phaseEndsAt = state.tick + ticks;
}

/** Koniec rozdania: karty idą odkryte na środek, a kto przemycił fałszywe, dostaje za nie więcej. Złapany ruch nic nie daje. */
function settle(state: LiarState, table: Table): void {
  const gains = state.players.map(() => 0);
  const { pile, rank, check } = table;
  const counted = check?.lie ? pile.slice(0, -1) : pile;
  for (const { player, cards } of counted) {
    const lies = cards.filter((card) => !fits(table, card)).length;
    gains[player]! += (cards.length - lies) * RULES.points.card + lies * RULES.points.lie;
    state.players[player]!.lies += lies;
  }
  gains.forEach((gain, id) => (state.players[id]!.points += gain));
  table.past = { rank, pile, gains };
  tell(state, table, { type: 'settle' });
}

/** Kto teraz kładzie. `from` to osoba, po której przychodzi kolej. */
function pass(state: LiarState, table: Table, from: number): void {
  table.turn = after({ seats: table.seats, players: state.players }, from, (p) => isHere(p) && cardsOf(p) > 0);
  enter(state, table, 'turn', table.turn < 0 ? RULES.lastTicks : table.pile.length ? RULES.turnTicks : RULES.firstTicks);
}

function lay(state: LiarState, table: Table, id: number, mask: number): void {
  const p = state.players[id]!;
  const slots = bitsOf(mask).slice(0, RULES.most);
  const cards = slots.map((slot) => p.hand[slot]!);
  // Karta, którą wszyscy już widzieli, zostaje odkryta także na stole. Najpierw ta, która zdradza kłamstwo.
  const seen = slots.filter((slot) => p.bare.some((b) => b.slot === slot)).map((slot) => p.hand[slot]!);
  const known = seen.find((card) => !fits(table, card)) ?? seen[0];
  // Kolejność na stole nic nie zdradza.
  shuffle(state, cards);
  for (const slot of slots) p.hand[slot] = -1;
  p.touch = 0;
  p.bare = p.bare.filter(({ slot }) => p.hand[slot]! >= 0);
  table.pile.push({ player: id, cards, tick: state.tick, took: state.tick - table.phaseAt, bare: known === undefined ? -1 : cards.indexOf(known) });
  tell(state, table, { type: 'lay', player: id, count: cards.length });
  for (const q of sitting(state, table)) q.doubt = false;
  pass(state, table, id);
}

function kick(state: LiarState, table: Table, id: number, whom: number): void {
  const p = state.players[id]!;
  const target = state.players[whom]!;
  const last = lastLay(table);
  p.kicks--;
  p.kicked++;
  if (p.out) p.points += RULES.points.shin;
  // Świeżo położone karty podskakują razem ze stołem, więc przewraca się jedna z nich. Inaczej wypada karta z ręki, najpierw taka, której dotyka.
  const falls = last?.player === whom && last.bare < 0;
  if (falls) last.bare = pick(state, last.cards.length);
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
    if (table.turn === whom) table.phaseEndsAt += RULES.kick.numb;
  }
  tell(state, table, { type: 'kick', player: id, on: whom, hand: !falls });
}

function call(state: LiarState, table: Table, by: number): void {
  const last = lastLay(table)!;
  const lie = isLie(table, last);
  table.check = { by, on: last.player, lie, loser: lie ? last.player : by, dead: false };
  enter(state, table, 'check', RULES.check.ends);
  tell(state, table, { type: 'call', player: by, on: last.player });
}

/** Odkrywanie kart, wyrok i rewolwer. */
function judge(state: LiarState, table: Table): void {
  const check = table.check!;
  const last = lastLay(table)!;
  const at = state.tick - table.phaseAt;
  const { flip, each, verdict, gun, dark, shot } = RULES.check;
  if (at >= flip && (at - flip) % each === 0 && (at - flip) / each < last.cards.length) tell(state, table, { type: 'flip', card: (at - flip) / each });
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
    for (const p of sitting(state, table)) {
      if (!p.doubt) continue;
      p.points += check.lie ? RULES.points.nose : RULES.points.fuss;
      if (check.lie) p.nose++;
    }
    tell(state, table, { type: 'verdict', lie: check.lie, on: check.on, by: check.by });
  }
  if (at === gun) tell(state, table, { type: 'gun', player: check.loser });
  if (at === dark) tell(state, table, { type: 'dark', player: check.loser });
  if (at === shot) {
    const loser = state.players[check.loser]!;
    loser.pulls++;
    check.dead = loser.out = loser.pulls === loser.bullet;
    tell(state, table, { type: check.dead ? 'shot' : 'click', player: check.loser });
  }
  if (state.tick >= table.phaseEndsAt) next(state, table);
}

/** Nowe rozdanie zaczyna osoba po tej, która kładła ostatnia, żeby wszyscy mieli tyle samo ruchów. Po dzwonku i bez rywali karty zostają na stole. */
function next(state: LiarState, table: Table): void {
  const from = lastLay(table)?.player ?? table.turn;
  settle(state, table);
  if (state.closing || sitting(state, table).filter((p) => !p.out).length < 2) return enter(state, table, 'done', 0);
  table.turn = after({ seats: table.seats, players: state.players }, from, (p) => !p.out);
  deal(state, table);
}

/** Jeden tick przy jednym stole. */
function play(state: LiarState, table: Table, inputs: readonly Input[]): void {
  const input = (id: number): Input => inputs[id] ?? IDLE_INPUT;
  for (const id of table.seats) {
    const p = state.players[id]!;
    p.bare = p.bare.filter((b) => b.until > state.tick);
    if (!isHere(p) || table.phase === 'check' || table.phase === 'done' || state.tick < p.numb) continue;
    const { touch, over } = input(id);
    const mask = bitsOf(touch).filter((slot) => p.hand[slot]! >= 0).slice(0, RULES.most).reduce((sum, slot) => sum | (1 << slot), 0);
    if (mask !== p.touch) tell(state, table, { type: 'touch', player: id });
    p.touch = mask;
    p.over = over > 0 && p.hand[over - 1]! >= 0 ? over : 0;
  }
  if (table.phase === 'done') return;
  if (table.phase === 'check') return judge(state, table);
  if (table.phase === 'deal') {
    if (state.tick >= table.phaseEndsAt) enter(state, table, 'turn', RULES.firstTicks);
    return;
  }
  for (const id of table.seats) if (input(id).kick && canKick(view(state, table), id, input(id).whom)) kick(state, table, id, input(id).whom);
  const now = view(state, table);
  const by = judgeOf(now);
  if (by >= 0 && input(by).call) return call(state, table, by);
  for (const id of table.seats) {
    if (!input(id).call || !canDoubt(now, id)) continue;
    state.players[id]!.doubt = !state.players[id]!.doubt;
    tell(state, table, { type: 'doubt', player: id, on: state.players[id]!.doubt });
  }
  const { turn } = table;
  if (turn < 0) {
    if (state.tick >= table.phaseEndsAt) next(state, table);
    return;
  }
  const p = state.players[turn]!;
  if (input(turn).lay && p.touch && canLay(now, turn)) return lay(state, table, turn, p.touch);
  if (state.tick < table.phaseEndsAt) return;
  // Kto się zagapił, ten traci kolejkę i punkty, ale kart nikt za niego nie kładzie.
  p.points += RULES.points.nap;
  p.napped = state.tick;
  tell(state, table, { type: 'nap', player: turn });
  pass(state, table, turn);
}

/** Dzwonek: nikt już nie kładzie, ale ostatnie karty można jeszcze sprawdzić, więc nie opłaca się kłamać na sam koniec. */
function ring(state: LiarState): void {
  state.closing = true;
  if (state.tables.length > 1 && state.tick < state.endsAt) tell(state, null, { type: 'bell' });
  for (const table of state.tables) {
    if (table.phase === 'deal' || (table.phase === 'turn' && !table.pile.length)) enter(state, table, 'done', 0);
    else if (table.phase === 'turn' && table.turn >= 0) {
      table.turn = -1;
      enter(state, table, 'turn', RULES.lastTicks);
    }
  }
}

export function step(state: LiarState, inputs: readonly Input[]): void {
  if (state.phase === 'over') return;
  state.events = [];
  state.tick++;
  if (state.tick === 1) {
    for (const table of state.tables) deal(state, table);
    tell(state, null, { type: 'start' });
    return;
  }
  if (state.tick === state.endsAt - 900) tell(state, null, { type: 'last' });
  for (const table of state.tables) play(state, table, inputs);
  // Gdy przy którymś stole nie ma już z kim grać, przesiadka jest od razu.
  if (!state.closing && (state.tick >= state.bellAt || state.tables.some((t) => t.phase === 'done'))) ring(state);
  if (state.tables.some((t) => t.phase !== 'done')) return;
  const living = state.players.filter((p) => !p.out);
  if (living.length < 2 || state.tick >= state.endsAt) {
    for (const p of living) p.points += RULES.points.alive;
    state.phase = 'over';
    tell(state, null, { type: 'over' });
    return;
  }
  if (state.tick < Math.max(...state.tables.map((t) => t.phaseAt)) + RULES.showTicks) return;
  seat(state);
  tell(state, null, { type: 'seats' });
  for (const table of state.tables) deal(state, table);
}

export function placesOf(state: LiarState): number[] {
  // Przy równych punktach wyżej jest żywy, a potem ten, kto więcej razy trafnie sprawdził.
  const worth = state.players.map((p) => p.points * 100 + (p.out ? 0 : 50) + Math.min(49, p.hits));
  return worth.map((w) => 1 + worth.filter((other) => other > w).length);
}
