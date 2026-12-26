import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import { chairOf, isDown, isFree, isSafe, playerIn, ticksLeft } from './brawl.ts';
import type { Body, Hall, Input, SwapState } from './types.ts';

export type BotSkill = {
  /** Co ile ticków bot zmienia zdanie. */
  thinkTicks: number;
  /** Tyle ticków po zamianie szuka samego siebie. */
  lostTicks: number;
  aimError: number;
  /** Szansa, że zauważy zamach albo lecące krzesło. */
  dodgeChance: number;
  /** Szansa, że w zasięgu od razu uderzy, a nie dopiero przy następnej myśli. */
  eagerness: number;
  /** Szansa, że w danej turze zaplanuje zamianę. */
  foresight: number;
};

/** Głowa jednego gracza. Przechodzi razem z nim do nowego ciała. */
export type BotMind = {
  skill: BotSkill;
  rng: number;
  thinkAt: number;
  lostUntil: number;
  target: number;
  /** Numer krzesła, po które idzie, albo -1. */
  chair: number;
  strafe: number;
  errorX: number;
  errorY: number;
  plans: boolean;
  /** Ostatni zamach, który już ocenił: ciało i tick uderzenia. */
  seen: string;
  hit: boolean;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({
  skill, rng: seed | 0, thinkAt: 0, lostUntil: 0, target: -1, chair: -1, strafe: 1, errorX: 0, errorY: 0, plans: false, seen: '', hit: false,
});

/** Po ciosie bot odskakuje na taką odległość, dopóki ręka nie jest prawie gotowa. */
const BACK = 130;
const BACK_TICKS = 16;
/** O tyle mniej kusi cel za każdego, kto już przy nim stoi. */
const CROWD = 0.6;
/** Jak mocno bot trzyma się środka sali. Bez tego odrzut spychał wszystkich pod ściany. */
const CENTRE = 0.5;

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

export function botInput(mind: BotMind, state: SwapState, player: number, hall: Hall): Input {
  const input: Input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, hit: false, dash: false };
  const { skill } = mind;
  if (state.phase !== 'play') {
    mind.target = mind.chair = -1;
    mind.thinkAt = 0;
    mind.lostUntil = state.phase === 'swap' ? state.phaseEndsAt + Math.floor(skill.lostTicks * (0.6 + 0.8 * nextRandom(mind))) : 0;
    mind.plans = nextRandom(mind) < skill.foresight;
    return input;
  }
  const me = state.bodies[state.players[player]!.body]!;
  if (state.tick < mind.lostUntil || isDown(state, me)) return input;
  // Bot patrzy tylko na swoją zapowiedź, tak jak człowiek.
  const next = mind.plans ? state.players[player]!.next : -1;
  const chair = chairOf(state, me.id);

  if (state.tick >= mind.thinkAt) {
    mind.thinkAt = state.tick + Math.floor(skill.thinkTicks * (0.7 + 0.6 * nextRandom(mind)));
    mind.target = chooseTarget(mind, state, player, me, next);
    mind.chair = chair ? -1 : chooseChair(state, me, mind.target);
    mind.errorX = (nextRandom(mind) - 0.5) * 2 * skill.aimError;
    mind.errorY = (nextRandom(mind) - 0.5) * 2 * skill.aimError;
    if (nextRandom(mind) < 0.3) mind.strafe = -mind.strafe;
    mind.hit = nextRandom(mind) < skill.eagerness;
  }

  if (dodges(mind, state, me)) {
    input.dash = true;
    // W bok, bo tam pięść i krzesło nie sięgają.
    input.moveX = -me.aimY * mind.strafe;
    input.moveY = me.aimX * mind.strafe;
    return input;
  }
  const target = state.bodies[mind.target];
  if (!target) return input;

  const d = distance(me, target) || 1;
  const toX = (target.x - me.x) / d;
  const toY = (target.y - me.y) / d;
  // Rzut celuje w miejsce, w którym cel dopiero będzie.
  const lead = chair ? (d / RULES.chairSpeed) * 0.8 * skill.eagerness : 0;
  input.lookX = target.x + target.vx * lead - me.x + mind.errorX * d;
  input.lookY = target.y + target.vy * lead - me.y + mind.errorY * d;

  const close = 2 * RULES.bodyRadius + RULES.punchReach * 0.8;
  const goal = state.chairs[mind.chair];
  if (goal && isFree(state, goal)) {
    const g = distance(me, goal) || 1;
    input.moveX = (goal.x - me.x) / g;
    input.moveY = (goal.y - me.y) / g;
  } else if (chair) {
    // Z krzesłem trzyma się odległość rzutu i chodzi bokiem.
    const want = d > 230 ? 1 : d < 120 ? -0.8 : 0;
    input.moveX = toX * want - toY * mind.strafe * 0.6;
    input.moveY = toY * want + toX * mind.strafe * 0.6;
  } else {
    // Po ciosie odskakuje i wraca, gdy ręka jest gotowa. Dzięki temu nie robi się z sali jeden kłąb.
    const tired = me.punchReadyAt - state.tick > BACK_TICKS;
    const want = tired ? (d < BACK ? -0.8 : 0) : d > close ? 1 : 0.1;
    input.moveX = toX * want - toY * mind.strafe * (d < close * 1.6 ? 0.45 : 0.1);
    input.moveY = toY * want + toX * mind.strafe * (d < close * 1.6 ? 0.45 : 0.1);
  }
  input.moveX += (1 - (2 * me.x) / hall.width) * CENTRE;
  input.moveY += (1 - (2 * me.y) / hall.height) * CENTRE;
  avoidPillars(input, me, hall);

  if (!mind.hit || isSafe(state, target)) return input;
  if (chair ? d < RULES.chairRange * 0.85 && clear(hall, me, target) : d < close) input.hit = true;
  return input;
}

/** Kogo teraz obić: blisko, słabego, prowadzącego.
 * Swojego przyszłego ciała mądry bot nie osłabia. Dobić je warto, o ile zdąży wstać zdrowe przed zamianą. */
function chooseTarget(mind: BotMind, state: SwapState, player: number, me: Body, next: number): number {
  const top = Math.max(...state.players.map((p) => p.points));
  let best = -1;
  let score = -Infinity;
  for (const body of state.bodies) {
    if (body === me || isDown(state, body)) continue;
    const finish = body.health <= (chairOf(state, me.id) ? RULES.chairDamage : RULES.punchDamage);
    if (body.id === next && !(finish && ticksLeft(state) > RULES.downTicks + 30)) continue;
    const owner = state.players[playerIn(state, body.id)]!;
    let value = -distance(me, body) / 130;
    value += (RULES.health - body.health) * 0.28;
    if (finish) value += body.id === next ? 1.2 : 0.5;
    if (owner.points === top && owner.id !== player && top > 0) value += 0.5;
    if (body.id === mind.target) value += 0.35;
    // W tłoku trudniej o czysty cios, a cała sala biłaby się w jednym kącie.
    for (const other of state.bodies) if (other !== body && other !== me && distance(other, body) < 90) value -= CROWD;
    if (body.safeUntil > state.tick) value -= 1;
    if (value > score) [best, score] = [body.id, value];
  }
  return best;
}

function chooseChair(state: SwapState, me: Body, target: number): number {
  const enemy = state.bodies[target];
  const limit = enemy ? Math.min(210, distance(me, enemy) * 0.9) : 260;
  let best = -1;
  let near = limit;
  for (const chair of state.chairs) {
    if (!isFree(state, chair)) continue;
    const d = distance(me, chair);
    if (d < near) [best, near] = [chair.id, d];
  }
  return best;
}

/** Każde zagrożenie bot ocenia raz: zauważył albo nie. */
function dodges(mind: BotMind, state: SwapState, me: Body): boolean {
  if (state.tick < me.dashReadyAt || isSafe(state, me)) return false;
  let threat = '';
  for (const b of state.bodies) {
    if (b === me || b.punchAt < state.tick) continue;
    const d = distance(b, me) || 1;
    if (d < 2 * RULES.bodyRadius + RULES.punchReach && ((me.x - b.x) * b.aimX + (me.y - b.y) * b.aimY) / d > RULES.punchCone) threat = `b${b.id}:${b.punchAt}`;
  }
  for (const c of state.chairs) {
    if (c.thrower < 0 || c.from === me.id) continue;
    const dx = me.x - c.x;
    const dy = me.y - c.y;
    const along = (dx * c.vx + dy * c.vy) / RULES.chairSpeed;
    if (along > 0 && along < 170 && dx * dx + dy * dy - along * along < 45 * 45) threat = `c${c.id}:${c.from}`;
  }
  if (!threat || threat === mind.seen) return false;
  mind.seen = threat;
  return nextRandom(mind) < mind.skill.dodgeChance;
}

function avoidPillars(input: Input, me: Body, hall: Hall): void {
  for (const p of hall.pillars) {
    const dx = p.x - me.x;
    const dy = p.y - me.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const ahead = (dx * input.moveX + dy * input.moveY) / d;
    if (d > p.r + RULES.bodyRadius + 34 || ahead < 0.35) continue;
    const side = dx * input.moveY - dy * input.moveX > 0 ? 1 : -1;
    input.moveX += (-dy / d) * side * 1.1 - (dx / d) * 0.5;
    input.moveY += (dx / d) * side * 1.1 - (dy / d) * 0.5;
  }
}

/** Czy między nimi nie stoi filar. */
function clear(hall: Hall, a: Body, b: Body): boolean {
  const d = distance(a, b) || 1;
  const nx = (b.x - a.x) / d;
  const ny = (b.y - a.y) / d;
  return hall.pillars.every((p) => {
    const along = Math.max(0, Math.min(d, (p.x - a.x) * nx + (p.y - a.y) * ny));
    const x = p.x - a.x - nx * along;
    const y = p.y - a.y - ny * along;
    return x * x + y * y > (p.r + RULES.chairRadius) * (p.r + RULES.chairRadius);
  });
}
