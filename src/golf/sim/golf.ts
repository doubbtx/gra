import { blockAt, elevation, obstacle } from './course.ts';
import { advance, type Body, type Bounce, farthest, foresee, length, open, velocity } from './flight.ts';
import { nextRandom } from '../../sim/rng.ts';
import { COURSES, LAYOUTS, RULES as R, type Patch } from '../data/rules.ts';

/**
 * `hold` nabija proch, a `fire` strzela na `reach` metrów w stronę `x`, `y`. W locie `fire` otwiera parasol.
 * Z dołka `blast` strzela w punkt `ax`, `ay`, a `fire` przesuwa flagę w stronę `x`, `y`.
 */
export const IDLE = { x: 0, y: 1, slope: 0.9, reach: 0, hold: false, fire: false, blast: false, ax: 0, ay: 0 };
export type Input = typeof IDLE;
type Spot = { x: number; y: number };
export const distance = (a: Spot, b: Spot) => length(a.x - b.x, a.y - b.y);
export type Event = {
  type: Bounce | 'out' | 'fire' | 'umbrella' | 'land' | 'flip' | 'crash' | 'cup' | 'shell' | 'blast' | 'shift' | 'hurry' | 'over';
  player: number;
  /** Punkty dostane za to zdarzenie. */
  gain?: number;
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
    // Skąd był ostatni strzał. Tam wraca ten, kto wypadnie z pola.
    fromX: 0,
    fromY: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    dx: 0,
    dy: 1,
    slope: IDLE.slope,
    flying: false,
    sliding: false,
    braked: false,
    boosted: false,
    bumped: 0,
    charge: 0,
    shots: 0,
    total: 0,
    points: 0,
    place: 0,
    finished: 0,
    aces: 0,
    flips: 0,
    falls: 0,
    turned: 0,
    ready: 0,
    moved: false,
    gear: false,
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
  /** Dokąd idzie przesuwana flaga. */
  goal: Spot;
  ground: Patch[];
  shells: { x: number; y: number; at: number; by: number }[];
  hurried: boolean;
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
    goal: { x: 0, y: 0 },
    ground: [],
    shells: [],
    hurried: false,
  };
  const pool = COURSES.map((_, i) => i);
  while (s.plan.length < R.holes) s.plan.push(pool.splice(Math.floor(nextRandom(s) * pool.length), 1)[0]!);
  setup(s);
  return s;
}
function setup(s: Golf) {
  s.phase = 'ready';
  s.phaseEndsAt = s.tick + R.ready;
  s.wind = (nextRandom(s) < 0.5 ? -1 : 1) * (0.35 + nextRandom(s) * 1.05);
  const layout = LAYOUTS[s.plan[s.hole]!]!;
  s.cup = { x: layout.cup.x + Math.round(nextRandom(s) * 4) - 2, y: layout.cup.y + Math.round(nextRandom(s) * 4) - 2 };
  s.goal = { ...s.cup };
  s.ground = layout.ground.map((a) => ({ ...a }));
  s.shells = [];
  s.hurried = false;
  s.players.forEach((p, i) => {
    const { total, points, finished, aces, flips, falls, gear, hits } = p;
    Object.assign(p, player(i, s.players.length), { total, points, finished, aces, flips, falls, gear, hits });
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
/** Ostatni dołek liczy się podwójnie. */
export const worth = (s: Golf) => (s.hole === R.holes - 1 ? R.last : 1);
const cupOf = (p: Player) => R.cup + (p.gear ? R.magnet : 0);

/** Lot, który zacząłby się teraz strzałem na `reach` metrów. */
export function launched(p: Player, reach: number): Body {
  return { x: p.x, y: p.y, z: p.z + R.muzzle, ...velocity(p, reach), sliding: false, braked: false, boosted: false, bumped: 0 };
}
/** Miejsce lądowania strzału bez wiatru i ruchomych przeszkód. Wiatr trzeba dodać samemu. */
export const landing = (s: Golf, p: Player, reach: number) => foresee(s.plan[s.hole]!, s.ground, launched(p, reach), 0);
/** Gdzie się spadnie z parasolem: już otwartym albo otwartym w tej chwili. */
export function dropping(s: Golf, p: Player) {
  const b: Body = { x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz, sliding: false, braked: p.braked, boosted: p.boosted, bumped: 0 };
  if (!b.braked) open(b);
  return foresee(s.plan[s.hole]!, s.ground, b, s.wind);
}
export const canBrake = (s: Golf, p: Player) => p.flying && !p.braked && !p.sliding && !p.downedAt && s.tick - p.shotAt >= R.umbrella.after;

/** O ile strzał chybił: wzdłuż toru (ujemne to za krótko), w bok (dodatnie to w prawo) i ile zniósł wiatr. */
export function missOf(s: Golf, p: Player, end: Spot) {
  const x = s.cup.x - p.fromX,
    y = s.cup.y - p.fromY,
    d = length(x, y) || 1;
  const along = ((end.x - p.fromX) * x + (end.y - p.fromY) * y) / d - d;
  const side = ((end.x - p.fromX) * y - (end.y - p.fromY) * x) / d;
  const t = (s.tick - p.shotAt) / 60;
  return { along, side, total: distance(end, s.cup), wind: 0.5 * s.wind * t * t };
}

function launch(s: Golf, p: Player, i: number, input: Input) {
  if (p.ready > s.tick) return;
  aim(p, input.x, input.y);
  p.slope = Math.max(R.slope.min, Math.min(R.slope.max, input.slope));
  if (input.hold) p.charge++;
  if (input.fire) {
    Object.assign(p, launched(p, Math.max(R.shortest, Math.min(farthest(p.slope), input.reach))));
    p.fromX = p.x;
    p.fromY = p.y;
    p.flying = true;
    p.shotAt = s.tick;
    p.shots++;
    p.total++;
    p.downedAt = 0;
    s.events.push({ type: 'fire', player: i });
  }
  if (!input.hold || input.fire) p.charge = 0;
}
function land(s: Golf, p: Player, i: number) {
  p.flying = false;
  p.landed = s.tick;
  p.sliding = p.braked = false;
  p.vx = p.vy = p.vz = 0;
  const id = s.plan[s.hole]!;
  const mud = !blockAt(id, p.x, p.y) && s.ground.some((a) => a.kind === 'mud' && distance(p, a) < a.r);
  // W błocie armata grzęźnie.
  p.ready = s.tick + (mud ? 90 : 30);
  aim(p, s.cup.x - p.x, s.cup.y - p.y);
  s.events.push({ type: mud ? 'mud' : 'land', player: i, x: p.x, y: p.y, z: p.z });
  for (const [j, q] of s.players.entries()) {
    if (i === j || q.flying || q.place || q.ready > s.tick || distance(p, q) > 2.6) continue;
    q.turned++;
    q.falls++;
    q.charge = 0;
    q.ready = s.tick + 75;
    aim(q, q.x - s.cup.x, q.y - s.cup.y);
    p.flips++;
    const gain = p.flipPoint ? 0 : R.flip;
    p.points += gain;
    p.flipPoint = true;
    s.events.push({ type: 'flip', player: i, victim: j, gain });
    break;
  }
}
function fly(s: Golf, p: Player, i: number, input: Input, already: number) {
  const id = s.plan[s.hole]!;
  if (input.fire && canBrake(s, p)) {
    open(p);
    s.events.push({ type: 'umbrella', player: i });
  }
  const end = advance(id, s.ground, p, s.wind, s.tick);
  if (!end && !p.sliding) return;
  const at = { player: i, x: p.x, y: p.y, z: p.z };
  const down = end === 'land' || p.sliding;
  if (down && distance(p, s.cup) <= cupOf(p)) {
    const ace = p.shots === 1;
    const gain = ((R.awards[already] ?? 1) + (ace ? R.ace : 0)) * worth(s);
    p.flying = p.sliding = p.braked = false;
    p.place = already + 1;
    p.finished++;
    p.aces += Number(ace);
    p.points += gain;
    p.reload = s.tick + 42;
    s.events.push({ type: 'cup', ...at, gain });
  } else if (end === 'out') {
    s.events.push({ type: 'out', ...at });
    p.x = p.fromX;
    p.y = p.fromY;
    const block = blockAt(id, p.x, p.y);
    p.z = elevation(id, p.x, p.y) + (block?.h ?? 0);
    p.vx = p.vy = p.vz = 0;
    p.flying = p.sliding = p.braked = false;
    p.ready = s.tick + 45;
    p.landed = s.tick;
    p.falls++;
    aim(p, s.cup.x - p.x, s.cup.y - p.y);
  } else if (end === 'land') land(s, p, i);
  else if (end) s.events.push({ type: end, ...at });
}
/** Kto stoi na torach, tego zabiera pociąg. */
function runOver(s: Golf, p: Player, i: number) {
  const id = s.plan[s.hole]!;
  if (obstacle(id, s.tick, p.x, p.y, p.z + 0.5) !== 'train') return;
  p.fromX = p.x;
  // Powrót jest obok torów, żeby następny wagon nie zabrał go znowu.
  p.fromY = p.y - 5;
  Object.assign(p, { flying: true, sliding: false, braked: false, boosted: false, charge: 0, shotAt: s.tick, bumped: s.tick + 40, vx: 16, vy: -5, vz: 10 });
  p.falls++;
  s.events.push({ type: 'train', player: i, x: p.x, y: p.y, z: p.z });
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
export const safe = (s: Golf) => s.phaseEndsAt - s.tick <= R.flak.safe;
/** Jedna utrata wysokości na lot. Nad samym dołkiem i w ostatnich sekundach nikt nie strzela. */
export function exposed(s: Golf, q: Player) {
  return q.flying && !q.downedAt && !q.sliding && q.z - elevation(s.plan[s.hole]!, q.x, q.y) > 2.5 && distance(q, s.cup) > 6;
}
function guard(s: Golf, p: Player, i: number, input: Input) {
  if (safe(s)) return;
  if (input.blast && p.reload <= s.tick) {
    p.reload = s.tick + R.flak.reload;
    s.shells.push({ x: input.ax, y: input.ay, at: s.tick + R.flak.delay, by: i });
    s.events.push({ type: 'shell', player: i, x: input.ax, y: input.ay });
  }
  if (input.fire && !p.moved) {
    aim(p, input.x, input.y);
    const next = { x: s.goal.x + p.dx * R.shift, y: s.goal.y + p.dy * R.shift };
    const layout = LAYOUTS[s.plan[s.hole]!]!;
    if (distance(next, layout.cup) > 9 || layout.blocks.some((b) => Math.abs(next.x - b.x) < b.w / 2 + R.cup && Math.abs(next.y - b.y) < b.d / 2 + R.cup)) return;
    p.moved = true;
    s.goal = next;
    s.events.push({ type: 'shift', player: i });
  }
}
function burst(s: Golf) {
  for (const shell of s.shells) {
    if (shell.at !== s.tick) continue;
    let victim = -1,
      best = R.flak.radius;
    s.players.forEach((q, j) => {
      const d = distance(q, shell);
      if (exposed(s, q) && d < best) {
        victim = j;
        best = d;
      }
    });
    const q = s.players[victim];
    if (q) {
      q.downedAt = s.tick;
      q.falls++;
      s.players[shell.by]!.hits++;
      q.vz = Math.min(-6, q.vz - 5);
      q.vx *= 0.5;
      q.vy *= 0.5;
    }
    s.events.push({ type: 'blast', player: shell.by, victim, x: shell.x, y: shell.y, z: q?.z ?? elevation(s.plan[s.hole]!, shell.x, shell.y) + 7 });
  }
  s.shells = s.shells.filter((a) => a.at > s.tick);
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
  // Flaga idzie powoli, więc lecący widzi, dokąd.
  const left = distance(s.goal, s.cup);
  if (left > 0) {
    const k = Math.min(1, 0.05 / left);
    s.cup.x += (s.goal.x - s.cup.x) * k;
    s.cup.y += (s.goal.y - s.cup.y) * k;
  }
  const already = s.players.filter((p) => p.place).length;
  // Ostrzał i parasole rozstrzygają się przed ruchem, niezależnie od kolejności graczy.
  s.players.forEach((p, i) => {
    if (p.place) guard(s, p, i, inputs[i] ?? IDLE);
  });
  burst(s);
  s.players.forEach((p, i) => {
    const input = inputs[i] ?? IDLE;
    if (p.place) return;
    if (p.flying) fly(s, p, i, input, already);
    else {
      launch(s, p, i, input);
      if (!p.flying) runOver(s, p, i);
    }
  });
  collisions(s);
  if (!s.hurried && already >= Math.ceil(s.players.length / 2) && s.phaseEndsAt - s.tick > 60 * R.closing) {
    s.hurried = true;
    s.phaseEndsAt = s.tick + 60 * R.closing;
    s.events.push({ type: 'hurry', player: -1 });
  }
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
