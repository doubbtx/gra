import { distance } from '../../sim/geometry.ts';
import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import { canSteal, canShove, GRAB_DISTANCE, IDLE_INPUT, topOf } from './loop.ts';
import type { Actor, Floor, Input, LoopState, Point } from './types.ts';

export type BotSkill = {
  /** Co ile ticków zastanawia się od nowa. */
  thinkTicks: number;
  /** O ile najwyżej myli się w ocenie skrzyni. */
  noise: number;
  /** Szansa, że pamięta, którą skrzynię i kiedy weźmie dana kopia. */
  memory: number;
  /** Jak chętnie wytrąca skrzynie zamiast brać je z podłogi. 1 to tak samo chętnie. */
  hunt: number;
  /** Ile ticków naprzód myśli o dostawach. */
  foresight: number;
  /** Szansa na pchnięcie w każdym ticku, w którym ma kogo pchnąć. */
  shoveChance: number;
  /** Szansa na rzut w każdym ticku, w którym skrzynia doleci na paletę albo w kogoś z cenniejszą. */
  throwChance: number;
  /** Jak chętnie okrada cudze palety. */
  raid: number;
};

/** Pamięć bota. Leży poza stanem gry, bo tak samo poza nim leży głowa człowieka. */
export type BotMind = { skill: BotSkill; rng: number; round: number; thinkAt: number; target: number; /** Kogo goni, żeby mu wytrącić skrzynię, albo -1. */ prey: number; /** Czyją paletę idzie okraść, albo -1. */ raid: number; /** Kiedy skrzynię weźmie kopia, o której bot pamięta, i czyja. */ planned: Map<number, { at: number; own: boolean }> };

export function createBot(skill: BotSkill, seed: number): BotMind {
  return { skill, rng: seed | 0, round: -1, thinkAt: 0, target: -1, prey: -1, raid: -1, planned: new Map() };
}

export function botInput(mind: BotMind, state: LoopState, id: number, floor: Floor): Input {
  if (state.phase !== 'work') return IDLE_INPUT;
  const me = state.actors[id]!;
  if (mind.round !== state.round) remember(mind, state, id);
  if (me.crate >= 0) return toward(me, floor.docks[id]!, floor, state.tick >= me.handsAt && worthThrow(state, me, floor) && nextRandom(mind) < mind.skill.throwChance);

  const prey = state.tick >= me.shoveReadyAt && state.actors.some((a) => canShove(state, me, a) && (a.crate >= 0 || (a.tape < 0 && mind.prey < 0)));
  const shove = prey && nextRandom(mind) < mind.skill.shoveChance;
  const now = state.crates[mind.target];
  if (mind.prey >= 0 && (state.actors[mind.prey]!.crate < 0 || state.tick < me.shoveReadyAt)) mind.thinkAt = 0;
  if (mind.raid >= 0 && (!topOf(state, mind.raid) || state.tick < state.players[mind.raid]!.robbedUntil)) mind.thinkAt = 0;
  if (state.tick >= mind.thinkAt || (mind.prey < 0 && mind.raid < 0 && (now?.state !== 'floor' && now?.state !== 'air'))) {
    mind.thinkAt = state.tick + mind.skill.thinkTicks;
    choose(mind, state, me, floor);
  }
  if (mind.raid >= 0) return toward(me, floor.docks[mind.raid]!, floor, shove || canSteal(state, me, mind.raid, floor));
  const target = state.actors[mind.prey] ?? state.crates[mind.target];
  return toward(me, target ?? floor.docks[id]!, floor, shove);
}

/** Rzut na własną paletę jest szybszy niż dojście, ale boty rzucają dopiero z bliska, a zwykłą skrzynią warto trafić cudzą kopię albo wytrącić komuś ciężką. */
function worthThrow(state: LoopState, me: Actor, floor: Floor): boolean {
  const { kind } = state.crates[me.crate]!;
  const range = RULES.throwRange[kind];
  const ahead = (p: Point, reach: number) => {
    const d = distance(me, p);
    return d <= reach && (p.x - me.x) * me.faceX + (p.y - me.y) * me.faceY > d * 0.95;
  };
  if (ahead(floor.docks[me.owner]!, range * 0.6 + RULES.dockRadius)) return true;
  // Kopia już nie wstanie, więc opłaca się ją trafić, cokolwiek niesie.
  const worth = (a: Actor) => a.crate >= 0 && (a.tape >= 0 || state.crates[a.crate]!.kind === 'heavy');
  return kind === 'box' && state.actors.some((a) => a.owner !== me.owner && !a.down && worth(a) && state.tick >= a.mercyUntil && ahead(a, range * 0.8));
}

function remember(mind: BotMind, state: LoopState, id: number): void {
  mind.round = state.round;
  mind.target = mind.prey = mind.raid = -1;
  mind.thinkAt = 0;
  mind.planned.clear();
  for (const tape of state.tapes) {
    for (const { at, crate } of tape.grabs) {
      if (nextRandom(mind) >= mind.skill.memory) continue;
      const known = mind.planned.get(crate);
      if (!known || at < known.at) mind.planned.set(crate, { at, own: tape.owner === id });
    }
  }
}

/** Najwięcej punktów na czas drogi tam i z powrotem: skrzynia z podłogi albo z cudzych rąk. */
function choose(mind: BotMind, state: LoopState, me: Actor, floor: Floor): void {
  const t = state.tick - state.startedAt;
  const left = state.phaseEndsAt - state.tick;
  const dock = floor.docks[me.owner]!;
  let best = -1;
  let most = 0;
  for (const crate of state.crates) {
    if (crate.state !== 'floor' && crate.state !== 'air') continue;
    const wait = crate.state === 'air' ? RULES.deliveries[floor.crates[crate.id]!.wave]! - t : 0;
    if (wait > mind.skill.foresight) continue;
    const there = Math.max(wait, Math.max(0, distance(me, crate) - GRAB_DISTANCE) / RULES.runSpeed);
    const back = Math.max(0, distance(crate, dock) - RULES.dockRadius) / (RULES.runSpeed * (crate.kind === 'heavy' ? RULES.heavySpeed : RULES.carrySpeed));
    if (there + back > left) continue;
    const plan = mind.planned.get(crate.id);
    let worth = RULES.points[crate.kind] / (there + back + 14);
    // Własnej kopii nie ma co podbierać, a cudza zdąży pierwsza albo nie.
    if (plan && plan.at + 30 >= t && (plan.own || plan.at < t + there)) worth *= 0.08;
    const rival = state.actors.some((a) => a.owner !== me.owner && a.crate < 0 && !a.down && distance(a, crate) < distance(me, crate) * 0.7);
    if (rival) worth *= 0.6;
    worth *= 1 + (nextRandom(mind) - 0.5) * mind.skill.noise;
    if (crate.id === mind.target) worth *= 1.25;
    if (worth <= most) continue;
    most = worth;
    best = crate.id;
  }
  mind.target = best;
  mind.prey = mind.raid = -1;
  for (const { id, robbedUntil } of state.players) {
    const top = id === me.owner || !mind.skill.raid ? null : topOf(state, id);
    if (!top) continue;
    const there = Math.max(robbedUntil - state.tick, Math.max(0, distance(me, floor.docks[id]!) - RULES.dockRadius) / RULES.runSpeed);
    const back = Math.max(0, distance(floor.docks[id]!, dock) - RULES.dockRadius * 2) / (RULES.runSpeed * (top.kind === 'heavy' ? RULES.heavySpeed : RULES.carrySpeed));
    if (there + back > left) continue;
    const worth = (RULES.points[top.kind] / (there + back + 14)) * mind.skill.raid * (1 + (nextRandom(mind) - 0.5) * mind.skill.noise);
    if (worth <= most) continue;
    most = worth;
    mind.raid = id;
  }
  if (state.tick < me.shoveReadyAt) return;
  for (const a of state.actors) {
    if (a.crate < 0 || a.owner === me.owner || state.tick < a.mercyUntil) continue;
    const d = distance(me, a);
    if (d > 300) continue;
    // Niosący zwykle ucieka, a po pchnięciu trzeba jeszcze podnieść skrzynię.
    const there = Math.max(0, d - RULES.playerRadius * 2 - RULES.shoveReach) / (RULES.runSpeed * 0.45) + RULES.dropTicks;
    const back = Math.max(0, distance(a, dock) - RULES.dockRadius) / (RULES.runSpeed * RULES.carrySpeed);
    if (there + back > left) continue;
    const worth = (RULES.points[state.crates[a.crate]!.kind] / (there + back + 14)) * mind.skill.hunt * (1 + (nextRandom(mind) - 0.5) * mind.skill.noise);
    if (worth <= most) continue;
    most = worth;
    mind.prey = a.id;
    mind.raid = -1;
  }
}

/** Biegnie prosto, a słup omija bokiem, po którym jest bliżej. */
function toward(me: Actor, goal: Point, floor: Floor, shove: boolean): Input {
  let x = goal.x - me.x;
  let y = goal.y - me.y;
  const far = Math.sqrt(x * x + y * y);
  if (far < 6) return { ...IDLE_INPUT, shove };
  x /= far;
  y /= far;
  for (const pillar of floor.pillars) {
    const px = pillar.x - me.x;
    const py = pillar.y - me.y;
    const along = px * x + py * y;
    if (along <= 0 || along > Math.min(far, 130)) continue;
    const off = px * y - py * x;
    const need = pillar.r + RULES.playerRadius + 5;
    if (Math.abs(off) >= need) continue;
    const side = off >= 0 ? 1 : -1;
    const push = ((need - Math.abs(off)) / Math.max(20, along)) * 1.6;
    const aside = { x: x - y * side * push, y: y + x * side * push };
    const long = Math.sqrt(aside.x * aside.x + aside.y * aside.y);
    x = aside.x / long;
    y = aside.y / long;
    break;
  }
  return { moveX: x, moveY: y, shove };
}
