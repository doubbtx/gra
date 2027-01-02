import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import type { Input, LopataState, Player } from './types.ts';

export const IDLE_INPUT: Input = { up: false, hit: false, aim: 0, decoy: false };

export function createLopata(players: number, seed: number): LopataState {
  return {
    tick: 0, phase: 'ready', phaseAt: 0, phaseEndsAt: RULES.ready, rng: seed,
    players: Array.from({ length: players }, (): Player => ({
      points: 0, out: 0, pot: 0, ripe: 0, target: -1, swingAt: 0, landAt: 0, openUntil: 0, stunUntil: 0, decoyAt: -999, nextDecoy: RULES.ready + RULES.decoy.first, helmet: false, hits: 0, bonked: 0, fooled: 0, best: 0,
    })),
    hidAt: Array.from({ length: players }, () => -999),
    spill: Array.from({ length: players }, () => 0),
    events: [],
  };
}

/** Łopata go sięgnie. */
export const isOut = (p: Player): boolean => p.out > RULES.peek.safe;
export const isStunned = (state: LopataState, p: Player): boolean => state.tick < p.stunUntil;
/** Stoi na widoku, czy chce, czy nie. */
export const isOpen = (state: LopataState, p: Player): boolean => p.target >= 0 || state.tick < p.openUntil;
export const hasDecoy = (state: LopataState, p: Player): boolean => state.tick - p.decoyAt < RULES.decoy.lasts;
export const canSwing = (state: LopataState, p: Player): boolean => state.phase === 'play' && !isStunned(state, p) && !isOpen(state, p);
export const canDecoy = (state: LopataState, p: Player): boolean => canSwing(state, p) && p.out === 0 && state.tick >= p.nextDecoy;
export const isLast = (state: LopataState): boolean => state.phase === 'play' && state.phaseEndsAt - state.tick <= RULES.last.from;
const timesOf = (state: LopataState): number => (isLast(state) ? RULES.last.times : 1);
/** Na tyle dużo, że przy ucieczce coś się gubi. Liczone bez końcówki. */
export const isFat = (pot: number): boolean => pot >= RULES.swing.fat;
/** Pula w pełnych punktach, już z końcówką. */
export const potOf = (state: LopataState, p: Player): number => Math.floor(p.pot) * timesOf(state);
/** Ile pokazuje hełm na kiju, żeby z daleka wyglądał jak czyjaś rosnąca pula. */
export const fakePot = (state: LopataState, p: Player): number => Math.floor(worthAfter(state.tick - p.decoyAt - RULES.peek.rise)) * timesOf(state);
const worthAfter = (ticks: number): number => {
  const t = Math.max(0, ticks) / 60;
  return Math.min(RULES.peek.most, RULES.peek.rate * t + (RULES.peek.grow / 2) * t * t);
};

export function step(state: LopataState, inputs: readonly Input[]): void {
  state.tick++;
  state.events = [];
  if (state.phase === 'play') play(state, inputs);
  else if (state.phase !== 'over' && state.tick >= state.phaseEndsAt) {
    const ready = state.phase === 'ready';
    Object.assign(state, { phase: ready ? 'play' : 'over', phaseAt: state.tick, phaseEndsAt: ready ? state.tick + RULES.time : Infinity });
    state.events.push({ type: ready ? 'go' : 'over' });
  }
}

function play(state: LopataState, inputs: readonly Input[]): void {
  const { peek, last } = RULES;
  const left = state.phaseEndsAt - state.tick;
  if (left === last.from) state.events.push({ type: 'last' });
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    if (input.decoy && canDecoy(state, p)) {
      Object.assign(p, { decoyAt: state.tick, nextDecoy: state.tick + RULES.decoy.every });
      state.events.push({ type: 'decoy', player: id });
    } else if (input.hit && canSwing(state, p) && input.aim !== id && state.players[input.aim]) {
      Object.assign(p, { target: input.aim, swingAt: state.tick, landAt: state.tick + RULES.swing.fly, decoyAt: -999 });
      state.events.push({ type: 'swing', player: id, target: input.aim });
    }
    const up = !isStunned(state, p) && (isOpen(state, p) || input.up);
    const was = isOut(p);
    p.out = up ? Math.min(1, p.out + 1 / peek.rise) : Math.max(0, p.out - 1 / peek.hide);
    if (up && p.out > 0) p.decoyAt = -999;
    if (!up && p.out <= peek.safe) bank(state, p, id);
    if (was && !isOut(p)) state.hidAt[id] = state.tick;
    // Pula rośnie tylko temu, kto wygląda z własnej woli.
    if (p.out < 1 || isOpen(state, p)) return;
    p.ripe++;
    p.pot = worthAfter(p.ripe);
  });

  // Kto pierwszy machnął, ten pierwszy trafia, a przy remisie się losuje.
  const due = state.players.flatMap((p, id) => (p.target >= 0 && p.landAt === state.tick ? [{ p, id, at: nextRandom(state) }] : [])).sort((a, b) => a.p.swingAt - b.p.swingAt || a.at - b.at);
  for (const { p, id } of due) land(state, p, id);
  // Bijący sam oberwał i łopata nie spadła: zgubione wraca do właściciela.
  state.spill.forEach((points, id) => {
    if (!points || (left && state.players.some((p) => p.target === id))) return;
    state.players[id]!.points += points;
    state.spill[id] = 0;
  });

  if (left) return;
  // Gwizdek ratuje pulę: kto jeszcze wystaje, chowa ją na koniec.
  state.players.forEach((p, id) => {
    bank(state, p, id);
    Object.assign(p, { target: -1, openUntil: 0 });
  });
  Object.assign(state, { phase: 'end', phaseAt: state.tick, phaseEndsAt: state.tick + RULES.end });
  state.events.push({ type: 'end' });
}

function bank(state: LopataState, p: Player, id: number): void {
  const { drop } = RULES.swing;
  const pot = potOf(state, p);
  const fat = isFat(p.pot) && state.tick < state.phaseEndsAt;
  p.pot = p.ripe = 0;
  if (!pot) return;
  const dropped = fat && state.players.some((q) => q.target === id) ? Math.floor(pot * drop) : 0;
  const points = pot - dropped;
  state.spill[id]! += dropped;
  p.points += points;
  p.best = Math.max(p.best, points);
  state.events.push({ type: 'bank', player: id, points, dropped });
}

function land(state: LopataState, p: Player, id: number): void {
  const { swing } = RULES;
  const target = p.target;
  const q = state.players[target]!;
  p.target = -1;
  // Ktoś go właśnie wybił spod ziemi: bijący też oberwał i nie dokończył ciosu.
  if (isStunned(state, p)) return;
  if (hasDecoy(state, q)) {
    q.decoyAt = -999;
    q.points += RULES.decoy.reward * timesOf(state);
    q.fooled++;
    p.openUntil = state.tick + swing.fooled;
    state.events.push({ type: 'fooled', player: id, target });
    return;
  }
  const found = state.spill[target]!;
  state.spill[target] = 0;
  p.points += found;
  if (found) state.events.push({ type: 'scoop', player: id, target, points: found });
  if (!isOut(q)) {
    // Dwie łopaty naraz: druga trafia w tego, kto już leży, więc nie ma za co karać.
    const down = isStunned(state, q) && q.stunUntil - state.tick > RULES.stun - 14;
    p.openUntil = state.tick + (down ? swing.after : found ? swing.scoop : swing.miss);
    const late = state.tick - state.hidAt[target]!;
    if (!down && !found) state.events.push({ type: 'miss', player: id, target, late: late < 40 ? late : -1 });
    return;
  }
  p.openUntil = state.tick + swing.after;
  if (q.helmet) {
    q.helmet = false;
    state.events.push({ type: 'helmet', player: id, target });
    return;
  }
  const lost = potOf(state, q);
  const stolen = swing.reward * timesOf(state) + lost;
  Object.assign(q, { pot: 0, ripe: 0, out: 0, target: -1, openUntil: 0, stunUntil: state.tick + RULES.stun, bonked: q.bonked + 1 });
  state.hidAt[target] = -999;
  p.points += stolen;
  p.hits++;
  state.events.push({ type: 'bonk', player: id, target, stolen, lost });
}

/** Miejsca: punkty, a przy remisie mniej guzów. */
export function placesOf(state: LopataState): number[] {
  const worth = state.players.map((p) => p.points * 1000 - p.bonked);
  return worth.map((v) => 1 + worth.filter((o) => o > v).length);
}
