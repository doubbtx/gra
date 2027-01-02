import { nextRandom } from '../../sim/rng.ts';
import { CROWD, HALLS, PACKED } from '../data/hall.ts';
import { RULES } from '../data/rules.ts';
import { CORK_SPEED, WEAPONS, type Weapon } from '../data/weapons.ts';
import type { Body, Cork, Exit, Hall, Hat, Input, Round, Side, SwapState, Vec } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, hit: false, hat: false, dash: false, pick: -1 };
/** Jak szybko wraca się na swoje miejsce zza okna, zanim się wskoczy. */
const LIFT = 0.3;
/** Najdalej na tyle na tick wciąga z powrotem kogoś, kto stanął w oknie. */
const PULL = 7;
/** Kto po ciosie ślizga się wolniej, ten zatrzyma się na krawędzi dachu. */
const SLIDE = 1.2;
/** Szybciej niż tyle dodatek z dachu nikogo nie rozpędzi. */
const FASTEST = 17;

/** W której sali bije się partia z tym ziarnem i tylu graczami. */
export const hallOf = (seed: number, players: number): number => Math.floor(nextRandom({ rng: seed ^ 0x2f6b9d13 }) * 2) + (players < CROWD ? 0 : players < PACKED ? 2 : 4);

export function createBrawl(hall: Hall, players: number, seed: number): SwapState {
  const state: SwapState = {
    version: 4, hall: Math.max(0, HALLS.indexOf(hall)), tick: 0, phase: 'choose', phaseEndsAt: RULES.chooseTicks, startedAt: 0,
    players: [], bodies: [], hats: [], corks: [], tables: hall.tables.map(() => 0), events: [],
  };
  const order = shuffled({ rng: seed | 0 }, players);
  for (let id = 0; id < players; id++) {
    const at = seat(hall, order[id]!, players);
    const [aimX, aimY] = unit(hall.width / 2 - at.x, hall.height / 2 - at.y);
    state.players.push({ id, pick: -1, body: id, points: 0, swaps: 0, downs: 0 });
    state.bodies.push({
      id, weapon: -1, ...at, vx: 0, vy: 0, aimX, aimY, health: RULES.health,
      strikeAt: -1, cut: 0, readyAt: 0, tossAt: -1, dashUntil: 0, dashReadyAt: 0, dashX: 0, dashY: 0,
      stopUntil: 0, stunnedUntil: 0, flightUntil: 0, lieFor: 0, flungBy: -1, flungFrom: -1, lieUntil: 0, downUntil: 0, safeUntil: 0, outUntil: 0, exit: -1,
    });
    state.hats.push({ mode: 'on', ...at, vx: 0, vy: 0, from: -1, travelled: 0, readyAt: 0 });
    state.corks.push({ ...at, vx: 0, vy: 0, by: -1, travelled: 0 });
  }
  return state;
}

/** Miejsca startowe równo wzdłuż ścian, liczone po obwodzie prostokąta. */
function seat(hall: Hall, index: number, players: number): Vec {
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

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
function unit(x: number, y: number): [x: number, y: number] {
  const d = Math.sqrt(x * x + y * y);
  return d ? [x / d, y / d] : [1, 0];
}
export const distance = (a: Vec, b: Vec): number => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

export const playerIn = (state: SwapState, body: number): number => state.players.find((p) => p.body === body)!.id;
export const isDown = (state: SwapState, body: Body): boolean => body.downUntil > state.tick;
export const isOut = (state: SwapState, body: Body): boolean => body.outUntil > state.tick;
export const flies = (state: SwapState, body: Body): boolean => body.flightUntil > state.tick;
export const lies = (state: SwapState, body: Body): boolean => body.lieUntil > state.tick || isDown(state, body);
/** Czy cokolwiek może go teraz dosięgnąć. Robiącego unik wszystko mija. */
export const isOpen = (state: SwapState, body: Body): boolean => body.dashUntil <= state.tick && !isOut(state, body) && !flies(state, body) && !lies(state, body);
/** Stoi, ale jeszcze przez chwilę nikt mu nic nie zrobi. */
export const isSafe = (state: SwapState, body: Body): boolean => body.safeUntil > state.tick;
/** Leży znokautowany albo jest za oknem. */
export const gone = (state: SwapState, body: Body): boolean => isDown(state, body) || isOut(state, body);
export const weaponOf = (body: Body): Weapon => WEAPONS[Math.max(0, body.weapon)]!;
export const swings = (state: SwapState, body: Body): boolean => body.strikeAt >= state.tick;
/** Czy pokrywa zasłania teraz przód: tylko gdy się nią nie bije. */
export const guards = (state: SwapState, body: Body): boolean =>
  weaponOf(body).guard === true && state.tick >= body.readyAt && !swings(state, body) && body.tossAt < state.tick && state.tick >= body.stunnedUntil;
/** Pokrywa łapie to, co nadchodzi z przodu, czyli w kącie około 65 stopni w obie strony. */
const blocks = (state: SwapState, body: Body, fromX: number, fromY: number): boolean => {
  if (!guards(state, body)) return false;
  const [x, y] = unit(fromX, fromY);
  return x * body.aimX + y * body.aimY > 0.42;
};
export const hatReady = (state: SwapState, player: number): boolean => state.hats[player]!.mode === 'on' && state.tick >= state.hats[player]!.readyAt;
export const hatRange = (state: SwapState, player: number): number => (state.players[player]!.twin ? RULES.twin : RULES.hat).range;
/** Ile osób ma już tę broń. */
export const takers = (state: SwapState, weapon: number): number => state.players.filter((p) => p.pick === weapon).length;

/** Czy nikt więcej nie może już wziąć tej broni. */
export const isTaken = (state: SwapState, weapon: number): boolean => takers(state, weapon) >= RULES.sameWeapon(state.players.length);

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
  const { tick, bodies } = state;
  if (state.phase === 'choose') return choose(state, inputs);
  if (state.phase === 'countdown') {
    if (tick < state.phaseEndsAt) return;
    state.phase = 'play';
    state.startedAt = tick;
    state.phaseEndsAt = tick + RULES.playTicks;
    state.events.push({ type: 'go' });
    return;
  }

  for (const b of bodies) act(state, b, inputs[playerIn(state, b.id)] ?? IDLE_INPUT, hall);
  for (const b of bodies) {
    if (b.strikeAt === tick) strike(state, b);
    if (b.tossAt === tick) toss(state, b);
  }
  for (const b of bodies) move(state, b, hall);
  state.corks.forEach((cork, body) => cork.by >= 0 && moveCork(state, cork, body, hall));
  state.hats.forEach((hat, player) => moveHat(state, hat, player, hall));
  state.tables.forEach((until, table) => {
    if (until !== tick) return;
    state.tables[table] = 0;
    state.events.push({ type: 'table', table, stands: true });
  });
  separate(state, hall);

  const left = state.phaseEndsAt - tick;
  if (left === RULES.warningTicks) state.events.push({ type: 'warning' });
  if (left > 0) return;
  state.phase = 'over';
  state.events.push({ type: 'over' });
}

/** Wybór broni. Można zmieniać zdanie, dopóki nie ruszy odliczanie. Kto nie wybrał, dostaje to, co zostało. */
function choose(state: SwapState, inputs: readonly (Input | undefined)[]): void {
  for (const p of state.players) {
    const want = inputs[p.id]?.pick ?? -1;
    if (want === p.pick || !WEAPONS[want] || isTaken(state, want)) continue;
    p.pick = want;
    state.bodies[p.body]!.weapon = want;
    state.events.push({ type: 'pick', player: p.id });
    if (state.players.every((o) => o.pick >= 0)) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.chosenTicks);
  }
  if (state.tick < state.phaseEndsAt) return;
  for (const p of state.players) {
    if (p.pick >= 0) continue;
    // Kolejność zależy od numeru gracza, żeby spóźnialscy nie dostali wszyscy tego samego.
    for (let i = 0; p.pick < 0; i++) {
      const weapon = (p.id + i) % WEAPONS.length;
      if (!isTaken(state, weapon)) p.pick = weapon;
    }
    state.bodies[p.body]!.weapon = p.pick;
  }
  state.phase = 'countdown';
  state.phaseEndsAt = state.tick + RULES.countdownTicks;
  state.events.push({ type: 'ready' });
}

/** Klawisze gracza, który rusza tym ciałem. */
function act(state: SwapState, body: Body, input: Input, hall: Hall): void {
  const { tick } = state;
  if (body.outUntil === tick) {
    body.safeUntil = tick + RULES.standTicks;
    [body.aimX, body.aimY] = unit(hall.width / 2 - body.x, hall.height / 2 - body.y);
    state.events.push({ type: 'back', body: body.id });
  }
  if (body.downUntil === tick) {
    body.health = RULES.health;
    body.safeUntil = tick + RULES.standTicks;
    state.events.push({ type: 'stand', body: body.id });
  }
  if (isOut(state, body)) {
    // Wraca tą samą dziurą. Nikt go teraz nie widzi, więc przesuwa się na miejsce po cichu.
    const { side } = hall.exits[body.exit]!;
    const inside = RULES.hitRadius + 8;
    if (side === 'top' || side === 'bottom') body.y += ((side === 'top' ? inside : hall.height - inside) - body.y) * LIFT;
    else body.x += ((side === 'left' ? inside : hall.width - inside) - body.x) * LIFT;
    return;
  }
  if (body.stopUntil > tick || flies(state, body) || lies(state, body)) return;

  const weapon = weaponOf(body);
  const push = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
  if (input.dash && tick >= body.dashReadyAt) {
    // Unik przerywa własny zamach i wyrywa z cudzego drugiego cięcia.
    // Bez wciśniętego kierunku idzie do tyłu, bo zwykle ucieka się od tego, na co się patrzy.
    [body.dashX, body.dashY] = push > 0 ? [input.moveX / push, input.moveY / push] : [-body.aimX, -body.aimY];
    body.dashUntil = tick + RULES.dashTicks;
    body.dashReadyAt = tick + RULES.dashCooldown;
    body.stunnedUntil = 0;
    body.strikeAt = body.tossAt = -1;
    state.events.push({ type: 'dash', body: body.id });
  }
  const free = tick >= body.stunnedUntil;
  const swinging = swings(state, body);
  let want: [x: number, y: number] = [0, 0];
  if (free) {
    const locked = (swinging && body.strikeAt - tick <= weapon.lock) || body.tossAt >= tick;
    if (!locked && (input.lookX || input.lookY)) [body.aimX, body.aimY] = unit(input.lookX, input.lookY);
    const speed = RULES.walkSpeed * (swinging ? weapon.walk : 1);
    if (push > 0) want = [(input.moveX / Math.max(1, push)) * speed, (input.moveY / Math.max(1, push)) * speed];
    if (tick >= body.dashUntil && !swinging && body.tossAt < tick) useHands(state, body, input, weapon);
  }
  if (body.dashUntil > tick) [body.vx, body.vy] = [body.dashX * RULES.dashSpeed, body.dashY * RULES.dashSpeed];
  else {
    const grip = free ? RULES.walkResponse : 0.12;
    body.vx += (want[0] - body.vx) * grip;
    body.vy += (want[1] - body.vy) * grip;
  }
}

function useHands(state: SwapState, body: Body, input: Input, weapon: Weapon): void {
  const { tick } = state;
  if (input.hat && hatReady(state, playerIn(state, body.id))) {
    body.tossAt = tick + RULES.hat.windup;
    body.readyAt = Math.max(body.readyAt, body.tossAt + RULES.hat.rest);
    return;
  }
  if (!input.hit || tick < body.readyAt) return;
  body.cut = 0;
  body.strikeAt = tick + weapon.windup;
  body.readyAt = body.strikeAt + weapon.second + weapon.rest;
  state.events.push({ type: 'swing', body: body.id, cut: 0 });
}

/** Czy broń trafi kogoś, kto tam stoi. Tak samo rysuje ją world.ts. */
export function reaches(body: Body, other: Vec, weapon: Weapon = weaponOf(body)): boolean {
  const dx = other.x - body.x;
  const dy = other.y - body.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  const along = dx * body.aimX + dy * body.aimY;
  if (weapon.shape === 'sweep') return d <= weapon.reach + RULES.hitRadius && along / d >= weapon.arc;
  if (weapon.shape === 'slam') {
    const x = dx - body.aimX * weapon.reach;
    const y = dy - body.aimY * weapon.reach;
    return Math.sqrt(x * x + y * y) <= weapon.wide + RULES.hitRadius * 0.5;
  }
  if (weapon.shape === 'shot') return false;
  // Pchnięcie: brzuch musi zaczepić o prostą, a środek stać dalej niż początek ostrza.
  const aside = dx * body.aimY - dy * body.aimX;
  return along >= weapon.near && along <= weapon.reach + RULES.hitRadius * 0.7 && Math.abs(aside) <= weapon.wide + RULES.hitRadius;
}

function strike(state: SwapState, body: Body): void {
  const weapon = weaponOf(body);
  const player = playerIn(state, body.id);
  body.vx += body.aimX * weapon.lunge;
  body.vy += body.aimY * weapon.lunge;
  let landed = false;
  if (weapon.shape === 'shot') {
    Object.assign(state.corks[body.id]!, {
      by: player, travelled: 0, x: body.x + body.aimX * RULES.bodyRadius, y: body.y + body.aimY * RULES.bodyRadius, vx: body.aimX * CORK_SPEED, vy: body.aimY * CORK_SPEED,
    });
  }
  for (const other of state.bodies) {
    if (other === body || !isOpen(state, other) || !reaches(body, other)) continue;
    if (isSafe(state, other)) {
      state.events.push({ type: 'block', body: other.id });
      continue;
    }
    if (weapon.shape !== 'slam' && blocks(state, other, body.x - other.x, body.y - other.y)) {
      parry(state, body, other);
      continue;
    }
    landed = true;
    hurt(state, player, other, body.weapon, ...unit(other.x - body.x + body.aimX * 30, other.y - body.y + body.aimY * 30));
  }
  // Bijący też staje na chwilę. Dzięki temu czuć, że w coś trafił.
  if (landed) body.stopUntil = state.tick + weapon.stop;
  state.events.push({ type: 'strike', body: body.id, landed });
  if (!weapon.second || body.cut || body.stunnedUntil > state.tick) return;
  body.cut = 1;
  body.strikeAt = state.tick + weapon.second;
  state.events.push({ type: 'swing', body: body.id, cut: 1 });
}

/** Cios odbity od pokrywy: bijący leci krok do tyłu i przez chwilę nie panuje nad sobą. */
function parry(state: SwapState, body: Body, shield: Body): void {
  const [x, y] = unit(body.x - shield.x, body.y - shield.y);
  body.stunnedUntil = state.tick + RULES.parry.stun;
  [body.vx, body.vy] = [x * RULES.parry.push, y * RULES.parry.push];
  body.strikeAt = -1;
  body.flungBy = playerIn(state, shield.id);
  state.events.push({ type: 'parry', body: shield.id, from: body.id });
}

function fling(state: SwapState, body: Body, by: number, dirX: number, dirY: number, speed: number, ticks: number, lie: number, stop = 0): void {
  body.vx = dirX * speed;
  body.vy = dirY * speed;
  body.flightUntil = state.tick + stop + ticks;
  body.lieFor = lie;
  body.flungBy = by;
  body.flungFrom = -1;
}

function hurt(state: SwapState, by: number, body: Body, weapon: number, dirX: number, dirY: number): void {
  const { tick } = state;
  const blow = WEAPONS[weapon]!;
  const damage = lose(state, by, body, blow.damage, blow.stop + blow.flight);
  body.strikeAt = body.tossAt = -1;
  body.stopUntil = tick + blow.stop;
  const dead = body.health <= 0;
  // Dodatek jest dla słabszych broni: patelnia i tak odrzuca najdalej.
  const push = Math.max(blow.push, Math.min(FASTEST, blow.push + (HALLS[state.hall]!.shove?.[body.health] ?? 0)));
  if (blow.flight || dead) {
    fling(state, body, by, dirX, dirY, Math.max(push, dead ? 7 : 0), Math.max(blow.flight, dead ? 16 : 0), blow.lie, blow.stop);
    // Kto stał obok bijącego, ten na niego nie wpadnie.
    body.flungFrom = by >= 0 ? state.players[by]!.body : -1;
  } else {
    [body.vx, body.vy] = [dirX * push, dirY * push];
    body.stunnedUntil = tick + blow.stop + blow.stun;
    body.flungBy = by;
  }
  state.events.push({ type: 'hit', player: by, victim: playerIn(state, body.id), body: body.id, damage, weapon, dirX, dirY });
  if (dead) state.events.push({ type: 'knockout', player: by, victim: playerIn(state, body.id), body: body.id });
}

/** Zabiera serca. Bez serc leży się `downTicks`, licząc od końca lotu, a sprawca dostaje punkt. */
function lose(state: SwapState, by: number, body: Body, hearts: number, flight: number): number {
  const damage = Math.min(hearts, body.health);
  body.health -= damage;
  if (body.health > 0) return damage;
  body.downUntil = state.tick + flight + RULES.downTicks;
  fall(state, by, playerIn(state, body.id));
  return damage;
}

/** Punkt za nokaut albo wyrzucenie. Za skok przez okno na własne życzenie nie ma go nikt. */
function fall(state: SwapState, by: number, victim: number): void {
  state.players[victim]!.downs++;
  if (by >= 0 && by !== victim) state.players[by]!.points++;
}

/** Ruch, a dla lecącego także wszystko, w co wpada. */
function move(state: SwapState, body: Body, hall: Hall): void {
  const { tick } = state;
  if (body.stopUntil > tick || isOut(state, body)) return;
  if (body.flightUntil === tick) settle(state, body);
  const flying = flies(state, body);
  if (flying || lies(state, body)) {
    const drag = flying ? RULES.flightDrag : 0.82;
    body.vx *= drag;
    body.vy *= drag;
  }
  body.x += body.vx;
  body.y += body.vy;
  if (flying) crashInto(state, body, hall);
}

/** Koniec lotu: chwila na plecach, a po wstaniu chwila spokoju. */
function settle(state: SwapState, body: Body, stop = 0): void {
  body.flightUntil = state.tick;
  if (isDown(state, body)) return;
  body.lieUntil = state.tick + stop + body.lieFor;
  body.safeUntil = body.lieUntil + RULES.riseTicks;
}

function crashInto(state: SwapState, body: Body, hall: Hall): void {
  const r = RULES.bodyRadius;
  const danger = Math.sqrt(body.vx * body.vx + body.vy * body.vy) > RULES.flightDanger;
  const [dirX, dirY] = unit(body.vx, body.vy);
  for (const other of danger ? state.bodies : []) {
    if (other === body || other.id === body.flungFrom || !isOpen(state, other) || isSafe(state, other) || distance(body, other) > 2 * r) continue;
    // Kręgle: trafiony leci mniej więcej tam, gdzie leciał pocisk, a pocisk zwalnia.
    const [awayX, awayY] = unit(other.x - body.x + dirX * 50, other.y - body.y + dirY * 50);
    const { push, flight, lie, stop } = RULES.bowl;
    other.strikeAt = other.tossAt = -1;
    other.stopUntil = state.tick + stop;
    fling(state, other, body.flungBy, awayX, awayY, push, flight, lie, stop);
    state.events.push({ type: 'bump', body: other.id, how: 'body', dirX: awayX, dirY: awayY });
    body.vx *= 0.65;
    body.vy *= 0.65;
  }
  hall.tables.forEach((table, i) => {
    if (!flies(state, body) || state.tables[i] || distance(body, table) > table.r + r) return;
    state.tables[i] = state.tick + RULES.table.back;
    state.events.push({ type: 'table', table: i, stands: false });
    if (danger && !isDown(state, body)) {
      const { damage, stop, lie } = RULES.table;
      body.lieFor = Math.max(body.lieFor, lie);
      body.stopUntil = state.tick + stop;
      lose(state, body.flungBy, body, damage, stop);
      state.events.push({ type: 'bump', body: body.id, how: 'table', dirX, dirY });
      if (body.health <= 0) state.events.push({ type: 'knockout', player: body.flungBy, victim: playerIn(state, body.id), body: body.id });
    }
    stopFlight(state, body, 0.35);
  });
  for (const p of hall.pillars) {
    const d = distance(body, p) || 1;
    if (d > p.r + r) continue;
    const [nx, ny] = [(body.x - p.x) / d, (body.y - p.y) / d];
    [body.x, body.y] = [p.x + nx * (p.r + r), p.y + ny * (p.r + r)];
    bounce(state, body, nx, ny, danger);
  }
  if (!flies(state, body)) return;
  const exit = openingAt(hall, body);
  if (exit >= 0 && (hall.open || !isDown(state, body))) {
    if (beyond(hall, body, hall.exits[exit]!)) goOut(state, body, body.flungBy, exit);
    return;
  }
  const wall = RULES.hitRadius;
  const nx = body.x < wall ? 1 : body.x > hall.width - wall ? -1 : 0;
  const ny = body.y < wall ? 1 : body.y > hall.height - wall ? -1 : 0;
  if (nx || ny) bounce(state, body, nx, ny, danger);
}

/** Odbicie od czegoś twardego. Normalna wskazuje od przeszkody. */
function bounce(state: SwapState, body: Body, nx: number, ny: number, danger: boolean): void {
  const into = body.vx * nx + body.vy * ny;
  if (into >= 0) return;
  // Kto tylko ociera się o ścianę, ten leci dalej wzdłuż niej.
  const hard = danger && -into > RULES.flightDanger;
  body.vx -= nx * into * 1.35;
  body.vy -= ny * into * 1.35;
  if (!hard) return;
  state.events.push({ type: 'bump', body: body.id, how: 'wall', dirX: -nx, dirY: -ny });
  body.lieFor = Math.max(body.lieFor, 12);
  stopFlight(state, body, 0.5);
}

function stopFlight(state: SwapState, body: Body, keep: number): void {
  body.vx *= keep;
  body.vy *= keep;
  settle(state, body, Math.max(0, body.stopUntil - state.tick));
}

/** Jak daleko od tej ściany stoi. Za nią liczba jest ujemna. */
const depth = (hall: Hall, at: Vec, side: Side): number =>
  side === 'top' ? at.y : side === 'bottom' ? hall.height - at.y : side === 'left' ? at.x : hall.width - at.x;

/** Numer dziury w ścianie, w którą właśnie wchodzi, albo -1. W rogu dachu liczy się ta krawędź, za którą jest dalej. */
export function openingAt(hall: Hall, at: Vec, margin: number = RULES.hitRadius): number {
  let best = -1;
  let deepest = margin;
  hall.exits.forEach((e, i) => {
    const along = e.side === 'top' || e.side === 'bottom' ? at.x : at.y;
    const deep = depth(hall, at, e.side);
    if (deep < deepest && along > e.from && along < e.to) [best, deepest] = [i, deep];
  });
  return best;
}

const beyond = (hall: Hall, at: Vec, exit: Exit): boolean => depth(hall, at, exit.side) < -8;

/** Wyrzucony wraca z pełnym zdrowiem, tak jak po nokaucie. Kto wyskoczył sam, wraca z tym, co miał, bo inaczej okno by leczyło. */
function goOut(state: SwapState, body: Body, by: number, exit: number): void {
  const victim = playerIn(state, body.id);
  // Znokautowany w locie jest już policzony.
  const counted = isDown(state, body);
  Object.assign(body, {
    vx: 0, vy: 0, exit, health: by >= 0 || counted ? RULES.health : body.health, outUntil: state.tick + RULES.outTicks,
    flightUntil: 0, dashUntil: 0, lieUntil: 0, downUntil: 0, stunnedUntil: 0, strikeAt: -1, tossAt: -1,
  });
  if (!counted) fall(state, by, victim);
  state.events.push({ type: 'out', player: by, victim, body: body.id, exit, counted });
}

function toss(state: SwapState, body: Body): void {
  const player = playerIn(state, body.id);
  const { speed, ready } = RULES.hat;
  Object.assign(state.hats[player]!, {
    mode: 'fly', from: body.id, travelled: 0, readyAt: state.tick + (state.players[player]!.twin ? RULES.twin.ready : ready),
    x: body.x + body.aimX * RULES.bodyRadius, y: body.y + body.aimY * RULES.bodyRadius, vx: body.aimX * speed, vy: body.aimY * speed,
  });
  state.events.push({ type: 'toss', player, body: body.id });
}

function moveHat(state: SwapState, hat: Hat, player: number, hall: Hall): void {
  if (hat.mode === 'on') return;
  if (hat.mode === 'floor') {
    if (state.tick >= hat.readyAt) hat.mode = 'on';
    return;
  }
  const { radius, speed } = RULES.hat;
  hat.x += hat.vx;
  hat.y += hat.vy;
  hat.travelled += speed;
  const drop = () => {
    hat.mode = 'floor';
    hat.x = between(hat.x, radius, hall.width - radius);
    hat.y = between(hat.y, radius, hall.height - radius);
    state.events.push({ type: 'miss', player, x: hat.x, y: hat.y });
  };
  for (const b of state.bodies) {
    // Własnego ciała nie trafi, także wtedy, gdy ktoś go w międzyczasie zamienił.
    if (b.id === hat.from || b.id === state.players[player]!.body || !isOpen(state, b) || distance(b, hat) > RULES.hitRadius + radius) continue;
    if (isSafe(state, b)) {
      state.events.push({ type: 'block', body: b.id });
      return drop();
    }
    if (blocks(state, b, -hat.vx, -hat.vy)) {
      state.events.push({ type: 'parry', body: b.id, from: -1 });
      return drop();
    }
    return trade(state, player, b);
  }
  if (hat.travelled >= hatRange(state, player) || hits(hall, hat, radius)) drop();
}

const hits = (hall: Hall, at: Vec, radius: number): boolean =>
  at.x < radius || at.y < radius || at.x > hall.width - radius || at.y > hall.height - radius || hall.pillars.some((p) => distance(p, at) < p.r + radius);

/** Zamiana: gracze przeskakują, a ciała zostają tam, gdzie były, z tą samą bronią i sercami. */
function trade(state: SwapState, player: number, target: Body): void {
  const me = state.players[player]!;
  const other = state.players[playerIn(state, target.id)]!;
  const mine = state.bodies[me.body]!;
  const { tick } = state;
  state.events.push({ type: 'swap', player, victim: other.id, from: [mine.id, target.id], health: [mine.health, target.health] });
  [me.body, other.body] = [target.id, mine.id];
  me.swaps++;
  const hat = state.hats[player]!;
  hat.mode = 'on';
  const lost = state.hats[other.id]!;
  lost.readyAt = Math.max(lost.readyAt, tick + RULES.hat.locked);
  for (const b of [mine, target]) {
    b.strikeAt = b.tossAt = -1;
    // Kto w międzyczasie leży albo wylatuje przez okno, ten leży i wylatuje dalej, tylko że to już ktoś inny.
    if (gone(state, b) || flies(state, b) || lies(state, b)) continue;
    const awake = tick + RULES.swapTicks;
    const winner = b === target;
    Object.assign(b, { vx: 0, vy: 0, dashUntil: 0, stopUntil: awake, stunnedUntil: winner ? 0 : awake + RULES.daze, safeUntil: winner ? awake + RULES.swapSafe : awake });
    b.readyAt = Math.min(b.readyAt, tick + RULES.swapTicks);
  }
}

function moveCork(state: SwapState, cork: Cork, from: number, hall: Hall): void {
  const weapon = state.bodies[from]!.weapon;
  const { wide, reach } = WEAPONS[weapon]!;
  cork.x += cork.vx;
  cork.y += cork.vy;
  cork.travelled += CORK_SPEED;
  for (const b of state.bodies) {
    if (b.id === from || !isOpen(state, b) || distance(b, cork) > RULES.hitRadius + wide) continue;
    if (isSafe(state, b)) state.events.push({ type: 'block', body: b.id });
    else if (blocks(state, b, -cork.vx, -cork.vy)) state.events.push({ type: 'parry', body: b.id, from: -1 });
    else hurt(state, cork.by, b, weapon, cork.vx / CORK_SPEED, cork.vy / CORK_SPEED);
    cork.by = -1;
    return;
  }
  if (cork.travelled >= reach || hits(hall, cork, wide)) cork.by = -1;
}

/** Rozsuwa brzuchy, które na siebie weszły, i trzyma w sali każdego, kto z niej nie wylatuje. */
function separate(state: SwapState, hall: Hall): void {
  const r = RULES.bodyRadius;
  const bodies = state.bodies.filter((b) => !isOut(state, b) && !flies(state, b));
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const [a, b] = [bodies[i]!, bodies[j]!];
      const lying = [lies(state, a), lies(state, b)] as const;
      if (lying[0] && lying[1]) continue;
      const d = distance(a, b);
      if (d >= 2 * r) continue;
      const [nx, ny] = unit(b.x - a.x, b.y - a.y);
      // Leżący się nie rusza, a omija się go łagodnie, żeby nie blokował pół sali.
      const push = lying[0] || lying[1] ? (2 * r - d) * 0.25 : Math.min(RULES.pushSpeed, (2 * r - d) / 2);
      if (!lying[0]) [a.x, a.y] = [a.x - nx * push, a.y - ny * push];
      if (!lying[1]) [b.x, b.y] = [b.x + nx * push, b.y + ny * push];
    }
  }
  for (const b of bodies) {
    for (const p of hall.pillars) pushOut(b, p, Infinity);
    // Stół wraca po chwili i może wyrosnąć pod kimś, więc wypycha powoli.
    hall.tables.forEach((t, i) => !state.tables[i] && pushOut(b, t, RULES.pushSpeed));
    const dashing = b.dashUntil > state.tick;
    // Z dachu zjeżdża też ten, kto po ciosie nie panuje nad sobą.
    const sliding = hall.open === true && b.stunnedUntil > state.tick && b.stopUntil <= state.tick && b.vx * b.vx + b.vy * b.vy > SLIDE * SLIDE;
    const exit = dashing || sliding ? openingAt(hall, b) : -1;
    if (exit >= 0) {
      // Unik w okno to skok przez okno.
      if (beyond(hall, b, hall.exits[exit]!)) goOut(state, b, dashing ? -1 : b.flungBy, exit);
      continue;
    }
    const wall = RULES.hitRadius;
    // Kto zatrzymał się w samym oknie, tego wciąga z powrotem, ale nie jednym skokiem.
    b.x += between(between(b.x, wall, hall.width - wall) - b.x, -PULL, PULL);
    b.y += between(between(b.y, wall, hall.height - wall) - b.y, -PULL, PULL);
  }
}

function pushOut(body: Body, from: Round, limit: number): void {
  const gap = RULES.bodyRadius + from.r - distance(body, from);
  if (gap <= 0) return;
  const [nx, ny] = unit(body.x - from.x, body.y - from.y);
  body.x += nx * Math.min(limit, gap);
  body.y += ny * Math.min(limit, gap);
}
