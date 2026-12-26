import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import type { Body, Chair, Hall, Input, SwapState } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, hit: false, dash: false };

export function createBrawl(hall: Hall, players: number, seed: number): SwapState {
  const state: SwapState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseEndsAt: RULES.countdownTicks,
    turn: 0,
    rng: seed | 0,
    players: [],
    bodies: [],
    chairs: hall.chairs.slice(0, Math.max(1, players - RULES.chairsShort)).map(({ x, y }, id) => ({ id, x, y, vx: 0, vy: 0, holder: -1, thrower: -1, from: -1, travelled: 0, restUntil: 0, goneUntil: 0 })),
    events: [],
  };
  const order = shuffled(state, players);
  for (let id = 0; id < players; id++) {
    const at = seat(hall, order[id]!, players);
    const cx = hall.width / 2 - at.x;
    const cy = hall.height / 2 - at.y;
    const d = Math.sqrt(cx * cx + cy * cy) || 1;
    state.players.push({ id, body: id, next: -1, points: 0, knockouts: 0, downs: 0 });
    state.bodies.push({
      id, ...at, vx: 0, vy: 0, aimX: cx / d, aimY: cy / d, health: RULES.health,
      punchAt: -1, punchReadyAt: 0, dashUntil: 0, dashReadyAt: 0, dashX: 0, dashY: 0, stunnedUntil: 0, downUntil: 0, safeUntil: 0, healAt: 0,
    });
  }
  return state;
}

/** Miejsca startowe równo wzdłuż ścian, liczone po obwodzie prostokąta. */
function seat(hall: Hall, index: number, players: number): { x: number; y: number } {
  const inset = 70;
  const w = hall.width - 2 * inset;
  const h = hall.height - 2 * inset;
  let along = ((index + 0.5) / players) * 2 * (w + h);
  if (along < w) return { x: inset + along, y: inset };
  along -= w;
  if (along < h) return { x: inset + w, y: inset + along };
  along -= h;
  if (along < w) return { x: inset + w - along, y: inset + h };
  return { x: inset, y: inset + h - (along - w) };
}

function shuffled(state: { rng: number }, count: number): number[] {
  const list = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** Losuje ciała po zamianie. Wszyscy idą po jednym kółku, więc nikt nie zostaje na swoim miejscu. */
function drawSwap(state: SwapState): void {
  const circle = shuffled(state, state.players.length);
  circle.forEach((id, i) => {
    state.players[id]!.next = state.players[circle[(i + 1) % circle.length]!]!.body;
  });
}

export const playerIn = (state: SwapState, body: number): number => state.players.find((p) => p.body === body)!.id;
export const isDown = (state: SwapState, body: Body): boolean => body.downUntil > state.tick;
export const isSafe = (state: SwapState, body: Body): boolean => body.safeUntil > state.tick || body.dashUntil > state.tick || isDown(state, body);
/** Krzesło, które leży i da się je podnieść. */
export const isFree = (state: SwapState, chair: Chair): boolean => chair.holder < 0 && chair.thrower < 0 && chair.goneUntil <= state.tick;
export const chairOf = (state: SwapState, body: number): Chair | undefined => state.chairs.find((c) => c.holder === body);
/** Ile ticków zostało do zamiany. */
export const ticksLeft = (state: SwapState): number => (state.phase === 'play' ? state.phaseEndsAt - state.tick : RULES.turnTicks);

/** Miejsca według punktów. Przy równych punktach lepszy jest ten, kto rzadziej leżał, a pełny remis daje to samo miejsce. */
export function results(state: SwapState): { places: number[] } {
  const { players } = state;
  return { places: players.map((p) => 1 + players.filter((o) => o.points > p.points || (o.points === p.points && o.downs < p.downs)).length) };
}

/** Przesuwa grę o jeden tick. `inputs[gracz]` to rozkaz gracza, nie ciała. */
export function step(state: SwapState, inputs: readonly (Input | undefined)[], hall: Hall): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'countdown') {
    if (state.tick >= state.phaseEndsAt) startTurn(state, 'go');
    return;
  }
  if (state.phase === 'swap') {
    // Wszystko stoi, więc terminy ciał przesuwają się razem z zegarem.
    for (const b of state.bodies) freeze(state, b);
    for (const c of state.chairs) for (const key of ['restUntil', 'goneUntil'] as const) if (c[key] >= state.tick) c[key]++;
    if (state.tick < state.phaseEndsAt) return;
    state.turn++;
    if (state.turn < RULES.turns) return startTurn(state);
    state.phase = 'over';
    state.events.push({ type: 'over' });
    return;
  }

  for (const body of state.bodies) act(state, body, inputs[playerIn(state, body.id)] ?? IDLE_INPUT);
  for (const body of state.bodies) if (body.punchAt === state.tick) land(state, body);
  for (const chair of state.chairs) moveChair(state, chair, hall);
  separate(state, hall);

  const left = state.phaseEndsAt - state.tick;
  if (left === RULES.warningTicks) state.events.push({ type: 'warning' });
  if (left > 0) return;
  const from = state.players.map((p) => p.body);
  const points = state.players.map((p) => state.bodies[p.next]!.health);
  for (const p of state.players) {
    [p.body, p.next] = [p.next, -1];
    p.points += points[p.id]!;
  }
  state.phase = 'swap';
  state.phaseEndsAt = state.tick + RULES.swapTicks;
  state.events.push({ type: 'swap', from, points });
}

function startTurn(state: SwapState, event?: 'go'): void {
  state.phase = 'play';
  state.phaseEndsAt = state.tick + RULES.turnTicks;
  // Swoje następne ciało zna się od początku tury, żeby było o czym myśleć przy każdym ciosie.
  drawSwap(state);
  if (event) state.events.push({ type: event });
  else for (const b of state.bodies) b.safeUntil = Math.max(b.safeUntil, state.tick + RULES.graceTicks);
}

function freeze(state: SwapState, body: Body): void {
  for (const key of ['punchAt', 'punchReadyAt', 'dashUntil', 'dashReadyAt', 'stunnedUntil', 'downUntil', 'safeUntil', 'healAt'] as const) {
    if (body[key] >= state.tick) body[key]++;
  }
}

function act(state: SwapState, body: Body, input: Input): void {
  const { tick } = state;
  if (body.downUntil === tick) {
    body.health = RULES.wakeHealth;
    body.safeUntil = tick + RULES.standTicks;
    body.healAt = tick + RULES.healTicks;
    state.events.push({ type: 'stand', body: body.id });
  }
  if (body.healAt <= tick && body.health < RULES.health && !isDown(state, body)) {
    body.health++;
    body.healAt = tick + RULES.healTicks;
    state.events.push({ type: 'heal', body: body.id });
  }
  let wantX = 0;
  let wantY = 0;
  const free = tick >= body.downUntil && tick >= body.stunnedUntil;
  if (free) {
    const look = Math.sqrt(input.lookX * input.lookX + input.lookY * input.lookY);
    if (look > 0) [body.aimX, body.aimY] = [input.lookX / look, input.lookY / look];
    const push = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
    const chair = chairOf(state, body.id);
    const speed = RULES.walkSpeed * (chair ? RULES.chairSlowdown : 1);
    if (push > 0) [wantX, wantY] = [(input.moveX / Math.max(1, push)) * speed, (input.moveY / Math.max(1, push)) * speed];
    if (input.dash && tick >= body.dashReadyAt) {
      // Bez wciśniętego kierunku unik idzie do tyłu, bo zwykle ucieka się od tego, na co się patrzy.
      [body.dashX, body.dashY] = push > 0 ? [input.moveX / push, input.moveY / push] : [-body.aimX, -body.aimY];
      body.dashUntil = tick + RULES.dashTicks;
      body.dashReadyAt = tick + RULES.dashCooldown;
      body.punchAt = -1;
      state.events.push({ type: 'dash', body: body.id });
    } else if (input.hit && tick >= body.punchReadyAt && tick >= body.dashUntil) {
      body.punchReadyAt = tick + RULES.punchCooldown;
      if (chair) throwChair(state, body, chair);
      else {
        body.punchAt = tick + RULES.punchWindup;
        body.vx += body.aimX * RULES.punchLunge;
        body.vy += body.aimY * RULES.punchLunge;
        state.events.push({ type: 'swing', body: body.id });
      }
    }
  }
  if (body.dashUntil > tick) [body.vx, body.vy] = [body.dashX * RULES.dashSpeed, body.dashY * RULES.dashSpeed];
  else {
    const grip = free ? RULES.walkResponse : 0.1;
    body.vx += (wantX - body.vx) * grip;
    body.vy += (wantY - body.vy) * grip;
  }
  body.x += body.vx;
  body.y += body.vy;
}

/** Czy wyciągnięte ręce dotykają kogoś. Liczy się odległość jego środka od linii od brzucha do pięści. */
export function reaches(body: Body, other: { x: number; y: number }): boolean {
  const dx = other.x - body.x;
  const dy = other.y - body.y;
  const along = Math.max(0, Math.min(RULES.punchReach, dx * body.aimX + dy * body.aimY));
  const x = dx - body.aimX * along;
  const y = dy - body.aimY * along;
  const near = RULES.hitRadius + RULES.fistRadius;
  return x * x + y * y <= near * near;
}

/** Cios dosięga każdego, kto stoi przed pięścią. */
function land(state: SwapState, body: Body): void {
  for (const other of state.bodies) {
    if (other === body || !reaches(body, other)) continue;
    // Leżącego i robiącego unik cios mija, a od nietykalnego się odbija.
    if (isDown(state, other) || other.dashUntil > state.tick) continue;
    const player = playerIn(state, body.id);
    if (isSafe(state, other)) {
      state.events.push({ type: 'block', player, body: other.id });
      continue;
    }
    const dx = other.x - body.x;
    const dy = other.y - body.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    hurt(state, player, other, RULES.punchDamage, false, dx / d, dy / d);
  }
}

function hurt(state: SwapState, player: number, body: Body, damage: number, chair: boolean, dirX: number, dirY: number): void {
  const victim = playerIn(state, body.id);
  const dealt = Math.min(damage, body.health);
  body.health -= dealt;
  body.punchAt = -1;
  const force = chair ? RULES.chairKnockback : RULES.punchKnockback;
  body.vx = dirX * force;
  body.vy = dirY * force;
  body.stunnedUntil = state.tick + (chair ? RULES.chairStun : RULES.punchStun);
  body.safeUntil = state.tick + RULES.hitSafeTicks;
  body.healAt = state.tick + RULES.healTicks;
  state.events.push({ type: 'hit', player, victim, body: body.id, damage: dealt, chair, dirX, dirY });
  const held = chairOf(state, body.id);
  if (held) {
    held.holder = -1;
    held.restUntil = state.tick + RULES.chairRest;
    state.events.push({ type: 'drop', x: held.x, y: held.y });
  }
  if (body.health > 0) return;
  body.downUntil = state.tick + RULES.downTicks;
  state.players[victim]!.downs++;
  // Własne krzesło może trafić w głowę dopiero po zamianie. Punktów za to nie ma.
  if (victim !== player) {
    state.players[player]!.points += RULES.knockoutPoints;
    state.players[player]!.knockouts++;
  }
  state.events.push({ type: 'knockout', player, victim, body: body.id });
}

function throwChair(state: SwapState, body: Body, chair: Chair): void {
  chair.holder = -1;
  chair.thrower = playerIn(state, body.id);
  chair.from = body.id;
  chair.travelled = 0;
  chair.x = body.x + body.aimX * RULES.bodyRadius;
  chair.y = body.y + body.aimY * RULES.bodyRadius;
  chair.vx = body.aimX * RULES.chairSpeed;
  chair.vy = body.aimY * RULES.chairSpeed;
  state.events.push({ type: 'throw', body: body.id });
}

/** Krzesło się łamie, a po chwili na swoim stałym miejscu stoi nowe. */
function smash(state: SwapState, chair: Chair, hall: Hall): void {
  state.events.push({ type: 'crash', x: chair.x, y: chair.y });
  Object.assign(chair, { ...hall.chairs[chair.id]!, vx: 0, vy: 0, thrower: -1, from: -1, goneUntil: state.tick + RULES.chairReturnTicks });
}

function moveChair(state: SwapState, chair: Chair, hall: Hall): void {
  if (chair.holder >= 0) {
    const { x, y } = state.bodies[chair.holder]!;
    [chair.x, chair.y] = [x, y];
    return;
  }
  if (chair.thrower < 0) {
    if (chair.goneUntil === state.tick) state.events.push({ type: 'chair', chair: chair.id });
    if (state.tick < Math.max(chair.restUntil, chair.goneUntil)) return;
    const reach = RULES.bodyRadius + RULES.chairReach;
    let near: Body | undefined;
    let best = reach * reach;
    for (const b of state.bodies) {
      const d2 = (b.x - chair.x) * (b.x - chair.x) + (b.y - chair.y) * (b.y - chair.y);
      if (d2 >= best || isDown(state, b) || b.stunnedUntil > state.tick || b.dashUntil > state.tick || chairOf(state, b.id)) continue;
      [near, best] = [b, d2];
    }
    if (!near) return;
    chair.holder = near.id;
    state.events.push({ type: 'lift', body: near.id });
    return;
  }
  chair.x += chair.vx;
  chair.y += chair.vy;
  chair.travelled += RULES.chairSpeed;
  const reach = RULES.hitRadius + RULES.chairRadius;
  for (const b of state.bodies) {
    if (b.id === chair.from || isDown(state, b) || b.dashUntil > state.tick) continue;
    const dx = b.x - chair.x;
    const dy = b.y - chair.y;
    if (dx * dx + dy * dy > reach * reach) continue;
    const { thrower, vx, vy } = chair;
    smash(state, chair, hall);
    if (isSafe(state, b)) state.events.push({ type: 'block', player: thrower, body: b.id });
    else hurt(state, thrower, b, RULES.chairDamage, true, vx / RULES.chairSpeed, vy / RULES.chairSpeed);
    return;
  }
  const r = RULES.chairRadius;
  const wall = chair.x < r || chair.y < r || chair.x > hall.width - r || chair.y > hall.height - r;
  const pillar = hall.pillars.some((p) => (p.x - chair.x) * (p.x - chair.x) + (p.y - chair.y) * (p.y - chair.y) < (p.r + r) * (p.r + r));
  if (wall || pillar || chair.travelled >= RULES.chairRange) smash(state, chair, hall);
}

/** Rozsuwa brzuchy, które na siebie weszły, i trzyma wszystkich w sali. */
function separate(state: SwapState, hall: Hall): void {
  const r = RULES.bodyRadius;
  const { bodies } = state;
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const [a, b] = [bodies[i]!, bodies[j]!];
      const lying = [isDown(state, a), isDown(state, b)] as const;
      if (lying[0] && lying[1]) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= 2 * r) continue;
      const nx = d ? dx / d : 1;
      const ny = d ? dy / d : 0;
      // Leżący się nie rusza, a omija się go łagodnie, żeby nie blokował pół sali.
      const push = lying[0] || lying[1] ? (2 * r - d) * 0.25 : Math.min(RULES.pushSpeed, (2 * r - d) / 2);
      if (!lying[0]) [a.x, a.y] = [a.x - nx * push, a.y - ny * push];
      if (!lying[1]) [b.x, b.y] = [b.x + nx * push, b.y + ny * push];
    }
  }
  for (const b of bodies) {
    for (const p of hall.pillars) {
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d < r + p.r) [b.x, b.y] = [p.x + (dx / d) * (r + p.r), p.y + (dy / d) * (r + p.r)];
    }
    const wall = RULES.hitRadius;
    b.x = Math.min(hall.width - wall, Math.max(wall, b.x));
    b.y = Math.min(hall.height - wall, Math.max(wall, b.y));
  }
}
