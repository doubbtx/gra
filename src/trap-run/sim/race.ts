import { distance, resolveContacts } from '../../sim/geometry.ts';
import { nextRandom } from '../../sim/rng.ts';
import { HARD_TRAPS, RULES } from '../data/rules.ts';
import { arenaOf, ditchAt, isOn, kettleAt, middleOf, phaseOf } from './track.ts';
import type { Input, Player, RunState, Track, Trap } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, jump: false, shove: false, target: -1, fire: false };

export function createRun(track: Track, playerCount: number, seed: number): RunState {
  if (playerCount < 2 || playerCount > RULES.maxPlayers) throw new Error(`Nieobsługiwana liczba graczy: ${playerCount}`);
  const state: RunState = {
    version: 2,
    tick: 0,
    phase: 'countdown',
    phaseEndsAt: RULES.firstCountdownTicks,
    round: 0,
    rng: seed | 0,
    players: [],
    traps: track.traps.map((site, id) => ({ id, ...site, firedAt: -1, by: -1, caught: [] })),
    events: [],
  };
  for (let id = 0; id < playerCount; id++) {
    state.players.push({
      id, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, faceX: 1, faceY: 0, lives: RULES.lives, outAt: -1,
      landedAt: -1000, stunnedUntil: 0, stuckUntil: 0, iceTicks: 0, ditchUntil: 0, climbX: 0, mercyUntil: 0, shoveReadyAt: 0, triggerReadyAt: 0,
      finishedAt: -1, points: 0, places: [], victims: 0, caught: 0,
    });
  }
  lineUp(state, track);
  return state;
}

/** Ustawia wszystkich na starcie, w losowej kolejności obok siebie. */
function lineUp(state: RunState, track: Track): void {
  const lanes = state.players.map((p) => p.id);
  for (let i = lanes.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [lanes[i], lanes[j]] = [lanes[j]!, lanes[i]!];
  }
  for (const p of state.players) {
    p.x = track.startX;
    p.y = ((lanes[p.id]! + 0.5) * track.rows * track.cell) / state.players.length;
    p.z = p.vx = p.vy = p.vz = 0;
    p.faceX = 1;
    p.faceY = 0;
    p.lives = RULES.lives;
    p.stunnedUntil = p.stuckUntil = p.iceTicks = p.ditchUntil = p.mercyUntil = p.shoveReadyAt = 0;
    p.outAt = p.finishedAt = -1;
  }
  for (const trap of state.traps) {
    trap.firedAt = trap.by = -1;
    trap.caught = [];
  }
}

/** Czy gracz jeszcze biegnie, a nie dobiegł i nie odpadł. */
export function isRunning(p: Player): boolean {
  return p.finishedAt < 0 && p.outAt < 0;
}

/** Ile ticków ładuje się detonator tego gracza. */
export function reloadTicks(state: RunState, p: Player): number {
  const ticks = RULES.triggerTicks + RULES.triggerTicksPerPlayer * state.players.length;
  return isRunning(p) ? ticks : Math.round(ticks * RULES.idleTriggerShare);
}

/** Czy gracz może teraz odpalić tę pułapkę. Kto nie biegnie, sięga wszędzie. */
export function canFire(state: RunState, p: Player, trap: Trap, track: Track): boolean {
  if (state.phase !== 'race' || state.tick < p.triggerReadyAt || phaseOf(trap, state.tick) !== 'idle') return false;
  return !isRunning(p) || Math.abs(middleOf(track, trap).x - p.x) <= RULES.triggerReach;
}

/** Przesuwa grę o jeden tick. Zmienia przekazany stan. `inputs[i]` to rozkaz gracza numer i. */
export function step(state: RunState, inputs: readonly Input[], track: Track): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'race') race(state, inputs, track);
  nextPhase(state, track);
}

function nextPhase(state: RunState, track: Track): void {
  const timeUp = state.tick >= state.phaseEndsAt;
  if (state.phase === 'countdown' && timeUp) {
    state.phase = 'race';
    state.phaseEndsAt = state.tick + RULES.raceTicks;
    for (const p of state.players) p.triggerReadyAt = state.tick + RULES.triggerDelay;
    state.events.push({ type: 'go', round: state.round });
  } else if (state.phase === 'race' && (timeUp || !state.players.some(isRunning))) {
    scoreRace(state);
    state.events.push({ type: 'raceOver', round: state.round });
    if (state.round === RULES.rounds - 1) {
      state.phase = 'over';
      state.events.push({ type: 'over' });
      return;
    }
    state.phase = 'break';
    state.phaseEndsAt = state.tick + RULES.breakTicks;
  } else if (state.phase === 'break' && timeUp) {
    state.round++;
    state.phase = 'countdown';
    state.phaseEndsAt = state.tick + RULES.countdownTicks;
    lineUp(state, track);
  }
}

// Bieg

function race(state: RunState, inputs: readonly Input[], track: Track): void {
  triggers(state, inputs, track);
  const running = state.players.filter(isRunning);
  for (const p of state.players) if (p.outAt >= 0) tumble(state, p);
  for (const p of running) move(state, p, inputs[p.id] ?? IDLE_INPUT, track);
  separate(state, running, track);
  shoves(state, running, inputs);
  for (const trap of state.traps) spring(state, trap, running, track);
  for (const p of running) fallIntoDitch(state, p, track);

  const before = state.players.filter((p) => p.finishedAt >= 0).length;
  const now = running.filter((p) => isRunning(p) && p.x >= track.finishX && state.tick >= p.ditchUntil);
  for (const p of now) {
    p.finishedAt = state.tick;
    state.events.push({ type: 'finish', player: p.id, place: before + 1 });
  }
  if (now.length && !before) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.closingTicks);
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

/** Odpalanie pułapek. Pierwszeństwo przechodzi co tick na następnego gracza. */
function triggers(state: RunState, inputs: readonly Input[], track: Track): void {
  const n = state.players.length;
  for (let i = 0; i < n; i++) {
    const p = state.players[(i + state.tick) % n]!;
    const input = inputs[p.id];
    if (!input?.fire) continue;
    const trap = state.traps[input.target];
    if (!trap || !canFire(state, p, trap, track)) {
      state.events.push({ type: 'refused', player: p.id });
      continue;
    }
    trap.firedAt = state.tick;
    trap.by = p.id;
    trap.caught = [];
    p.triggerReadyAt = state.tick + reloadTicks(state, p);
    state.events.push({ type: 'fired', trap: trap.id, player: p.id });
  }
}

function iceUnder(state: RunState, p: Player, track: Track): Trap | undefined {
  if (p.z > 0) return undefined;
  return state.traps.find((t) => t.kind === 'ice' && phaseOf(t, state.tick) === 'active' && isOn(track, t, p.x, p.y));
}

/** Czy pod tym punktem nie ma ziemi: rów albo otwarta zapadnia. Oddaje brzeg od strony startu albo -1. */
function holeAt(state: RunState, track: Track, x: number, y: number): number {
  const ditch = ditchAt(track, x);
  if (ditch >= 0) return track.ditches[ditch]! * track.cell;
  const trap = state.traps.find((t) => t.kind === 'trapdoor' && phaseOf(t, state.tick) === 'active' && isOn(track, t, x, y));
  return trap ? trap.col * track.cell : -1;
}

/** Kto odpadł, ten jeszcze dolatuje tam, gdzie go rzuciło. */
function tumble(state: RunState, p: Player): void {
  if (state.tick < p.ditchUntil) {
    p.z = Math.max(-90, p.z - 5);
    return;
  }
  if (p.z <= 0 && p.vz <= 0) {
    p.vx *= 0.9;
    p.vy *= 0.9;
  }
  fly(p);
  if (p.z <= 0 && p.vz < 0) p.z = p.vz = 0;
  p.x += p.vx;
  p.y += p.vy;
}

function fly(p: Player): void {
  if (p.z <= 0 && p.vz <= 0) return;
  p.z += p.vz;
  p.vz -= RULES.gravity;
}

function move(state: RunState, p: Player, input: Input, track: Track): void {
  const { tick } = state;
  if (tick < p.ditchUntil) {
    p.z = Math.max(-90, p.z - 5);
    return;
  }
  if (p.ditchUntil > 0) {
    // Wyłazi po stronie startu, z miejscem na rozbieg.
    p.x = p.climbX;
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
    fly(p);
    // Nad dziurą nie ma na czym wylądować.
    if (p.z <= 0 && holeAt(state, track, p.x + p.vx, p.y + p.vy) < 0) {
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
  if (p.z > 0 || state.tick < p.ditchUntil || !isRunning(p)) return;
  const edge = holeAt(state, track, p.x, p.y);
  if (edge < 0) return;
  p.ditchUntil = state.tick + RULES.ditchTicks;
  p.climbX = edge - RULES.ditchRunUp;
  p.vx = p.vy = p.vz = 0;
  p.stunnedUntil = p.stuckUntil = 0;
  state.events.push({ type: 'ditch', player: p.id });
  const trap = state.traps.find((t) => t.kind === 'trapdoor' && phaseOf(t, state.tick) === 'active' && isOn(track, t, p.x, p.y));
  if (trap) credit(state, trap, p);
}

// Pułapki

function spring(state: RunState, trap: Trap, running: readonly Player[], track: Track): void {
  if (phaseOf(trap, state.tick) !== 'active') return;
  const { tick } = state;
  const first = tick === trap.firedAt + RULES.warnTicks;
  if (first) state.events.push({ type: 'sprung', trap: trap.id, kind: trap.kind });
  const open = running.filter((p) => isRunning(p) && tick >= p.mercyUntil && tick >= p.ditchUntil);
  if (trap.kind === 'mine') {
    // Wszystkie miny z pola wybuchają naraz, w jednym ticku.
    if (!first) return;
    const at = middleOf(track, trap);
    for (const p of open) {
      if (p.z >= RULES.mineHeight || !isOn(track, trap, p.x, p.y)) continue;
      // Wybuch odrzuca od środka pola i zawsze trochę w stronę startu.
      const dx = p.x - at.x - 60;
      const dy = (p.y - at.y) * 0.4;
      const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      launch(state, p, (dx / d) * RULES.mineKnockback, (dy / d) * RULES.mineKnockback, RULES.mineLift, RULES.mineStunTicks);
      credit(state, trap, p);
    }
  } else if (trap.kind === 'wire') {
    const x = (trap.col + 0.5) * track.cell;
    for (const p of open) {
      if (p.z >= RULES.wireHeight || Math.abs(p.x - x) > RULES.wireDepth / 2 + 8 || !isOn(track, trap, p.x, p.y, 8)) continue;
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

/** Trafienie: punkty dla tego, kto odpalił, a dla ofiary brak czapki albo koniec biegu. */
function credit(state: RunState, trap: Trap, victim: Player): void {
  if (trap.caught.includes(victim.id)) return;
  trap.caught.push(victim.id);
  victim.caught++;
  const points = trap.by === victim.id ? 0 : RULES.trapPoints[trap.kind];
  if (points) {
    const owner = state.players[trap.by]!;
    owner.points += points;
    owner.victims++;
  }
  if (HARD_TRAPS.includes(trap.kind)) victim.lives--;
  state.events.push({ type: 'caught', trap: trap.id, kind: trap.kind, owner: trap.by, victim: victim.id, points, lives: victim.lives });
  if (victim.lives > 0) return;
  victim.outAt = state.tick;
  victim.triggerReadyAt = Math.min(victim.triggerReadyAt, state.tick + reloadTicks(state, victim));
  state.events.push({ type: 'out', player: victim.id });
}

// Wyniki

/** Miejsca od 1 według porównania. Równi dostają to samo miejsce. */
function rank<T>(list: readonly T[], compare: (a: T, b: T) => number): number[] {
  return list.map((a) => 1 + list.filter((b) => compare(b, a) < 0).length);
}

/** Najpierw ci, którzy dobiegli, potem reszta według tego, jak daleko doszła. */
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
