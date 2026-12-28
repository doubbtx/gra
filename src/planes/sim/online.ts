import { common, idle, createBot, random, type Mind, type Input } from '../../net/board.ts';
import type { Rules } from '../../net/rules.ts';
function norm(x: number, y: number, z = 0) {
  return Math.sqrt(x * x + y * y + z * z);
}
type Spot = { x: number; y: number; z: number };
export const dist = (a: Spot, b: Spot) => norm(a.x - b.x, a.y - b.y, a.z - b.z);
export const clouds = [
  { x: 140, y: 150, z: 120 },
  { x: -195, y: 190, z: -120 },
  { x: 0, y: 270, z: 0 },
];
export const cables = [
  { x: 180, y: 170, z: -110 },
  { x: -155, y: 150, z: 120 },
  { x: 30, y: 110, z: 260 },
];
export const kitchen = { x: 0, y: 110, z: 0 };
export function hidden(p: Spot) {
  return clouds.some((c) => dist(c, p) < 70);
}
function spawn(i: number, cycle: number) {
  const [x = 0, z = 0] = [
    [0, -330],
    [260, 260],
    [-330, 0],
    [330, 0],
    [-260, 260],
    [260, -260],
    [0, 330],
    [-260, -260],
  ][(i + cycle) % 8]!;
  const d = norm(x, z);
  return {
    x,
    y: 115 + i * 9,
    z,
    dx: -x / d,
    dz: -z / d,
    dy: 0,
    bank: 0,
    speed: 1.45,
    lost: [-100, -100, -100, -100, -100],
    hp: [3, 2, 2, 2, 3],
    roll: 0,
    heat: 0,
    jam: 0,
    bag: false,
    dust: 0,
    fall: 0,
    cycle,
  };
}
function create(n: number, seed: number) {
  return {
    seed,
    tick: 0,
    phase: 'play',
    phaseEndsAt: 6000,
    players: Array.from({ length: n }, (_, i) => ({ ...spawn(i, seed % 8), points: 0, hits: 0, falls: 0, cooler: false })),
    shots: [] as (Spot & { dx: number; dy: number; dz: number; owner: number; life: number })[],
    events: [] as { type: string; player: number }[],
    refill: 0,
  };
}
type Game = ReturnType<typeof create>;
type Pilot = Game['players'][number];
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
function crash(s: Game, p: Pilot, by?: Pilot) {
  if (p.fall) return;
  p.fall = 480;
  p.falls++;
  p.roll = 0;
  if (by) {
    by.points += 3;
    by.hits++;
  }
  s.events.push({ type: 'hit', player: s.players.indexOf(p) });
}
export function damage(s: Game, p: Pilot, k: number, by?: Pilot) {
  if (!p.hp[k] || p.fall) return;
  p.hp[k]!--;
  if (!p.hp[k]) {
    p.lost[k] = s.tick;
    if (by) {
      by.points++;
      s.events.push({ type: 'ok', player: s.players.indexOf(by) });
    }
    if (!p.hp[4] || (!p.hp[2] && !p.hp[3]) || p.hp.filter((v) => !v).length >= 3) crash(s, p, by);
  }
}
export const PLANES: Rules<Game, Input, Mind> = {
  ...common,
  create,
  createBot,
  view: (a) => ({ ...a, players: a.players.map((p) => ({ ...p })) }),
  movers: (s) => s.players,
  outfit(s, i) {
    s.players[i]!.cooler = true;
  },
  step(s, inputs) {
    if (s.phase === 'over') return;
    s.tick++;
    s.events = [];
    if (s.refill) s.refill--;
    const ps = s.players;
    ps.forEach((p, i) => {
      const u = inputs[i] ?? idle;
      if (p.fall && --p.fall < 180) {
        if (!p.fall) Object.assign(p, spawn(i, p.cycle + 1));
        return;
      }
      if (p.dust) p.dust--;
      if (p.roll) p.roll--;
      if (u.press && !p.fall) {
        if (u.action === 1 && !p.roll) p.roll = 300;
        if (u.action === 2 && p.bag) {
          p.bag = false;
          for (const q of ps) if (q.y < p.y && norm(q.x - p.x, q.z - p.z) < 100 && !q.fall) q.dust = 180;
        }
      }
      const r = norm(p.x, p.z);
      let turn = u.x;
      if (r > 455) {
        const side = p.dx * p.z - p.dz * p.x;
        turn = Math.abs(side) < 10 && p.dx * p.x + p.dz * p.z > 0 ? 1 : clamp(side / 90);
      }
      p.bank += 0.12 * (turn - p.bank);
      const yaw = p.bank * (p.fall ? 0.018 : 0.032) + (!p.hp[2] ? -0.009 : 0) + (!p.hp[3] ? 0.009 : 0);
      const x = p.dx + yaw * p.dz,
        z = p.dz - yaw * p.dx,
        d = norm(x, z);
      p.dx = x / d;
      p.dz = z / d;
      p.dy += 0.09 * ((p.fall ? -0.43 + u.y * 0.34 : !p.hp[0] ? -0.22 : u.y * (p.hp[1] ? 0.63 : 0.27)) - p.dy);
      p.speed += 0.03 * ((1.5 + 0.55 * u.gas) * (p.cooler ? 0.9 : 1) - p.speed);
      p.x += p.dx * p.speed;
      p.z += p.dz * p.speed;
      p.y = Math.min(340, p.y + p.dy * p.speed);
      if (p.y < 8) {
        crash(s, p);
        p.fall = Math.min(p.fall, 180);
        return;
      }
      if (p.fall) {
        for (const q of ps)
          if (!q.fall && dist(p, q) < 30) {
            crash(s, q, p);
            p.fall = 180;
            break;
          }
        return;
      }
      if (!s.refill && dist(p, kitchen) < 40) {
        p.bag = true;
        s.refill = 480;
      }
      for (const c of cables) if (p.y < c.y && norm(c.x - p.x, c.z - p.z) < 12 && s.tick % 8 === 0) damage(s, p, p.hp[2] ? 2 : 3);
      if (p.jam) p.jam--;
      p.heat = Math.max(0, p.heat - (p.cooler ? 0.52 : 0.35));
      if (u.fire && !p.jam && s.tick % 6 === 0 && p.roll < 246) {
        p.heat += 10;
        if (p.heat >= 100) p.jam = 125;
        s.shots.push({ owner: i, x: p.x, y: p.y, z: p.z, dx: p.dx * 7, dy: p.dy * 7, dz: p.dz * 7, life: 52 });
        s.events.push({ type: 'hit', player: i });
      }
    });
    s.shots = s.shots.filter((b) => {
      b.x += b.dx;
      b.y += b.dy;
      b.z += b.dz;
      for (const q of ps) {
        if (q === ps[b.owner] || q.fall || q.roll > 245 || Math.abs(q.x - b.x) > 19 || dist(q, b) > 19) continue;
        let k = random(s, 5);
        while (!q.hp[k]) k = (k + 1) % 5;
        damage(s, q, k, ps[b.owner]);
        return false;
      }
      return --b.life > 0;
    });
    if (s.tick >= 6000) s.phase = 'over';
  },
  think(m, s, i) {
    const p = s.players[i]!;
    if (m.skill === 'idle' || m.skill === 'straight' || (p.fall && p.fall <= 180)) return idle;
    if (m.skill === 'cloud') {
      const goal = clouds[0]!,
        x = goal.x - p.x,
        z = goal.z - p.z;
      return { ...idle, x: dist(p, goal) < 65 ? 1 : clamp((x * p.dz - z * p.dx) / 60), y: clamp((goal.y - p.y) / 60), gas: -1 };
    }
    if (m.skill === 'circle') return { ...idle, x: 1, fire: true };
    const hard = m.skill === 'hard';
    let target: Pilot | undefined,
      best = 1e6;
    for (const q of s.players) {
      if (q === p || q.fall || hidden(q)) continue;
      const weight = dist(q, p) - 0.65 * ((q.x - p.x) * p.dx + (q.z - p.z) * p.dz);
      if (weight < best) {
        best = weight;
        target = q;
      }
    }
    if (!target) return { ...idle, x: 0.3, y: p.y < 120 ? 0.6 : -0.1 };
    const q = target,
      t = dist(q, p) / (hard ? 7 : 10);
    const x = q.x - p.x + q.dx * q.speed * t,
      z = q.z - p.z + q.dz * q.speed * t,
      d = Math.max(1, norm(x, z));
    const front = (x * p.dx + z * p.dz) / d,
      side = (x * p.dz - z * p.dx) / d;
    const slope = (q.y - p.y + q.dy * q.speed * t) / d;
    const error = hard ? 0 : ((m.seed + i * 5) % 2 ? 1 : -1) * (m.skill === 'easy' ? 0.64 : 0.42);
    const aim = front < 0 ? (side > 0 ? 1 : -1) : clamp(side * 4 - p.bank * 0.5 + error);
    const dodge = !p.roll && s.tick % 150 === 0 && random(m, 4) === 0;
    return {
      x: aim,
      y: p.y < 48 ? 1 : clamp(slope / 0.63 + error * 0.28),
      gas: d > 180 ? 1 : -1,
      fire: !['peaceful', 'ram'].includes(m.skill) && front > 0.96 && d < 345 && p.heat < (hard ? 88 : 105) && !hidden(p),
      press: dodge || (p.bag && d < 90),
      action: p.bag ? 2 : 1,
    };
  },
};
