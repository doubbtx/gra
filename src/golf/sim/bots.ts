import { farthest, length, reachOf } from './flight.ts';
import { nextRandom } from '../../sim/rng.ts';
import { LAYOUTS, RULES as R } from '../data/rules.ts';
import { SKILL } from '../data/bots.ts';
import { canBrake, distance, dropping, exposed, type Golf, IDLE, landing, type Player, safe } from './golf.ts';

export function createBot(level: keyof typeof SKILL, rng: number) {
  return { rng, level, x: 0, y: 1, slope: IDLE.slope, hold: 0, stamp: '', at: 0, umbrella: false };
}
type Bot = ReturnType<typeof createBot>;

/** Najbliższa flagi półka, na którą da się doskoczyć. Bez półek celem jest od razu dołek. */
function goalOf(s: Golf, p: Player) {
  const { islands } = LAYOUTS[s.plan[s.hole]!]!;
  const range = farthest(1) - 22;
  if (distance(p, s.cup) < range) return s.cup;
  let best: { x: number; y: number } = s.cup,
    least = 1e9;
  for (const a of islands) {
    const d = distance(a, s.cup);
    if (distance(p, a) > range || distance(p, a) < a.r || d >= least) continue;
    best = a;
    least = d;
  }
  return best;
}
/** Dobiera nachylenie i zasięg tak, żeby bez wiatru spaść na cel i nie walnąć po drodze w mur. */
function solve(s: Golf, p: Player, x: number, y: number) {
  const d = length(x, y) || 1;
  const probe = { ...p, dx: x / d, dy: y / d };
  let best = { slope: 1, reach: d, ticks: 200, off: 1e9 };
  for (const slope of [0.9, 1.3, 0.6, 2]) {
    probe.slope = slope;
    let reach = Math.min(d, farthest(slope));
    for (let k = 0; k < 4; k++) {
      const end = landing(s, probe, reach);
      const off = length(end.x - p.x - x, end.y - p.y - y) + (end.ok ? 0 : 40);
      if (off < best.off) best = { slope, reach, ticks: end.ticks, off };
      const next = reach + d - length(end.x - p.x, end.y - p.y);
      reach = Math.max(R.shortest, Math.min(farthest(slope), next));
    }
    if (best.off < 1.5) break;
  }
  return best;
}
function plan(b: Bot, s: Golf, p: Player) {
  const skill = SKILL[b.level];
  const miss = () => nextRandom(b) + nextRandom(b) - 1;
  const goal = goalOf(s, p);
  const x = goal.x - p.x,
    y = goal.y - p.y;
  b.at = s.tick + Math.round(skill.wait * (0.75 + nextRandom(b) * 0.6));
  b.umbrella = nextRandom(b) < skill.umbrella;
  if (b.level === 'full') {
    Object.assign(b, { x, y, slope: 1, hold: Math.round((farthest(1) - R.shortest) / R.sweep) });
    return;
  }
  const first = solve(s, p, x, y);
  const t = first.ticks / 60;
  const drift = b.level === 'windless' ? 0 : 0.5 * s.wind * t * t * (1 + miss() * skill.wind);
  const side = miss() * skill.side;
  b.x = x - drift + side * y;
  b.y = y - side * x;
  const shot = solve(s, p, b.x, b.y);
  b.slope = shot.slope;
  b.hold = Math.max(1, Math.round((shot.reach - R.shortest) / R.sweep + miss() * skill.late));
}
export function botInput(b: Bot, s: Golf, i: number) {
  const p = s.players[i]!;
  if (b.level === 'idle' || s.phase !== 'play') return IDLE;
  if (p.flying) {
    // Parasol otwiera, gdy z tego miejsca spadłby w dołek.
    if (!b.umbrella || !canBrake(s, p) || (s.tick + i) % 4 || distance(p, s.cup) > 22) return IDLE;
    const end = dropping(s, p);
    return end.ok && distance(end, s.cup) < 1.9 ? { ...IDLE, fire: true } : IDLE;
  }
  if (p.ready > s.tick) return IDLE;
  const stamp = [s.hole, p.total, p.turned, p.place, p.landed].join('/');
  if (b.stamp !== stamp) {
    b.stamp = stamp;
    plan(b, s, p);
  }
  if (s.tick < b.at) return IDLE;
  if (!p.place) return { ...IDLE, x: b.x, y: b.y, slope: b.slope, reach: reachOf(p.charge + 1, b.slope), hold: p.charge < b.hold, fire: p.charge >= b.hold };
  if (b.level === 'peaceful' || safe(s)) return IDLE;
  if (!p.moved && s.tick % 211 === i) return { ...IDLE, x: nextRandom(b) - 0.5, y: nextRandom(b) - 0.5, fire: true };
  if (s.tick < p.reload || s.tick % 37 !== i) return IDLE;
  const q = s.players.find((q) => exposed(s, q) && !q.braked);
  if (!q) return IDLE;
  // Celuje tam, gdzie lecący będzie za chwilę.
  const t = R.flak.delay / 60,
    error = () => (nextRandom(b) - 0.5) * (b.level === 'hard' ? 9 : 15);
  return { ...IDLE, blast: true, ax: q.x + q.vx * t + error(), ay: q.y + q.vy * t + error() };
}
