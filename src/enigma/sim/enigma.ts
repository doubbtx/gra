import { nextRandom } from '../../sim/rng.ts';
import { KEYS, LONGEST, RULES, type Cipher } from '../data/rules.ts';
import type { EnigmaState, Input, Player, Report } from './types.ts';

export const IDLE_INPUT: Input = { turn: 0, value: 0, send: false };
const BASE = KEYS.length;
const FAKE = Array.from({ length: LONGEST }).reduce((sum: number) => sum * BASE, 1);
/** Największa liczba, jaką niesie rozkaz. */
export const MAX_VALUE = FAKE * 2 - 1;

/** Próba w jednej liczbie: znak po znaku, a na końcu to, czy meldunek jest fałszywy. */
export const packed = (keys: readonly number[], fake: boolean): number => keys.reduce((sum, key) => sum * BASE + key, 0) + (fake ? FAKE : 0);
export function unpacked(value: number, places: number): { keys: number[]; fake: boolean } {
  let rest = value % FAKE;
  const keys: number[] = [];
  for (let i = 0; i < places; i++) {
    keys.unshift(rest % BASE);
    rest = Math.floor(rest / BASE);
  }
  return { keys, fake: value >= FAKE };
}

export const cipherOf = (state: Pick<EnigmaState, 'round'>): Cipher => RULES.ciphers[state.round]!;
/** Numer szyfru w rozkazie. Zero to rozkaz pusty. */
export const turnOf = (state: Pick<EnigmaState, 'round'>): number => state.round + 1;

/** Co maszyna odpowiada na próbę. */
export function compare(keys: readonly number[], code: readonly number[]): Report {
  let [good, placed] = [0, 0];
  for (let key = 0; key < BASE; key++) {
    let [mine, wanted] = [0, 0];
    for (let i = 0; i < code.length; i++) {
      if (keys[i] === key) mine++;
      if (code[i] === key) wanted++;
    }
    good += Math.min(mine, wanted);
  }
  for (let i = 0; i < code.length; i++) if (keys[i] === code[i]) placed++;
  return { good, placed };
}
/** To samo, ale litera po literze. Gdy litera jest w próbie częściej niż w szyfrze, nadmiar jest szary, a zielone liczą się pierwsze. */
export function marksOf(keys: readonly number[], code: readonly number[]): number[] {
  const free = code.filter((key, i) => key !== keys[i]);
  return keys.map((key, i) => {
    if (key === code[i]) return 2;
    const at = free.indexOf(key);
    if (at < 0) return 0;
    free.splice(at, 1);
    return 1;
  });
}
export const same = (a: Report, b: Report): boolean => a.good === b.good && a.placed === b.placed;
export const isFake = (t: { truth: Report; shown: Report }): boolean => !same(t.truth, t.shown);

const below = (dice: { rng: number }, count: number): number => Math.min(count - 1, Math.floor(nextRandom(dice) * count));
function drawCode(state: EnigmaState): number[] {
  const { places, keys, repeats } = cipherOf(state);
  const bag = Array.from({ length: keys }, (_, key) => key);
  return Array.from({ length: places }, () => (repeats ? below(state, keys) : bag.splice(below(state, bag.length), 1)[0]!));
}

/** Nieprawda, która mogłaby być prawdą. */
function lieAbout(state: EnigmaState, truth: Report): Report {
  const { places } = cipherOf(state);
  const options: Report[] = [];
  for (let good = 0; good <= places; good++) {
    for (let placed = 0; placed <= good; placed++) {
      if (placed === places || (good === places && placed === places - 1)) continue;
      const far = Math.abs(good - truth.good) + Math.abs(placed - truth.placed);
      if (far >= 1 && far <= 2) options.push({ good, placed });
    }
  }
  return options[below(state, options.length)]!;
}

export function createEnigma(players: number, seed: number): EnigmaState {
  const state: EnigmaState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseAt: 0,
    phaseEndsAt: RULES.countdownTicks,
    round: 0,
    code: [],
    players: Array.from({ length: players }, () => ({ tries: [], left: 0, fakes: 0, readyAt: 0, cracked: 0, tip: -1, tipped: false, sick: 0, gained: 0, points: 0, solved: 0, fooled: 0, duped: 0 })),
    rng: seed | 0,
    events: [],
  };
  // Pierwsze liczby z sąsiednich ziaren są do siebie podobne.
  for (let i = 0; i < 4; i++) nextRandom(state);
  state.code = drawCode(state);
  return state;
}

function enter(state: EnigmaState, phase: EnigmaState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

function announce(state: EnigmaState): void {
  if (state.round) state.code = drawCode(state);
  const { keys } = cipherOf(state);
  const absent = Array.from({ length: keys }, (_, key) => key).filter((key) => !state.code.includes(key));
  const tip = absent[below(state, absent.length)]!;
  for (const p of state.players) Object.assign(p, { tries: [], left: p.tipped ? RULES.tipTries : RULES.tries, fakes: RULES.fakes, cracked: 0, tip: p.tipped ? tip : -1, gained: 0 });
  enter(state, 'ready', RULES.readyTicks);
  state.events.push({ type: 'cipher', round: state.round });
}

/** Miejsca 1, 2, 3… Kto ma tyle samo punktów, dzieli miejsce. */
export const placesOf = ({ players }: EnigmaState): number[] => players.map((p) => 1 + players.filter((other) => other.points > p.points).length);

/** Czy gracz jeszcze łamie ten szyfr. */
export const isBusy = (p: Pick<Player, 'left' | 'cracked'>): boolean => p.left > 0 && !p.cracked;
/** Czy maszyna przyjmie teraz próbę. */
export const canTry = (state: EnigmaState, p: Player): boolean => state.phase === 'crack' && isBusy(p) && state.tick >= p.readyAt;

/** Kto uwierzył w fałszywy meldunek tego gracza: zaraz po nim nadał próbę, która pasuje do kłamstwa, a do prawdy nie. */
export function victimsOf(state: Pick<EnigmaState, 'players'>, liar: number): number[] {
  const lie = state.players[liar]!.tries.find(isFake);
  if (!lie) return [];
  return state.players.flatMap((p, id) => {
    const next = p.tries.find((t) => t.at >= lie.at + RULES.readTicks);
    return id !== liar && next && same(compare(next.keys, lie.keys), lie.shown) ? [id] : [];
  });
}

/** Punkty gracza za ten szyfr. */
export function gainOf(state: EnigmaState, id: number): number {
  const p = state.players[id]!;
  const { points, almost, fooled } = RULES;
  const cracked = p.cracked ? points[Math.min(p.cracked, points.length) - 1]! : p.tries.some((t) => t.truth.placed === cipherOf(state).places - 1) ? almost : 0;
  return (cracked + (victimsOf(state, id).length ? fooled : 0)) * cipherOf(state).worth;
}

function reveal(state: EnigmaState): void {
  const { players } = state;
  const gains = players.map((_, id) => gainOf(state, id));
  players.forEach((p, id) => {
    p.gained = gains[id]!;
    p.points += p.gained;
    if (p.cracked) p.solved++;
    for (const victim of victimsOf(state, id)) {
      p.fooled++;
      players[victim]!.duped++;
    }
  });
  enter(state, 'reveal', RULES.revealTicks);
  state.events.push({ type: 'reveal' });
}

function crack(state: EnigmaState, inputs: readonly Input[]): void {
  const { players, code } = state;
  const { places, keys: count } = cipherOf(state);
  players.forEach((p, id) => {
    const input = inputs[id];
    if (!input?.send || input.turn !== turnOf(state) || !canTry(state, p)) return;
    const { keys, fake } = unpacked(input.value, places);
    if (keys.some((key) => key >= count)) return;
    const truth = compare(keys, code);
    const lying = fake && p.fakes > 0 && truth.placed < places;
    p.tries.push({ keys, at: state.tick, marks: marksOf(keys, code), truth, shown: lying ? lieAbout(state, truth) : truth });
    p.left--;
    if (lying) p.fakes--;
    p.readyAt = state.tick + (lying ? RULES.fakeTicks : RULES.spinTicks);
    state.events.push({ type: 'try', player: id, placed: truth.placed, fake: lying });
    if (truth.placed < places) return;
    p.cracked = 1 + players.filter((other) => other.cracked).length;
    state.events.push({ type: 'cracked', player: id, place: p.cracked });
    state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.rushTicks);
  });
  // Nikt już nic nie nada, więc nie ma na co czekać.
  if (!players.some(isBusy)) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + TICKS_AFTER);
}
/** Chwila na przeczytanie ostatniego meldunku. */
const TICKS_AFTER = 60;

/** Przesuwa partię o jeden tick. */
export function step(state: EnigmaState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'crack') crack(state, inputs);
  if (state.phase === 'reveal') {
    const since = state.tick - state.phaseAt;
    if (since === RULES.liesAt) state.events.push({ type: 'lies', count: state.players.filter((p) => p.tries.some(isFake)).length });
    if (since === RULES.pointsAt) state.events.push({ type: 'points' });
  }
  if (state.tick < state.phaseEndsAt) return;
  if (state.phase === 'countdown') {
    state.events.push({ type: 'go' });
    announce(state);
  } else if (state.phase === 'ready') {
    enter(state, 'crack', RULES.crackTicks);
    for (const p of state.players) p.readyAt = state.tick + (state.round ? 0 : p.sick * RULES.sickTicks);
    state.events.push({ type: 'start' });
  } else if (state.phase === 'crack') reveal(state);
  else if (state.round + 1 < RULES.ciphers.length) {
    state.round++;
    announce(state);
  } else {
    enter(state, 'over', 0);
    state.events.push({ type: 'over' });
  }
}
