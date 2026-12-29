import { nextRandom } from '../../sim/rng.ts';
import { RULES as R } from '../data/rules.ts';
import { SKILL } from '../data/bots.ts';
import { type Golf, IDLE, distance, length } from './golf.ts';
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
    // Do kanionu patří mezizastávka. Na plný dostřel se přes něj nedá doletět.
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
    const speed = range * Math.sqrt(R.gravity / (range + R.muzzle));
    b.charge = b.level === 'full' ? R.charge : Math.min(R.charge, Math.round((speed * R.charge) / R.speed));
  }
  if (p.place) return { ...IDLE, x: b.x, y: b.y, fire: !p.moved && s.tick >= b.at };
  const go = s.tick >= b.at;
  return { x: b.x, y: b.y, slope: 1, hold: go && p.charge < b.charge, fire: go && p.charge >= b.charge };
}
