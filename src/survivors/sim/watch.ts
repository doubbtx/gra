import { nextRandom, randomDirection } from '../../sim/rng.ts';
import { BOAR, BOOTS, FIELD, FOES, GEAR_MOST, GNAT, HANDS, HORN, MOOSE, RULES, SENT, SLIPPERS, SOUP, TICKS_PER_SECOND, TINS } from '../data/rules.ts';
import type { Input, Player, SurvivorsState } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, pick1: false, pick2: false, pick3: false };
/** Numer trzeciej karty, czyli donosu, w zdarzeniach i u botów. */
export const REPORT = -1;

/** Obrót menażek o jeden tick: cosinus i sinus stałego kąta. */
const TURN = { x: 0.99718882, y: 0.0749297 };
/** Rozstaw menażek dla kolejnych stopni: 2, 3, 4 i 5 na okręgu. */
export const SPINS: readonly (readonly (readonly [x: number, y: number])[])[] = [
  [],
  [[1, 0], [-1, 0]],
  [[1, 0], [-0.5, 0.8660254], [-0.5, -0.8660254]],
  [[1, 0], [0, 1], [-1, 0], [0, -1]],
  [[1, 0], [0.309017, 0.9510565], [-0.809017, 0.5877853], [-0.809017, -0.5877853], [0.309017, -0.9510565]],
];

export function createWatch(players: number, seed: number): SurvivorsState {
  const state: SurvivorsState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseEndsAt: RULES.countdownTicks,
    rng: seed | 0,
    luck: (seed ^ 0x3c6ef372) | 0,
    owed: 0,
    nextId: 1,
    spinX: 1,
    spinY: 0,
    players: [],
    foes: { id: [], kind: [], x: [], y: [], health: [], aim: [], spunUntil: [], leaveAt: [] },
    tins: { id: [], x: [], y: [], value: [] },
    slippers: { id: [], owner: [], x: [], y: [], vx: [], vy: [], until: [] },
    events: [],
  };
  // Dwa rzędy, w losowej kolejności, żeby numer gracza nie dawał lepszego miejsca.
  const spots = Array.from({ length: players }, (_, i) => i);
  for (let i = players - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [spots[i], spots[j]] = [spots[j]!, spots[i]!];
  }
  const back = Math.ceil(players / 2);
  for (let id = 0; id < players; id++) {
    const spot = spots[id]!;
    const row = spot < back ? 0 : 1;
    const inRow = row ? players - back : back;
    const x = (FIELD.width * ((row ? spot - back : spot) + 0.5)) / inRow;
    const y = FIELD.height * (row ? 0.7 : 0.3);
    state.players.push({
      id, x, y, vx: 0, vy: 0, faceX: 0, faceY: 1, health: RULES.health, points: 0, collected: 0, level: 0, spent: 0,
      gear: [1, 0, 0, 0, 0, 0], offer: [], rng: (seed * 31 + id * 7919) | 0,
      slipperAt: 0, soupAt: 0, hornAt: 0, safeUntil: 0, beastUntil: 0, kills: 0, falls: 0, reports: 0,
    });
  }
  return state;
}

export const isBeast = (state: Pick<SurvivorsState, 'tick'>, p: Player): boolean => p.beastUntil > state.tick;
/** Ile konserw trzeba uzbierać na dany awans, licząc od początku gry. */
export const neededFor = (level: number): number => (level * (2 * RULES.firstLevel + (level - 1) * RULES.levelStep)) / 2;
export const reachOf = (p: Player): number => RULES.reach + RULES.reachStep * p.gear[HANDS]!;

/** Miejsca według konserw. Przy równych lepszy jest ten, kto rzadziej padł, a pełny remis daje to samo miejsce. */
export function placesOf({ players }: Pick<SurvivorsState, 'players'>): number[] {
  return players.map((p) => 1 + players.filter((o) => o.points > p.points || (o.points === p.points && o.falls < p.falls)).length);
}

/** Na kogo pójdzie donos: na tego, kto jest tuż przed graczem, a od prowadzącego na drugiego. */
export function reportTarget({ players }: Pick<SurvivorsState, 'players'>, player: number): number {
  const mine = players[player]!.points;
  let ahead = -1;
  let behind = -1;
  for (const p of players) {
    if (p.id === player) continue;
    if (p.points >= mine && (ahead < 0 || p.points < players[ahead]!.points)) ahead = p.id;
    if (p.points < mine && (behind < 0 || p.points > players[behind]!.points)) behind = p.id;
  }
  return ahead >= 0 ? ahead : behind;
}

// ---------------------------------------------------------------------------
// Siatka. Dzięki niej nikt nie sprawdza odległości do wszystkich wrogów, tylko do tych obok.
// Powstaje od nowa w każdym ticku, więc nie należy do stanu.

const CELL = 64;
const PAD = 3;
const COLUMNS = Math.ceil(FIELD.width / CELL) + PAD * 2;
const ROWS = Math.ceil(FIELD.height / CELL) + PAD * 2;
const first = new Int32Array(COLUMNS * ROWS);
let following = new Int32Array(256);
const found: number[] = [];

const columnOf = (x: number): number => Math.max(0, Math.min(COLUMNS - 1, Math.floor(x / CELL) + PAD));
const rowOf = (y: number): number => Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL) + PAD));

function buildGrid({ foes }: SurvivorsState): void {
  const count = foes.x.length;
  if (following.length < count) following = new Int32Array(count * 2);
  first.fill(-1);
  for (let i = 0; i < count; i++) {
    const cell = rowOf(foes.y[i]!) * COLUMNS + columnOf(foes.x[i]!);
    following[i] = first[cell]!;
    first[cell] = i;
  }
}

/** Żywi wrogowie, których brzeg jest bliżej niż `reach` od punktu. Zawsze w tej samej kolejności. */
function foesNear({ foes }: SurvivorsState, x: number, y: number, reach: number): readonly number[] {
  found.length = 0;
  // Łoś jest największy i musi się znaleźć, nawet gdy jego środek leży dwa pola dalej.
  const wide = reach + FOES[MOOSE]!.radius;
  const right = columnOf(x + wide);
  const bottom = rowOf(y + wide);
  for (let row = rowOf(y - wide); row <= bottom; row++) for (let column = columnOf(x - wide); column <= right; column++) {
    for (let i = first[row * COLUMNS + column]!; i >= 0; i = following[i]!) {
      if (foes.health[i]! <= 0) continue;
      const dx = foes.x[i]! - x;
      const dy = foes.y[i]! - y;
      const far = reach + FOES[foes.kind[i]!]!.radius;
      if (dx * dx + dy * dy < far * far) found.push(i);
    }
  }
  return found;
}

// ---------------------------------------------------------------------------

/** Przesuwa grę o jeden tick. `inputs[gracz]` to jego rozkaz. */
export function step(state: SurvivorsState, inputs: readonly (Input | undefined)[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'countdown') {
    if (state.tick < state.phaseEndsAt) return;
    state.phase = 'play';
    state.phaseEndsAt = state.tick + RULES.playTicks;
    for (const p of state.players) p.slipperAt = state.tick + 20 + p.id * 5;
    state.events.push({ type: 'go' });
    return;
  }

  const spinX = state.spinX * TURN.x - state.spinY * TURN.y;
  const spinY = state.spinX * TURN.y + state.spinY * TURN.x;
  const long = Math.sqrt(spinX * spinX + spinY * spinY);
  state.spinX = spinX / long;
  state.spinY = spinY / long;

  for (const p of state.players) {
    walk(state, p, inputs[p.id]);
    choose(state, p, inputs[p.id]);
  }
  spread(state);
  sendWave(state);
  buildGrid(state);
  moveFoes(state);
  for (const p of state.players) if (!isBeast(state, p)) fight(state, p);
  moveSlippers(state);
  for (const p of state.players) {
    if (isBeast(state, p)) ram(state, p);
    else touch(state, p);
  }
  removeDead(state);
  moveTins(state);

  if (state.tick < state.phaseEndsAt) return;
  state.phase = 'over';
  state.events.push({ type: 'over' });
}

const inside = (value: number, most: number): number => Math.max(RULES.bodyRadius, Math.min(most - RULES.bodyRadius, value));

function walk(state: SurvivorsState, p: Player, input: Input | undefined): void {
  if (p.beastUntil === state.tick) {
    p.health = RULES.health;
    p.safeUntil = state.tick + RULES.backSafeTicks;
    state.events.push({ type: 'back', player: p.id });
  }
  let x = input && Number.isFinite(input.moveX) ? input.moveX : 0;
  let y = input && Number.isFinite(input.moveY) ? input.moveY : 0;
  const long = Math.sqrt(x * x + y * y);
  if (long > 1) {
    x /= long;
    y /= long;
  }
  const speed = isBeast(state, p) ? RULES.beastSpeed : RULES.walkSpeed * (1 + RULES.bootsStep * p.gear[BOOTS]!);
  p.vx += (x * speed - p.vx) * RULES.walkResponse;
  p.vy += (y * speed - p.vy) * RULES.walkResponse;
  p.x = inside(p.x + p.vx, FIELD.width);
  p.y = inside(p.y + p.vy, FIELD.height);
  if (long < 0.2) return;
  p.faceX = x / Math.min(1, long);
  p.faceY = y / Math.min(1, long);
}

/** Dwóch generałów nie stoi w tym samym miejscu. */
function spread({ players }: SurvivorsState): void {
  const near = RULES.bodyRadius * 2;
  for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
    const a = players[i]!;
    const b = players[j]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= near * near) continue;
    const d = Math.sqrt(d2);
    const push = Math.min(RULES.pushSpeed, (near - d) / 2);
    const nx = d > 0.01 ? dx / d : 1;
    const ny = d > 0.01 ? dy / d : 0;
    a.x = inside(a.x - nx * push, FIELD.width);
    a.y = inside(a.y - ny * push, FIELD.height);
    b.x = inside(b.x + nx * push, FIELD.width);
    b.y = inside(b.y + ny * push, FIELD.height);
  }
}

// --- Awanse ----------------------------------------------------------------

function choose(state: SurvivorsState, p: Player, input: Input | undefined): void {
  if (!p.offer.length && p.spent < p.level) deal(p);
  if (!p.offer.length || !input) return;
  const card = input.pick1 ? 0 : input.pick2 ? 1 : input.pick3 ? 2 : -1;
  if (card < 0) return;
  if (card === 2) report(state, p);
  else {
    const gear = p.offer[card]!;
    p.gear[gear]!++;
    state.events.push({ type: 'pick', player: p.id, gear });
  }
  p.spent++;
  p.offer = [];
}

/** Dwie różne karty spośród tych, które da się jeszcze ulepszyć. */
function deal(p: Player): void {
  const open = GEAR_MOST.map((_, gear) => gear).filter((gear) => p.gear[gear]! < GEAR_MOST[gear]!);
  const pick = () => open.splice(Math.floor(nextRandom(p) * open.length), 1)[0]!;
  if (!open.length) return;
  const first = pick();
  // Gdy zostało już tylko jedno ulepszenie, jest na obu kartach.
  p.offer = [first, open.length ? pick() : first];
}

function report(state: SurvivorsState, p: Player): void {
  const victim = reportTarget(state, p.id);
  const { x, y } = state.players[victim]!;
  p.points += RULES.reportReward;
  p.reports++;
  // Wybiegają z najbliższego brzegu lasu, w rzędzie.
  const edges = [x, FIELD.width - x, y, FIELD.height - y];
  const edge = edges.indexOf(Math.min(...edges));
  for (let i = 0; i < RULES.reportBoars; i++) {
    const along = (i - (RULES.reportBoars - 1) / 2) * 62;
    const at = edge === 0 ? [-50, y + along] : edge === 1 ? [FIELD.width + 50, y + along] : edge === 2 ? [x + along, -50] : [x + along, FIELD.height + 50];
    addFoe(state, SENT, at[0]!, at[1]!, FOES[SENT]!.health, victim, state.tick + RULES.reportTicks);
  }
  state.events.push({ type: 'report', player: p.id, victim });
}

// --- Wrogowie --------------------------------------------------------------

function addFoe(state: SurvivorsState, kind: number, x: number, y: number, health: number, aim: number, leaveAt: number): void {
  const { foes } = state;
  foes.id.push(state.nextId++);
  foes.kind.push(kind);
  foes.x.push(x);
  foes.y.push(y);
  foes.health.push(health);
  foes.aim.push(aim);
  foes.spunUntil.push(0);
  foes.leaveAt.push(leaveAt);
}

function sendWave(state: SurvivorsState): void {
  const players = state.players.length;
  const since = state.tick - (state.phaseEndsAt - RULES.playTicks);
  const gone = since / RULES.playTicks;
  for (const at of RULES.mooseAt) if (since === at) {
    const left = nextRandom(state) < 0.5;
    addFoe(state, MOOSE, left ? -60 : FIELD.width + 60, FIELD.height / 2, FOES[MOOSE]!.health * players, 0, 0);
    state.events.push({ type: 'moose' });
  }
  if (since % RULES.waveEvery) return;
  state.owed += (players * (RULES.rateFirst + (RULES.rateLast - RULES.rateFirst) * gone) * RULES.waveEvery) / TICKS_PER_SECOND;
  const most = RULES.foesPerPlayer * players;
  while (state.owed >= 1) {
    state.owed--;
    // Losy zużywają się także wtedy, gdy na polanie nie ma już miejsca. Inaczej następne fale zależałyby od tego, kto kogo zabił.
    const side = nextRandom(state) * (FIELD.width + FIELD.height) * 2;
    const boar = nextRandom(state) < RULES.boarShare * gone && since >= RULES.boarsFrom;
    if (state.foes.x.length >= most) continue;
    const out = 40;
    const { width, height } = FIELD;
    const [x, y] = side < width ? [side, -out] : side < width * 2 ? [side - width, height + out] : side < width * 2 + height ? [-out, side - width * 2] : [width + out, side - width * 2 - height];
    addFoe(state, boar ? BOAR : GNAT, x!, y!, Math.floor(boar ? FOES[BOAR]!.health + RULES.boarGrowth * gone : FOES[GNAT]!.health + RULES.gnatGrowth * gone), 0, 0);
  }
}

/** Wróg wybiera najbliższego generała na nowo co tyle ticków. */
const AIM_EVERY = 10;

function moveFoes(state: SurvivorsState): void {
  const { foes, players, tick } = state;
  for (let i = 0; i < foes.x.length; i++) {
    const kind = foes.kind[i]!;
    const { radius, speed } = FOES[kind]!;
    const id = foes.id[i]!;
    const leaves = kind === SENT && (tick >= foes.leaveAt[i]! || isBeast(state, players[foes.aim[i]!]!));
    if (kind !== SENT && ((id + tick) % AIM_EVERY === 0 || isBeast(state, players[foes.aim[i]!]!))) foes.aim[i] = nearestPlayer(state, foes.x[i]!, foes.y[i]!, foes.aim[i]!);
    const target = players[foes.aim[i]!]!;
    let dx = target.x - foes.x[i]!;
    let dy = target.y - foes.y[i]!;
    // Bez generałów na polanie i po donosie wrogowie wracają do lasu.
    if (leaves || isBeast(state, target)) {
      dx = foes.x[i]! < FIELD.width / 2 ? -1 : 1;
      dy = 0;
    }
    if (leaves && (foes.x[i]! < -50 || foes.x[i]! > FIELD.width + 50)) {
      foes.health[i] = 0;
      continue;
    }
    const d = Math.sqrt(dx * dx + dy * dy);
    let mx = d >= 1 ? (dx / d) * speed : 0;
    let my = d >= 1 ? (dy / d) * speed : 0;
    // Rozpychają się co drugi tick. Tyle wystarcza, żeby nie szli jeden w drugim.
    if ((id + tick) % 2 === 0) {
      const column = columnOf(foes.x[i]!);
      const row = rowOf(foes.y[i]!);
      for (let r = Math.max(0, row - 1); r <= Math.min(ROWS - 1, row + 1); r++) for (let c = Math.max(0, column - 1); c <= Math.min(COLUMNS - 1, column + 1); c++) {
        for (let j = first[r * COLUMNS + c]!; j >= 0; j = following[j]!) {
          if (j === i) continue;
          const ox = foes.x[i]! - foes.x[j]!;
          const oy = foes.y[i]! - foes.y[j]!;
          const near = radius + FOES[foes.kind[j]!]!.radius;
          const o2 = ox * ox + oy * oy;
          if (o2 >= near * near || o2 < 0.01) continue;
          const o = Math.sqrt(o2);
          // Duży odsuwa małego, a nie odwrotnie.
          const give = Math.min(2, (near - o) * 0.4) * (FOES[foes.kind[j]!]!.radius / near) * 2;
          mx += (ox / o) * give;
          my += (oy / o) * give;
        }
      }
    }
    foes.x[i]! += mx;
    foes.y[i]! += my;
  }
}

function nearestPlayer(state: SurvivorsState, x: number, y: number, otherwise: number): number {
  let best = otherwise;
  let least = Infinity;
  for (const p of state.players) {
    if (isBeast(state, p)) continue;
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d >= least) continue;
    least = d;
    best = p.id;
  }
  return best;
}

/** Zabiera zdrowie i odpycha w podaną stronę. */
function strike(state: SurvivorsState, foe: number, player: number, damage: number, pushX: number, pushY: number): void {
  const { foes } = state;
  if (foes.health[foe]! <= 0) return;
  const kind = foes.kind[foe]!;
  const heavy = kind === MOOSE ? 0.08 : kind === GNAT ? 1 : 0.6;
  foes.x[foe]! += pushX * heavy;
  foes.y[foe]! += pushY * heavy;
  foes.health[foe]! -= damage;
  const at = { x: foes.x[foe]!, y: foes.y[foe]! };
  if (foes.health[foe]! > 0) {
    state.events.push({ type: 'hit', ...at });
    return;
  }
  state.players[player]!.kills++;
  state.events.push({ type: 'kill', player, kind, ...at });
  const count = kind === MOOSE ? FOES[kind]!.tins * state.players.length : kind === BOAR ? 1 : FOES[kind]!.tins;
  if (kind === MOOSE) spill(state, at.x, at.y, count, count * 2, 60, 190);
  else if (count) addTin(state, at.x, at.y, FOES[kind]!.tins);
}

// --- Broń ------------------------------------------------------------------

function fight(state: SurvivorsState, p: Player): void {
  const { tick, foes } = state;
  if (tick >= p.slipperAt) throwSlippers(state, p);

  const soup = p.gear[SOUP]!;
  if (soup && tick >= p.soupAt) {
    p.soupAt = tick + RULES.soupEvery[soup]!;
    state.events.push({ type: 'soup', player: p.id });
    for (const i of foesNear(state, p.x, p.y, RULES.soupRadius[soup]!)) {
      const [nx, ny] = away(foes.x[i]! - p.x, foes.y[i]! - p.y);
      strike(state, i, p.id, RULES.soupDamage[soup]!, nx * RULES.soupPush, ny * RULES.soupPush);
    }
  }

  const spin = p.gear[TINS]!;
  for (const [ox, oy] of SPINS[spin]!) {
    const x = p.x + (state.spinX * ox - state.spinY * oy) * RULES.spinRadius;
    const y = p.y + (state.spinX * oy + state.spinY * ox) * RULES.spinRadius;
    for (const i of foesNear(state, x, y, RULES.spinSize)) {
      if (tick < foes.spunUntil[i]!) continue;
      foes.spunUntil[i] = tick + RULES.spinAgain;
      const [nx, ny] = away(foes.x[i]! - p.x, foes.y[i]! - p.y);
      strike(state, i, p.id, RULES.spinDamage, nx * 14, ny * 14);
    }
  }

  const horn = p.gear[HORN]!;
  if (horn && tick >= p.hornAt) {
    p.hornAt = tick + RULES.hornEvery[horn]!;
    state.events.push({ type: 'horn', player: p.id });
    const length = RULES.hornLength[horn]!;
    for (const i of foesNear(state, p.x + (p.faceX * length) / 2, p.y + (p.faceY * length) / 2, length / 2 + RULES.hornWidth)) {
      const dx = foes.x[i]! - p.x;
      const dy = foes.y[i]! - p.y;
      const along = dx * p.faceX + dy * p.faceY;
      const aside = dx * p.faceY - dy * p.faceX;
      const { radius } = FOES[foes.kind[i]!]!;
      if (along < -radius || along > length + radius || aside * aside > (RULES.hornWidth + radius) * (RULES.hornWidth + radius)) continue;
      strike(state, i, p.id, RULES.hornDamage[horn]!, p.faceX * RULES.hornPush, p.faceY * RULES.hornPush);
    }
  }
}

function away(x: number, y: number): [number, number] {
  const d = Math.sqrt(x * x + y * y);
  return d > 0.01 ? [x / d, y / d] : [0, 1];
}

/** Każdy kapeć leci w innego wroga, zaczynając od najbliższego. Gdy wrogów jest mniej, reszta leci w tego samego. */
function throwSlippers(state: SurvivorsState, p: Player): void {
  const { foes, slippers, tick } = state;
  const near = [...foesNear(state, p.x, p.y, RULES.slipperRange)];
  if (!near.length) return;
  const far = (i: number) => (foes.x[i]! - p.x) * (foes.x[i]! - p.x) + (foes.y[i]! - p.y) * (foes.y[i]! - p.y);
  near.sort((a, b) => far(a) - far(b) || foes.id[a]! - foes.id[b]!);
  p.slipperAt = tick + RULES.slipperEvery;
  for (let k = 0; k < p.gear[SLIPPERS]!; k++) {
    const i = near[k % near.length]!;
    const [nx, ny] = away(foes.x[i]! - p.x, foes.y[i]! - p.y);
    const [vx, vy] = [nx * RULES.slipperSpeed, ny * RULES.slipperSpeed];
    slippers.id.push(state.nextId++);
    slippers.owner.push(p.id);
    // Kapcie rzucone w tego samego wroga lecą jeden za drugim.
    const behind = Math.floor(k / near.length) * 22;
    slippers.x.push(p.x + nx * (20 - behind));
    slippers.y.push(p.y + ny * (20 - behind));
    slippers.vx.push(vx);
    slippers.vy.push(vy);
    slippers.until.push(tick + RULES.slipperTicks);
  }
  state.events.push({ type: 'throw', player: p.id });
}

function moveSlippers(state: SurvivorsState): void {
  const { slippers: s, tick, foes } = state;
  let kept = 0;
  for (let i = 0; i < s.x.length; i++) {
    s.x[i]! += s.vx[i]!;
    s.y[i]! += s.vy[i]!;
    if (tick >= s.until[i]!) continue;
    let target = -1;
    let least = Infinity;
    for (const f of foesNear(state, s.x[i]!, s.y[i]!, RULES.slipperRadius)) {
      const d = (foes.x[f]! - s.x[i]!) * (foes.x[f]! - s.x[i]!) + (foes.y[f]! - s.y[i]!) * (foes.y[f]! - s.y[i]!);
      if (d >= least) continue;
      least = d;
      target = f;
    }
    if (target >= 0) {
      strike(state, target, s.owner[i]!, 1, (s.vx[i]! / RULES.slipperSpeed) * RULES.slipperPush, (s.vy[i]! / RULES.slipperSpeed) * RULES.slipperPush);
      continue;
    }
    if (kept < i) for (const list of Object.values(s)) list[kept] = list[i]!;
    kept++;
  }
  for (const list of Object.values(s)) list.length = kept;
}

// --- Rany, upadki i dziki --------------------------------------------------

function touch(state: SurvivorsState, p: Player): void {
  if (state.tick < p.safeUntil) return;
  const { foes } = state;
  const near = foesNear(state, p.x, p.y, RULES.bodyRadius - 6);
  if (!near.length) return;
  // Gdy sięga kilku naraz, liczy się najgroźniejszy.
  let worst = near[0]!;
  for (const i of near) if (FOES[foes.kind[i]!]!.damage > FOES[foes.kind[worst]!]!.damage) worst = i;
  const kind = foes.kind[worst]!;
  // Komar ukąsił i jest po komarze. Konserwy z tego nie ma.
  if (kind === GNAT) foes.health[worst] = 0;
  hurt(state, p, FOES[kind]!.damage, kind);
}

function hurt(state: SurvivorsState, p: Player, damage: number, kind: number): void {
  p.health = Math.max(0, p.health - damage);
  p.safeUntil = state.tick + RULES.safeTicks;
  state.events.push({ type: 'hurt', player: p.id, kind });
  if (p.health > 0) return;
  const lost = Math.min(RULES.mostLost, Math.floor(p.points * RULES.fallLoss));
  p.points -= lost;
  p.falls++;
  p.beastUntil = state.tick + RULES.beastTicks;
  spill(state, p.x, p.y, Math.min(RULES.mostSpilled, lost), lost, 50, 130);
  state.events.push({ type: 'fall', player: p.id, lost });
}

/**
 * Padnięty biega jako dzik, taranuje rywali i zabiera im konserwy. Serc nie zabiera,
 * bo wtedy jeden upadek ciągnąłby za sobą następne i pod koniec wszyscy byliby dzikami.
 */
function ram(state: SurvivorsState, p: Player): void {
  const near = RULES.beastRadius + RULES.bodyRadius;
  for (const other of state.players) {
    if (other === p || isBeast(state, other) || state.tick < other.safeUntil) continue;
    const dx = other.x - p.x;
    const dy = other.y - p.y;
    if (dx * dx + dy * dy >= near * near) continue;
    const stolen = Math.min(RULES.ramSteal, other.points);
    other.points -= stolen;
    p.points += stolen;
    const [nx, ny] = away(dx, dy);
    other.vx += nx * 9;
    other.vy += ny * 9;
    state.events.push({ type: 'ram', player: p.id, victim: other.id, stolen });
    other.safeUntil = state.tick + RULES.safeTicks;
  }
}

function removeDead({ foes }: SurvivorsState): void {
  let kept = 0;
  const count = foes.x.length;
  for (let i = 0; i < count; i++) {
    if (foes.health[i]! <= 0) continue;
    if (kept < i) for (const list of Object.values(foes)) list[kept] = list[i]!;
    kept++;
  }
  if (kept < count) for (const list of Object.values(foes)) list.length = kept;
}

// --- Konserwy --------------------------------------------------------------

function addTin(state: SurvivorsState, x: number, y: number, value: number): void {
  const { tins } = state;
  // Najstarsza znika, gdy leży ich za dużo.
  if (tins.x.length >= RULES.mostTins) for (const list of Object.values(tins)) list.shift();
  tins.id.push(state.nextId++);
  tins.x.push(inside(x, FIELD.width));
  tins.y.push(inside(y, FIELD.height));
  tins.value.push(value);
}

/** Rozrzuca konserwy wokół miejsca. Razem są warte `total`. */
function spill(state: SurvivorsState, x: number, y: number, count: number, total: number, from: number, to: number): void {
  const luck = { rng: state.luck };
  for (let i = 0; i < count; i++) {
    const way = randomDirection(luck);
    const far = from + nextRandom(luck) * (to - from);
    addTin(state, x + way.x * far, y + way.y * far, Math.floor((total * (i + 1)) / count) - Math.floor((total * i) / count));
  }
  state.luck = luck.rng;
}

function moveTins(state: SurvivorsState): void {
  const { tins, players } = state;
  let kept = 0;
  const count = tins.x.length;
  for (let i = 0; i < count; i++) {
    let owner: Player | null = null;
    let least = Infinity;
    for (const p of players) {
      // Dzik konserwy nie otworzy. Inaczej padnięty zbierałby własne zguby i opłacałoby się padać.
      if (isBeast(state, p)) continue;
      const dx = p.x - tins.x[i]!;
      const dy = p.y - tins.y[i]!;
      const d2 = dx * dx + dy * dy;
      const reach = reachOf(p);
      if (d2 >= reach * reach || d2 >= least) continue;
      least = d2;
      owner = p;
    }
    if (owner) {
      const d = Math.sqrt(least);
      if (d < RULES.grabRadius) {
        take(state, owner, tins.value[i]!);
        continue;
      }
      tins.x[i]! += ((owner.x - tins.x[i]!) / d) * RULES.tinSpeed;
      tins.y[i]! += ((owner.y - tins.y[i]!) / d) * RULES.tinSpeed;
    }
    if (kept < i) for (const list of Object.values(tins)) list[kept] = list[i]!;
    kept++;
  }
  if (kept < count) for (const list of Object.values(tins)) list.length = kept;
}

function take(state: SurvivorsState, p: Player, value: number): void {
  p.points += value;
  p.collected += value;
  state.events.push({ type: 'take', player: p.id, value });
  while (p.collected >= neededFor(p.level + 1)) {
    p.level++;
    p.health = Math.min(RULES.health, p.health + 1);
    state.events.push({ type: 'level', player: p.id });
  }
}
