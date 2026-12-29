import { elevation, obstacle } from './course.ts';
import { nextRandom } from '../../sim/rng.ts';
import { COURSES, LAYOUTS, RULES as R, type Patch } from '../data/rules.ts';

export const IDLE = { x: 0, y: 1, slope: 0.72, hold: false, fire: false, blast: false, ax: 0, ay: 0 };
export type Input = typeof IDLE;
type Spot = { x: number; y: number };
export const length = (x: number, y: number) => Math.sqrt(x * x + y * y);
export const distance = (a: Spot, b: Spot) => length(a.x - b.x, a.y - b.y);
export type Event = {
  type: 'sail' | 'gate' | 'train' | 'blast' | 'out' | 'wall' | 'fire' | 'land' | 'flip' | 'crash' | 'cup' | 'shift' | 'over' | Patch['kind'];
  player: number;
  gain?: boolean;
  victim?: number;
  x?: number;
  y?: number;
  z?: number;
};
function player(i: number, n: number) {
  return {
    x: (i - (n - 1) / 2) * 3.6,
    y: 0,
    z: 0,
    fromX: 0,
    fromY: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    dx: 0,
    dy: 1,
    slope: IDLE.slope,
    flying: false,
    charge: 0,
    shots: 0,
    total: 0,
    points: 0,
    place: 0,
    finished: 0,
    flips: 0,
    falls: 0,
    turned: 0,
    ready: 0,
    bumped: 0,
    moved: false,
    gear: false,
    boosted: false,
    sliding: false,
    shotAt: 0,
    landed: -100,
    reload: 0,
    downedAt: 0,
    hits: 0,
    flipPoint: false,
  };
}
export type Player = ReturnType<typeof player>;
export type Golf = {
  tick: number;
  phase: 'ready' | 'play' | 'over';
  phaseEndsAt: number;
  events: Event[];
  players: Player[];
  hole: number;
  plan: number[];
  rng: number;
  wind: number;
  cup: Spot;
  ground: Patch[];
};
export function createGolf(n: number, seed: number): Golf {
  const s: Golf = {
    tick: 0,
    phase: 'ready',
    phaseEndsAt: 0,
    events: [],
    players: Array.from({ length: n }, (_, i) => player(i, n)),
    hole: 0,
    rng: seed,
    plan: [],
    wind: 0,
    cup: { x: 0, y: 0 },
    ground: [],
  };
  const pool = COURSES.map((_, i) => i);
  while (s.plan.length < R.holes) s.plan.push(pool.splice(Math.floor(nextRandom(s) * pool.length), 1)[0]!);
  setup(s);
  return s;
}
function setup(s: Golf) {
  s.phase = 'ready';
  s.phaseEndsAt = s.tick + R.ready;
  s.wind = (nextRandom(s) < 0.5 ? -1 : 1) * (0.45 + nextRandom(s) * 1.25);
  const layout = LAYOUTS[s.plan[s.hole]!]!;
  s.cup = { x: layout.cup.x + Math.round(nextRandom(s) * 4) - 2, y: layout.cup.y + Math.round(nextRandom(s) * 4) - 2 };
  s.ground = layout.ground.map((a) => ({ ...a }));
  s.players.forEach((p, i) => {
    const { total, points, finished, flips, falls, gear, hits } = p;
    Object.assign(p, player(i, s.players.length), { total, points, finished, flips, falls, gear, hits });
    p.z = elevation(s.plan[s.hole]!, p.x, p.y);
    aim(p, s.cup.x - p.x, s.cup.y - p.y);
  });
}
function aim(p: Player, x: number, y: number) {
  const d = length(x, y);
  if (d > 0.001) {
    p.dx = x / d;
    p.dy = y / d;
  }
}
export function placesOf(s: Golf) {
  const better = (a: Player, b: Player) => a.points - b.points || a.finished - b.finished || b.total - a.total;
  return s.players.map((p) => 1 + s.players.filter((q) => better(q, p) > 0).length);
}
// Składowe prędkości używane także do podglądu pierwszego kawałka lotu.
export function velocity(p: Player, charge: number) {
  const speed = R.speed * Math.max(0.06, charge / R.charge);
  const flat = speed / length(1, p.slope);
  return { vx: p.dx * flat, vy: p.dy * flat, vz: p.slope * flat };
}
function launch(s: Golf, p: Player, i: number, input: Input) {
  if (p.ready > s.tick) return;
  aim(p, input.x, input.y);
  p.slope = Math.max(0.15, Math.min(3, input.slope));
  if (input.hold) p.charge = Math.min(R.charge, p.charge + 1);
  if (input.fire) {
    Object.assign(p, velocity(p, p.charge));
    p.fromX = p.x;
    p.fromY = p.y;
    p.flying = true;
    p.z = elevation(s.plan[s.hole]!, p.x, p.y) + R.muzzle;
    p.shotAt = s.tick;
    p.sliding = false;
    p.shots++;
    p.total++;
    p.boosted = false;
    s.events.push({ type: 'fire', player: i });
  }
  if (!input.hold || input.fire) p.charge = 0;
}
function land(s: Golf, p: Player, i: number) {
  p.flying = false;
  p.landed = s.tick;
  p.sliding = false;
  p.ready = s.tick + 30;
  p.vx = p.vy = p.vz = 0;
  aim(p, s.cup.x - p.x, s.cup.y - p.y);
  s.events.push({ type: 'land', player: i, x: p.x, y: p.y, z: p.z });
  if (p.shots === 0) return;
  for (const [j, q] of s.players.entries()) {
    if (i === j || q.flying || q.place || q.ready > s.tick || distance(p, q) > 2.1) continue;
    q.turned++;
    q.falls++;
    q.charge = 0;
    q.ready = s.tick + 60;
    aim(q, q.x - s.cup.x, q.y - s.cup.y);
    p.flips++;
    const gain = !p.flipPoint;
    if (gain) {
      p.points++;
      p.flipPoint = true;
    }
    s.events.push({ type: 'flip', player: i, victim: j, gain });
    break;
  }
}
function fly(s: Golf, p: Player, i: number, already: number) {
  if (!p.sliding) {
    p.vx += s.wind / 60;
    p.vz -= R.gravity / 60;
  }
  p.x += p.vx / 60;
  p.y += p.vy / 60;
  p.z += p.vz / 60;
  const id = s.plan[s.hole]!,
    layout = LAYOUTS[id]!;
  const floor = elevation(id, p.x, p.y);
  const wall = layout.blocks.find((b) => Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.y - b.y) < b.d / 2 && p.z < elevation(id, b.x, b.y) + b.h);
  const hit = obstacle(id, s.tick, p.x, p.y, p.z + 0.55);
  const cliff = id === 3 && p.z < floor - 0.9;
  if (hit || wall || cliff || (floor === -16 && p.z <= -9) || Math.abs(p.x) > 33 || p.y < -12 || p.y > layout.cup.y + 17) {
    s.events.push({ type: hit ?? (wall ? 'wall' : 'out'), player: i, x: p.x, y: p.y, z: p.z });
    p.x = p.fromX;
    p.y = p.fromY;
    p.z = elevation(id, p.x, p.y);
    p.vx = p.vy = p.vz = 0;
    p.flying = p.sliding = false;
    p.ready = s.tick + 40;
    p.falls++;
    aim(p, s.cup.x - p.x, s.cup.y - p.y);
    return;
  }
  if (p.z > floor) return;
  p.z = floor;
  if (distance(p, s.cup) <= R.cup + (p.gear ? 0.32 : 0)) {
    p.flying = false;
    p.place = already + 1;
    p.finished++;
    p.points += (R.awards[already] ?? 0) + (p.shots === 1 ? 2 : 0);
    p.sliding = false;
    p.reload = s.tick + 42;
    s.events.push({ type: 'cup', player: i, x: p.x, y: p.y, z: p.z });
    return;
  }
  const patch = s.ground
    .slice()
    .reverse()
    .find((a) => distance(p, a) < a.r);
  if (patch?.kind === 'ice' && length(p.vx, p.vy) > 1) {
    if (p.vz !== 0) s.events.push({ type: 'ice', player: i });
    p.sliding = true;
    p.vz = 0;
    p.vx *= 0.976;
    p.vy *= 0.976;
    return;
  }
  if (patch && !p.boosted && patch.kind !== 'mud' && patch.kind !== 'ice') {
    p.boosted = true;
    p.sliding = false;
    p.z = floor + 0.1;
    p.vz = patch.kind === 'mine' ? 12 : 7;
    const k = patch.kind === 'mine' ? 1 : -0.43;
    p.vx *= k;
    p.vy *= k;
    s.events.push({ type: patch.kind, player: i, x: p.x, y: p.y, z: p.z });
    return;
  }
  if (patch?.kind === 'mud') s.events.push({ type: 'mud', player: i });
  land(s, p, i);
}
function collisions(s: Golf) {
  for (const [i, p] of s.players.entries()) {
    if (!p.flying || p.z < 1 || p.bumped > s.tick) continue;
    for (let j = 0; j < i; j++) {
      const q = s.players[j]!;
      if (!q.flying || q.z < 1 || q.bumped > s.tick || Math.abs(q.z - p.z) > 1.3 || distance(p, q) > 1.25) continue;
      const d = distance(p, q) || 1,
        x = (p.x - q.x) / d,
        y = (p.y - q.y) / d;
      const push = Math.max(4, (q.vx - p.vx) * x + (q.vy - p.vy) * y);
      p.vx += x * push;
      p.vy += y * push;
      q.vx -= x * push;
      q.vy -= y * push;
      p.bumped = q.bumped = s.tick + 40;
      s.events.push({ type: 'crash', player: i, victim: j, x: p.x, y: p.y, z: p.z });
      break;
    }
  }
}
// Jeden cel na strzał, jedna utrata wysokości na dołek. Ostatnie sekundy są bezpieczne.
export function exposed(s: Golf, q: Player) {
  return q.flying && !q.downedAt && !q.sliding && q.z - elevation(s.plan[s.hole]!, q.x, q.y) > 2.5 && distance(q, s.cup) > 6 && s.phaseEndsAt - s.tick > 300;
}
function flak(s: Golf, p: Player, i: number, input: Input) {
  if (!input.blast || p.reload > s.tick || s.phaseEndsAt - s.tick <= 300) return;
  p.reload = s.tick + R.reload;
  const x = input.ax,
    y = input.ay;
  let victim = -1,
    best = R.flakRadius;
  s.players.forEach((q, j) => {
    if (!exposed(s, q)) return;
    const d = length(q.x - x, q.y - y);
    if (d < best) {
      victim = j;
      best = d;
    }
  });
  const q = s.players[victim];
  if (q) {
    q.downedAt = s.tick;
    q.falls++;
    p.hits++;
    q.vz = Math.min(-6, q.vz - 5);
    q.vx *= 0.52;
    q.vy *= 0.52;
  }
  s.events.push({ type: 'blast', player: i, victim, x, y, z: q?.z ?? elevation(s.plan[s.hole]!, x, y) + 3 });
}
export function step(s: Golf, inputs: readonly Input[]) {
  s.events = [];
  if (s.phase === 'over') return;
  s.tick++;
  if (s.phase === 'ready') {
    if (s.tick >= s.phaseEndsAt) {
      s.phase = 'play';
      s.phaseEndsAt = s.tick + 60 * R.seconds;
    }
    return;
  }
  const already = s.players.filter((p) => p.place).length;
  // Zestrzelenia następują przed ruchem, niezależnie od kolejności graczy.
  s.players.forEach((p, i) => {
    if (p.place) flak(s, p, i, inputs[i] ?? IDLE);
  });
  s.players.forEach((p, i) => {
    const input = inputs[i] ?? IDLE;
    if (p.place) {
      if (input.fire && !p.moved && s.phaseEndsAt - s.tick > 300) {
        aim(p, input.x, input.y);
        p.moved = true;
        const next = { x: s.cup.x + p.dx * R.shift, y: s.cup.y + p.dy * R.shift };
        const layout = LAYOUTS[s.plan[s.hole]!]!;
        if (distance(next, layout.cup) > 9 || layout.blocks.some((b) => Math.abs(next.x - b.x) < b.w / 2 + R.cup && Math.abs(next.y - b.y) < b.d / 2 + R.cup)) {
          p.moved = false;
          return;
        }
        s.cup = next;
        s.events.push({ type: 'shift', player: i });
      }
    } else if (p.flying) fly(s, p, i, already);
    else launch(s, p, i, input);
  });
  collisions(s);
  if (already >= Math.ceil(s.players.length / 2)) s.phaseEndsAt = Math.min(s.phaseEndsAt, s.tick + 60 * R.closing);
  if (s.tick >= s.phaseEndsAt || s.players.every((p) => p.place)) {
    if (s.hole + 1 < R.holes) {
      s.hole++;
      setup(s);
    } else {
      s.phase = 'over';
      s.events.push({ type: 'over', player: -1 });
    }
  }
}
