import { PRANKS, RULES, SIDES } from '../data/rules.ts';
import { answerTo, bombOf, manualOf } from './make.ts';
import type { Bomb, BombState, Input, Player } from './types.ts';

export const IDLE_INPUT: Input = { page: 0, side: 0, act: false, part: 0, value: 0, bomb: 0, prank: false, what: 0, whom: 0 };

export const fuseOf = (n: number): number => RULES.fuse[Math.min(n, RULES.fuse.length - 1)]!;
/** Sekundy, które pokazuje budzik. */
export const secondsOf = (fuse: number): number => Math.ceil(fuse / 60);
export const bombAt = (state: BombState, id: number): Bomb => bombOf(state.seed, state.players[id]!.bomb);
/** Ma przed sobą bombę i może przy niej grzebać. */
export const isBusy = (state: BombState, id: number): boolean => state.phase === 'play' && !state.players[id]!.wait;
export const partsOf = (bomb: Bomb): number => bomb.sides.filter(Boolean).length;
export const solvedOf = (p: Player): number => [0, 1, 2, 3].filter((side) => p.solved & (1 << side)).length;

export const canPrank = (state: BombState, id: number, whom: number): boolean => {
  const target = state.players[whom];
  return isBusy(state, id) && state.players[id]!.charges > 0 && !!target && whom !== id && isBusy(state, whom) && state.tick >= target.safeUntil;
};

export function createBombs(players: number, seed: number): BombState {
  return {
    tick: 0,
    phase: 'play',
    phaseEndsAt: RULES.playTicks,
    seed,
    players: Array.from({ length: players }, (): Player => ({
      points: 0, hits: 0, bombs: 0, falls: 0,
      bomb: 0, fuse: fuseOf(0), solved: 0, cut: 0, pressed: 0, lock: 0, wait: 0, sooty: false,
      page: 0, side: 0, charges: 0, torn: -1, tornUntil: 0, darkUntil: 0, safeUntil: 0, gear: false, shield: false,
    })),
    events: [],
  };
}

/** Pokazywana cyfra, z małym zapasem na to, że kliknięcie trochę leciało. */
const showed = (fuse: number, digit: number): boolean => secondsOf(fuse) % 10 === digit || secondsOf(fuse + RULES.grace) % 10 === digit;

function attempt(state: BombState, id: number, { part: side, value }: Input): void {
  const p = state.players[id]!;
  const bomb = bombAt(state, id);
  const part = bomb.sides[side];
  if (!part || p.solved & (1 << side) || state.tick < p.lock) return;
  const answer = answerTo(state.seed, bomb.box, part);
  let good: boolean;
  let done = true;
  if (part.kind === 'wires') {
    if (value < 0 || value >= part.wires.length || p.cut & (1 << value)) return;
    p.cut |= 1 << value;
    good = value === answer;
    state.events.push({ type: 'cut', player: id, side, value });
  } else if (part.kind === 'signs') {
    good = (answer as number[])[p.pressed] === value;
    p.pressed = good ? p.pressed + 1 : 0;
    done = p.pressed === part.signs.length;
    if (good) state.events.push({ type: 'press', player: id, side, value });
  } else good = part.kind === 'button' ? value === answer && showed(p.fuse, value) : value === answer;
  if (!good) return wrong(state, id, side);
  if (!done) return;
  p.solved |= 1 << side;
  p.hits++;
  p.charges++;
  p.points += RULES.points.part;
  state.events.push({ type: 'safe', player: id, side, shield: false });
  if (solvedOf(p) < partsOf(bomb)) return;
  p.bombs++;
  p.points += RULES.points.bomb;
  p.wait = state.tick + RULES.next;
  state.events.push({ type: 'defused', player: id });
}

function wrong(state: BombState, id: number, side: number): void {
  const p = state.players[id]!;
  const { shield } = p;
  p.shield = false;
  p.lock = state.tick + RULES.wrong.lock;
  if (!shield) p.fuse -= RULES.wrong.cost;
  state.events.push({ type: 'wrong', player: id, side, shield });
}

function prank(state: BombState, id: number, what: number, whom: number): void {
  if (!canPrank(state, id, whom) || !PRANKS[what]) return;
  const target = state.players[whom]!;
  const { time, page, dark, safe } = RULES.pranks;
  state.players[id]!.charges--;
  target.safeUntil = state.tick + safe;
  if (PRANKS[what] === 'time') target.fuse -= time;
  if (PRANKS[what] === 'page') Object.assign(target, { torn: target.page, tornUntil: state.tick + page });
  if (PRANKS[what] === 'dark') target.darkUntil = state.tick + dark;
  state.events.push({ type: 'prank', player: id, on: whom, what });
}

export function step(state: BombState, inputs: readonly Input[]): void {
  if (state.phase === 'over') return;
  state.events = [];
  state.tick++;
  if (state.tick === 1) {
    for (const p of state.players) if (p.gear) Object.assign(p, { shield: true, fuse: p.fuse + RULES.gear });
    state.events.push({ type: 'start' });
  }
  if (state.tick === state.phaseEndsAt - 900) state.events.push({ type: 'last' });
  const last = manualOf(state.seed).length - 1;
  for (const [id, p] of state.players.entries()) {
    const { page, side } = inputs[id] ?? IDLE_INPUT;
    p.page = Math.max(0, Math.min(last, page));
    p.side = Math.max(0, Math.min(SIDES - 1, side));
    if (p.torn >= 0 && state.tick >= p.tornUntil) p.torn = -1;
  }
  for (const [id, input] of inputs.entries()) if (input.prank) prank(state, id, input.what, input.whom);
  for (const [id, p] of state.players.entries()) {
    if (p.wait) {
      if (state.tick < p.wait) continue;
      // Po grochówce siada się do tej samej bomby, co reszta, ale jej zegar szedł przez ten czas.
      const late = p.fuse > 0 && !p.solved ? state.tick : 0;
      if (!late) p.bomb++;
      Object.assign(p, { wait: 0, sooty: false, fuse: fuseOf(p.bomb) - late + (p.gear ? RULES.gear : 0), solved: 0, cut: 0, pressed: 0, lock: 0, shield: p.gear });
      state.events.push({ type: 'next', player: id });
      continue;
    }
    const input = inputs[id] ?? IDLE_INPUT;
    if (input.act && input.bomb === p.bomb) attempt(state, id, input);
    if (p.wait) continue;
    p.fuse--;
    if (p.fuse > 0) continue;
    p.fuse = 0;
    p.falls++;
    p.sooty = true;
    p.wait = state.tick + RULES.boom;
    state.events.push({ type: 'boom', player: id });
  }
  if (state.tick < state.phaseEndsAt) return;
  state.phase = 'over';
  state.events.push({ type: 'over' });
}

/** Najwięcej punktów, a przy remisie więcej całych bomb. */
export function placesOf(state: BombState): number[] {
  const worth = state.players.map((p) => p.points * 100 + p.bombs);
  return worth.map((mine) => 1 + worth.filter((other) => other > mine).length);
}
