import type { BotSkill } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { canRoll, gap, IDLE_INPUT, isBlind, isHidden, isSafe, leadOf, long, skyOf, type Vec, worstOf } from './planes.ts';
import type { Input, Player, PlanesState } from './types.ts';

export type BotMind = {
  skill: BotSkill;
  rng: number;
  /** O ile teraz źle celuje. */
  error: Vec;
  shaken: number;
  target: number;
  chosen: number;
  /** Do tego ticku ucieka, w tę stronę. */
  dodge: number;
  side: number;
  hot: boolean;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed >>> 0, error: { x: 0, y: 0, z: 0 }, shaken: 0, target: -1, chosen: -999, dodge: 0, side: 1, hot: false });

function random(mind: BotMind): number {
  mind.rng = (Math.imul(mind.rng, 1664525) + 1013904223) >>> 0;
  return mind.rng / 4294967296;
}

const aimAt = (p: Vec, spot: Vec): Vec => {
  const d = gap(p, spot) || 1;
  return { x: (spot.x - p.x) / d, y: (spot.y - p.y) / d, z: (spot.z - p.z) / d };
};
const ahead = (p: Player, way: Vec): number => p.fx * way.x + p.fy * way.y + p.fz * way.z;
/** Skręt o kąt prosty w bok, trochę w dół. */
const sideOf = (p: Player, side: number): Vec => ({ x: p.fy * side, y: -p.fx * side, z: -0.25 });

/** Kto siedzi na ogonie i już celuje, albo -1. */
function chaser(state: PlanesState, id: number, reach: number): number {
  const p = state.players[id]!;
  return state.players.findIndex((q, other) => {
    if (other === id || q.how !== 'fly' || gap(p, q) > reach) return false;
    const way = aimAt(q, p);
    return ahead(q, way) > 0.95 && ahead(p, way) > 0.2;
  });
}

function choose(state: PlanesState, mind: BotMind, id: number): number {
  const p = state.players[id]!;
  const lead = Math.max(...state.players.map((q) => q.points));
  let best = -1;
  let least = Infinity;
  state.players.forEach((q, other) => {
    if (other === id || q.how !== 'fly' || state.tick < q.safe || (isHidden(skyOf(state), q) && gap(p, q) > 60)) return;
    const d = gap(p, q);
    // Bliski, przed nosem, postrzelany i najlepiej prowadzący.
    const cost = d * (1.5 - 0.5 * ahead(p, aimAt(p, q))) - (q.points === lead && lead > 0 ? 45 : 0) - (q.hp.some((hp) => !hp) ? 40 : 0) + random(mind) * 50;
    if (cost < least) [best, least] = [other, cost];
  });
  return best;
}

export function botInput(mind: BotMind, state: PlanesState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  const sky = skyOf(state);
  if (p.how === 'gone' || skill.odd === 'still' || skill.odd === 'straight') return IDLE_INPUT;
  if (skill.odd === 'circle') return { ...IDLE_INPUT, x: p.fy, y: -p.fx, z: 0, fire: true };
  if (skill.odd === 'cloud') return { ...IDLE_INPUT, ...aimAt(p, sky.clouds[0]!), gas: -1 };

  if (state.tick >= mind.shaken) {
    mind.shaken = state.tick + skill.shake;
    // Ślepy od mąki leci po omacku.
    const size = skill.error * (isBlind(state, p) ? 9 : 1);
    mind.error = { x: (random(mind) * 2 - 1) * size, y: (random(mind) * 2 - 1) * size, z: (random(mind) * 2 - 1) * size };
  }
  const { error } = mind;
  const steer = (way: Vec, rest: Partial<Input> = {}): Input => ({ ...IDLE_INPUT, x: way.x + error.x, y: way.y + error.y, z: way.z + error.z, ...rest });

  if (p.how === 'wreck') {
    let best = -1;
    state.players.forEach((q, other) => {
      if (other === id || q.how !== 'fly' || isSafe(state, q) || q.z > p.z + 20) return;
      if (best < 0 || gap(p, q) < gap(p, state.players[best]!)) best = other;
    });
    return best < 0 ? IDLE_INPUT : steer(aimAt(p, leadOf(p, state.players[best]!)));
  }

  if (state.tick - mind.chosen > 110 || mind.target < 0 || state.players[mind.target]!.how !== 'fly') {
    mind.target = choose(state, mind, id);
    mind.chosen = state.tick;
  }

  const behind = chaser(state, id, 210);
  const drop = p.bag && behind >= 0 && gap(p, state.players[behind]!) < 130 && random(mind) < 0.06;
  const hitNow = state.tick - p.byAt < 20;
  if (skill.odd !== 'tame' && state.tick > mind.dodge + 90 && (state.tick + id * 7) % 30 === 0 && (hitNow || (behind >= 0 && !skill.clever)) && random(mind) < skill.alert) {
    mind.dodge = state.tick + (skill.clever ? 14 : 24) + Math.floor(random(mind) * 20);
    mind.side = random(mind) < 0.5 ? -1 : 1;
  }
  if (state.tick < mind.dodge) return steer(sideOf(p, mind.side), { gas: skill.clever ? -1 : 0, roll: hitNow && canRoll(state, p), drop });

  // Kto zaraz na niego wpadnie, tego mija górą albo dołem.
  const soon = (o: Player): Vec => ({ x: o.x + o.fx * o.v * 8, y: o.y + o.fy * o.v * 8, z: o.z + o.fz * o.v * 8 });
  const close = state.players.find((o, other) => {
    const d = other === id || o.how !== 'fly' ? 999 : gap(p, o);
    return d < 28 || (d < 66 && ahead(p, aimAt(p, o)) > 0.4 && d - gap(soon(p), soon(o)) > 7);
  });
  if (close) return steer({ x: p.fx, y: p.fy, z: close.z > p.z || (close.z === p.z && id % 2) ? -0.8 : 0.8 }, { drop });

  // Liny i balony omija bokiem, gdy ma je przed nosem.
  for (const balloon of sky.balloons) {
    const [x, y] = [balloon.x - p.x, balloon.y - p.y];
    const d = long(x, y);
    if (p.z > balloon.z + 24 || d > 110 || d < 1) continue;
    if ((x * p.fx + y * p.fy) / d > 0.72) return steer(sideOf(p, x * p.fy - y * p.fx > 0 ? -1 : 1), { drop });
  }

  if (skill.clever && worstOf(p) >= 0 && state.tick - p.fixed > RULES.strip.again && p.hp.some((hp) => !hp) && long(p.x, p.y) < 330) {
    // Nad pas: najpierw nad jego koniec, a potem wzdłuż niego.
    const end = p.y > 0 ? 1 : -1;
    const lined = Math.abs(p.x) < 18 && Math.abs(p.y) < RULES.strip.long + 40;
    return steer(aimAt(p, lined ? { x: 0, y: -end * 60, z: 18 } : { x: 0, y: end * (RULES.strip.long + 10), z: 26 }), { drop });
  }
  const kitchen = p.bag ? undefined : sky.kitchens.find((spot, i) => state.tick >= state.flour[i]! && gap(p, spot) < 130 && ahead(p, aimAt(p, spot)) > 0.6);
  if (kitchen) return steer(aimAt(p, kitchen), { drop });

  const q = state.players[mind.target];
  if (!q || q.how !== 'fly') return steer(aimAt(p, { x: 0, y: 0, z: 140 }), { drop });
  const spot = leadOf(p, q);
  const way = aimAt(p, spot);
  const d = gap(p, q);
  const front = ahead(p, way);
  mind.hot = p.heat > (mind.hot ? 25 : skill.odd === 'greedy' ? 200 : skill.hot);
  const fire = skill.odd !== 'peaceful' && !mind.hot && front > skill.cone && d < skill.range && !isHidden(sky, q) && !isHidden(sky, p) && !isBlind(state, p);
  const gas = front < 0.6 && d < 180 ? (skill.clever ? -1 : 0) : d > 150 ? 1 : 0;
  return steer(way, { fire, gas, drop });
}
