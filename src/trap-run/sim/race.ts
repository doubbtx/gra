import { clamp, distance, resolveContacts } from '../../sim/geometry.ts';
import { nextRandom } from '../../sim/rng.ts';
import { RULES, TRAP_KINDS } from '../data/rules.ts';
import { arenaOf, blockOf, canBuild, ditchAt, footprint, kettleAt } from './track.ts';
import type { Input, Player, RunState, Track, Trap, TrapKind } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, jump: false, shove: false, col: -1, row: -1, place: false };

/** Gdy wszyscy już postawili pułapki, przerwa trwa jeszcze tyle, żeby dało się obejrzeć wyniki biegu. */
const SHORT_BREAK_TICKS = 90;

function shuffle<T>(state: RunState, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    const swap = list[i]!;
    list[i] = list[j]!;
    list[j] = swap;
  }
  return list;
}

export function createRun(track: Track, playerCount: number, seed: number): RunState {
  if (playerCount < 2 || playerCount > RULES.maxPlayers) throw new Error(`Nieobsługiwana liczba graczy: ${playerCount}`);
  const state: RunState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseEndsAt: RULES.firstCountdownTicks,
    round: 0,
    rng: seed | 0,
    nextTrapId: 0,
    players: [],
    traps: [],
    events: [],
  };
  for (let id = 0; id < playerCount; id++) {
    state.players.push({
      id, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, faceX: 1, faceY: 0,
      landedAt: -1000, stunnedUntil: 0, stuckUntil: 0, iceTicks: 0, ditchUntil: 0, mercyUntil: 0, shoveReadyAt: 0,
      finishedAt: -1, hand: null, aimCol: 0, aimRow: 0, points: 0, places: [], victims: 0, caught: 0,
    });
  }
  lineUp(state, track);
  return state;
}

/** Ustawia wszystkich na starcie, w losowej kolejności obok siebie, i rozdaje pułapki na najbliższą przerwę. */
function lineUp(state: RunState, track: Track): void {
  const lanes = shuffle(state, state.players.map((p) => p.id));
  const kinds = shuffle(state, state.players.map((_, i) => TRAP_KINDS[i % TRAP_KINDS.length]!));
  const last = state.round === RULES.rounds - 1;
  for (const p of state.players) {
    p.x = track.startX;
    p.y = ((lanes[p.id]! + 0.5) * track.rows * track.cell) / state.players.length;
    p.z = p.vx = p.vy = p.vz = 0;
    p.faceX = 1;
    p.faceY = 0;
    p.stunnedUntil = p.stuckUntil = p.iceTicks = p.ditchUntil = p.mercyUntil = p.shoveReadyAt = 0;
    p.finishedAt = -1;
    p.hand = last ? null : kinds[p.id]!;
    p.aimCol = track.firstTrapCol + Math.floor(nextRandom(state) * (track.lastTrapCol - track.firstTrapCol + 1));
    p.aimRow = Math.floor(nextRandom(state) * track.rows);
  }
  for (const trap of state.traps) {
    trap.spent = false;
    trap.caught = [];
  }
}

/** Czy pułapka już działa. Świeżo postawiona czeka na następny bieg. */
export function isArmed(state: RunState, trap: Trap): boolean {
  return trap.round <= state.round && !trap.spent;
}

export function mayBuild(state: RunState, player: Player): boolean {
  return player.hand !== null && (state.phase === 'build' || (state.phase === 'race' && player.finishedAt >= 0));
}

/** Przesuwa grę o jeden tick. Zmienia przekazany stan. `inputs[i]` to rozkaz gracza numer i. */
export function step(state: RunState, inputs: readonly Input[], track: Track): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'race') race(state, inputs, track);
  if (state.phase === 'race' || state.phase === 'build') build(state, inputs, track);
  nextPhase(state, track);
}

function nextPhase(state: RunState, track: Track): void {
  const timeUp = state.tick >= state.phaseEndsAt;
  if (state.phase === 'countdown' && timeUp) {
    state.phase = 'race';
    state.phaseEndsAt = state.tick + RULES.raceTicks;
    state.events.push({ type: 'go', round: state.round });
  } else if (state.phase === 'race' && (timeUp || state.players.every((p) => p.finishedAt >= 0))) {
    scoreRace(state);
    state.events.push({ type: 'raceOver', round: state.round });
    if (state.round === RULES.rounds - 1) {
      state.phase = 'over';
      state.events.push({ type: 'over' });
      return;
    }
    state.phase = 'build';
    state.phaseEndsAt = state.tick + RULES.buildTicks;
  } else if (state.phase === 'build') {
    if (timeUp) for (const p of state.players) buildAnywhere(state, p, track);
    const shown = state.tick >= state.phaseEndsAt - RULES.buildTicks + SHORT_BREAK_TICKS;
    if (!shown || state.players.some((p) => p.hand)) return;
    state.round++;
    state.phase = 'countdown';
    state.phaseEndsAt = state.tick + RULES.countdownTicks;
    lineUp(state, track);
  }
}

// Bieg

function race(state: RunState, inputs: readonly Input[], track: Track): void {
  const running = state.players.filter((p) => p.finishedAt < 0);
  for (const p of running) move(state, p, inputs[p.id] ?? IDLE_INPUT, track);
  separate(state, running, track);
  shoves(state, running, inputs);
  for (const p of running) fallIntoDitch(state, p, track);
  for (const trap of state.traps) if (isArmed(state, trap)) spring(state, trap, running, track);

  const before = state.players.length - running.length;
  const now = running.filter((p) => p.x >= track.finishX && state.tick >= p.ditchUntil);
  for (const p of now) {
    p.finishedAt = state.tick;
    state.events.push({ type: 'finish', player: p.id, place: before + 1 });
  }
  // Na mecie każdy staje na swoim miejscu, żeby nie blokować następnych.
  now.forEach((p, i) => {
    const place = before + i;
    p.x = track.finishX + 70 + (place % 2) * 60;
    p.y = ((place + 0.5) * track.rows * track.cell) / state.players.length;
    p.z = p.vx = p.vy = p.vz = 0;
    p.faceX = -1;
    p.faceY = 0;
  });
}

function iceUnder(state: RunState, p: Player, track: Track): Trap | undefined {
  if (p.z > 0) return undefined;
  return state.traps.find((t) => t.kind === 'ice' && isArmed(state, t) && isInside(track, t, p.x, p.y));
}

function isInside(track: Track, trap: Trap, x: number, y: number): boolean {
  const { col, row, cols, rows } = blockOf(trap);
  return x > col * track.cell && y > row * track.cell && x < (col + cols) * track.cell && y < (row + rows) * track.cell;
}

function move(state: RunState, p: Player, input: Input, track: Track): void {
  const { tick } = state;
  if (tick < p.ditchUntil) {
    p.z = Math.max(-90, p.z - 5);
    return;
  }
  if (p.ditchUntil > 0) {
    // Wyłazi po stronie startu, z miejscem na rozbieg.
    const ditch = ditchAt(track, p.x);
    if (ditch >= 0) p.x = track.ditches[ditch]! * track.cell - RULES.ditchRunUp;
    p.z = p.vx = p.vy = p.vz = p.ditchUntil = 0;
    p.mercyUntil = tick + RULES.mercyTicks;
  }

  const length = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
  const wantX = length > 1 ? input.moveX / length : input.moveX;
  const wantY = length > 1 ? input.moveY / length : input.moveY;
  const stunned = tick < p.stunnedUntil;
  const grounded = p.z <= 0;
  const ice = iceUnder(state, p, track);
  p.iceTicks = ice ? p.iceTicks + 1 : 0;
  if (ice && p.iceTicks >= RULES.iceSlipTicks && tick >= p.mercyUntil && !stunned) {
    // Pada i dalej jedzie na brzuchu.
    p.stunnedUntil = tick + RULES.iceStunTicks;
    p.mercyUntil = p.stunnedUntil + RULES.mercyTicks;
    credit(state, ice, p);
  }

  if (stunned) {
    if (grounded) {
      const drag = ice ? 0.99 : 0.9;
      p.vx *= drag;
      p.vy *= drag;
    }
  } else {
    if (length > 0.1) {
      p.faceX = input.moveX / length;
      p.faceY = input.moveY / length;
    }
    let speed = RULES.runSpeed;
    if (tick < p.stuckUntil) speed *= RULES.wireSpeed;
    else if (tick - p.landedAt < RULES.landingTicks) speed *= RULES.landingSpeed;
    const response = !grounded ? RULES.airResponse : ice ? RULES.iceResponse : RULES.runResponse;
    p.vx += (wantX * speed - p.vx) * response;
    p.vy += (wantY * speed - p.vy) * response;
    if (input.jump && grounded && tick >= p.stuckUntil && tick - p.landedAt >= RULES.landingTicks) {
      p.vz = RULES.jumpSpeed;
      state.events.push({ type: 'jump', player: p.id });
    }
  }

  if (!grounded || p.vz > 0) {
    p.z += p.vz;
    p.vz -= RULES.gravity;
    // Nad rowem nie ma na czym wylądować.
    if (p.z <= 0 && ditchAt(track, p.x + p.vx) < 0) {
      p.z = p.vz = 0;
      p.landedAt = tick;
    }
  }
  p.x += p.vx;
  p.y += p.vy;
  resolveContacts(arenaOf(track), p, RULES.playerRadius);
}

function separate(state: RunState, running: readonly Player[], track: Track): void {
  for (let i = 0; i < running.length; i++) for (let j = i + 1; j < running.length; j++) {
    const a = running[i]!;
    const b = running[j]!;
    if (state.tick < a.ditchUntil || state.tick < b.ditchUntil || Math.abs(a.z - b.z) > RULES.bodyHeight * 0.6) continue;
    const d = distance(a, b);
    const overlap = RULES.playerRadius * 2 - d;
    if (overlap <= 0) continue;
    const nx = d > 0 ? (b.x - a.x) / d : 0;
    const ny = d > 0 ? (b.y - a.y) / d : 1;
    a.x -= (nx * overlap) / 2;
    a.y -= (ny * overlap) / 2;
    b.x += (nx * overlap) / 2;
    b.y += (ny * overlap) / 2;
    resolveContacts(arenaOf(track), a, RULES.playerRadius);
    resolveContacts(arenaOf(track), b, RULES.playerRadius);
  }
}

function shoves(state: RunState, running: readonly Player[], inputs: readonly Input[]): void {
  // Najpierw zbieramy wszystkie pchnięcia, dopiero potem je liczymy, żeby niższy numer nie miał lepiej.
  const hits: { by: Player; victim: Player }[] = [];
  for (const by of running) {
    if (!inputs[by.id]?.shove || state.tick < by.shoveReadyAt) continue;
    if (state.tick < Math.max(by.stunnedUntil, by.stuckUntil, by.ditchUntil)) continue;
    by.shoveReadyAt = state.tick + RULES.shoveCooldownTicks;
    by.vx += by.faceX * RULES.shoveLunge;
    by.vy += by.faceY * RULES.shoveLunge;
    state.events.push({ type: 'shove', player: by.id });
    for (const victim of running) if (victim !== by && canShove(state, by, victim)) hits.push({ by, victim });
  }
  for (const { by, victim } of hits) {
    victim.vx = by.faceX * RULES.shoveSpeed;
    victim.vy = by.faceY * RULES.shoveSpeed;
    victim.stunnedUntil = Math.max(victim.stunnedUntil, state.tick + RULES.shoveStunTicks);
    state.events.push({ type: 'shoved', player: by.id, victim: victim.id });
  }
}

/** Pchnięcie sięga tylko przed siebie. */
export function canShove(state: RunState, by: Player, victim: Player): boolean {
  if (state.tick < victim.ditchUntil || Math.abs(by.z - victim.z) > RULES.bodyHeight * 0.6) return false;
  const d = distance(by, victim);
  if (d > RULES.playerRadius * 2 + RULES.shoveReach) return false;
  return (victim.x - by.x) * by.faceX + (victim.y - by.y) * by.faceY > d * 0.4;
}

function fallIntoDitch(state: RunState, p: Player, track: Track): void {
  if (p.z > 0 || state.tick < p.ditchUntil || ditchAt(track, p.x) < 0) return;
  p.ditchUntil = state.tick + RULES.ditchTicks;
  p.vx = p.vy = p.vz = 0;
  p.stunnedUntil = p.stuckUntil = 0;
  state.events.push({ type: 'ditch', player: p.id });
}

// Pułapki

function spring(state: RunState, trap: Trap, running: readonly Player[], track: Track): void {
  const { tick } = state;
  const open = running.filter((p) => tick >= p.mercyUntil && tick >= p.ditchUntil);
  if (trap.kind === 'mine') {
    const at = { x: (trap.col + 0.5) * track.cell, y: (trap.row + 0.5) * track.cell };
    if (!open.some((p) => p.z < 20 && distance(p, at) < RULES.mineTrigger)) return;
    trap.spent = true;
    state.events.push({ type: 'blast', trap: trap.id, ...at });
    for (const p of open) {
      if (distance(p, at) >= RULES.mineBlast) continue;
      // Wybuch odrzuca od miny i zawsze trochę w stronę startu.
      const dx = p.x - at.x - 60;
      const dy = p.y - at.y;
      const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      launch(state, p, (dx / d) * RULES.mineKnockback, (dy / d) * RULES.mineKnockback, RULES.mineLift, RULES.mineStunTicks);
      credit(state, trap, p);
    }
  } else if (trap.kind === 'wire') {
    const x = (trap.col + 0.5) * track.cell;
    const { row, rows } = blockOf(trap);
    for (const p of open) {
      if (p.z >= RULES.wireHeight || Math.abs(p.x - x) > RULES.wireDepth / 2 + 8) continue;
      if (p.y < row * track.cell - 8 || p.y > (row + rows) * track.cell + 8) continue;
      p.stuckUntil = tick + RULES.wireTicks;
      p.mercyUntil = p.stuckUntil + RULES.mercyTicks;
      p.vx *= RULES.wireSpeed;
      p.vy *= RULES.wireSpeed;
      p.vz = Math.min(0, p.vz);
      credit(state, trap, p);
    }
  } else if (trap.kind === 'kettle') {
    const at = kettleAt(track, trap, tick);
    for (const p of open) {
      if (distance(p, at) >= RULES.kettleRadius + RULES.playerRadius) continue;
      launch(state, p, -RULES.kettleKnockback * 0.4, at.dir * RULES.kettleKnockback, 5, RULES.kettleStunTicks);
      credit(state, trap, p);
    }
  }
}

function launch(state: RunState, p: Player, vx: number, vy: number, vz: number, stun: number): void {
  p.vx = vx;
  p.vy = vy;
  p.vz = vz;
  p.stuckUntil = 0;
  p.stunnedUntil = state.tick + stun;
  p.mercyUntil = p.stunnedUntil + RULES.mercyTicks;
}

function credit(state: RunState, trap: Trap, victim: Player): void {
  if (trap.caught.includes(victim.id)) return;
  trap.caught.push(victim.id);
  victim.caught++;
  const points = trap.owner === victim.id ? 0 : RULES.trapPoints[trap.kind];
  if (points) {
    const owner = state.players[trap.owner]!;
    owner.points += points;
    owner.victims++;
  }
  state.events.push({ type: 'caught', trap: trap.id, kind: trap.kind, owner: trap.owner, victim: victim.id, points });
}

// Stawianie

function build(state: RunState, inputs: readonly Input[], track: Track): void {
  // Pierwszeństwo do pola przechodzi co tick na następnego gracza.
  const n = state.players.length;
  for (let i = 0; i < n; i++) {
    const p = state.players[(i + state.tick) % n]!;
    const input = inputs[p.id];
    if (!input || !mayBuild(state, p)) continue;
    if (input.col >= 0 && input.row >= 0) {
      p.aimCol = clamp(Math.floor(input.col), 0, track.cols - 1);
      p.aimRow = clamp(Math.floor(input.row), 0, track.rows - 1);
    }
    if (input.place && !tryBuild(state, p, p.aimCol, p.aimRow, track)) state.events.push({ type: 'refused', player: p.id });
  }
}

function tryBuild(state: RunState, p: Player, col: number, row: number, track: Track): boolean {
  const kind = p.hand as TrapKind;
  const block = footprint(track, kind, col, row);
  if (!canBuild(track, state.traps, block)) return false;
  const trap: Trap = { id: state.nextTrapId++, kind, owner: p.id, col: block.col, row: block.row, round: state.round + 1, spent: false, caught: [] };
  state.traps.push(trap);
  p.hand = null;
  state.events.push({ type: 'built', trap: trap.id, player: p.id });
  return true;
}

/** Kto się nie wyrobił, temu pułapka staje na najbliższym wolnym polu od miejsca, w które celował. */
function buildAnywhere(state: RunState, p: Player, track: Track): void {
  if (!p.hand) return;
  const spots: { col: number; row: number; away: number }[] = [];
  for (let col = track.firstTrapCol; col <= track.lastTrapCol; col++) for (let row = 0; row < track.rows; row++) {
    spots.push({ col, row, away: Math.abs(col - p.aimCol) + Math.abs(row - p.aimRow) });
  }
  spots.sort((a, b) => a.away - b.away || a.col - b.col || a.row - b.row);
  for (const { col, row } of spots) if (tryBuild(state, p, col, row, track)) return;
  p.hand = null;
}

// Wyniki

/** Miejsca od 1 według porównania. Równi dostają to samo miejsce. */
function rank<T>(list: readonly T[], compare: (a: T, b: T) => number): number[] {
  return list.map((a) => 1 + list.filter((b) => compare(b, a) < 0).length);
}

function scoreRace(state: RunState): void {
  const places = rank(state.players, (a, b) => {
    if (a.finishedAt >= 0 && b.finishedAt >= 0) return a.finishedAt - b.finishedAt;
    if (a.finishedAt >= 0 || b.finishedAt >= 0) return a.finishedAt >= 0 ? -1 : 1;
    return b.x - a.x;
  });
  state.players.forEach((p, i) => {
    p.places.push(places[i]!);
    p.points += RULES.racePoints[places[i]! - 1]!;
  });
}

/**
 * Wynik minigry dla mapy: indeks to gracz, wartość to miejsce od 1.
 * Liczą się punkty, a przy równych punktach lepsze miejsce w ostatnim biegu. Gdy i ono jest takie samo, miejsce jest wspólne.
 */
export function results(state: RunState): { places: number[] } {
  return { places: rank(state.players, (a, b) => b.points - a.points || (a.places.at(-1) ?? 0) - (b.places.at(-1) ?? 0)) };
}
