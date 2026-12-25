import { RULES } from '../data/rules.ts';
import { distance, resolveContacts } from './geometry.ts';
import { nextRandom, randomDirection } from './rng.ts';
import type { Arena, Bullet, Input, MatchState, Player } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, fire: false, charge: false };

export function createMatch(arena: Arena, playerCount: number, seed: number): MatchState {
  if (playerCount < 2 || playerCount > RULES.maxPlayers || playerCount > arena.spawns.length) {
    throw new Error(`Nieobsługiwana liczba graczy: ${playerCount}`);
  }
  const state: MatchState = {
    version: 1,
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
    const toCenter = distance(spawn, { x: arena.width / 2, y: arena.height / 2 });
    state.players.push({
      id,
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      aimX: (arena.width / 2 - spawn.x) / toCenter,
      aimY: (arena.height / 2 - spawn.y) / toCenter,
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
      deaths: 0,
      shots: 0,
      unarmedTicks: 0,
    });
    state.bullets.push({
      id,
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      holder: id,
      shooter: -1,
      shotNumber: 0,
      bounces: 0,
      travelled: 0,
      pickableAt: 0,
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

export function isLethal(bullet: Bullet): boolean {
  return bullet.holder < 0 && speedOf(bullet) >= RULES.bulletLethalSpeed;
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
      if (state.tick >= player.respawnAt) respawn(state, player, arena);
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
  const dx = input.aimX - player.x;
  const dy = input.aimY - player.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > 1) {
    player.aimX = dx / d;
    player.aimY = dy / d;
  }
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
      dropHat(state, victim, victim.hats.pop()!, 0.6);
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
  const muzzle = RULES.playerRadius + RULES.bulletRadius + 2;
  bullet.holder = -1;
  bullet.shooter = player.id;
  bullet.shotNumber++;
  bullet.bounces = 0;
  bullet.travelled = 0;
  bullet.pickableAt = 0;
  bullet.x = player.x + player.aimX * muzzle;
  bullet.y = player.y + player.aimY * muzzle;
  bullet.vx = player.aimX * RULES.bulletSpeed;
  bullet.vy = player.aimY * RULES.bulletSpeed;
  bounceOffSolids(state, bullet, arena);
  player.shots++;
  player.protectedUntil = 0;
  state.events.push({ type: 'shot', player: player.id, x: bullet.x, y: bullet.y });
}

function bounceOffSolids(state: MatchState, bullet: Bullet, arena: Arena): void {
  resolveContacts(arena, bullet, RULES.bulletRadius, (normal) => {
    const into = bullet.vx * normal.x + bullet.vy * normal.y;
    if (into >= 0) return;
    bullet.vx = (bullet.vx - 2 * into * normal.x) * RULES.bulletBounceKeep;
    bullet.vy = (bullet.vy - 2 * into * normal.y) * RULES.bulletBounceKeep;
    if (isLethal(bullet)) {
      bullet.bounces++;
      state.events.push({ type: 'bounce', x: bullet.x, y: bullet.y });
    }
  });
}

function moveBullet(state: MatchState, bullet: Bullet, arena: Arena): void {
  if (bullet.holder >= 0) {
    const holder = state.players[bullet.holder]!;
    bullet.x = holder.x;
    bullet.y = holder.y;
    return;
  }
  const speed = speedOf(bullet);
  if (speed === 0) return;

  // Nabój leci szybko, więc sprawdzamy go w krótszych krokach, żeby nie przeskoczył gracza.
  const parts = Math.max(1, Math.ceil(speed / RULES.bulletRadius));
  for (let i = 0; i < parts; i++) {
    bullet.x += bullet.vx / parts;
    bullet.y += bullet.vy / parts;
    bullet.travelled += speed / parts;
    bounceOffSolids(state, bullet, arena);
    if (isLethal(bullet) && hitSomeone(state, bullet)) break;
  }

  if (bullet.bounces >= RULES.bulletMaxBounces || bullet.travelled >= RULES.bulletRange || !isLethal(bullet)) {
    bullet.vx *= RULES.bulletDrag;
    bullet.vy *= RULES.bulletDrag;
    if (speedOf(bullet) < 0.3) {
      bullet.vx = 0;
      bullet.vy = 0;
    }
  }
}

function hitSomeone(state: MatchState, bullet: Bullet): boolean {
  let victim: Player | null = null;
  let nearest = RULES.playerRadius + RULES.bulletRadius;
  for (const player of state.players) {
    if (!player.alive || state.tick < player.protectedUntil) continue;
    // Własny nabój jest groźny dopiero po odbiciu.
    if (player.id === bullet.shooter && bullet.bounces === 0) continue;
    const d = distance(player, bullet);
    if (d < nearest) {
      victim = player;
      nearest = d;
    }
  }
  if (!victim) return false;

  const speed = speedOf(bullet);
  const dirX = bullet.vx / speed;
  const dirY = bullet.vy / speed;
  bullet.vx = dirX * RULES.bulletLethalSpeed * 0.5;
  bullet.vy = dirY * RULES.bulletLethalSpeed * 0.5;
  bullet.travelled = RULES.bulletRange;

  const shooter = state.players[bullet.shooter]!;
  victim.deaths++;
  state.events.push({
    type: 'hit',
    victim: victim.id,
    shooter: shooter.id,
    bounces: bullet.bounces,
    x: victim.x,
    y: victim.y,
    dirX,
    dirY,
  });

  // Czapkę z głowy dostaje od razu strzelec. Część stosu rozsypuje się dla każdego, kto dobiegnie.
  if (shooter !== victim) shooter.kills++;
  if (shooter !== victim && shooter.alive) {
    shooter.hats.push(victim.id);
  } else {
    dropHat(state, victim, victim.id, 1);
  }
  const lost = Math.ceil(victim.hats.length * RULES.hatLossShare);
  for (const owner of victim.hats.splice(victim.hats.length - lost, lost)) dropHat(state, victim, owner, 1);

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
  bullet.vx = direction.x * RULES.bulletLethalSpeed * 0.7;
  bullet.vy = direction.y * RULES.bulletLethalSpeed * 0.7;
  bullet.pickableAt = state.tick + delay;
}

function dropHat(state: MatchState, from: Player, owner: number, force: number): void {
  const direction = randomDirection(state);
  const speed = RULES.hatScatterSpeed * force * (0.5 + nextRandom(state) * 0.5);
  state.hats.push({
    id: state.nextHatId++,
    owner,
    x: from.x,
    y: from.y,
    vx: direction.x * speed,
    vy: direction.y * speed,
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

function pickUpBullets(state: MatchState): void {
  for (const bullet of state.bullets) {
    if (bullet.holder >= 0 || state.tick < bullet.pickableAt || isLethal(bullet)) continue;
    const taker = nearestTaker(state, bullet, RULES.bulletPickupReach, (p) => !bulletOf(state, p.id));
    if (!taker) continue;
    bullet.holder = taker.id;
    bullet.shooter = -1;
    bullet.x = taker.x;
    bullet.y = taker.y;
    bullet.vx = 0;
    bullet.vy = 0;
    state.events.push({ type: 'bullet', player: taker.id });
  }
}

function moveAndPickUpHats(state: MatchState, arena: Arena): void {
  const left = [];
  for (const hat of state.hats) {
    hat.x += hat.vx;
    hat.y += hat.vy;
    hat.vx *= RULES.hatDrag;
    hat.vy *= RULES.hatDrag;
    resolveContacts(arena, hat, 12);
    const taker =
      state.tick >= hat.pickableAt ? nearestTaker(state, hat, RULES.hatPickupReach, () => true) : null;
    if (taker) {
      taker.hats.push(hat.owner);
      state.events.push({ type: 'hat', player: taker.id, owner: hat.owner });
    } else {
      left.push(hat);
    }
  }
  state.hats = left;
}

function respawn(state: MatchState, player: Player, arena: Arena): void {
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
  player.protectedUntil = state.tick + RULES.protectionTicks;
  state.events.push({ type: 'spawn', player: player.id });
}

export type Standing = { player: number; place: number; hats: number; kills: number; deaths: number };

/** Kolejność: czapki, potem trafienia, potem mniej zgonów. Przy pełnym remisie miejsce jest wspólne. */
export function standings(state: MatchState): Standing[] {
  const rows = state.players.map((p) => ({
    player: p.id,
    place: 0,
    hats: p.hats.length,
    kills: p.kills,
    deaths: p.deaths,
  }));
  const compare = (a: Standing, b: Standing) => b.hats - a.hats || b.kills - a.kills || a.deaths - b.deaths;
  rows.sort((a, b) => compare(a, b) || a.player - b.player);
  rows.forEach((row, i) => {
    const above = rows[i - 1];
    row.place = above && compare(above, row) === 0 ? above.place : i + 1;
  });
  return rows;
}
