import { nextRandom } from '../../sim/rng.ts';
import { BLOWS, ITEMS, RULES } from '../data/rules.ts';
import type { Blow, Body, Exit, Hall, Input, Item, ItemKind, Round, SwapState, Vec } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, hit: false, grab: false, dash: false };

const KINDS = Object.keys(ITEMS) as ItemKind[];
/** Jaką część drogi do celu pokonuje co tick ktoś podnoszony albo wracający zza okna. */
const LIFT = 0.22;
/** Najdalej na tyle na tick ściana odsuwa kogoś, kto w nią wszedł. Szybciej się nie chodzi. */
const PULL = 8;
const HIT = 1;
const GRAB = 2;
/** Wszystko, co przesuwa się razem z zegarem, gdy sala stoi w czasie zamiany. */
const TIMERS = [
  'healAt', 'punchAt', 'punchReadyAt', 'comboUntil', 'grabAt', 'holdUntil', 'dashUntil', 'dashReadyAt', 'stopUntil', 'stunnedUntil',
  'flightUntil', 'lieUntil', 'downUntil', 'safeUntil', 'outUntil', 'creamUntil',
] as const;

export function createBrawl(hall: Hall, players: number, seed: number): SwapState {
  const state: SwapState = {
    version: 2, tick: 0, phase: 'countdown', phaseEndsAt: RULES.countdownTicks, turn: 0, rng: seed | 0,
    players: [], bodies: [], items: [], puddles: [], tables: hall.tables.map(() => true), events: [],
  };
  const order = shuffled(state, players);
  for (let id = 0; id < players; id++) {
    const at = seat(hall, order[id]!, players);
    const [aimX, aimY] = unit(hall.width / 2 - at.x, hall.height / 2 - at.y);
    state.players.push({ id, body: id, next: -1, points: 0, knockouts: 0, downs: 0 });
    state.bodies.push({
      id, ...at, vx: 0, vy: 0, aimX, aimY, health: RULES.health, healAt: 0, keys: 0,
      punchAt: -1, punchReadyAt: 0, strong: false, combo: 0, comboUntil: 0, grabAt: -1, holds: -1, heldBy: -1, holdUntil: 0,
      dashUntil: 0, dashReadyAt: 0, dashX: 0, dashY: 0,
      stopUntil: 0, stunnedUntil: 0, flightUntil: 0, flungBy: -1, flungFrom: -1, lieUntil: 0, downUntil: 0, safeUntil: 0, outUntil: 0, exit: -1, creamUntil: 0, culprit: -1,
    });
  }
  // Pierwsze cztery rzeczy są zawsze różne.
  const kinds = shuffled(state, KINDS.length);
  hall.spots.slice(0, Math.max(2, players - RULES.itemsShort)).forEach((spot, id) => {
    state.items.push({ id, kind: KINDS[kinds[id % kinds.length]!]!, ...spot, vx: 0, vy: 0, holder: -1, thrower: -1, from: -1, travelled: 0, restUntil: 0, goneUntil: 0 });
  });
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

/** Losuje ciała po zamianie. Wszyscy idą po jednym kółku, więc nikt nie zostaje na swoim miejscu. */
function drawSwap(state: SwapState): void {
  const circle = shuffled(state, state.players.length);
  circle.forEach((id, i) => {
    state.players[id]!.next = state.players[circle[(i + 1) % circle.length]!]!.body;
  });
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
export const isOpen = (state: SwapState, body: Body): boolean => body.heldBy < 0 && body.dashUntil <= state.tick && !isOut(state, body) && !flies(state, body) && !lies(state, body);
/** Stoi, ale jeszcze przez chwilę nikt mu nic nie zrobi. */
export const isSafe = (state: SwapState, body: Body): boolean => body.safeUntil > state.tick;
/** Leży znokautowany albo jest za oknem. Kto w takie ciało wskoczy, nie dostaje nic. */
export const gone = (state: SwapState, body: Body): boolean => isDown(state, body) || isOut(state, body);
/** Rzecz, która leży i da się ją podnieść. */
export const isFree = (state: SwapState, item: Item): boolean => item.holder < 0 && item.thrower < 0 && item.goneUntil <= state.tick;
export const itemOf = (state: SwapState, body: number): Item | undefined => state.items.find((i) => i.holder === body);
/** Ile całych serc jest warte ciało. Nadgryzione też się liczy. */
export const hearts = (body: Body): number => Math.ceil(body.health / RULES.heart);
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
  const { tick, bodies } = state;
  if (state.phase === 'countdown') {
    if (tick >= state.phaseEndsAt) startTurn(state, 'go');
    return;
  }
  if (state.phase === 'swap') {
    for (const b of bodies) for (const key of TIMERS) if (b[key] >= tick) b[key]++;
    for (const i of state.items) for (const key of ['restUntil', 'goneUntil'] as const) if (i[key] >= tick) i[key]++;
    if (tick < state.phaseEndsAt) return;
    state.turn++;
    if (state.turn < RULES.turns) return startTurn(state);
    state.phase = 'over';
    state.events.push({ type: 'over' });
    return;
  }

  for (const b of bodies) act(state, b, inputs[playerIn(state, b.id)] ?? IDLE_INPUT, hall);
  for (const b of bodies) {
    if (b.punchAt === tick) land(state, b);
    if (b.grabAt === tick) snatch(state, b);
  }
  for (const b of bodies) move(state, b, hall);
  for (const item of state.items) moveItem(state, item, hall);
  state.puddles = state.puddles.filter((p) => p.until > tick);
  separate(state, hall);
  for (const b of bodies) {
    if (b.heldBy < 0) continue;
    // Wędruje nad głowę niosącego przez kilka ticków, a nie jednym skokiem.
    const { x, y, vx, vy } = bodies[b.heldBy]!;
    Object.assign(b, { x: b.x + vx + (x - b.x - vx) * LIFT, y: b.y + vy + (y - b.y - vy) * LIFT, vx, vy });
  }

  const left = state.phaseEndsAt - tick;
  if (left === RULES.warningTicks) state.events.push({ type: 'warning' });
  if (left > 0) return;
  const from = state.players.map((p) => p.body);
  const points = state.players.map((p) => (gone(state, bodies[p.next]!) ? 0 : hearts(bodies[p.next]!)));
  const framed = state.players.map((p) => {
    const body = bodies[p.next]!;
    return gone(state, body) && body.culprit !== p.id ? body.culprit : -1;
  });
  for (const p of state.players) {
    [p.body, p.next] = [p.next, -1];
    p.points += points[p.id]!;
    const by = state.players[framed[p.id]!];
    if (by) by.points += RULES.frameUpPoints;
  }
  state.phase = 'swap';
  state.phaseEndsAt = tick + RULES.swapTicks;
  state.events.push({ type: 'swap', from, points, framed });
}

function startTurn(state: SwapState, event?: 'go'): void {
  state.phase = 'play';
  state.phaseEndsAt = state.tick + RULES.turnTicks;
  // Swoje następne ciało zna się od początku tury, żeby było o czym myśleć przy każdym ciosie.
  drawSwap(state);
  state.puddles = [];
  state.tables = state.tables.map(() => true);
  if (event) state.events.push({ type: event });
  else for (const b of state.bodies) b.safeUntil = Math.max(b.safeUntil, state.tick + RULES.graceTicks);
}

/** Klawisze gracza, który rusza tym ciałem. */
function act(state: SwapState, body: Body, input: Input, hall: Hall): void {
  const { tick } = state;
  if (body.outUntil === tick) comeBack(state, body, hall);
  if (body.downUntil === tick) {
    body.health = RULES.wakeHealth;
    body.safeUntil = tick + RULES.standTicks;
    body.healAt = tick + RULES.healAfter;
    state.events.push({ type: 'stand', body: body.id });
  }
  if (isOut(state, body)) {
    // Wraca tą samą dziurą. Nikt go teraz nie widzi, więc przesuwa się na miejsce po cichu.
    const { side } = hall.exits[body.exit]!;
    const inside = RULES.hitRadius + 8;
    if (side === 'top') body.y += (inside - body.y) * LIFT;
    else body.x += ((side === 'left' ? inside : hall.width - inside) - body.x) * LIFT;
    return;
  }
  if (body.stopUntil > tick) return;
  const keys = (input.hit ? HIT : 0) | (input.grab ? GRAB : 0) | (input.dash ? 4 : 0) | (input.moveX < 0 ? 8 : 0) | (input.moveX > 0 ? 16 : 0) | (input.moveY < 0 ? 32 : 0) | (input.moveY > 0 ? 64 : 0);
  const pressed = keys & ~body.keys;
  body.keys = keys;
  if (flies(state, body) || lies(state, body)) return;
  if (body.heldBy >= 0) {
    if (pressed) body.holdUntil -= RULES.struggleTicks;
    if (body.holdUntil <= tick) breakFree(state, state.bodies[body.heldBy]!);
    return;
  }
  if (body.healAt <= tick && body.health < RULES.health) {
    body.health++;
    body.healAt = tick + RULES.healEvery;
    if (body.health % RULES.heart === 0) state.events.push({ type: 'heal', body: body.id });
  }

  let want: [x: number, y: number] = [0, 0];
  const push = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
  const item = itemOf(state, body.id);
  if (input.dash && tick >= body.dashReadyAt && body.holds < 0) {
    // Unik działa też w środku cudzej serii i to jest jedyny sposób, żeby się z niej wyrwać.
    // Bez wciśniętego kierunku idzie do tyłu, bo zwykle ucieka się od tego, na co się patrzy.
    [body.dashX, body.dashY] = push > 0 ? [input.moveX / push, input.moveY / push] : [-body.aimX, -body.aimY];
    body.dashUntil = tick + RULES.dashTicks;
    body.dashReadyAt = tick + RULES.dashCooldown;
    body.stunnedUntil = 0;
    body.punchAt = body.grabAt = -1;
    state.events.push({ type: 'dash', body: body.id });
  }
  const free = tick >= body.stunnedUntil;
  if (free) {
    if (input.lookX || input.lookY) [body.aimX, body.aimY] = unit(input.lookX, input.lookY);
    const speed = RULES.walkSpeed * (body.holds >= 0 ? RULES.carrySlowdown : item ? RULES.itemSlowdown : 1);
    if (push > 0) want = [(input.moveX / Math.max(1, push)) * speed, (input.moveY / Math.max(1, push)) * speed];
    if (tick >= body.dashUntil) useHands(state, body, input, pressed, item);
  }
  if (body.dashUntil > tick) [body.vx, body.vy] = [body.dashX * RULES.dashSpeed, body.dashY * RULES.dashSpeed];
  else {
    const grip = free ? RULES.walkResponse : 0.12;
    body.vx += (want[0] - body.vx) * grip;
    body.vy += (want[1] - body.vy) * grip;
  }
}

function useHands(state: SwapState, body: Body, input: Input, pressed: number, item: Item | undefined): void {
  const { tick } = state;
  if (body.holds >= 0) {
    if (pressed & (HIT | GRAB)) hurl(state, body);
    return;
  }
  if (item) {
    if (pressed & (HIT | GRAB)) throwItem(state, body, item);
    return;
  }
  if (tick < body.punchReadyAt || (!input.hit && !input.grab)) return;
  let lunge: number = RULES.punchLunge;
  if (input.grab) {
    body.grabAt = tick + RULES.grabWindup;
    body.punchReadyAt = tick + RULES.grabRest;
    lunge = RULES.grabLunge;
    state.events.push({ type: 'reach', body: body.id });
  } else {
    if (tick > body.comboUntil) body.combo = 0;
    body.strong = body.combo >= 2;
    body.punchAt = tick + (body.strong ? RULES.strongWindup : RULES.punchWindup);
    body.punchReadyAt = tick + (body.strong ? RULES.strongRest : RULES.punchEvery) + (state.players[playerIn(state, body.id)]?.brass ? RULES.brass.rest : 0);
    if (body.strong) lunge = RULES.strongLunge;
    state.events.push({ type: 'swing', body: body.id, strong: body.strong });
  }
  body.vx += body.aimX * lunge;
  body.vy += body.aimY * lunge;
}

/** Czy wyciągnięte ręce dotykają kogoś. Liczy się odległość jego środka od linii od brzucha do pięści. */
export function reaches(body: Body, other: Vec, reach: number = RULES.punchReach): boolean {
  const dx = other.x - body.x;
  const dy = other.y - body.y;
  const along = between(dx * body.aimX + dy * body.aimY, 0, reach);
  const x = dx - body.aimX * along;
  const y = dy - body.aimY * along;
  const near = RULES.hitRadius + RULES.fistRadius;
  return x * x + y * y <= near * near;
}

/** Cios dosięga każdego, kto stoi przed pięścią. Trafiony cios ciągnie serię, a pudło ją kończy. */
function land(state: SwapState, body: Body): void {
  const player = playerIn(state, body.id);
  let landed = false;
  for (const other of state.bodies) {
    if (other === body || !isOpen(state, other) || !reaches(body, other)) continue;
    if (isSafe(state, other)) {
      state.events.push({ type: 'block', player, body: other.id });
      continue;
    }
    landed = true;
    hurt(state, player, other, body.strong ? 'strong' : 'jab', ...unit(other.x - body.x + body.aimX * 30, other.y - body.y + body.aimY * 30), body.strong && state.players[player]?.brass ? RULES.brass.damage : 0);
  }
  body.combo = landed && !body.strong ? body.combo + 1 : 0;
  body.comboUntil = state.tick + RULES.comboTicks;
  // Bijący też staje na chwilę. Dzięki temu czuć, że pięść w coś trafiła.
  if (landed) body.stopUntil = state.tick + BLOWS[body.strong ? 'strong' : 'jab'].stop;
}

/** Ręce łapią to, co jest najbliżej nich: rywala albo rzecz z podłogi. */
function snatch(state: SwapState, body: Body): void {
  const hands = { x: body.x + body.aimX * RULES.grabReach, y: body.y + body.aimY * RULES.grabReach };
  let near = Infinity;
  let victim: Body | undefined;
  let thing: Item | undefined;
  for (const other of state.bodies) {
    if (other === body || !isOpen(state, other) || !reaches(body, other, RULES.grabReach)) continue;
    if (isSafe(state, other)) {
      state.events.push({ type: 'block', player: playerIn(state, body.id), body: other.id });
      continue;
    }
    const d = distance(hands, other);
    if (d < near) [near, victim] = [d, other];
  }
  for (const item of state.items) {
    if (!isFree(state, item) || item.restUntil > state.tick) continue;
    const d = distance(hands, item);
    if (d < near && distance(body, item) < RULES.bodyRadius + RULES.itemReach + RULES.grabReach) [near, thing] = [d, item];
  }
  if (!victim && !thing) return;
  body.punchReadyAt = state.tick + 8;
  body.combo = 0;
  if (thing) {
    thing.holder = body.id;
    state.events.push({ type: 'lift', body: body.id, kind: thing.kind });
    return;
  }
  dropAll(state, victim!);
  Object.assign(victim!, { heldBy: body.id, holdUntil: state.tick + RULES.holdTicks, punchAt: -1, grabAt: -1, combo: 0, stunnedUntil: 0 });
  body.holds = victim!.id;
  state.events.push({ type: 'grab', body: body.id, held: victim!.id });
}

/** Niesiony się wyrwał: spada obok i przez chwilę ma przewagę. */
function breakFree(state: SwapState, holder: Body): void {
  letGo(state, holder);
  holder.stunnedUntil = state.tick + RULES.slipStun;
  holder.punchReadyAt = state.tick + RULES.slipStun;
}

function letGo(state: SwapState, holder: Body): void {
  if (holder.holds < 0) return;
  const held = state.bodies[holder.holds]!;
  held.heldBy = holder.holds = -1;
  // Odrobinę w przód, żeby było wiadomo, w którą stronę ich rozsunąć.
  held.x += holder.aimX;
  held.y += holder.aimY;
  held.safeUntil = state.tick + RULES.riseTicks;
  state.events.push({ type: 'escape', body: holder.id, held: held.id });
}

function hurl(state: SwapState, body: Body): void {
  const held = state.bodies[body.holds]!;
  held.heldBy = body.holds = -1;
  fling(state, held, playerIn(state, body.id), body.aimX, body.aimY, RULES.hurlSpeed, RULES.hurlTicks);
  held.flungFrom = body.id;
  body.punchReadyAt = state.tick + 20;
  state.events.push({ type: 'hurl', body: body.id, held: held.id });
}

function fling(state: SwapState, body: Body, by: number, dirX: number, dirY: number, speed: number, ticks: number, stop = 0): void {
  body.vx = dirX * speed;
  body.vy = dirY * speed;
  body.flightUntil = state.tick + stop + ticks;
  body.flungBy = by;
  body.flungFrom = -1;
}

/** Wszystko, co trzymał, ląduje na podłodze. */
function dropAll(state: SwapState, body: Body): void {
  letGo(state, body);
  const item = itemOf(state, body.id);
  if (!item) return;
  item.holder = -1;
  item.restUntil = state.tick + RULES.itemRest;
  state.events.push({ type: 'drop', x: item.x, y: item.y });
}

function hurt(state: SwapState, by: number, body: Body, how: Blow, dirX: number, dirY: number, extra = 0): void {
  const { tick } = state;
  const blow = BLOWS[how];
  const victim = playerIn(state, body.id);
  dropAll(state, body);
  const damage = Math.min(blow.damage + extra, body.health);
  const before = hearts(body);
  body.health -= damage;
  body.healAt = tick + RULES.healAfter;
  // Kto już bierze mocny zamach, ten szybkiego ciosu nawet nie zauważa, choć serca traci.
  const steady = how === 'jab' && body.strong && body.punchAt > tick && body.health > 0;
  if (!steady) {
    body.punchAt = body.grabAt = -1;
    body.stopUntil = tick + blow.stop;
  }
  if (blow.flight) {
    body.combo = 0;
    fling(state, body, by, dirX, dirY, blow.push, blow.flight, blow.stop);
  }
  else if (blow.push && !steady) {
    [body.vx, body.vy] = [dirX * blow.push, dirY * blow.push];
    body.stunnedUntil = tick + blow.stop + blow.stun;
  }
  state.events.push({ type: 'hit', player: by, victim, body: body.id, damage, how, dirX, dirY });
  const attacker = state.players[by];
  if (attacker?.next === body.id) {
    // Kara przychodzi od razu, żeby bez czytania zasad było wiadomo, czego nie bić.
    const lost = Math.min(attacker.points, before - hearts(body));
    attacker.points -= lost;
    if (before > hearts(body)) state.events.push({ type: 'self', player: by, body: body.id, lost });
  }
  if (body.health > 0) return;
  body.downUntil = tick + blow.stop + blow.flight + RULES.downTicks;
  state.players[victim]!.downs++;
  body.culprit = by;
  score(state, by, victim, body);
  state.events.push({ type: 'knockout', player: by, victim, body: body.id });
}

/** Punkty za nokaut i za wyrzucenie. Za skok przez okno na własne życzenie i za ciało, w które się zaraz wejdzie, nie ma nic. */
function score(state: SwapState, by: number, victim: number, body: Body): void {
  if (by < 0 || by === victim || state.players[by]!.next === body.id) return;
  state.players[by]!.points += RULES.knockoutPoints;
  state.players[by]!.knockouts++;
}

/** Ruch, a dla lecącego także wszystko, w co wpada. */
function move(state: SwapState, body: Body, hall: Hall): void {
  const { tick } = state;
  if (body.stopUntil > tick || body.heldBy >= 0 || isOut(state, body)) return;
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
  else if (isOpen(state, body) && !isSafe(state, body)) slip(state, body);
}

/** Koniec lotu: chwila na plecach, a po wstaniu chwila spokoju. */
function settle(state: SwapState, body: Body, stop = 0): void {
  body.flightUntil = state.tick;
  if (isDown(state, body)) return;
  body.lieUntil = state.tick + stop + RULES.lieTicks;
  body.safeUntil = body.lieUntil + RULES.riseTicks;
}

function slip(state: SwapState, body: Body): void {
  const puddle = state.puddles.find((p) => distance(p, body) < RULES.puddleRadius * 0.85);
  const speed = Math.sqrt(body.vx * body.vx + body.vy * body.vy);
  if (!puddle || speed < 2) return;
  dropAll(state, body);
  body.punchAt = body.grabAt = -1;
  body.combo = 0;
  fling(state, body, puddle.by, body.vx / speed, body.vy / speed, RULES.slipSpeed, 16);
  state.events.push({ type: 'slip', body: body.id });
}

function crashInto(state: SwapState, body: Body, hall: Hall): void {
  const r = RULES.bodyRadius;
  const speed = Math.sqrt(body.vx * body.vx + body.vy * body.vy);
  const danger = speed > RULES.flightDanger;
  const [dirX, dirY] = unit(body.vx, body.vy);
  for (const other of danger ? state.bodies : []) {
    if (other === body || other.id === body.flungFrom || !isOpen(state, other) || isSafe(state, other) || distance(body, other) > 2 * r) continue;
    // Kręgle: trafiony leci mniej więcej tam, gdzie leciał pocisk, a pocisk zwalnia.
    const [awayX, awayY] = unit(other.x - body.x + dirX * 50, other.y - body.y + dirY * 50);
    hurt(state, body.flungBy, other, 'body', awayX, awayY);
    body.vx *= 0.65;
    body.vy *= 0.65;
  }
  hall.tables.forEach((table, i) => {
    if (!flies(state, body) || !state.tables[i] || distance(body, table) > table.r + r) return;
    breakTable(state, i);
    stopFlight(state, body, danger ? 'table' : null, 0.35);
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
  if (exit >= 0 && !isDown(state, body)) {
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
  if (hard) stopFlight(state, body, 'wall', 0.5);
}

function stopFlight(state: SwapState, body: Body, how: 'wall' | 'table' | null, keep: number): void {
  const { flungBy } = body;
  if (how && !isDown(state, body)) hurt(state, flungBy, body, how, ...unit(body.vx, body.vy));
  body.vx *= keep;
  body.vy *= keep;
  settle(state, body, how ? BLOWS[how].stop : 0);
}

function breakTable(state: SwapState, table: number): void {
  state.tables[table] = false;
  state.events.push({ type: 'table', table });
}

/** Numer dziury w ścianie, w którą właśnie wchodzi, albo -1. */
export function openingAt(hall: Hall, at: Vec, margin: number = RULES.hitRadius): number {
  return hall.exits.findIndex((e) => {
    const along = e.side === 'top' ? at.x : at.y;
    const deep = e.side === 'top' ? at.y : e.side === 'left' ? at.x : hall.width - at.x;
    return deep < margin && along > e.from && along < e.to;
  });
}

const beyond = (hall: Hall, at: Vec, exit: Exit): boolean => (exit.side === 'top' ? at.y : exit.side === 'left' ? at.x : hall.width - at.x) < -8;

function goOut(state: SwapState, body: Body, by: number, exit: number): void {
  const victim = playerIn(state, body.id);
  dropAll(state, body);
  Object.assign(body, {
    vx: 0, vy: 0, exit, health: Math.max(1, body.health - RULES.outDamage), outUntil: state.tick + RULES.outTicks,
    flightUntil: 0, dashUntil: 0, lieUntil: 0, stunnedUntil: 0, creamUntil: 0, punchAt: -1, grabAt: -1,
  });
  state.players[victim]!.downs++;
  body.culprit = by;
  score(state, by, victim, body);
  state.events.push({ type: 'out', player: by, victim, body: body.id, exit });
}

function comeBack(state: SwapState, body: Body, hall: Hall): void {
  body.safeUntil = state.tick + RULES.standTicks;
  body.healAt = state.tick + RULES.healAfter;
  [body.aimX, body.aimY] = unit(hall.width / 2 - body.x, hall.height / 2 - body.y);
  state.events.push({ type: 'back', body: body.id });
}

function throwItem(state: SwapState, body: Body, item: Item): void {
  const { speed } = ITEMS[item.kind];
  Object.assign(item, {
    holder: -1, thrower: playerIn(state, body.id), from: body.id, travelled: 0,
    x: body.x + body.aimX * RULES.bodyRadius, y: body.y + body.aimY * RULES.bodyRadius, vx: body.aimX * speed, vy: body.aimY * speed,
  });
  body.punchReadyAt = state.tick + 20;
  state.events.push({ type: 'throw', body: body.id, kind: item.kind });
}

/** Rzecz się rozpada, a po chwili na jej miejscu pojawia się inna. */
function smash(state: SwapState, item: Item, hall: Hall): void {
  const { x, y, kind, thrower } = item;
  state.events.push({ type: 'crash', kind, x, y });
  if (kind === 'bowl') {
    const r = RULES.puddleRadius;
    state.puddles.push({ x: between(x, r, hall.width - r), y: between(y, r, hall.height - r), until: state.tick + RULES.puddleTicks, by: thrower });
    if (state.puddles.length > 3) state.puddles.shift();
  }
  const next = KINDS[Math.floor(nextRandom(state) * KINDS.length)]!;
  Object.assign(item, { ...hall.spots[item.id]!, kind: next, vx: 0, vy: 0, thrower: -1, from: -1, goneUntil: state.tick + RULES.itemReturnTicks });
}

function moveItem(state: SwapState, item: Item, hall: Hall): void {
  if (item.holder >= 0) {
    [item.x, item.y] = [state.bodies[item.holder]!.x, state.bodies[item.holder]!.y];
    return;
  }
  if (item.thrower < 0) {
    if (item.goneUntil === state.tick) state.events.push({ type: 'item', item: item.id });
    return;
  }
  const { kind, thrower } = item;
  const { radius, range, speed } = ITEMS[kind];
  item.x += item.vx;
  item.y += item.vy;
  item.travelled += speed;
  for (const b of state.bodies) {
    if (b.id === item.from || !isOpen(state, b) || distance(b, item) > RULES.hitRadius + radius) continue;
    if (isSafe(state, b)) state.events.push({ type: 'block', player: thrower, body: b.id });
    else {
      // Beczka przewraca trochę na boki, więc toczy się dalej, zamiast pchać kogoś przed sobą.
      const aside = kind === 'barrel' ? 1.4 : 0.3;
      hurt(state, thrower, b, kind, ...unit(item.vx / speed + ((b.x - item.x) / 60) * aside, item.vy / speed + ((b.y - item.y) / 60) * aside));
      if (kind === 'cake') b.creamUntil = state.tick + RULES.creamTicks;
    }
    if (kind !== 'barrel') return smash(state, item, hall);
  }
  const table = hall.tables.findIndex((t, i) => state.tables[i] && distance(t, item) < t.r + radius);
  if (table >= 0) breakTable(state, table);
  const outside = item.x < radius || item.y < radius || item.x > hall.width - radius || item.y > hall.height - radius;
  if (table >= 0 || outside || item.travelled >= range || hall.pillars.some((p) => distance(p, item) < p.r + radius)) smash(state, item, hall);
}

/** Rozsuwa brzuchy, które na siebie weszły, i trzyma w sali każdego, kto z niej nie wylatuje. */
function separate(state: SwapState, hall: Hall): void {
  const r = RULES.bodyRadius;
  const bodies = state.bodies.filter((b) => b.heldBy < 0 && !isOut(state, b) && !flies(state, b));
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
    // Stół wraca po zamianie i może wyrosnąć pod kimś, więc wypycha powoli.
    hall.tables.forEach((t, i) => state.tables[i] && pushOut(b, t, RULES.pushSpeed));
    const exit = b.dashUntil > state.tick ? openingAt(hall, b) : -1;
    if (exit >= 0) {
      // Unik w okno to skok przez okno.
      if (beyond(hall, b, hall.exits[exit]!)) goOut(state, b, -1, exit);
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
