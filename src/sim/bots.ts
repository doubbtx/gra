import { RULES } from '../data/rules.ts';
import { distance, hasClearPath, isFree } from './geometry.ts';
import { bulletOf, isLethal, speedOf } from './match.ts';
import { nextWaypoint, type Grid } from './navigation.ts';
import { nextRandom } from './rng.ts';
import type { Input, MatchState, Player, Vec } from './types.ts';

export type BotSkill = {
  /** Ile ticków mija od zobaczenia celu do strzału. */
  reactionTicks: number;
  /** Największe odchylenie strzału, jako ułamek odległości. */
  aimError: number;
  /** Szansa, że bot w ogóle zauważy lecący nabój i spróbuje uskoczyć. */
  dodgeChance: number;
  turnRate: number;
  range: number;
};

/** Pamięć bota. Jest osobno od stanu meczu, bo gra nie musi o niej wiedzieć. */
export type BotMind = {
  rng: number;
  skill: BotSkill;
  thinkAt: number;
  waypoint: Vec;
  targetId: number;
  sightedAt: number;
  aimOffset: number;
  strafe: 1 | -1;
  strafeUntil: number;
  consideredShot: string;
  dodge: Vec;
  dodgeUntil: number;
  dodgeByCharge: boolean;
  wantsCharge: boolean;
};

export function createBot(skill: BotSkill, seed: number): BotMind {
  return {
    rng: seed | 0,
    skill,
    thinkAt: 0,
    waypoint: { x: 0, y: 0 },
    targetId: -1,
    sightedAt: -1,
    aimOffset: 0,
    strafe: 1,
    strafeUntil: 0,
    consideredShot: '',
    dodge: { x: 0, y: 0 },
    dodgeUntil: 0,
    dodgeByCharge: false,
    wantsCharge: false,
  };
}

const THINK_EVERY = 10;

export function botInput(mind: BotMind, state: MatchState, id: number, grid: Grid): Input {
  const me = state.players[id]!;
  const input: Input = {
    moveX: 0,
    moveY: 0,
    aimX: me.x + me.aimX * 100,
    aimY: me.y + me.aimY * 100,
    fire: false,
    charge: false,
  };
  if (!me.alive || state.phase !== 'play') {
    mind.targetId = -1;
    mind.sightedAt = -1;
    return input;
  }

  const armed = bulletOf(state, id) !== undefined;
  if (state.tick >= mind.thinkAt) {
    mind.thinkAt = state.tick + THINK_EVERY;
    chooseGoal(mind, state, me, armed, grid);
  }

  const toWaypoint = distance(me, mind.waypoint);
  if (toWaypoint > 6) {
    input.moveX = (mind.waypoint.x - me.x) / toWaypoint;
    input.moveY = (mind.waypoint.y - me.y) / toWaypoint;
  }

  aimAndFire(mind, state, me, armed, grid, input);
  if (mind.wantsCharge && state.tick >= me.chargeReadyAt) {
    input.charge = true;
    mind.wantsCharge = false;
  }
  noticeBullets(mind, state, me);
  if (state.tick < mind.dodgeUntil) {
    input.moveX = mind.dodge.x;
    input.moveY = mind.dodge.y;
    if (mind.dodgeByCharge) {
      input.charge = true;
      mind.dodgeByCharge = false;
    }
  }
  return input;
}

function chooseGoal(mind: BotMind, state: MatchState, me: Player, armed: boolean, grid: Grid): void {
  const enemies = state.players.filter((p) => p.alive && p.id !== me.id && state.tick >= p.protectedUntil);
  mind.wantsCharge = false;

  // Rozsypane czapki to najłatwiejsze punkty, więc bliskie zbiera każdy.
  let goal: Vec | null = null;
  let best = armed ? 330 : 230;
  for (const hat of state.hats) {
    const d = distance(me, hat);
    if (d < best) {
      best = d;
      goal = hat;
    }
  }

  if (!armed) {
    mind.targetId = -1;
    if (!goal) {
      let bestCost = Infinity;
      for (const bullet of state.bullets) {
        if (bullet.holder >= 0) continue;
        let cost = distance(me, bullet);
        // Jeśli ktoś ma bliżej, ten nabój pewnie zniknie, zanim dobiegniemy.
        for (const other of enemies) if (distance(other, bullet) < cost * 0.7) cost += 260;
        if (cost < bestCost) {
          bestCost = cost;
          goal = bullet;
        }
      }
    }
    // Bez naboju najlepszą obroną przed kimś uzbrojonym i bliskim jest szarża.
    for (const enemy of enemies) {
      const worthIt = bulletOf(state, enemy.id) !== undefined || enemy.hats.length > 0;
      if (worthIt && state.tick >= me.chargeReadyAt && distance(me, enemy) < 150 && canWalk(grid, me, enemy)) {
        mind.waypoint = { x: enemy.x + enemy.vx * 6, y: enemy.y + enemy.vy * 6 };
        mind.wantsCharge = distance(me, enemy) < 125;
        return;
      }
    }
    mind.waypoint = nextWaypoint(grid, me, goal ?? { x: grid.arena.width / 2, y: grid.arena.height / 4 });
    return;
  }

  let target: Player | null = null;
  let bestScore = Infinity;
  for (const enemy of enemies) {
    let score = distance(me, enemy) - Math.min(enemy.hats.length, 8) * 20 + nextRandom(mind) * 160;
    if (enemy.id === mind.targetId) score -= 120;
    if (!hasClearPath(grid.arena, me, enemy, RULES.bulletRadius)) score += 260;
    if (score < bestScore) {
      bestScore = score;
      target = enemy;
    }
  }
  if (target?.id !== mind.targetId) {
    mind.targetId = target ? target.id : -1;
    mind.sightedAt = -1;
  }

  if (goal) {
    mind.waypoint = nextWaypoint(grid, me, goal);
    return;
  }
  if (!target) {
    mind.waypoint = nextWaypoint(grid, me, { x: grid.arena.width / 2, y: grid.arena.height / 4 });
    return;
  }

  const d = distance(me, target);
  if (d < 420 && hasClearPath(grid.arena, me, target, RULES.bulletRadius)) {
    // Blisko celu krążymy zamiast biec na wprost.
    if (state.tick >= mind.strafeUntil) {
      mind.strafe = nextRandom(mind) < 0.5 ? 1 : -1;
      mind.strafeUntil = state.tick + 30 + Math.floor(nextRandom(mind) * 50);
    }
    const nx = (target.x - me.x) / d;
    const ny = (target.y - me.y) / d;
    const closer = d > 260 ? 0.5 : -0.4;
    const spot = {
      x: me.x + (-ny * mind.strafe + nx * closer) * 90,
      y: me.y + (nx * mind.strafe + ny * closer) * 90,
    };
    if (isFree(grid.arena, spot.x, spot.y, RULES.playerRadius)) {
      mind.waypoint = spot;
      return;
    }
    mind.strafe = mind.strafe === 1 ? -1 : 1;
  }
  mind.waypoint = nextWaypoint(grid, me, target);
}

function canWalk(grid: Grid, from: Vec, to: Vec): boolean {
  return hasClearPath(grid.arena, from, to, RULES.playerRadius * 0.9);
}

function aimAndFire(mind: BotMind, state: MatchState, me: Player, armed: boolean, grid: Grid, input: Input): void {
  let wantX = mind.waypoint.x - me.x;
  let wantY = mind.waypoint.y - me.y;
  const target = armed && mind.targetId >= 0 ? state.players[mind.targetId]! : null;
  let ready = false;

  if (target?.alive) {
    const d = distance(me, target);
    const visible = d < mind.skill.range && hasClearPath(grid.arena, me, target, RULES.bulletRadius);
    if (!visible) {
      mind.sightedAt = -1;
    } else {
      if (mind.sightedAt < 0) {
        mind.sightedAt = state.tick;
        mind.aimOffset = (nextRandom(mind) * 2 - 1) * mind.skill.aimError;
      }
      const flight = d / RULES.bulletSpeed;
      wantX = target.x + target.vx * flight - me.x;
      wantY = target.y + target.vy * flight - me.y;
      const swap = wantX;
      wantX -= wantY * mind.aimOffset;
      wantY += swap * mind.aimOffset;
      ready = state.tick - mind.sightedAt >= mind.skill.reactionTicks && state.tick >= target.protectedUntil;
    }
  }

  const length = Math.sqrt(wantX * wantX + wantY * wantY);
  if (length < 1) return;
  wantX /= length;
  wantY /= length;
  const aimX = me.aimX + (wantX - me.aimX) * mind.skill.turnRate;
  const aimY = me.aimY + (wantY - me.aimY) * mind.skill.turnRate;
  input.aimX = me.x + aimX * 100;
  input.aimY = me.y + aimY * 100;
  if (ready && me.aimX * wantX + me.aimY * wantY > 0.997) {
    input.fire = true;
    mind.sightedAt = -1;
  }
}

function noticeBullets(mind: BotMind, state: MatchState, me: Player): void {
  for (const bullet of state.bullets) {
    if (!isLethal(bullet) || (bullet.shooter === me.id && bullet.bounces === 0)) continue;
    const speed = speedOf(bullet);
    const dirX = bullet.vx / speed;
    const dirY = bullet.vy / speed;
    const relX = me.x - bullet.x;
    const relY = me.y - bullet.y;
    const ahead = relX * dirX + relY * dirY;
    // Za daleko, żeby się przejmować, albo za blisko, żeby zdążyć.
    if (ahead < 90 || ahead > 520) continue;
    const sideX = relX - dirX * ahead;
    const sideY = relY - dirY * ahead;
    const miss = Math.sqrt(sideX * sideX + sideY * sideY);
    if (miss > RULES.playerRadius + RULES.bulletRadius + 12) continue;

    const shot = `${bullet.id}:${bullet.shotNumber}:${bullet.bounces}`;
    if (mind.consideredShot === shot) continue;
    mind.consideredShot = shot;
    if (nextRandom(mind) > mind.skill.dodgeChance) continue;
    mind.dodge = miss > 2 ? { x: sideX / miss, y: sideY / miss } : { x: -dirY, y: dirX };
    mind.dodgeUntil = state.tick + 16;
    mind.dodgeByCharge = ahead < 320 && state.tick >= me.chargeReadyAt;
  }
}
