import { RULES } from '../data/rules.ts';
import { castRay, clamp, distance, resolveContacts, solidAt, wayOff } from './geometry.ts';
import { nextRandom, randomDirection } from './rng.ts';
import type { Arena, Bullet, Input, MatchState, Player } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, slope: 0, fire: false, charge: false };

const DIAGONAL = Math.sqrt(0.5);
const COMPASS = [
  { x: 1, y: 0 }, { x: DIAGONAL, y: DIAGONAL }, { x: 0, y: 1 }, { x: -DIAGONAL, y: DIAGONAL },
  { x: -1, y: 0 }, { x: -DIAGONAL, y: -DIAGONAL }, { x: 0, y: -1 }, { x: DIAGONAL, y: -DIAGONAL },
] as const;

/** Nowy generał patrzy tam, gdzie ma otwarte pole, najchętniej w stronę środka, a nie nosem w mur. */
function lookAround(arena: Arena, at: { x: number; y: number }): { x: number; y: number } {
  const center = { x: arena.width / 2, y: arena.height / 2 };
  const d = Math.max(1, distance(at, center));
  let best = { x: 1, y: 0 };
  let bestScore = -Infinity;
  for (const dir of COMPASS) {
    const open = Math.min(700, castRay(arena, at, dir.x, dir.y, RULES.playerRadius).distance);
    const inward = ((center.x - at.x) * dir.x + (center.y - at.y) * dir.y) / d;
    const score = open + inward * 350;
    if (score > bestScore) {
      best = dir;
      bestScore = score;
    }
  }
  return { x: best.x, y: best.y };
}

export function createMatch(arena: Arena, playerCount: number, seed: number, number = 0): MatchState {
  if (playerCount < 2 || playerCount > RULES.maxPlayers || playerCount > arena.spawns.length) {
    throw new Error(`Nieobsługiwana liczba graczy: ${playerCount}`);
  }
  const state: MatchState = {
    arena: number,
    version: 2,
    tick: 0,
    phase: 'countdown',
    phaseEndsAt: RULES.countdownTicks,
    rng: seed | 0,
    nextHatId: 1,
    players: [],
    bullets: [],
    hats: [],
    events: [],
  };

  const spawns = arena.spawns.slice();
  for (let i = spawns.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    const swap = spawns[i]!;
    spawns[i] = spawns[j]!;
    spawns[j] = swap;
  }

  for (let id = 0; id < playerCount; id++) {
    const spawn = spawns[id]!;
    const facing = lookAround(arena, spawn);
    state.players.push({
      id,
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      aimX: facing.x,
      aimY: facing.y,
      slope: 0,
      alive: true,
      hats: [],
      respawnAt: 0,
      protectedUntil: 0,
      stunnedUntil: 0,
      chargeUntil: 0,
      chargeReadyAt: 0,
      chargeX: 0,
      chargeY: 0,
      kills: 0,
      score: 0,
      deaths: 0,
      shots: 0,
      unarmedTicks: 0,
    });
    state.bullets.push({
      id,
      x: spawn.x,
      y: spawn.y,
      z: RULES.eyeHeight,
      vx: 0,
      vy: 0,
      vz: 0,
      holder: id,
      shooter: -1,
      shotNumber: 0,
      bounces: 0,
      travelled: 0,
      pickableAt: 0,
      looseSince: 0,
    });
  }
  return state;
}

export function bulletOf(state: MatchState, playerId: number): Bullet | undefined {
  return state.bullets.find((b) => b.holder === playerId);
}

export function speedOf(body: { vx: number; vy: number }): number {
  return Math.sqrt(body.vx * body.vx + body.vy * body.vy);
}

export function bulletSpeed(bullet: Bullet): number {
  return Math.sqrt(bullet.vx * bullet.vx + bullet.vy * bullet.vy + bullet.vz * bullet.vz);
}

export function isLethal(bullet: Bullet): boolean {
  return bullet.holder < 0 && bulletSpeed(bullet) >= RULES.bulletLethalSpeed;
}

/** Przesuwa mecz o jeden tick. Zmienia przekazany stan. `inputs[i]` to rozkaz gracza numer i. */
export function step(state: MatchState, inputs: readonly Input[], arena: Arena): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;

  if (state.phase === 'countdown') {
    for (const player of state.players) aim(player, inputs[player.id] ?? IDLE_INPUT);
    if (state.tick >= state.phaseEndsAt) {
      state.phase = 'play';
      state.phaseEndsAt = state.tick + RULES.matchTicks;
      state.events.push({ type: 'start' });
    }
    return;
  }

  for (const player of state.players) {
    if (!player.alive) {
      const bullet = state.tick >= player.respawnAt ? oldestLoose(state) : undefined;
      if (bullet) respawn(state, player, bullet, arena);
      continue;
    }
    move(state, player, inputs[player.id] ?? IDLE_INPUT, arena);
  }
  separatePlayers(state, arena);
  resolveTackles(state);
  for (const player of state.players) {
    if (player.alive) handleTrigger(state, player, inputs[player.id] ?? IDLE_INPUT, arena);
  }
  for (const bullet of state.bullets) moveBullet(state, bullet, arena);
  pickUpBullets(state);
  moveAndPickUpHats(state, arena);

  if (state.tick >= state.phaseEndsAt) {
    state.phase = 'over';
    state.events.push({ type: 'over' });
  }
}

function aim(player: Player, input: Input): void {
  const d = Math.sqrt(input.lookX * input.lookX + input.lookY * input.lookY);
  if (d < 0.001) return;
  player.aimX = input.lookX / d;
  player.aimY = input.lookY / d;
  player.slope = clamp(input.slope, -2, 2);
}

function move(state: MatchState, player: Player, input: Input, arena: Arena): void {
  const stunned = state.tick < player.stunnedUntil;
  if (!stunned) aim(player, input);

  const length = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
  const moveX = length > 1 ? input.moveX / length : input.moveX;
  const moveY = length > 1 ? input.moveY / length : input.moveY;

  if (!stunned && input.charge && state.tick >= player.chargeReadyAt) {
    // Szarża idzie tam, gdzie gracz biegnie, a gdy stoi, tam, gdzie celuje.
    player.chargeX = length > 0.1 ? input.moveX / length : player.aimX;
    player.chargeY = length > 0.1 ? input.moveY / length : player.aimY;
    player.chargeUntil = state.tick + RULES.chargeTicks;
    player.chargeReadyAt = state.tick + RULES.chargeCooldownTicks;
    player.protectedUntil = 0;
    state.events.push({ type: 'charge', player: player.id });
  }

  if (stunned) {
    player.vx *= 0.88;
    player.vy *= 0.88;
  } else if (state.tick < player.chargeUntil) {
    player.vx = player.chargeX * RULES.chargeSpeed;
    player.vy = player.chargeY * RULES.chargeSpeed;
  } else {
    player.vx += (moveX * RULES.walkSpeed - player.vx) * RULES.walkResponse;
    player.vy += (moveY * RULES.walkSpeed - player.vy) * RULES.walkResponse;
  }
  player.x += player.vx;
  player.y += player.vy;
  resolveContacts(arena, player, RULES.playerRadius);
}

function separatePlayers(state: MatchState, arena: Arena): void {
  const { players } = state;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i]!;
      const b = players[j]!;
      if (!a.alive || !b.alive) continue;
      const d = distance(a, b);
      const overlap = RULES.playerRadius * 2 - d;
      if (overlap <= 0) continue;
      const nx = d > 0 ? (b.x - a.x) / d : 1;
      const ny = d > 0 ? (b.y - a.y) / d : 0;
      a.x -= (nx * overlap) / 2;
      a.y -= (ny * overlap) / 2;
      b.x += (nx * overlap) / 2;
      b.y += (ny * overlap) / 2;
      resolveContacts(arena, a, RULES.playerRadius);
      resolveContacts(arena, b, RULES.playerRadius);
    }
  }
}

function resolveTackles(state: MatchState): void {
  // Najpierw zbieramy wszystkie zderzenia, dopiero potem je liczymy.
  // Dzięki temu przy szarży czołowej nie wygrywa ten, kto ma niższy numer.
  const tackles: { by: Player; victim: Player }[] = [];
  for (const by of state.players) {
    if (!by.alive || state.tick >= by.chargeUntil) continue;
    let nearest: Player | null = null;
    let nearestDistance = RULES.playerRadius * 2 + RULES.chargeReach;
    for (const victim of state.players) {
      if (victim === by || !victim.alive || state.tick < victim.protectedUntil) continue;
      const d = distance(by, victim);
      if (d <= nearestDistance) {
        nearest = victim;
        nearestDistance = d;
      }
    }
    if (nearest) tackles.push({ by, victim: nearest });
  }

  for (const { by } of tackles) {
    by.chargeUntil = 0;
    by.vx *= 0.2;
    by.vy *= 0.2;
  }
  for (const { by, victim } of tackles) {
    victim.stunnedUntil = state.tick + RULES.stunTicks;
    victim.chargeUntil = 0;
    victim.vx = by.chargeX * RULES.knockback;
    victim.vy = by.chargeY * RULES.knockback;
    state.events.push({ type: 'tackle', player: by.id, victim: victim.id, x: victim.x, y: victim.y });

    const bullet = bulletOf(state, victim.id);
    if (bullet) {
      dropBullet(state, bullet, victim, 14);
    } else if (victim.hats.length > 0) {
      dropHat(state, victim, victim.hats.pop()!, 0.6, RULES.bodyHeight);
    }
  }
}

function handleTrigger(state: MatchState, player: Player, input: Input, arena: Arena): void {
  const bullet = bulletOf(state, player.id);
  if (!bullet) player.unarmedTicks++;
  if (!input.fire || state.tick < player.stunnedUntil) return;
  if (!bullet) {
    state.events.push({ type: 'click', player: player.id });
    return;
  }
  const length = Math.sqrt(1 + player.slope * player.slope);
  const flat = RULES.bulletSpeed / length;
  const muzzle = RULES.playerRadius + RULES.bulletRadius + 2;
  bullet.holder = -1;
  bullet.shooter = player.id;
  bullet.shotNumber++;
  bullet.bounces = 0;
  bullet.travelled = 0;
  bullet.pickableAt = 0;
  bullet.looseSince = state.tick;
  bullet.x = player.x + player.aimX * muzzle;
  bullet.y = player.y + player.aimY * muzzle;
  bullet.z = RULES.eyeHeight + player.slope * muzzle;
  bullet.vx = player.aimX * flat;
  bullet.vy = player.aimY * flat;
  bullet.vz = player.slope * flat;
  bounceOffSolids(state, bullet, arena, bullet.z);
  player.shots++;
  player.protectedUntil = 0;
  state.events.push({ type: 'shot', player: player.id, x: bullet.x, y: bullet.y });
}

function countBounce(state: MatchState, bullet: Bullet): void {
  if (!isLethal(bullet)) return;
  bullet.bounces++;
  state.events.push({ type: 'bounce', x: bullet.x, y: bullet.y, z: bullet.z });
}

function bounceOffSolids(state: MatchState, bullet: Bullet, arena: Arena, previousZ: number): void {
  const keep = RULES.bulletBounceKeep;
  if (bullet.z < RULES.bulletRadius) {
    bullet.z = RULES.bulletRadius;
    bullet.vz = Math.abs(bullet.vz) * keep;
    countBounce(state, bullet);
  }

  const under = solidAt(arena, bullet, RULES.bulletRadius);
  if (under && bullet.z < under.height && previousZ >= under.height) {
    bullet.z = under.height;
    bullet.vz = Math.abs(bullet.vz) * keep;
    countBounce(state, bullet);
  }

  resolveContacts(arena, bullet, RULES.bulletRadius, bullet.z, (normal) => {
    const into = bullet.vx * normal.x + bullet.vy * normal.y;
    if (into >= 0) return;
    bullet.vx = (bullet.vx - 2 * into * normal.x) * keep;
    bullet.vy = (bullet.vy - 2 * into * normal.y) * keep;
    countBounce(state, bullet);
  });
}

function moveBullet(state: MatchState, bullet: Bullet, arena: Arena): void {
  if (bullet.holder >= 0) {
    const holder = state.players[bullet.holder]!;
    bullet.x = holder.x;
    bullet.y = holder.y;
    bullet.z = RULES.eyeHeight;
    return;
  }
  const spent =
    bullet.bounces >= RULES.bulletMaxBounces || bullet.travelled >= RULES.bulletRange || !isLethal(bullet);
  if (spent) {
    fall(arena, bullet, RULES.bulletRadius, RULES.bulletDrag);
    return;
  }

  // Nabój leci szybko, więc sprawdzamy go w krótszych krokach, żeby nie przeskoczył gracza.
  const speed = bulletSpeed(bullet);
  const parts = Math.ceil(speed / RULES.bulletRadius);
  for (let i = 0; i < parts; i++) {
    const previousZ = bullet.z;
    bullet.x += bullet.vx / parts;
    bullet.y += bullet.vy / parts;
    bullet.z += bullet.vz / parts;
    bullet.travelled += speed / parts;
    bounceOffSolids(state, bullet, arena, previousZ);
    if (hitSomeone(state, bullet)) break;
  }
}

type Loose = { x: number; y: number; z: number; vx: number; vy: number; vz: number };

/** Spadanie na ziemię. Z wierzchu muru rzecz sama się zsuwa, żeby zawsze dało się ją podnieść. */
function fall(arena: Arena, thing: Loose, radius: number, drag: number): void {
  thing.vx *= drag;
  thing.vy *= drag;
  thing.vz = (thing.vz - RULES.gravity) * 0.985;

  // Szybka rzecz leci krótszymi krokami, żeby nie przeskoczyła przez ścianę.
  const parts = Math.max(1, Math.ceil(speedOf(thing) / radius));
  for (let i = 0; i < parts; i++) {
    const previousZ = thing.z;
    thing.x += thing.vx / parts;
    thing.y += thing.vy / parts;
    thing.z += thing.vz / parts;

    const under = solidAt(arena, thing, 0.01);
    if (under && thing.z <= under.height && previousZ >= under.height) {
      const off = wayOff(arena, under, thing);
      thing.z = under.height;
      thing.vz = 0;
      thing.vx = off.x * 3.5;
      thing.vy = off.y * 3.5;
    }
    resolveContacts(arena, thing, radius, thing.z);
  }
  if (thing.z <= 0) {
    thing.z = 0;
    thing.vz = thing.vz < -2 ? -thing.vz * 0.35 : 0;
    if (Math.abs(thing.vx) + Math.abs(thing.vy) < 0.3) {
      thing.vx = 0;
      thing.vy = 0;
    }
  }
}

/** Wysokość samego stosu zdobytych czapek, bez własnej. */
export function stackHeight(hats: number): number {
  return Math.min(hats * RULES.hatHeight, RULES.maxStackHeight);
}

function hitSomeone(state: MatchState, bullet: Bullet): boolean {
  if (!isLethal(bullet)) return false;
  let victim: Player | null = null;
  let nearest = Infinity;
  for (const player of state.players) {
    if (!player.alive) continue;
    // Własny nabój jest groźny dopiero po odbiciu.
    if (player.id === bullet.shooter && bullet.bounces === 0) continue;
    const top = RULES.bodyHeight + stackHeight(player.hats.length);
    if (bullet.z > top) continue;
    const width =
      bullet.z <= RULES.shoulderHeight ? RULES.bodyRadius : bullet.z <= RULES.bodyHeight ? RULES.headRadius : RULES.stackRadius;
    const reach = width + RULES.bulletRadius;
    const d = distance(player, bullet);
    if (d < reach && d < nearest) {
      victim = player;
      nearest = d;
    }
  }
  if (!victim) return false;

  const speed = bulletSpeed(bullet);
  const dirX = bullet.vx / speed;
  const dirY = bullet.vy / speed;
  const { bounces, x, y, z } = bullet;
  bullet.vx = dirX * 3;
  bullet.vy = dirY * 3;
  bullet.vz = 1.5;
  bullet.travelled = RULES.bulletRange;

  if (state.tick < victim.protectedUntil) {
    // Świeżo odrodzonemu nic się nie dzieje, ale strzelec widzi i słyszy, że trafił.
    state.events.push({ type: 'bounce', x, y, z });
    return true;
  }

  const shooter = state.players[bullet.shooter]!;
  const lost = Math.ceil(victim.hats.length * RULES.hatLossShare);
  const scattered = victim.hats.splice(victim.hats.length - lost, lost);
  scattered.forEach((owner, i) => dropHat(state, victim, owner, 1, RULES.bodyHeight + i * RULES.hatHeight));
  if (z > RULES.bodyHeight) {
    state.events.push({ type: 'knock', victim: victim.id, shooter: shooter.id, count: lost, x, y, z });
    return true;
  }

  const bounty = victim.id === leaderOf(state) ? RULES.points.leader : RULES.points.hit;
  victim.deaths++;
  state.events.push({
    type: 'hit',
    victim: victim.id,
    shooter: shooter.id,
    worth: shooter === victim ? 0 : bounty,
    bounces,
    x: victim.x,
    y: victim.y,
    dirX,
    dirY,
  });

  // Czapkę z głowy dostaje od razu strzelec.
  if (shooter !== victim) {
    shooter.kills++;
    shooter.score += bounty;
  }
  if (shooter !== victim && shooter.alive) {
    shooter.hats.push(victim.id);
  } else {
    dropHat(state, victim, victim.id, 1, RULES.eyeHeight);
  }

  const carried = bulletOf(state, victim.id);
  if (carried) dropBullet(state, carried, victim, 8);

  victim.alive = false;
  victim.vx = 0;
  victim.vy = 0;
  victim.chargeUntil = 0;
  victim.stunnedUntil = 0;
  victim.respawnAt = state.tick + RULES.respawnTicks;
  return true;
}

function dropBullet(state: MatchState, bullet: Bullet, from: Player, delay: number): void {
  const direction = randomDirection(state);
  bullet.holder = -1;
  bullet.shooter = -1;
  bullet.bounces = 0;
  bullet.travelled = RULES.bulletRange;
  bullet.x = from.x;
  bullet.y = from.y;
  bullet.z = 50;
  bullet.vx = direction.x * RULES.bulletLethalSpeed * 0.7;
  bullet.vy = direction.y * RULES.bulletLethalSpeed * 0.7;
  bullet.vz = 2;
  bullet.pickableAt = state.tick + delay;
  bullet.looseSince = state.tick;
}

function dropHat(state: MatchState, from: Player, owner: number, force: number, z: number): void {
  const direction = randomDirection(state);
  const speed = RULES.hatScatterSpeed * force * (0.5 + nextRandom(state) * 0.5);
  state.hats.push({
    id: state.nextHatId++,
    owner,
    x: from.x,
    y: from.y,
    z,
    vx: direction.x * speed,
    vy: direction.y * speed,
    vz: 3 + nextRandom(state) * 3,
    pickableAt: state.tick + RULES.hatDelayTicks,
  });
}

function nearestTaker(
  state: MatchState,
  item: { x: number; y: number },
  reach: number,
  allowed: (player: Player) => boolean,
): Player | null {
  let taker: Player | null = null;
  let nearest = RULES.playerRadius + reach;
  for (const player of state.players) {
    if (!player.alive || state.tick < player.stunnedUntil || !allowed(player)) continue;
    const d = distance(player, item);
    if (d < nearest) {
      taker = player;
      nearest = d;
    }
  }
  return taker;
}

function load(bullet: Bullet, player: Player): void {
  Object.assign(bullet, { holder: player.id, shooter: -1, x: player.x, y: player.y, vx: 0, vy: 0, vz: 0 });
}

/** Kto ma magnes i pustą broń, do tego sunie najbliższy leżący nabój. Mur zatrzymuje go jak każdą inną rzecz. */
function pullBullets(state: MatchState): void {
  const { reach, speed } = RULES.magnet;
  for (const player of state.players) {
    if (!player.magnet || !player.alive || state.tick < player.stunnedUntil || bulletOf(state, player.id)) continue;
    let nearest: Bullet | undefined;
    let far: number = reach;
    for (const bullet of state.bullets) {
      if (bullet.holder >= 0 || state.tick < bullet.pickableAt || isLethal(bullet)) continue;
      const d = distance(player, bullet);
      if (d < far) [nearest, far] = [bullet, d];
    }
    if (!nearest || far < 1) continue;
    nearest.vx = ((player.x - nearest.x) / far) * speed;
    nearest.vy = ((player.y - nearest.y) / far) * speed;
  }
}

function pickUpBullets(state: MatchState): void {
  pullBullets(state);
  for (const bullet of state.bullets) {
    if (bullet.holder >= 0 || state.tick < bullet.pickableAt || isLethal(bullet) || bullet.z > RULES.bodyHeight) continue;
    const taker = nearestTaker(state, bullet, RULES.bulletPickupReach, (p) => !bulletOf(state, p.id));
    if (!taker) continue;
    load(bullet, taker);
    state.events.push({ type: 'bullet', player: taker.id });
  }
}

function moveAndPickUpHats(state: MatchState, arena: Arena): void {
  const left = [];
  for (const hat of state.hats) {
    fall(arena, hat, 12, RULES.hatDrag);
    const taker =
      state.tick >= hat.pickableAt && hat.z < RULES.bodyHeight ? nearestTaker(state, hat, RULES.hatPickupReach, () => true) : null;
    if (taker) {
      taker.hats.push(hat.owner);
      state.events.push({ type: 'hat', player: taker.id, owner: hat.owner });
    } else {
      left.push(hat);
    }
  }
  state.hats = left;
}

/**
 * Nabój, który najdłużej leży na ziemi. Naboi jest tylu, ilu graczy, a każdy nosi najwyżej jeden, więc gdy ktoś wraca,
 * zawsze jakiś jest wolny. Jeśli akurat leci, powrót czeka ten ułamek sekundy, aż spadnie.
 */
function oldestLoose(state: MatchState): Bullet | undefined {
  let oldest: Bullet | undefined;
  for (const bullet of state.bullets) if (bullet.holder < 0 && !isLethal(bullet) && (!oldest || bullet.looseSince < oldest.looseSince)) oldest = bullet;
  return oldest;
}

/** Wraca się zawsze z jednym nabojem. Bierze się go z ziemi, żeby na placu nie przybywało amunicji. */
function respawn(state: MatchState, player: Player, bullet: Bullet, arena: Arena): void {
  let best = arena.spawns[0]!;
  let bestDistance = -1;
  for (const spawn of arena.spawns) {
    let nearest = Infinity;
    for (const other of state.players) {
      if (other.alive) nearest = Math.min(nearest, distance(other, spawn));
    }
    if (nearest > bestDistance) {
      best = spawn;
      bestDistance = nearest;
    }
  }
  player.alive = true;
  player.x = best.x;
  player.y = best.y;
  player.vx = 0;
  player.vy = 0;
  const facing = lookAround(arena, best);
  player.aimX = facing.x;
  player.aimY = facing.y;
  player.slope = 0;
  player.protectedUntil = state.tick + RULES.protectionTicks;
  load(bullet, player);
  state.events.push({ type: 'spawn', player: player.id });
}

export type Standing = { player: number; place: number; points: number; hats: number; kills: number; deaths: number };

/** Punkty, które miałoby się, gdyby mecz skończył się teraz. */
export const pointsOf = (p: Pick<Player, 'score' | 'hats'>): number => p.score + p.hats.length * RULES.points.hat;

/** Kto sam jeden prowadzi, czyli za kogo jest więcej punktów. Przy remisie nikt (-1). */
export function leaderOf(state: Pick<MatchState, 'players'>): number {
  const best = Math.max(1, ...state.players.map(pointsOf));
  const top = state.players.filter((p) => pointsOf(p) === best);
  return top.length === 1 ? top[0]!.id : -1;
}

/** Kolejność: punkty, potem trafienia, potem mniej zgonów. Przy pełnym remisie miejsce jest wspólne. */
export function standings(state: MatchState): Standing[] {
  const rows = state.players.map((p) => ({
    player: p.id,
    place: 0,
    points: pointsOf(p),
    hats: p.hats.length,
    kills: p.kills,
    deaths: p.deaths,
  }));
  const compare = (a: Standing, b: Standing) => b.points - a.points || b.kills - a.kills || a.deaths - b.deaths;
  rows.sort((a, b) => compare(a, b) || a.player - b.player);
  rows.forEach((row, i) => {
    const above = rows[i - 1];
    row.place = above && compare(above, row) === 0 ? above.place : i + 1;
  });
  return rows;
}
