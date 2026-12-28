import type { State } from '../net/rules.ts';

export const idle = { press: false, action: 0, x: 0, y: 0, gas: 0, fire: false };
export type Input = typeof idle;
export const fields = {
  press: 'press',
  action: { scale: 1, limit: 100, with: 'press' },
  x: { scale: 100, limit: 100 },
  y: { scale: 100, limit: 100 },
  gas: { scale: 1, limit: 1 },
  fire: 'held',
} as const;
export type Player = { points: number; hits: number; falls: number };
export type Match = State & { players: Player[]; events: { type: string; player: number }[] };
export function places(s: Match) {
  return s.players.map((_, i) => i).sort((a, b) => s.players[b]!.points - s.players[a]!.points);
}
export const common = {
  startedAt: () => 0,
  idle,
  fields,
  places,
  tally: (s: Match) => s.players.map(({ hits, falls }) => ({ hits, falls })),
  mine: () => false,
  movers: () => [],
};
export function random(s: { seed: number }, n: number) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((s.seed / 4294967296) * n);
}
export type Mind = { seed: number; skill: string };
export function createBot(skill: string, seed: number) {
  return { seed, skill };
}
export function click(action: number) {
  return { ...idle, press: true, action };
}
