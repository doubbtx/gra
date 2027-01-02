import { nextRandom } from '../../sim/rng.ts';
import { FENCE, MOUSE, RULES, SPRINT, type SportKey } from '../data/rules.ts';
import { newBody, PLAY } from './sports.ts';
import type { GameEvent, Input, OlimpiadaState } from './types.ts';

export const IDLE_INPUT: Input = { left: false, right: false, up: false, act: false, lower: false, higher: false, holdUp: false, holdDown: false, hold: false, spot: 0, aim: 0 };

const roll = (state: { rng: number }, many: number): number => Math.min(many - 1, Math.floor(nextRandom(state) * many));
export const sportOf = (state: Pick<OlimpiadaState, 'sports' | 'round'>): SportKey => state.sports[state.round]!;
export const isLast = (state: OlimpiadaState): boolean => state.round === RULES.rounds - 1;
/** Ticki od strzału. */
export const clockOf = (state: OlimpiadaState): number => (state.phase === 'play' ? state.tick - state.phaseAt : 0);

export function createOlimpiada(players: number, seed: number): OlimpiadaState {
  const state: OlimpiadaState = {
    tick: 0, phase: 'dress', phaseAt: 0, phaseEndsAt: RULES.firstDress, round: 0, sports: [], course: [], touched: 0, rng: seed | 0, events: [],
    players: Array.from({ length: players }, () => ({ body: newBody(), points: 0, gain: 0, medals: [0, 0, 0], marks: [], places: [], slips: 0, gear: false })),
  };
  // Z drugiej albo z trzeciej grupy jest sport na mysz, a z tej drugiej na klawisze.
  const mouse = 1 + roll(state, 2);
  const sports = RULES.groups.map((group, i) => {
    const list = i ? group.filter((sport) => MOUSE.has(sport) === (i === mouse)) : group;
    return list[roll(state, list.length)]!;
  });
  while (sports.length) state.sports.push(...sports.splice(roll(state, sports.length), 1));
  open(state);
  return state;
}
/** Nowa konkurencja: ten sam tor dla wszystkich. */
function open(state: OlimpiadaState): void {
  state.course = PLAY[sportOf(state)].lay(state);
  state.touched = 0;
  for (const p of state.players) {
    p.body = newBody();
    p.gain = 0;
  }
  state.events.push({ type: 'round', round: state.round, sport: sportOf(state) });
}
function enter(state: OlimpiadaState, phase: OlimpiadaState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

/** Miejsca od 1. Kto ma tyle samo, ten jest na tym samym. */
export const rankOf = (marks: readonly number[]): number[] => marks.map((mine) => 1 + marks.filter((other) => other > mine).length);
/** Kto na którym miejscu jest w tej chwili w trwającym sporcie. */
export const standing = (state: OlimpiadaState): number[] => rankOf(state.players.map((p) => PLAY[sportOf(state)].mark(p.body).rank));
export const pointsFor = (place: number, players: number): number => players - place + (RULES.medals[place - 1] ?? 0);

function score(state: OlimpiadaState): void {
  const marks = state.players.map((p) => PLAY[sportOf(state)].mark(p.body));
  const places = rankOf(marks.map((mark) => mark.rank));
  state.players.forEach((p, id) => {
    const place = places[id]!;
    p.marks.push(marks[id]!);
    p.places.push(place);
    // Kto nic nie zrobił, ten nie dostaje punktów za to, że stał razem z innymi.
    p.gain = marks[id]!.rank > 0 ? pointsFor(place, state.players.length) : 0;
    p.points += p.gain;
    if (place <= 3 && p.gain) p.medals[place - 1]!++;
  });
  state.events.push({ type: 'score' });
}

export function step(state: OlimpiadaState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  const sport = PLAY[sportOf(state)];
  if (state.phase === 'dress' && state.tick >= state.phaseEndsAt) {
    enter(state, 'ready', RULES.ready.from + roll(state, RULES.ready.to - RULES.ready.from));
    state.events.push({ type: 'ready' });
  } else if (state.phase === 'ready') {
    if (sport.gun) {
      state.players.forEach((p, id) => {
        const { left, right } = inputs[id] ?? IDLE_INPUT;
        if ((!left && !right) || p.body.lock || state.tick < state.phaseAt + 20) return;
        p.body.lock = SPRINT.falseStart;
        p.slips++;
        state.events.push({ type: 'slip', player: id, why: 'early' });
      });
    }
    if (state.tick >= state.phaseEndsAt) {
      enter(state, 'play', sport.limit);
      state.events.push({ type: 'go' });
    }
  } else if (state.phase === 'play') {
    const t = clockOf(state);
    const emit = (e: GameEvent) => {
      if (e.type === 'slip') state.players[e.player]!.slips++;
      state.events.push(e);
    };
    const before = state.players.map((p) => p.body.n);
    state.players.forEach((p, id) => {
      if (!p.body.done) sport.step({ body: p.body, keys: inputs[id] ?? IDLE_INPUT, t, id, gear: p.gear, course: state.course, emit });
    });
    if (sportOf(state) === 'fence') touch(state, before);
    const left = state.players.filter((p) => !p.body.done).length;
    if (!left) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.rest);
    if (state.tick >= state.phaseEndsAt) {
      score(state);
      enter(state, 'show', RULES.show);
    }
  } else if (state.phase === 'show' && state.tick >= state.phaseEndsAt) {
    if (isLast(state)) {
      enter(state, 'over', 0);
      state.events.push({ type: 'over' });
    } else {
      state.round++;
      open(state);
      enter(state, 'dress', RULES.dress);
    }
  }
}
/** Premia dla najszybszej osoby na każdym sygnale. Kto trafił w tym samym ticku, ten też ją dostaje. */
function touch(state: OlimpiadaState, before: readonly number[]): void {
  const hits = state.events.filter((e) => e.type === 'good').map((e) => e.player);
  const fresh = hits.filter((id) => before[id]! >= state.touched);
  if (!fresh.length) return;
  for (const id of fresh) {
    state.players[id]!.body.a++;
    state.events.push({ type: 'touch', player: id });
  }
  state.touched = Math.max(...fresh.map((id) => before[id]!)) + 1;
}
export const TOUCH = FENCE.touch;

export const pointsOf = (state: OlimpiadaState): number[] => state.players.map((p) => p.points);
/** Miejsca od 1. Przy równych punktach wyżej jest ten, kto ma lepsze medale. */
export const placesOf = (state: OlimpiadaState): number[] => rankOf(state.players.map(({ points, medals: [gold, silver, bronze] }) => points * 1000 + gold * 100 + silver * 10 + bronze));
