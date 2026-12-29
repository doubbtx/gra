import { elevation } from './course.ts';
import { nextRandom } from '../../sim/rng.ts';
import { RULES as R } from '../data/rules.ts';
import { SKILL } from '../data/bots.ts';
import { type Golf, IDLE, exposed, distance, length } from './golf.ts';
export function createBot(level: keyof typeof SKILL, rng: number) {
  return { rng, level, x: 0, y: 0, stamp: '', at: 0, charge: 0 };
}
export function botInput(b: ReturnType<typeof createBot>, s: Golf, i: number) {
  const p = s.players[i]!;
  if (b.level === 'idle' || s.phase !== 'play' || p.flying || p.ready > s.tick) return IDLE;
  const stamp = [s.hole, p.total, p.turned, p.place].join('/');
  if (b.stamp !== stamp) {
    b.stamp = stamp;
    const { wait, error } = SKILL[b.level];
    b.at = s.tick + Math.round(wait * (0.75 + nextRandom(b) * 0.6));
    const miss = () => 2 * nextRandom(b) - 1;
    // W kanionie pełny zasięg nie wystarczy. Najpierw celuj w półkę przed flagą.
    const canyon = s.plan[s.hole] === 3;
    const goal = canyon && p.y < 20 ? { x: -1, y: 81 } : s.cup;
    const spread = error * (distance(goal, p) + 13);
    const y = goal.y - p.y + miss() * spread;
    const x = goal.x - p.x + miss() * spread;
    // Przy kącie 45° szacujemy czas lotu z odległości, potem poprawiamy na wiatr.
    const d = length(x, y);
    b.x = x - (s.wind * (d + R.muzzle)) / R.gravity;
    b.y = y;
    const range = length(b.x, b.y);
    const rise = elevation(s.plan[s.hole]!, goal.x, goal.y) - p.z;
    const speed = range * Math.sqrt(R.gravity / Math.max(1, range + R.muzzle - rise));
    b.charge = b.level === 'full' ? R.charge : Math.min(R.charge, Math.round((speed * R.charge) / R.speed));
  }
  if (p.place) {
    if (s.tick < b.at || b.level === 'peaceful') return IDLE;
    if (!p.moved) return { ...IDLE, x: b.x, y: b.y, fire: true };
    if (s.tick < p.reload || s.tick % 37 !== i) return IDLE;
    const q = s.players.find((q) => exposed(s, q));
    if (!q) return IDLE;
    const error = () => SKILL[b.level].error * (nextRandom(b) - 0.5) * 105;
    return { ...IDLE, blast: true, ax: q.x + error(), ay: q.y + error() };
  }
  const go = s.tick >= b.at;
  return { ...IDLE, x: b.x, y: b.y, slope: 1, hold: go && p.charge < b.charge, fire: go && p.charge >= b.charge };
}
