import { nextRandom } from '../../sim/rng.ts';
import { type Kind, RULES, TROUBLES } from '../data/rules.ts';
import type { Input, Nail, NailState, Player } from './types.ts';

export const IDLE_INPUT: Input = { hit: false, side: 0, ms: 0, fist: false, pick: false, whom: 0 };
const MS = 1000 / 60;

export const nailOf = (state: NailState): Nail => state.plan[state.nail]!;
/** Milisekundy od chwili, w której szeregowy puścił. Przed nią ujemne. */
export const sinceGo = (state: NailState, tick = state.tick): number => (tick - (state.phase === 'go' ? state.phaseAt : state.phase === 'wait' ? state.phaseEndsAt : tick)) * MS;
/** Przechylenie skrzywionego gwoździa po tylu milisekundach od pierwszego uderzenia: od -1 do 1. Zero to prosto. */
export function leanOf(ms: number): number {
  const { period } = RULES.bent;
  const part = (ms % period) / period;
  return part < 0.5 ? 1 - part * 4 : part * 4 - 3;
}
/** Ile uderzeń trzeba przy tym gwoździu. */
export const needs = (kind: Kind, p: Pick<Player, 'trouble'>): number => {
  const slipper = p.trouble === 1;
  if (kind === 'long') return RULES.long.hits + (slipper ? RULES.slipper.long : 0);
  if (kind === 'bent') return slipper ? 3 : 2;
  return slipper && kind !== 'knock' ? 2 : 1;
};
/** Jak głęboko siedzi gwóźdź, od 0 do 1. */
export function depthOf(kind: Kind, p: Player): number {
  if (kind === 'long') return Math.min(1, p.hits / needs(kind, p));
  if (p.done !== 1) return p.hits > 0 && kind !== 'screw' ? 0.35 : 0;
  const slack = kind === 'knock' ? p.ms / 500 : kind === 'bent' ? (p.ms - 600) / 3000 : (p.ms - 200) / 900;
  return 1 - Math.min(0.62, Math.max(0, slack));
}
const slipped = (state: NailState, tick: number): boolean => tick < state.slam.at + RULES.fist.jolt;

function planOf(seed: number): Nail[] {
  const dice = { rng: seed };
  const roll = (n: number) => Math.floor(nextRandom(dice) * n);
  // Pierwszy jest zwykły, a ostatni liczy się podwójnie. Pośrodku każdy rodzaj po równo i nigdy dwa takie same pod rząd.
  const deck: Kind[] = ['plain', 'screw', 'pair', 'pair', 'bent', 'bent', 'long', 'long', 'knock', 'knock'];
  let kinds: Kind[];
  const alike = (a: Kind | undefined, b: Kind | undefined) => a === b || (a === 'plain' && b === 'screw') || (a === 'screw' && b === 'plain');
  do {
    kinds = [...deck];
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = roll(i + 1);
      [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
    }
    kinds = ['plain', ...kinds, 'plain'];
  } while (kinds.some((kind, i) => i > 0 && alike(kind, kinds[i - 1])) || kinds.indexOf('screw') < 3);
  return kinds.map((kind, n) => {
    const { least, most } = RULES.wait;
    const last = n === kinds.length - 1;
    // Przy pukaniu nie ma na co czekać, a przy ostatnim czeka się najdłużej.
    const wait = kind === 'knock' ? 40 : last ? most + 40 : least + roll(most - least);
    const fakes: [number, number][] = [];
    if (kind !== 'knock' && kind !== 'long')
      for (let at = 34 + roll(40); at < wait - 26; at += 44 + roll(70)) if (n > 0 && roll(100) < (last ? 90 : 62)) fakes.push([at, roll(10) < 2 ? 2 : roll(2)]);
    const backs: [number, number][] = [];
    if (kind === 'long') {
      let at = 750 + roll(500);
      for (let i = 0; i < RULES.long.backs; i++) {
        const stay = 420 + roll(420);
        backs.push([at, at + stay]);
        at += stay + 700 + roll(700);
      }
    }
    const { least: slow, most: fast } = RULES.knock;
    return { kind, wait, side: roll(2), fakes, backs, beat: kind === 'knock' ? slow + roll(fast - slow) : 0, gift: roll(TROUBLES.length) };
  });
}

export function createNail(players: number, seed: number): NailState {
  return {
    tick: 0,
    phase: 'show',
    phaseAt: 0,
    phaseEndsAt: RULES.showNew,
    nail: 0,
    plan: planOf(seed),
    players: Array.from({ length: players }, (): Player => ({
      points: 0, firsts: 0, falls: 0, best: 0,
      ms: -1, off: 0, hits: 0, first: -1, last: -1, done: 0, lock: 0, numb: 0, place: 0, gain: 0,
      trouble: 0, next: 0, from: -1, picks: false, fists: RULES.fist.each, thimble: false, saved: false, sick: 0,
    })),
    slam: { by: -1, at: -999 },
    events: [],
  };
}

const enter = (state: NailState, phase: NailState['phase'], ticks: number): void => {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
};
const windowOf = ({ kind, beat }: Nail): number => (kind === 'knock' ? beat * 3 + RULES.knock.tail : RULES.window[kind]!);

function fingers(state: NailState, id: number, side: number, out: boolean): void {
  const p = state.players[id]!;
  const saved = p.thimble && !p.saved;
  state.events.push({ type: 'fingers', player: id, side, saved });
  if (saved) {
    p.saved = true;
    return;
  }
  p.falls++;
  if (out) p.done = 2;
}

/** Jedno uderzenie młotkiem. `ms` jest z ekranu gracza, więc słabsze łącze nic nie zabiera. */
function strike(state: NailState, id: number, side: number, claim: number): void {
  const p = state.players[id]!;
  const nail = nailOf(state);
  const { kind } = nail;
  if (p.done || state.tick < p.numb) return;
  if (state.phase === 'wait') {
    if (kind !== 'knock') return fingers(state, id, side, true);
    return;
  }
  const real = sinceGo(state);
  const ms = Math.round(Math.max(real - RULES.late, Math.min(real + 34, claim)));
  if (ms < p.lock || (p.last >= 0 && ms - p.last < RULES.gap)) return;
  // Przy pukaniu od razu wiadomo, kiedy uderzyć, więc liczy się tylko, o ile się pomylono.
  if (kind === 'knock') {
    const target = nail.beat * 3;
    if (ms < target - nail.beat * RULES.knock.early) return fingers(state, id, side, true);
    p.off = ms - target;
    p.ms = Math.abs(p.off) + (p.trouble === 1 ? RULES.slipper.knock : 0);
    return finish(state, id, side);
  }
  if (ms < RULES.human) return fingers(state, id, side, true);
  if (kind === 'screw') {
    p.done = 3;
    p.falls++;
    state.events.push({ type: 'strike', player: id, side, good: false }, { type: 'screw', player: id });
    return;
  }
  if (kind === 'pair' && side !== nail.side) return fingers(state, id, side, true);
  if (kind === 'long' && nail.backs.some(([from, to]) => ms >= from && ms < to)) {
    fingers(state, id, side, false);
    p.hits = Math.max(0, p.hits - RULES.long.loss);
    p.lock = ms + RULES.long.lock;
    return;
  }
  if (kind === 'bent' && p.hits > 0 && Math.abs(leanOf(ms - p.first)) > RULES.bent.straight) {
    p.lock = ms + RULES.bent.lock;
    state.events.push({ type: 'strike', player: id, side, good: false }, { type: 'bounce', player: id });
    return;
  }
  if (!p.hits) {
    p.first = ms;
    if (kind !== 'long' && (!p.best || ms < p.best)) p.best = ms;
  }
  p.hits++;
  p.last = ms;
  if (p.hits < needs(kind, p)) {
    state.events.push({ type: 'strike', player: id, side, good: true });
    return;
  }
  p.ms = ms;
  finish(state, id, side);
}

function finish(state: NailState, id: number, side: number): void {
  const p = state.players[id]!;
  p.done = 1;
  p.hits = Math.max(1, p.hits);
  state.events.push({ type: 'strike', player: id, side, good: true }, { type: 'in', player: id });
}

/** Rozdaje punkty za gwóźdź. */
function score(state: NailState): void {
  const nail = nailOf(state);
  const { players } = state;
  const double = state.nail === RULES.nails - 1 ? 2 : 1;
  for (const p of players) if (!p.done) p.done = nail.kind === 'screw' ? 5 : 4;
  // Długi, którego nikt nie dobił do końca, liczy się po uderzeniach.
  const worth = (p: Player): number => (p.done === 1 ? p.ms : p.done === 4 && nail.kind === 'long' && p.hits > 0 ? 100_000 - p.hits * 1000 + p.last / 100 : -1);
  const marks = players.map(worth);
  players.forEach((p, id) => {
    const mine = marks[id]!;
    p.place = mine < 0 ? 0 : 1 + marks.filter((other) => other >= 0 && other < mine).length;
    p.gain = (p.place ? (RULES.points[p.place - 1] ?? 1) : p.done === 5 ? RULES.spared : p.done === 2 || p.done === 3 ? RULES.oops : 0) * double;
    p.points += p.gain;
    if (p.place !== 1) return;
    p.firsts++;
    p.picks = double === 1 && players.length > 1;
  });
  enter(state, 'score', RULES.score);
  state.events.push({ type: 'score' });
}

function setUp(state: NailState, n: number): void {
  state.nail = n;
  const nail = nailOf(state);
  const same = (kind: Kind) => (kind === 'screw' ? 'plain' : kind);
  const fresh = !state.plan.slice(0, n).some((old) => same(old.kind) === same(nail.kind));
  for (const p of state.players)
    Object.assign(p, { ms: -1, off: 0, hits: 0, first: -1, last: -1, done: p.sick > 0 ? 4 : 0, lock: 0, place: 0, gain: 0, trouble: p.next, next: 0, picks: false, saved: false, sick: Math.max(0, p.sick - 1) });
  enter(state, 'show', fresh ? RULES.showNew : RULES.show);
  state.events.push({ type: 'show', nail: n, kind: nail.kind });
}

export const canPick = (state: NailState, id: number, whom: number): boolean => state.phase === 'score' && !!state.players[id]?.picks && whom !== id && !!state.players[whom] && !state.players[whom]!.next;
export const canFist = (state: NailState, id: number): boolean => {
  const p = state.players[id]!;
  return state.phase === 'wait' && nailOf(state).kind !== 'knock' && p.fists > 0 && !p.done && !slipped(state, state.tick) && state.tick >= p.numb;
};

export function step(state: NailState, inputs: readonly Input[]): void {
  state.tick++;
  state.events = [];
  if (state.phase === 'over') return;
  if (state.tick === 1) state.events.push({ type: 'show', nail: 0, kind: nailOf(state).kind });
  const nail = nailOf(state);
  if (state.tick >= state.phaseEndsAt) {
    if (state.phase === 'show') enter(state, 'wait', nail.wait);
    else if (state.phase === 'wait') {
      enter(state, 'go', Math.ceil(windowOf(nail) / MS));
      state.events.push({ type: 'go' });
    } else if (state.phase === 'go') return score(state);
    else if (state.nail < RULES.nails - 1) return setUp(state, state.nail + 1);
    else {
      state.phase = 'over';
      state.events.push({ type: 'over' });
      return;
    }
  }
  const since = state.tick - state.phaseAt;
  if (state.phase === 'wait') for (const [at, what] of nail.fakes) if (at === since) state.events.push({ type: 'fake', what });
  if (state.phase === 'go') {
    const [was, now] = [(since - 1) * MS, since * MS];
    const passed = (ms: number) => was < ms && now >= ms;
    if (nail.kind === 'knock') for (let n = 0; n < 4; n++) if (passed(nail.beat * n) || (n === 0 && since === 0)) state.events.push({ type: 'knock', n });
    for (const [from] of nail.backs) if (passed(from - RULES.long.reach)) state.events.push({ type: 'back' });
  }
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    if (input.pick && canPick(state, id, input.whom)) {
      p.picks = false;
      Object.assign(state.players[input.whom]!, { next: nail.gift + 1, from: id });
      state.events.push({ type: 'pick', player: id, on: input.whom, what: nail.gift });
    }
    if (input.fist && canFist(state, id)) {
      p.fists--;
      p.numb = state.tick + RULES.fist.lock;
      state.slam = { by: id, at: state.tick };
      state.events.push({ type: 'fist', player: id });
    }
    if (input.hit && (state.phase === 'wait' || state.phase === 'go')) strike(state, id, input.side, input.ms);
  });
  // Gdy wszyscy skończyli, nie ma na co czekać. Śruba czeka do końca, bo ktoś może się jeszcze skusić.
  if ((state.phase === 'go' || state.phase === 'wait') && state.players.every((p) => p.done) && state.phaseEndsAt > state.tick + 24) {
    if (state.phase === 'wait') enter(state, 'go', 24);
    else state.phaseEndsAt = state.tick + 24;
  }
}

export function placesOf(state: NailState): number[] {
  const better = (a: Player, b: Player) => a.points - b.points || a.firsts - b.firsts || b.falls - a.falls;
  return state.players.map((p) => 1 + state.players.filter((other) => better(other, p) > 0).length);
}
