import { nextRandom } from '../../src/sim/rng.ts';
import { parts, slots, budget, isGun, isTool, span } from '../data/parts.ts';
export const idle = { gas: 0, turn: 0, aim: 0, fire: false, use: false, fit: false, slot: 0, id: 0 };
export type Input = typeof idle;
type Spot = { x: number; y: number };
export const len = (x: number, y: number) => Math.sqrt(x * x + y * y);
export const dist = (a: Spot, b: Spot) => len(b.x - a.x, b.y - a.y);
const clamp = (v: number, m: number) => Math.min(m, Math.max(-m, v));
export const cost = (kit: number[]) => kit.reduce((v, k) => v + (parts[k]?.[2] ?? 0), 0);
export const mass = (kit: number[]) => kit.reduce((v, k) => v + (parts[k]?.[1] ?? 0), 0);
const start = [
  [0, -15],
  [0, 15],
  [-21, 0],
  [21, 0],
  [-19, 13],
  [19, -13],
  [-19, -13],
  [19, 13],
];
function car(kit: number[], index: number) {
  const [x, y] = start[index]! as [number, number],
    l = len(x, y);
  return {
    kit,
    original: kit.slice(),
    x,
    y,
    dx: -x / l,
    dy: -y / l,
    vx: 0,
    vy: 0,
    aim: 0,
    z: 0,
    vz: 0,
    flip: 0,
    hp: kit[8] === 3 ? 180 : 155,
    wheels: [true, true, true, true],
    engine: true,
    armor: kit.map(() => 22),
    ram: 0,
    gun: 0,
    tool: 0,
    wet: 0,
    oil: 0,
    boost: 0,
    magnet: 0,
    hook: -1,
    until: 0,
    crane: 0,
    flash: 0,
    points: 0,
    kills: 0,
    hits: 0,
    damage: 0,
    wins: 0,
    falls: 0,
  };
}
export type Car = ReturnType<typeof car>;
export type Event = Spot & {
  type: 'shot' | 'hit' | 'break' | 'drop' | 'wreck' | 'repair' | 'fit' | 'use' | 'start' | 'over' | 'flip' | 'blocked';
  player: number;
  id: number;
  slot: number;
  tx: number;
  ty: number;
};
export type State = {
  tick: number;
  phaseEndsAt: number;
  phase: 'build' | 'swap' | 'show' | 'fight' | 'over';
  round: number;
  offer: number[];
  players: Car[];
  yard: number;
  offset: number;
  last: number[];
  repair: number;
  events: Event[];
  pools: (Spot & { fire: boolean; owner: number; end: number })[];
  drops: (Spot & { owner: number; at: number })[];
};
export function create(n: number, seed: number): State {
  const rng = { rng: seed },
    pick = (l: number) => Math.floor(nextRandom(rng) * l);
  const offer = [0, 4, 8, 12].flatMap((first) => {
    const a = [first, first + 1, first + 2, first + 3];
    return [0, 1, 2].map(() => a.splice(pick(a.length), 1)[0]!);
  });
  offer.push(16);
  const kit = [-1, offer[3]!, -1, -1, offer[6]!, -1, offer[9]!, -1, offer[0]!];
  const offset = pick(n);
  return {
    tick: 0,
    phaseEndsAt: 1200,
    phase: 'build',
    round: 0,
    offer,
    players: Array.from({ length: n }, (_, i) => car(kit.slice(), (i + offset) % n)),
    yard: pick(3),
    offset,
    last: [],
    repair: 0,
    events: [],
    pools: [],
    drops: [],
  };
}
export const places = (s: State) => s.players.map((p) => 1 + s.players.filter((q) => q.points > p.points).length);
export function editable(s: State, i: number) {
  return s.phase === 'build' || (s.phase === 'swap' && (!s.last.length || s.last.includes(i) === s.phaseEndsAt - s.tick <= 240));
}
export function draft(s: State, p: Car, slot: number, id: number) {
  if (!Number.isInteger(slot) || slot < 0 || slot > 8 || (id !== -1 && !s.offer.includes(id)) || (slot === 8) !== (id >= 0 && id < 4)) return null;
  const kit = (s.phase === 'swap' ? p.original : p.kit).slice();
  kit[slot] = id;
  return cost(kit) > budget ? null : kit;
}
function emit(s: State, p: Car, type: Event['type'], id = -1, slot = -1, end: Spot = p, origin: Spot = p) {
  s.events.push({ player: s.players.indexOf(p), type, id, slot, x: origin.x, y: origin.y, tx: end.x, ty: end.y });
}
export function mount(p: Car, k: number) {
  const [x, y] = slots[k]!,
    a = span(p.kit[8]!);
  return { x: p.x + (x * p.dy + y * p.dx * 1.52) * a, y: p.y + (y * p.dy * 1.52 - x * p.dx) * a };
}
export const maxSpeed = (p: Car) => (20 - mass(p.kit) * 0.35) * (p.engine ? 1 : 0.52) * (0.4 + 0.15 * p.wheels.filter(Boolean).length);
export const press = (s: State) => {
  const t = 2700 + s.tick - s.phaseEndsAt;
  return { x: [0, -14, 14][Math.floor(t / 300) % 3]!, left: 300 - (t % 300) };
};
export const shrink = (s: State) => Math.max(0, 1 - (s.phaseEndsAt - s.tick) / 1200) * 9;
export const belt = (y: number) => (Math.abs(Math.abs(y) - 7) < 2.4 ? Math.sign(y) : 0);
function push(a: Spot, b: Car, f: number) {
  const k = (f * 15) / ((6 + mass(b.kit)) * (dist(a, b) || 1));
  b.vx += (b.x - a.x) * k;
  b.vy += (b.y - a.y) * k;
}
function toss(s: State, p: Car) {
  if (p.kit[8] === 1 || p.z > 0) return;
  p.flip = s.tick + 62;
  p.vz = 9.8;
  emit(s, p, 'flip');
}
// Kierunek uderzenia wyznacza uszkodzony moduł i najbliższe koło.
export function hit(s: State, owner: Car, p: Car, power: number, from: Spot = owner) {
  if (!p.hp) return;
  let slot = -1,
    best = Infinity;
  for (let k = 0; k < 8; k++) {
    const d = dist(mount(p, k), from);
    if (d < best) {
      best = d;
      slot = k;
    }
  }
  const side = (from.x - p.x) * p.dy - (from.y - p.y) * p.dx;
  const back = (from.x - p.x) * p.dx + (from.y - p.y) * p.dy < 0;
  const part = p.kit[slot]!,
    old = p.hp;
  const amount = Math.min(old, Math.round(power * (part === 7 ? 0.55 : 1)));
  p.hp -= amount;
  p.flash = s.tick + 8;
  if (owner !== p) {
    owner.points += Math.floor(((owner.damage % 20) + amount) / 20);
    owner.damage += amount;
    owner.hits++;
  }
  emit(s, p, 'hit', amount, slot, owner);
  if (!p.hp) {
    p.falls++;
    p.crane = s.tick + 60;
    p.vx = p.vy = 0;
    if (owner !== p) {
      owner.kills++;
      owner.points += 2;
    }
    emit(s, p, 'wreck', s.players.indexOf(owner));
    return;
  }
  p.armor[slot]! -= amount;
  if (part >= 0 && p.armor[slot]! <= 0) {
    emit(s, p, 'break', part, slot, p, mount(p, slot));
    p.kit[slot] = -1;
  } else if (back && part < 0 && p.engine && p.hp <= 82) {
    p.engine = false;
    emit(s, p, 'break', -2, 6);
  }
  if ((old > 105 && p.hp <= 105) || (old > 45 && p.hp <= 45)) {
    const wheel = Number(side > 0) + Number(back) * 2;
    if (p.wheels[wheel]) {
      p.wheels[wheel] = false;
      emit(s, p, 'break', -3, wheel, p, mount(p, [0, 2, 5, 7][wheel]!));
    }
  }
}
function ram(s: State, p: Car, q: Car) {
  if (p.ram > s.tick || !p.hp || !q.hp || p.flip > s.tick) return;
  let k = -1,
    best = 2.35;
  for (let j = 0; j < 8; j++) {
    const id = p.kit[j]!;
    if (id < 4 || isGun(id) || isTool(id)) continue;
    const d = dist(mount(p, j), q);
    if (d < best) {
      best = d;
      k = j;
    }
  }
  const id = p.kit[k] ?? -1,
    boost = p.boost > s.tick;
  const speed = ((q.x - p.x) * p.vx + (q.y - p.y) * p.vy) / (dist(p, q) || 1);
  if (speed < 2.5 && id !== 4 && id !== 6 && id !== 16) return;
  p.ram = s.tick + (id === 4 ? 25 : 49);
  hit(s, p, q, (id === 16 ? 18 : id === 4 ? 9 : id === 6 ? 13 : id === 5 ? 10 : 5) + (boost ? 10 : 0));
  if (id === 16 || (id === 5 && boost)) {
    toss(s, q);
    if (id === 16 && mass(p.kit) < 12) toss(s, p);
  }
  push(p, q, id === 4 ? 2 : id === 7 || boost ? 26 : 12);
}
export function direction(p: Car) {
  const k = 1 / len(1, p.aim);
  return { x: (p.dx + p.dy * p.aim) * k, y: (p.dy - p.dx * p.aim) * k };
}
export const range = (id: number) => [10, 14, 32, 19][id - 8]!;
// Strzał biegnie od konkretnego uchwytu. Pierwsze auto na linii strzału zasłania resztę.
export function target(s: State, p: Car, k: number) {
  const origin = mount(p, k),
    d = direction(p);
  let victim: Car | undefined,
    near = range(p.kit[k]!);
  for (const q of s.players) {
    if (q === p || !q.hp || q.z > 2.1) continue;
    const x = q.x - origin.x,
      y = q.y - origin.y,
      along = d.x * x + d.y * y;
    if (along >= 0 && along <= near && Math.abs(x * d.y - y * d.x) < 1.65 * span(q.kit[8]!)) {
      victim = q;
      near = along;
    }
  }
  return { victim, end: { x: origin.x + d.x * near, y: origin.y + d.y * near }, origin };
}
function action(s: State, p: Car, i: number, input: Input) {
  const t = s.tick;
  if (input.use && p.tool <= t) {
    p.kit.forEach((id, k) => {
      if (!isTool(id)) return;
      p.tool = t + 194;
      emit(s, p, 'use', id, k);
      if (id === 12) {
        s.pools.push({ ...mount(p, k), owner: i, fire: false, end: t + 420 });
        p.oil = t + 125;
        p.wet = 0;
      }
      if (id === 13)
        for (const q of s.players)
          if (q !== p && q.hp && dist(p, q) < 7) {
            hit(s, p, q, q.wet > t ? 24 : 12);
            q.wet = 0;
          }
      if (id === 14) {
        p.magnet = t + 85;
        p.hook = -1;
      }
      if (id === 15) {
        p.boost = t + 39;
        p.vx += p.dx * 16;
        p.vy += p.dy * 16;
      }
    });
  }
  if (!input.fire || p.gun > t) return;
  p.kit.forEach((id, k) => {
    if (!isGun(id)) return;
    const { victim: q, end, origin } = target(s, p, k);
    emit(s, p, 'shot', id, k, end, origin);
    p.gun = Math.max(p.gun, t + [48, 54, 94, 83][id - 8]!);
    if (id === 8 || id === 9)
      for (const a of s.pools)
        if (dist(a, p) < 5 || dist(a, end) < 4) {
          if (id === 9) a.end = t;
          else {
            a.fire = true;
            a.owner = i;
          }
        }
    if (id === 10) push(end, p, 10);
    if (!q) return;
    if (id === 9) {
      if (q.oil <= t) q.wet = t + 230;
      push(p, q, 10);
    }
    if (id === 10) push(p, q, 11);
    if (id === 11 && q.magnet <= t) {
      q.hook = i;
      q.until = t + 53;
    }
    hit(s, p, q, [12, 8, 21, 11][id - 8]!, origin);
  });
}
function drive(s: State, p: Car, i: number, a: Input) {
  const t = s.tick;
  if (!p.hp) {
    p.x = clamp(p.x + a.turn * 0.27, 26);
    p.y = clamp(p.y + a.gas * 0.27, 19);
    if (a.fire && p.crane <= t) {
      s.drops.push({ x: p.x, y: p.y, at: t + 60, owner: i });
      p.crane = t + 300;
      emit(s, p, 'drop');
    }
    return;
  }
  p.z = Math.max(0, p.z + p.vz / 60);
  p.vz = p.z ? p.vz - 0.32 : 0;
  p.aim = clamp(a.aim, 1);
  if (p.flip <= t) {
    const steering = a.turn * (p.wheels[0] && p.wheels[1] ? 0.046 : 0.034);
    const x = p.dx + p.dy * steering,
      y = p.dy - p.dx * steering,
      l = len(x, y);
    p.dx = x / l;
    p.dy = y / l;
    const speed = p.boost > t ? 29 : maxSpeed(p) * a.gas * (a.gas < 0 ? 0.65 : 1);
    const grip = p.oil > t && p.kit[8] !== 2 ? 0.019 : 0.086;
    p.vx += (speed * p.dx - p.vx) * grip;
    p.vy += (speed * p.dy - p.vy) * grip;
    action(s, p, i, a);
  }
  const hook = s.players[p.hook];
  if (hook?.hp && p.until > t && p.magnet <= t) push(hook, p, -2.8);
  for (const q of s.players) if (q !== p && q.hp && q.magnet > t && dist(p, q) < 10 && p.boost <= t) push(q, p, -1.7);
  p.x += p.vx / 60;
  p.y += p.vy / 60;
  if (s.yard === 0) {
    const pressNow = press(s);
    if (pressNow.left === 1 && Math.abs(p.x - pressNow.x) < 3) hit(s, p, p, 22);
  } else if (s.yard === 1) {
    if (s.repair <= t && len(p.x, p.y) < 2.6 && p.hp < (p.kit[8] === 3 ? 180 : 155)) {
      const hp = p.hp;
      p.hp = Math.min(p.kit[8] === 3 ? 180 : 155, p.hp + 25);
      s.repair = t + 480;
      emit(s, p, 'repair', p.hp - hp);
    }
  } else if (!p.z) p.x += belt(p.y) * 0.13;
  if (Math.abs(p.x) > 26) {
    p.x = clamp(p.x, 26);
    p.vx *= -0.75;
  }
  if (Math.abs(p.y) > 19) {
    p.y = clamp(p.y, 19);
    p.vy *= -0.75;
  }
  if (t % 30 === 0 && (Math.abs(p.x) > 26 - shrink(s) || Math.abs(p.y) > 19 - shrink(s))) hit(s, p, p, 6);
  for (const a of s.pools)
    if (a.end > t && dist(a, p) < 2.7 && p.z < 1) {
      if (a.fire) {
        if (t % 24 === 0) hit(s, s.players[a.owner]!, p, 7, a);
      } else {
        p.oil = t + 60;
        p.wet = 0;
      }
    }
}
function fight(s: State, inputs: readonly Input[]) {
  s.pools = s.pools.filter((a) => a.end > s.tick);
  for (let j = 0; j < s.players.length; j++) {
    const i = (j + s.offset) % s.players.length;
    drive(s, s.players[i]!, i, inputs[i] ?? idle);
  }
  for (const [i, p] of s.players.entries())
    for (let j = 0; j < i; j++) {
      const q = s.players[j]!,
        d = dist(p, q),
        gap = 1.67 * (span(p.kit[8]!) + span(q.kit[8]!)) - d;
      if (!p.hp || !q.hp || gap <= 0 || Math.abs(p.z - q.z) > 1.6) continue;
      ram(s, p, q);
      ram(s, q, p);
      const x = d ? (p.x - q.x) / d : 1,
        y = d ? (p.y - q.y) / d : 0;
      p.x += (x * gap) / 2;
      p.y += (y * gap) / 2;
      q.x -= (x * gap) / 2;
      q.y -= (y * gap) / 2;
    }
  for (const a of s.drops)
    if (a.at === s.tick)
      for (const q of s.players)
        if (q.hp && dist(q, a) < 3.2) {
          hit(s, s.players[a.owner]!, q, 15, a);
          push(a, q, 10);
        }
  s.drops = s.drops.filter((a) => a.at > s.tick);
  if (s.tick < s.phaseEndsAt && s.players.filter((p) => p.hp).length > 1) return;
  for (const p of s.players)
    if (p.hp) {
      p.points += 4;
      p.wins++;
    }
  if (s.round === 2) {
    s.phase = 'over';
    emit(s, s.players[0]!, 'over');
    return;
  }
  s.round++;
  s.yard = (s.yard + 1) % 3;
  s.phase = 'swap';
  s.phaseEndsAt = s.tick + 720;
  const low = Math.min(...s.players.map((p) => p.points));
  s.last = s.players.flatMap((p, i) => (p.points === low ? [i] : []));
  if (s.last.length === s.players.length) s.last = [];
  for (const p of s.players) {
    p.kit = p.original.slice();
    p.wheels.fill(true);
    p.engine = true;
  }
}
export function step(s: State, inputs: readonly Input[]) {
  if (s.phase === 'over') return;
  s.tick++;
  s.events = [];
  if (s.phase === 'fight') return fight(s, inputs);
  if (s.phase === 'show') {
    if (s.tick >= s.phaseEndsAt) {
      s.phase = 'fight';
      s.phaseEndsAt = s.tick + 2700;
      s.repair = s.tick + 240;
      emit(s, s.players[0]!, 'start');
    }
    return;
  }
  inputs.forEach((a, i) => {
    const p = s.players[i];
    if (!p || !a.fit || !editable(s, i)) return;
    const kit = draft(s, p, a.slot, a.id);
    if (kit) {
      p.kit = kit;
      emit(s, p, 'fit', a.id, a.slot);
    } else emit(s, p, 'blocked');
  });
  if (s.tick < s.phaseEndsAt) return;
  s.phase = 'show';
  s.phaseEndsAt = s.tick + 240;
  s.drops = [];
  s.pools = [];
  s.players = s.players.map((p, i) => {
    const { hits, points, wins, damage, kills, falls } = p;
    return { ...car(p.kit, (i + s.offset + s.round * 3) % s.players.length), hits, points, wins, damage, kills, falls };
  });
}
