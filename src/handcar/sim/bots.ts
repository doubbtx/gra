import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { beatOf, beside, canFlip, fromLast, IDLE_INPUT, inRhythm, ridersOf, toFork } from './handcar.ts';
import { bendAhead } from './track.ts';
import type { HandcarState, Input, Player } from './types.ts';

export type BotMind = {
  rng: number;
  skill: BotSkill;
  /** Tick następnego ruchu pompą i ostatni, do którego go policzono. */
  strokeAt: number;
  after: number;
  /** Zakręt, do którego już wybrał prędkość, i ta prędkość. */
  bend: number;
  pace: number;
  /** Przestawiona zwrotnica, którą zauważył: numer rozjazdu, czy ją odbije i od kiedy. */
  seen: number;
  fixAt: number;
  /** Kiedy znów pomyśli o rzucaniu. */
  thinkAt: number;
  /** Lecący węgiel, na który już zdecydował, czy się schyli. */
  coal: number;
  duckAt: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed, skill, strokeAt: 0, after: -1, bend: -1, pace: 0, seen: -1, fixAt: 0, thinkAt: 0, coal: -1, duckAt: 0 });

const wobble = (mind: BotMind): number => (nextRandom(mind) + nextRandom(mind) + nextRandom(mind)) / 1.5 - 1;

export function botInput(mind: BotMind, state: HandcarState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (skill.way === 'idle' || state.phase !== 'ride') return IDLE_INPUT;
  if (p.out) return stoke(mind, state, id);
  if (skill.way === 'masher') return { ...IDLE_INPUT, act: state.tick % 8 === 0, gap: state.tick - p.strokeAt };
  const input: Input = { ...IDLE_INPUT };
  const danger = skill.way === 'reckless' ? 0 : slow(mind, state, p);
  if (danger > 1 || dodge(mind, state, id)) input.brake = true;
  else if (!danger) pull(mind, state, p, input);
  shovel(mind, state, id, input);
  return input;
}

/** 0 pompuj, 1 odpuść, 2 hamuj: przed zakrętem i przed krową. */
function slow(mind: BotMind, state: HandcarState, p: Player): number {
  const { skill } = mind;
  const bend = bendAhead(state.track, p.x);
  let need = 0;
  const check = (far: number, pace: number) => {
    const room = Math.max(0, far);
    const stop = (p.v * p.v - pace * pace) / (2 * RULES.brake * 60);
    if (p.v > pace && stop >= room - p.v * 0.12) need = 2;
    else if (room < 6 && p.v > pace - 0.7) need = Math.max(need, 1);
  };
  if (bend) {
    if (mind.bend !== bend.x) [mind.bend, mind.pace] = [bend.x, bend.limit + skill.nerve + wobble(mind) * skill.blur * 2];
    check(bend.x - p.x, mind.pace);
  }
  // Krowy na bocznicy lepiej nie potrącić. Nie każdy o tym pamięta.
  const fork = state.track.forks[p.siding >= 0 ? p.siding : p.next];
  if (fork?.kind === 'cow' && p.y < 1 && (p.siding >= 0 || p.turned) && fork.x - p.x < 12 && skill.wary > 0.8) check(fork.x + 6 - p.x, RULES.siding.cow);
  return need;
}

/** Schyla się tuż przed tym, jak doleci węgiel. */
function dodge(mind: BotMind, state: HandcarState, id: number): boolean {
  const coal = state.flights.find((f) => f.what === 'coal' && f.on === id);
  if (!coal) return false;
  if (mind.coal !== coal.at) {
    mind.coal = coal.at;
    mind.duckAt = nextRandom(mind) < mind.skill.duck ? coal.at - 6 + Math.round(wobble(mind) * 5) : Infinity;
  }
  return state.tick >= mind.duckAt;
}

/** Pompuje w rytm, z pomyłką taką, jaką ma ręka. */
function pull(mind: BotMind, state: HandcarState, p: Player, input: Input): void {
  input.gap = state.tick + 1 - p.strokeAt;
  if (!inRhythm(p, state.tick)) {
    input.act = true;
    return;
  }
  if (mind.after !== p.strokeAt) {
    mind.after = p.strokeAt;
    mind.strokeAt = p.strokeAt + Math.round(beatOf(p.v) + wobble(mind) * mind.skill.feel * 1.9);
  }
  input.act = state.tick + 1 >= mind.strokeAt;
}

/** Jedna łopata: najpierw własna zwrotnica, potem cudza. */
function shovel(mind: BotMind, state: HandcarState, id: number, input: Input): void {
  const { skill } = mind;
  const p = state.players[id]!;
  if (p.turned && mind.seen !== p.next && toFork(state, p) < RULES.fork.from * 0.8) {
    mind.seen = p.next;
    mind.fixAt = nextRandom(mind) < skill.wary ? state.tick + Math.round(skill.slow * (0.7 + nextRandom(mind) * 0.6)) : Infinity;
  }
  if (!p.turned && mind.seen === p.next) mind.seen = -1;
  if (state.tick < p.shovelAt) return;
  if (p.turned && mind.seen === p.next && state.tick >= mind.fixAt) {
    input.own = true;
    return;
  }
  if (state.tick < mind.thinkAt) return;
  mind.thinkAt = state.tick + Math.round(skill.slow * (0.8 + nextRandom(mind) * 0.8));
  if (nextRandom(mind) > skill.mean) return;
  // Woli dokuczyć temu, z kim sąsiaduje w wyścigu, a nie temu, kto i tak odpada.
  let [best, side] = [0, 0];
  for (const way of [-1, 1]) {
    const on = beside(state, id, way);
    if (on < 0 || !canFlip(state, id, on)) continue;
    const other = state.players[on]!;
    // Kto umie patrzeć, nie naprawia nikomu przestawionej zwrotnicy.
    if (other.turned && nextRandom(mind) < skill.wary + 0.3) continue;
    const worth = 1 + nextRandom(mind) - Math.abs(other.x - p.x) / 60;
    if (worth > best) [best, side] = [worth, way];
  }
  if (side < 0) input.left = true;
  if (side > 0) input.right = true;
}

/** Z lokomotywy rzuca węglem w kogoś z tyłu albo przestawia mu zwrotnicę. */
function stoke(mind: BotMind, state: HandcarState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (state.tick < p.shovelAt || state.tick < mind.thinkAt || skill.way === 'masher') return IDLE_INPUT;
  mind.thinkAt = state.tick + Math.round(skill.slow * (0.5 + nextRandom(mind)));
  const riders = ridersOf(state);
  const want = fromLast(state)[Math.floor(nextRandom(mind) * nextRandom(mind) * riders.length)];
  if (want === undefined) return IDLE_INPUT;
  if (p.aim !== want && nextRandom(mind) < 0.6) return { ...IDLE_INPUT, right: true };
  if (nextRandom(mind) > skill.throws) return IDLE_INPUT;
  const on = state.players[p.aim];
  return on && !on.turned && canFlip(state, id, p.aim) && nextRandom(mind) < 0.4 ? { ...IDLE_INPUT, own: true } : { ...IDLE_INPUT, act: true };
}
