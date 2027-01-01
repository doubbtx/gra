import { distance, resolveContacts } from '../../sim/geometry.ts';
import { nextRandom } from '../../sim/rng.ts';
import { turnOf } from '../../sim/turns.ts';
import { roundsFor, RULES } from '../data/rules.ts';
import { bulletOf, canKneel, isExposed, LYING, seatAt, sightOf, SPENT } from './gun.ts';
import { arenaOf, ballAt, holeAt, isOn, isSnow, phaseOf, PIT, SOLID, springsAt, strikes } from './track.ts';
import type { Input, Player, RunState, Track, Trap } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, jump: false, shove: false, target: -1, fire: false };

export function createRun(track: Track, playerCount: number, seed: number): RunState {
  if (playerCount < 2 || playerCount > RULES.maxPlayers) throw new Error(`Nieobsługiwana liczba graczy: ${playerCount}`);
  const state: RunState = {
    version: 6,
    seed,
    track: seed,
    tick: 0,
    phase: 'countdown',
    phaseEndsAt: RULES.countdownTicks,
    round: 0,
    rng: seed | 0,
    order: [],
    stormAt: -1,
    players: [],
    traps: [],
    bullets: [],
    events: [],
  };
  for (let id = 0; id < playerCount; id++) {
    state.players.push({
      id, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, faceX: 1, faceY: 0, side: 'runner', place: 'track', landedAt: -1000, held: false, beat: 'none', flow: 0, stunnedUntil: 0, downUntil: 0,
      flag: 0, iceTicks: 0, slidOn: -1, mercyUntil: 0, shoveReadyAt: 0, pushedBy: -1, pushedAt: -1000, triggerReadyAt: 0, kneelAt: -1, aimY: 0, aimZ: 0, duck: 0,
      finishedAt: -1, points: 0, places: [], victims: 0, thrown: 0, caught: 0,
    });
  }
  state.order = shuffled(state);
  lineUp(state, track);
  return state;
}

function shuffled(state: RunState): number[] {
  const list = state.players.map((p) => p.id);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** Kto w danym biegu siedzi w wieży. */
export function sitters(state: RunState, round = state.round): number[] {
  return turnOf(state.order, roundsFor(state.players.length), round);
}

/** Sadza sterujących w wieży, a resztę ustawia na starcie w losowej kolejności obok siebie. */
function lineUp(state: RunState, track: Track): void {
  const tower = sitters(state);
  const lanes = shuffled(state).filter((id) => !tower.includes(id));
  for (const p of state.players) {
    const seat = tower.indexOf(p.id);
    p.side = seat < 0 ? 'runner' : 'tower';
    p.place = seat < 0 ? 'track' : 'tower';
    const { x, y } = seat < 0 ? { x: track.startX, y: ((lanes.indexOf(p.id) + 0.5) * track.rows * track.cell) / lanes.length } : seatAt(track, seat, tower.length);
    p.x = x;
    p.y = y;
    p.z = p.vx = p.vy = p.vz = 0;
    p.faceX = seat < 0 ? 1 : -1;
    p.faceY = 0;
    p.stunnedUntil = p.downUntil = p.iceTicks = p.mercyUntil = p.shoveReadyAt = p.flag = p.flow = p.duck = 0;
    p.beat = 'none';
    p.landedAt = p.pushedAt = -1000;
    p.finishedAt = p.pushedBy = p.slidOn = p.kneelAt = -1;
  }
  state.bullets = track.bullets.map(() => LYING);
  state.traps = track.traps.map((site, id) => ({ id, ...site, firedAt: -1, by: -1, caught: [] }));
  state.stormAt = -1;
}

/** Czy gracz jest jeszcze w drodze do mety. */
export function isRunning(p: Player): boolean {
  return p.place === 'track';
}

/** Czy ktoś stoi na nogach i da się go pchnąć albo złapać. */
function isUp(p: Player): boolean {
  return p.place !== 'below' && p.downUntil === 0;
}

/** Czy gracz może teraz odpalić tę pułapkę. */
export function canFire(state: RunState, p: Player, trap: Trap): boolean {
  return state.phase === 'race' && p.side === 'tower' && p.place === 'tower' && p.duck === 0 && state.stormAt < 0 && state.tick >= p.triggerReadyAt && trap.firedAt < 0;
}

/** Przesuwa grę o jeden tick. Zmienia przekazany stan. `inputs[i]` to rozkaz gracza numer i, a `next` daje tor na następny bieg. Bez niego tor zostaje ten sam. */
export function step(state: RunState, inputs: readonly Input[], track: Track, next: (state: RunState) => Track = () => track): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'race') race(state, inputs, track);
  // W przerwie dolatują ci, których właśnie coś rzuciło.
  else if (state.phase === 'break') for (const p of state.players) if (!isUp(p)) tumble(p);
  nextPhase(state, next);
}

/** Bieg kończy się przed czasem, gdy nikt już nie biegnie, a na wieży nie ma się kto bić. */
function isDecided(state: RunState): boolean {
  if (state.stormAt < 0 || state.players.some(isRunning)) return false;
  const up = state.players.filter((p) => p.place === 'tower');
  return up.length < 2 || !up.some((p) => p.side === 'tower');
}

function nextPhase(state: RunState, next: (state: RunState) => Track): void {
  const timeUp = state.tick >= state.phaseEndsAt;
  if (state.phase === 'countdown' && timeUp) {
    state.phase = 'race';
    state.phaseEndsAt = state.tick + RULES.raceTicks;
    for (const p of state.players) p.triggerReadyAt = state.tick + RULES.triggerDelay;
    state.events.push({ type: 'go', round: state.round });
  } else if (state.phase === 'race' && (timeUp || isDecided(state))) {
    scoreRace(state);
    state.events.push({ type: 'raceOver', round: state.round });
    if (state.round === roundsFor(state.players.length) - 1) {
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
    lineUp(state, next(state));
  }
}

// Bieg

function race(state: RunState, inputs: readonly Input[], track: Track): void {
  triggers(state, inputs);
  ducks(state, inputs);
  rifle(state, inputs, track);
  for (const p of state.players) {
    if (!isUp(p)) tumble(p);
    if (p.downUntil > 0 && state.tick >= p.downUntil) comeBack(state, p, track);
    // Sterujący siedzą przy dźwigniach, dopóki nikt nie wpadnie do wieży.
    else if (isUp(p) && p.kneelAt < 0 && (p.place === 'track' || state.stormAt >= 0)) move(state, p, inputs[p.id] ?? IDLE_INPUT, track);
  }
  separate(state, track);
  shoves(state, inputs);
  pickUp(state, track);
  for (const trap of state.traps) spring(state, trap, track);
  for (const p of state.players) {
    if (!isUp(p)) continue;
    if (p.place === 'tower') fallOff(state, p, track);
    else fallIn(state, p, track);
  }
  passFlags(state, track);
}

/** Odpalanie pułapek. Pierwszeństwo przechodzi co tick na następnego gracza. */
function triggers(state: RunState, inputs: readonly Input[]): void {
  const n = state.players.length;
  for (let i = 0; i < n; i++) {
    const p = state.players[(i + state.tick) % n]!;
    const input = inputs[p.id];
    if (!input?.fire || p.side !== 'tower' || state.stormAt >= 0) continue;
    const trap = state.traps[input.target];
    if (!trap || !canFire(state, p, trap)) {
      state.events.push({ type: 'refused', player: p.id });
      continue;
    }
    trap.firedAt = state.tick;
    trap.by = p.id;
    p.triggerReadyAt = state.tick + RULES.triggerTicks;
    state.events.push({ type: 'fired', trap: trap.id, player: p.id });
  }
}

/** Sterujący kucają za pulpitem, dopóki trzymają skok. */
function ducks(state: RunState, inputs: readonly Input[]): void {
  for (const p of state.players) {
    if (p.side !== 'tower') continue;
    const down = state.stormAt < 0 && p.place === 'tower' && inputs[p.id]?.jump;
    p.duck = Math.max(0, Math.min(RULES.duck.most, p.duck + (down ? 1 : -1)));
  }
}

// Naboje i karabin

/** Podnosi nabój ten, kto na niego wejdzie albo przeskoczy tuż nad nim. */
function pickUp(state: RunState, track: Track): void {
  const { reach, height } = RULES.bullet;
  const n = state.players.length;
  track.bullets.forEach((at, b) => {
    for (let i = 0; i < n && state.bullets[b] === LYING; i++) {
      const p = state.players[(i + state.tick) % n]!;
      if (p.place !== 'track' || !isUp(p) || p.z < 0 || p.z > height || distance(p, at) > reach || bulletOf(state, p) >= 0) continue;
      state.bullets[b] = p.id;
      state.events.push({ type: 'picked', player: p.id });
    }
  });
}

/** Kto wpada w pułapkę, ten gubi nabój i nabój wraca na swoje miejsce. Pchniętemu zabiera go ten, kto pchnął. */
function drop(state: RunState, p: Player, thief?: Player): void {
  p.kneelAt = -1;
  const bullet = bulletOf(state, p);
  if (bullet < 0) return;
  const takes = thief !== undefined && bulletOf(state, thief) < 0;
  state.bullets[bullet] = takes ? thief.id : LYING;
  state.events.push({ type: 'lost', player: p.id, thief: takes ? thief.id : -1 });
}

function rifle(state: RunState, inputs: readonly Input[], track: Track): void {
  const n = state.players.length;
  const { gun } = RULES;
  for (let i = 0; i < n; i++) {
    const p = state.players[(i + state.tick) % n]!;
    const input = inputs[p.id] ?? IDLE_INPUT;
    if (p.kneelAt < 0) {
      if (!input.fire || !canKneel(state, p, track)) continue;
      Object.assign(p, { x: track.gun.x - 38, y: Math.min(track.rows * track.cell - 30, Math.max(30, track.gun.y)), vx: 0, vy: 0, faceX: 1, faceY: 0, kneelAt: state.tick, aimY: track.tower.y + track.tower.h / 2, aimZ: 50 });
      state.events.push({ type: 'kneel', player: p.id });
      continue;
    }
    // Gdy zaczyna się szturm, pułapki już nie działają, więc nie ma do kogo strzelać.
    if (state.stormAt >= 0 || (input.jump && !p.held) || distance(p, track.gun) > gun.reach) {
      p.kneelAt = -1;
      continue;
    }
    p.held = input.jump;
    p.vx = p.vy = 0;
    const { tower } = track;
    p.aimY = Math.min(tower.y + tower.h + 100, Math.max(tower.y - 100, p.aimY + Math.max(-1, Math.min(1, input.moveY)) * gun.speed));
    p.aimZ = Math.min(260, Math.max(-140, p.aimZ + Math.max(-1, Math.min(1, input.moveX)) * gun.speed));
    if (input.fire && state.tick - p.kneelAt >= gun.waitTicks) shoot(state, p, track);
  }
}

function shoot(state: RunState, p: Player, track: Track): void {
  const { half, low, high } = RULES.gun;
  const at = sightOf(state, p);
  state.bullets[bulletOf(state, p)] = SPENT;
  p.kneelAt = -1;
  state.events.push({ type: 'shot', player: p.id, y: at.y, z: at.z });
  const victim = state.players.find((v) => isExposed(v) && Math.abs(v.y - at.y) < half && at.z > low && at.z < high);
  if (!victim) return;
  // Leci bokiem, przez bliższą krawędź, i ląduje w zaspie obok wieży.
  const { tower } = track;
  victim.place = 'below';
  victim.y = victim.y < tower.y + tower.h / 2 || (victim.y === tower.y + tower.h / 2 && at.y > victim.y) ? tower.y - 70 : tower.y + tower.h + 70;
  victim.z = victim.vx = victim.vy = victim.vz = victim.duck = 0;
  p.points += RULES.shotPoints;
  p.thrown++;
  state.events.push({ type: 'downed', player: p.id, victim: victim.id, points: RULES.shotPoints });
}

function iceUnder(state: RunState, p: Player, track: Track): Trap | undefined {
  if (p.z > 0 || p.place !== 'track') return undefined;
  return state.traps.find((t) => t.kind === 'ice' && phaseOf(t, state.tick) === 'active' && isOn(track, t, p.x, p.y));
}

/** Kogo rzuciło, ten leci, pada i leży. Kto wpadł w dziurę, zjeżdża na dno. */
function tumble(p: Player): void {
  if (p.place === 'below') {
    // Na dole jest zaspa. Wysokość wieży zna tylko obraz, więc tu liczy się samo spadanie.
    p.vz -= RULES.gravity;
    p.z = Math.max(-1000, p.z + p.vz);
    p.vx *= 0.97;
    p.vy *= 0.97;
    if (p.z > -300) {
      p.x += p.vx;
      p.y += p.vy;
    }
    return;
  }
  if (p.z < 0) {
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

/** Złapany staje pod ostatnią chorągiewką. */
function comeBack(state: RunState, p: Player, track: Track): void {
  p.x = track.flags[p.flag]!;
  p.y = ((p.id + 0.5) * track.rows * track.cell) / state.players.length;
  p.z = p.vx = p.vy = p.vz = p.downUntil = p.stunnedUntil = p.iceTicks = 0;
  p.faceX = 1;
  p.faceY = 0;
  p.slidOn = p.pushedBy = -1;
  p.mercyUntil = state.tick + RULES.mercyTicks;
  state.events.push({ type: 'back', player: p.id });
}

function move(state: RunState, p: Player, input: Input, track: Track): void {
  const { tick } = state;
  const length = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
  const wantX = length > 1 ? input.moveX / length : input.moveX;
  const wantY = length > 1 ? input.moveY / length : input.moveY;
  const stunned = tick < p.stunnedUntil;
  const grounded = p.z <= 0;
  const onTrack = p.place === 'track';
  const snow = onTrack && isSnow(track, p.x, p.y);
  const ice = iceUnder(state, p, track);
  const pressed = input.jump && !p.held;
  p.held = input.jump;
  p.iceTicks = ice ? p.iceTicks + 1 : 0;
  if (p.slidOn >= 0 && !stunned) p.slidOn = -1;
  if (ice && p.iceTicks >= RULES.iceSlipTicks && tick >= p.mercyUntil && !stunned) {
    // Pada i dalej jedzie na brzuchu.
    p.stunnedUntil = tick + RULES.iceStunTicks;
    p.mercyUntil = p.stunnedUntil + 20;
    p.slidOn = ice.id;
    state.events.push({ type: 'slip', player: p.id });
  }

  if (stunned) {
    p.flow = 0;
    p.beat = 'none';
    if (grounded) {
      const drag = ice ? RULES.iceDrag : 0.9;
      p.vx *= drag;
      p.vy *= drag;
    }
  } else {
    if (length > 0.1) {
      p.faceX = input.moveX / length;
      p.faceY = input.moveY / length;
    }
    let speed = RULES.runSpeed;
    if (p.shod) speed *= RULES.shoes.speed;
    if (snow) speed *= RULES.snowSpeed;
    const { rhythm } = RULES;
    const landed = tick - p.landedAt;
    // Rytm trwa tylko od skoku do skoku. Kto pobiegnie, zaczyna od zera.
    if (grounded && landed > rhythm.after) p.flow = 0;
    speed *= 1 + p.flow * rhythm.speed;
    if (grounded && landed > rhythm.after && landed < RULES.landingTicks) speed *= RULES.landingSpeed;
    const response = !grounded ? RULES.airResponse : ice ? RULES.iceResponse : p.shod && length <= 0.1 ? RULES.runResponse * RULES.shoes.stop : RULES.runResponse;
    p.vx += (wantX * speed - p.vx) * response;
    p.vy += (wantY * speed - p.vy) * response;
    if (!grounded && pressed && p.beat === 'none') p.beat = airTime(p) <= rhythm.before ? 'good' : 'early';
    if (grounded && !snow && pressed && landed <= rhythm.after && p.beat === 'none') leap(state, p, Math.min(rhythm.most, p.flow + 1));
    else if (grounded && !snow && input.jump && landed >= RULES.landingTicks) leap(state, p, 0);
  }

  if (!grounded || p.vz > 0) {
    fly(p);
    // Nad dziurą i za brzegiem wieży nie ma na czym wylądować.
    if (p.z <= 0 && (onTrack ? holeAt(track, state.traps, p.x + p.vx, p.y + p.vy, tick) === SOLID : isUpThere(track, p.x + p.vx, p.y + p.vy))) {
      p.z = p.vz = 0;
      p.landedAt = tick;
      if (p.beat === 'good' && !(onTrack && isSnow(track, p.x + p.vx, p.y + p.vy))) leap(state, p, Math.min(RULES.rhythm.most, p.flow + 1));
    }
  }
  p.x += p.vx;
  p.y += p.vy;
  if (!onTrack) return;
  resolveContacts(arenaOf(track), p, RULES.playerRadius);
}

function leap(state: RunState, p: Player, flow: number): void {
  p.vz = RULES.jumpSpeed;
  p.flow = flow;
  p.beat = 'none';
  state.events.push({ type: 'jump', player: p.id, flow });
}

/** Ile ticków zostało do lądowania. */
export function airTime(p: Player): number {
  return p.z > 0 ? (p.vz + Math.sqrt(p.vz * p.vz + 2 * RULES.gravity * p.z)) / RULES.gravity : 0;
}

function isUpThere(track: Track, x: number, y: number): boolean {
  const { tower } = track;
  return x > tower.x && y > tower.y && x < tower.x + tower.w && y < tower.y + tower.h;
}

function separate(state: RunState, track: Track): void {
  const up = state.players.filter(isUp);
  for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
    const a = up[i]!;
    const b = up[j]!;
    if (a.place !== b.place || Math.abs(a.z - b.z) > RULES.bodyHeight * 0.6) continue;
    const d = distance(a, b);
    const overlap = RULES.playerRadius * 2 - d;
    if (overlap <= 0) continue;
    const nx = d > 0 ? (b.x - a.x) / d : 0;
    const ny = d > 0 ? (b.y - a.y) / d : 1;
    a.x -= (nx * overlap) / 2;
    a.y -= (ny * overlap) / 2;
    b.x += (nx * overlap) / 2;
    b.y += (ny * overlap) / 2;
    if (a.place !== 'track') continue;
    resolveContacts(arenaOf(track), a, RULES.playerRadius);
    resolveContacts(arenaOf(track), b, RULES.playerRadius);
  }
}

function shoves(state: RunState, inputs: readonly Input[]): void {
  // Najpierw zbieramy wszystkie pchnięcia, dopiero potem je liczymy, żeby niższy numer nie miał lepiej.
  const hits: { by: Player; victim: Player }[] = [];
  for (const by of state.players) {
    if (!inputs[by.id]?.shove || !isUp(by) || by.kneelAt >= 0 || state.tick < Math.max(by.shoveReadyAt, by.stunnedUntil)) continue;
    if (by.place === 'tower' && state.stormAt < 0) continue;
    by.shoveReadyAt = state.tick + (by.place === 'tower' ? RULES.towerShoveTicks : RULES.shoveCooldownTicks);
    by.vx += by.faceX * RULES.shoveLunge;
    by.vy += by.faceY * RULES.shoveLunge;
    state.events.push({ type: 'shove', player: by.id });
    for (const victim of state.players) if (victim !== by && canShove(state, by, victim)) hits.push({ by, victim });
  }
  for (const { by, victim } of hits) {
    const speed = by.place === 'tower' ? RULES.towerShoveSpeed : RULES.shoveSpeed;
    victim.vx = by.faceX * speed;
    victim.vy = by.faceY * speed;
    victim.stunnedUntil = Math.max(victim.stunnedUntil, state.tick + RULES.shoveStunTicks);
    victim.pushedBy = by.id;
    victim.pushedAt = state.tick;
    state.events.push({ type: 'shoved', player: by.id, victim: victim.id });
    drop(state, victim, by);
  }
}

/** Pchnięcie sięga tylko przed siebie. */
export function canShove(state: RunState, by: Player, victim: Player): boolean {
  if (!isUp(victim) || by.place !== victim.place || Math.abs(by.z - victim.z) > RULES.bodyHeight * 0.6) return false;
  if (victim.place === 'tower' && state.tick < victim.mercyUntil) return false;
  const d = distance(by, victim);
  if (d > RULES.playerRadius * 2 + RULES.shoveReach) return false;
  return (victim.x - by.x) * by.faceX + (victim.y - by.y) * by.faceY > d * 0.4;
}

/** Kto pchnął gracza tak niedawno, że to jego zasługa. */
function pusherOf(state: RunState, p: Player): Player | undefined {
  return state.tick - p.pushedAt < RULES.pushTicks ? state.players[p.pushedBy] : undefined;
}

// Pułapki

function spring(state: RunState, trap: Trap, track: Track): void {
  if (phaseOf(trap, state.tick) !== 'active') return;
  const { tick } = state;
  const since = tick - springsAt(trap);
  if (since === 0 || (trap.kind === 'mine' && since === RULES.mineGapTicks)) state.events.push({ type: 'sprung', trap: trap.id, kind: trap.kind });
  for (const p of state.players) {
    if (p.place !== 'track' || !isUp(p) || tick < p.mercyUntil || !strikes(track, trap, p.x, p.y, p.z, tick)) continue;
    if (trap.kind === 'mine') {
      // Wybuch odrzuca od środka swojej kratki i zawsze trochę w stronę startu.
      const size = track.cell * 2;
      const dx = p.x - (Math.floor((p.x - trap.col * track.cell) / size) + 0.5) * size - trap.col * track.cell - 60;
      const dy = (p.y - (Math.floor(p.y / size) + 0.5) * size) * 0.6;
      const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      launch(p, (dx / d) * RULES.mineKnockback, (dy / d) * RULES.mineKnockback, RULES.mineLift);
    } else if (trap.kind === 'ball') {
      launch(p, -RULES.ballKnockback * 0.25, ballAt(track, trap, tick).dir * RULES.ballKnockback, 7.5);
    } else launch(p, -RULES.logSpeed, 0, 6);
    down(state, p, trap.id);
  }
}

function launch(p: Player, vx: number, vy: number, vz: number): void {
  p.vx = vx;
  p.vy = vy;
  p.vz = vz;
}

function fallIn(state: RunState, p: Player, track: Track): void {
  if (p.z > 0) return;
  const hole = holeAt(track, state.traps, p.x, p.y, state.tick);
  if (hole === SOLID) return;
  p.vx = p.vy = p.vz = 0;
  p.z = -1;
  // Kto wjechał do rowu na brzuchu, tego złapał lód.
  down(state, p, hole === PIT ? p.slidOn : hole);
}

/** Ktoś wypada z biegu do chorągiewki. Punkty dostaje wieża, jeśli to jej pułapka, i ten, kto go pchnął. */
function down(state: RunState, victim: Player, hit: number): void {
  victim.downUntil = victim.stunnedUntil = state.tick + RULES.downTicks;
  drop(state, victim);
  const trap = state.traps[hit];
  if (trap && !trap.caught.includes(victim.id)) {
    trap.caught.push(victim.id);
    victim.caught++;
    const owner = state.players[trap.by]!;
    owner.points += RULES.catchPoints;
    owner.victims++;
    state.events.push({ type: 'caught', trap: trap.id, kind: trap.kind, owner: trap.by, victim: victim.id, points: RULES.catchPoints });
  } else state.events.push({ type: 'ditch', player: victim.id });
  const pusher = pusherOf(state, victim);
  if (!pusher) return;
  pusher.points += RULES.pushPoints;
  state.events.push({ type: 'pushedIn', player: pusher.id, victim: victim.id, points: RULES.pushPoints });
}

// Meta i wieża

function passFlags(state: RunState, track: Track): void {
  const before = state.players.filter((p) => p.finishedAt >= 0).length;
  const now: Player[] = [];
  for (const p of state.players) {
    if (p.place !== 'track' || !isUp(p)) continue;
    while (p.flag + 1 < track.flags.length && p.x >= track.flags[p.flag + 1]!) p.flag++;
    if (p.x >= track.finishX) now.push(p);
  }
  if (!now.length) return;
  now.forEach((p, i) => {
    p.finishedAt = state.tick;
    p.place = 'tower';
    // Do wieży wchodzi się klapą w środku podłogi.
    p.x = track.tower.x + track.tower.w * 0.7;
    p.y = track.tower.y + track.tower.h * (0.5 + ((i % 3) - 1) * 0.1);
    p.z = p.vx = p.vy = p.vz = 0;
    p.faceX = -1;
    p.faceY = 0;
    p.stunnedUntil = 0;
    p.pushedBy = -1;
    p.mercyUntil = state.tick + RULES.mercyTicks;
    state.events.push({ type: 'finish', player: p.id, place: before + 1 });
    p.kneelAt = -1;
    const bullet = bulletOf(state, p);
    if (bullet < 0) return;
    state.bullets[bullet] = SPENT;
    p.points += RULES.bulletPoints;
    state.events.push({ type: 'delivered', player: p.id, points: RULES.bulletPoints });
  });
  if (before) return;
  state.stormAt = state.tick;
  state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.stormTicks);
  const seats = sitters(state);
  for (const p of state.players) {
    if (p.side !== 'tower') continue;
    p.stunnedUntil = state.tick + RULES.startleTicks;
    if (p.place !== 'below') continue;
    // Kto dostał z karabinu, wraca na szturm.
    Object.assign(p, seatAt(track, seats.indexOf(p.id), seats.length), { place: 'tower', z: 0, vx: 0, vy: 0, vz: 0 });
  }
  state.events.push({ type: 'storm', player: now[0]!.id });
}

function fallOff(state: RunState, p: Player, track: Track): void {
  if (p.z > 0 || isUpThere(track, p.x, p.y)) return;
  p.place = 'below';
  p.vz = 0;
  const pusher = pusherOf(state, p);
  const points = pusher ? RULES.throwPoints[p.side] : 0;
  if (pusher) {
    pusher.points += points;
    pusher.thrown++;
  }
  state.events.push({ type: 'thrown', player: pusher?.id ?? -1, victim: p.id, points });
}

// Wyniki

/** Miejsca od 1 według porównania. Równi dostają to samo miejsce. */
function rank<T>(list: readonly T[], compare: (a: T, b: T) => number): number[] {
  return list.map((a) => 1 + list.filter((b) => compare(b, a) < 0).length);
}

/** Najpierw ci, którzy dobiegli, potem reszta według tego, jak daleko doszła. Punkty są tylko za metę. */
function scoreRace(state: RunState): void {
  const runners = state.players.filter((p) => p.side === 'runner');
  const places = rank(runners, (a, b) => {
    if (a.finishedAt >= 0 && b.finishedAt >= 0) return a.finishedAt - b.finishedAt;
    if (a.finishedAt >= 0 || b.finishedAt >= 0) return a.finishedAt >= 0 ? -1 : 1;
    return b.x - a.x;
  });
  runners.forEach((p, i) => {
    p.places.push(places[i]!);
    if (p.finishedAt >= 0) p.points += (RULES.finishPoints[places[i]! - 1] ?? 1);
  });
  for (const p of state.players) {
    if (p.side !== 'tower') continue;
    p.places.push(0);
    if (state.stormAt < 0 && p.place === 'tower') p.points += RULES.holdPoints;
  }
  if (state.stormAt < 0) state.events.push({ type: 'held', points: RULES.holdPoints });
}

/** Wynik minigry dla mapy: indeks to gracz, wartość to miejsce od 1. Przy równych punktach decyduje, ilu kto złapał i zrzucił. */
export function results(state: RunState): { places: number[] } {
  return { places: rank(state.players, (a, b) => b.points - a.points || b.victims + b.thrown - a.victims - a.thrown) };
}

