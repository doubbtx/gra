import type { Rules } from '../../src/net/rules.ts';
import { nextRandom } from '../../src/sim/rng.ts';
import { isGun, combos } from '../data/parts.ts';
import { create, dist, editable, idle, places, step, draft, target, len, press, type State, type Input } from './game.ts';

type Level = 'easy' | 'normal' | 'hard' | 'random' | 'ram' | 'idle';
export const createBot = (level: Level, seed: number) => ({ level, rng: seed, at: 0, round: -1, plan: [] as number[], order: idle });
type Bot = ReturnType<typeof createBot>;
export function think(b: Bot, s: State, i: number): Input {
  const p = s.players[i]!,
    hard = b.level === 'hard',
    rand = () => nextRandom(b);
  if (b.level === 'idle') return idle;
  if (s.phase !== 'fight') {
    if (!editable(s, i)) return idle;
    if (s.round !== b.round) {
      b.round = s.round;
      b.at = s.tick + 12 + i * 4;
      const pick = (k: number) => s.offer[k + Math.floor(rand() * 3)]!;
      const kit = [pick(3), pick(3), -1, -1, pick(6), -1, pick(9), -1, pick(0)];
      const pairs = combos.filter((pair) => pair.every((x) => s.offer.includes(x)));
      if (pairs.length && b.level !== 'random' && b.level !== 'easy') {
        for (const id of pairs[Math.floor(rand() * pairs.length)]!) kit[id < 4 ? 8 : id < 8 ? 1 : id < 12 ? 4 : 6] = id;
      }
      if (rand() < 0.24) kit[1] = 16;
      if (b.level === 'random') {
        for (const k of [0, 1, 3, 4, 6]) kit[k] = s.offer[3 + Math.floor(rand() * 10)]!;
      }
      if (hard && !s.round) {
        const gun = [10, 8, 11, 9].find((id) => s.offer.includes(id))!;
        kit[8] = s.offer.slice(0, 3).sort((a, b) => a - b)[0]!;
        kit[3] = kit[4] = gun;
        kit[6] = s.offer.includes(14) ? 14 : pick(9);
        kit[1] = s.offer.includes(6) ? 6 : s.offer.includes(4) ? 4 : 5;
      }
      const leader = s.players.reduce((a, c) => (a.points > c.points ? a : c));
      if (s.round && hard) {
        kit.splice(0, kit.length, ...p.kit);
        if (p.kit.filter(isGun).length < 2) kit[3] = [10, 8, 11, 9].find((id) => s.offer.includes(id))!;
      }
      if (s.round && b.level !== 'random') {
        const counter = leader.kit.includes(11) ? 14 : leader.kit.includes(8) ? 9 : leader.kit.includes(5) ? 1 : 12;
        if (s.offer.includes(counter) && (!hard || counter >= 12)) kit[counter < 4 ? 8 : counter < 12 ? 4 : 6] = counter;
      }
      b.plan = kit;
    }
    if (s.tick < b.at) return idle;
    b.at = s.tick + 27;
    for (const slot of [8, 4, 3, 6, 1, 0]) {
      const id = b.plan[slot]!;
      if (id >= 0 && id !== p.kit[slot] && draft(s, p, slot, id)) {
        if (s.round) b.at = s.phaseEndsAt;
        return { ...idle, fit: true, slot, id };
      }
    }
    return idle;
  }
  if (s.tick < b.at && b.at - s.tick <= 27) return b.order;
  b.at = s.tick + (hard ? 5 : b.level === 'easy' ? 27 : 13);
  let q = p,
    best = Infinity;
  for (const a of s.players)
    if (a !== p && a.hp) {
      const score = dist(p, a) + (hard ? a.hp * 0.028 : 0);
      if (score < best) {
        q = a;
        best = score;
      }
    }
  let x = q.x - p.x,
    y = q.y - p.y;
  if (!p.hp) {
    x += q.vx * 0.6;
    y += q.vy * 0.6;
    return (b.order = { ...idle, turn: Math.sign(x), gas: Math.sign(y), fire: len(x, y) < 3 });
  }
  const side = x * p.dy - y * p.dx,
    forward = x * p.dx + y * p.dy;
  const aim = Math.max(-1, Math.min(1, side / Math.max(1, forward) + (rand() - 0.5) * (hard ? 0.06 : 0.54)));
  const armed = b.level !== 'ram';
  const fire = armed && (hard ? p.kit.some((id, k) => isGun(id) && target(s, p, k).victim !== undefined && forward > 0) : rand() < 0.31);
  if (s.phaseEndsAt - s.tick < 810 && (Math.abs(p.x) > 17 || Math.abs(p.y) > 11)) {
    x = -p.x;
    y = -p.y;
  }
  if (hard) {
    if (s.yard === 1 && s.tick >= s.repair && p.hp < 92) {
      x = -p.x;
      y = -p.y;
    }
    if (s.yard === 0 && press(s).left < 62 && Math.abs(p.x - press(s).x) < 4) {
      x = p.x >= press(s).x ? 8 : -8;
      y = 0;
    }
    if (s.drops.some((d) => dist(d, p) < 4)) {
      x = p.dx * 8;
      y = p.dy * 8;
    }
  }
  const turn = x * p.dy - y * p.dx,
    along = x * p.dx + y * p.dy;
  return (b.order = {
    ...idle,
    gas: along < 0 && len(x, y) < 7 ? -1 : along < 0 ? 0 : 1,
    turn: Math.abs(turn) < 0.7 && along > 0 ? 0 : turn > 0 ? 1 : -1,
    aim,
    fire,
    use: armed && best < 10 && (hard || rand() < 0.34),
  });
}
const axis = { scale: 1, limit: 1 };
export const SCRAP: Rules<State, Input, Bot> = {
  idle,
  create,
  step,
  places,
  think,
  createBot,
  fields: {
    gas: axis,
    turn: axis,
    aim: { scale: 100, limit: 100 },
    fire: 'held',
    use: 'held',
    fit: 'press',
    slot: { scale: 1, limit: 8, with: 'fit' },
    id: { scale: 1, limit: 16, with: 'fit' },
  },
  tally: (s) => s.players.map((p) => ({ hits: p.hits, falls: p.falls })),
  outfit: () => {},
  mine: (e, _s, i) => e.player === i,
  view: (a) => a,
  movers: (s) => s.players,
};
