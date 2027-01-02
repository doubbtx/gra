import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import type { Input, Item, Kind, PalkiState, Player } from './types.ts';

export const IDLE_INPUT: Input = { grab: false, hook: 0 };

const between = (state: { rng: number }, [from, to]: readonly [number, number]): number => from + Math.floor(nextRandom(state) * (to - from + 1));
function shuffle<T>(state: { rng: number }, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(nextRandom(state) * (i + 1)));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

export const seriesOf = (state: Pick<PalkiState, 'round'>) => RULES.series[state.round]!;
export const isLast = (state: PalkiState): boolean => state.round === RULES.rounds - 1;
export const isBomb = (kind: Kind): boolean => kind === 'grenade' || kind === 'extra';
/** Czy ta rzecz wisi u tego gracza. */
export const has = (p: Player, item: Item): boolean => item.kind !== 'extra' || p.extra;
/** Jaka część lotu minęła, od 0 do 1. Poniżej zera jeszcze wisi. */
export const fallen = (state: PalkiState, item: Item, tick = state.tick): number => (tick - item.at) / seriesOf(state).fall;
/** Co ten gracz złapałby teraz pod tym hakiem. Numer rzeczy albo -1. */
export function under(state: PalkiState, p: Player, hook: number): number {
  const reach = seriesOf(state).fall + (p.gear ? RULES.gear.bounce : 0);
  return state.items.findIndex((item, i) => item.hook === hook && has(p, item) && p.fates[i] === 'none' && state.tick >= item.at && state.tick - item.at <= (isBomb(item.kind) ? seriesOf(state).fall : reach));
}
/** Ile punktów daje złapanie w tej chwili lotu, bez premii za złotą. */
export const heightPoints = (part: number): number => RULES.high.find(({ till }) => part <= till)?.points ?? RULES.high.at(-1)!.points;

export function createPalki(players: number, seed: number): PalkiState {
  const state: PalkiState = {
    tick: 0, phase: 'intro', phaseAt: 0, phaseEndsAt: RULES.introTicks, round: 0, items: [], twitches: [], goldBy: -1, senders: [], rng: seed | 0, events: [],
    players: Array.from({ length: players }, (): Player => ({
      points: 0, round: 0, fates: [], worth: [], lockUntil: 0, stunned: false, hook: 0, grabAt: -999, extra: false,
      caught: 0, high: 0, gold: 0, full: 0, empty: 0, booms: 0, fastest: 0, gear: false,
    })),
  };
  hang(state);
  return state;
}

/** Wiesza na łuku nową serię. Wszyscy mają to samo w tych samych miejscach i w tej samej chwili. */
function hang(state: PalkiState): void {
  const { grenades, twitches, pairs, gap } = seriesOf(state);
  const hooks = shuffle(state, Array.from({ length: RULES.hooks }, (_, i) => i));
  const gold = state.round >= RULES.gold.from;
  const kinds: Kind[] = Array.from({ length: RULES.sticks }, (_, i) => (gold && i === 0 ? 'gold' : 'stick'));
  for (let i = 0; i < grenades; i++) kinds.push('grenade');
  kinds.push('extra');
  state.items = kinds.map((kind, i) => ({ hook: hooks[i]!, kind, at: 0 }));

  const order = shuffle(state, state.items.map((_, i) => i));
  const from = state.tick + RULES.introTicks;
  let at = from + between(state, [RULES.first.from, RULES.first.to]);
  const beats: number[] = [];
  for (let i = 0; i < order.length; i++) {
    state.items[order[i]!]!.at = at;
    beats.push(at);
    if (i + 1 < order.length && nextRandom(state) < pairs) state.items[order[++i]!]!.at = at + between(state, RULES.pair);
    at += between(state, gap);
  }
  // Zmyłki wypadają w przerwach, zawsze na haku, na którym jeszcze coś wisi.
  state.twitches = [];
  for (const beat of shuffle(state, beats.slice(0, -1)).slice(0, twitches)) {
    const next = beats[beats.indexOf(beat) + 1]!;
    const when = beat + Math.round((next - beat) * (0.45 + 0.2 * nextRandom(state)));
    const hanging = state.items.filter((item) => item.at > when + 20 && item.kind !== 'extra');
    if (hanging.length) state.twitches.push({ hook: hanging[Math.min(hanging.length - 1, Math.floor(nextRandom(state) * hanging.length))]!.hook, at: when });
  }
  state.goldBy = -1;
  for (const p of state.players) Object.assign(p, { round: 0, fates: state.items.map(() => 'none'), worth: state.items.map(() => 0), lockUntil: 0, stunned: false });
  state.events.push({ type: 'round', round: state.round });
}

const lastFall = (state: PalkiState): number => Math.max(...state.items.map((item) => item.at)) + seriesOf(state).fall + RULES.gear.bounce;

export function step(state: PalkiState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'play') play(state, inputs);
  if (state.tick < state.phaseEndsAt) return;
  if (state.phase === 'intro') {
    Object.assign(state, { phase: 'play', phaseAt: state.tick, phaseEndsAt: lastFall(state) + 20 });
    state.events.push({ type: 'go' });
  } else if (state.phase === 'play') {
    const full = state.players.flatMap((p, id) => (state.items.every((item, i) => isBomb(item.kind) || p.fates[i] === 'got') ? [id] : []));
    for (const p of state.players) Object.assign(p, { points: p.points + p.round, round: 0 });
    state.senders = full;
    Object.assign(state, { phase: 'show', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.showTicks });
    state.events.push({ type: 'score', full });
  } else if (isLast(state)) {
    state.phase = 'over';
    state.events.push({ type: 'over' });
  } else {
    state.round++;
    // Granat dostają prowadzący, chyba że jedyny komplet był ich własny.
    const places = placesOf(state);
    const top = Math.ceil(state.players.length / RULES.leaders);
    state.players.forEach((p, id) => (p.extra = places[id]! <= top && state.senders.some((other) => other !== id)));
    Object.assign(state, { phase: 'intro', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.introTicks });
    hang(state);
  }
}

function play(state: PalkiState, inputs: readonly Input[]): void {
  state.items.forEach((item, i) => state.tick === item.at && state.events.push({ type: 'drop', item: i, hook: item.hook, kind: item.kind }));
  for (const { at, hook } of state.twitches) if (state.tick === at) state.events.push({ type: 'twitch', hook });
  // Kto pierwszy w tym samym ticku, zmienia się co tick.
  const n = state.players.length;
  for (let i = 0; i < n; i++) {
    const id = (i + state.tick) % n;
    const input = inputs[id];
    if (input?.grab) grab(state, id, Math.max(0, Math.min(RULES.hooks - 1, Math.round(input.hook))));
  }
  const { fall } = seriesOf(state);
  state.players.forEach((p, player) => {
    state.items.forEach((item, i) => {
      if (p.fates[i] !== 'none' || !has(p, item) || state.tick - item.at < fall + (p.gear && !isBomb(item.kind) ? RULES.gear.bounce : 0)) return;
      p.fates[i] = 'lost';
      if (!isBomb(item.kind)) state.events.push({ type: 'lost', player, item: i, hook: item.hook });
    });
  });
}

function grab(state: PalkiState, player: number, hook: number): void {
  const p = state.players[player]!;
  if (state.tick < p.lockUntil) return;
  Object.assign(p, { hook, grabAt: state.tick, stunned: false });
  state.events.push({ type: 'reach', player, hook });
  const i = under(state, p, hook);
  if (i < 0) {
    p.empty++;
    p.lockUntil = state.tick + RULES.lock;
    state.events.push({ type: 'empty', player, hook });
    return;
  }
  const item = state.items[i]!;
  if (isBomb(item.kind)) {
    const { points, stun } = RULES.grenade;
    p.fates[i] = 'boom';
    p.worth[i] = points;
    p.round += points;
    p.booms++;
    Object.assign(p, { lockUntil: state.tick + stun, stunned: true });
    state.events.push({ type: 'boom', player, item: i, hook, points });
    return;
  }
  const high = heightPoints(fallen(state, item));
  const first = item.kind === 'gold' && state.goldBy < 0;
  if (first) {
    state.goldBy = player;
    p.gold++;
  }
  const points = high + (first ? RULES.gold.extra : 0);
  const ticks = Math.max(1, state.tick - item.at);
  p.fates[i] = 'got';
  p.worth[i] = points;
  p.round += points;
  p.caught++;
  if (high === RULES.high[0].points) p.high++;
  if (ticks >= RULES.luck) p.fastest = p.fastest ? Math.min(p.fastest, ticks) : ticks;
  state.events.push({ type: 'catch', player, item: i, hook, points, high, first, ticks });
  if (state.items.every((one, k) => isBomb(one.kind) || p.fates[k] === 'got')) {
    p.round += RULES.full;
    p.full++;
    state.events.push({ type: 'full', player, points: RULES.full });
  }
}

/** Punkty z poprzednich serii i z tej. */
export const pointsOf = (state: PalkiState): number[] => state.players.map((p) => p.points + p.round);
/** Miejsca od 1. Przy równych punktach wyżej jest ten, kto częściej łapał wysoko. */
export function placesOf(state: PalkiState): number[] {
  const worth = state.players.map((p) => (p.points + p.round) * 1000 + p.high * 10 + p.caught);
  return worth.map((mine) => 1 + worth.filter((other) => other > mine).length);
}
