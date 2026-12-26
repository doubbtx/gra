import { nextRandom } from '../../sim/rng.ts';
import { ITEMS, RULES } from '../data/rules.ts';
import { distance, flies, hearts, isDown, isFree, isOpen, isOut, isSafe, itemOf, lies, openingAt, playerIn, reaches, ticksLeft } from './brawl.ts';
import type { Body, Exit, Hall, Input, SwapState, Vec } from './types.ts';

export type BotSkill = {
  /** Co ile ticków bot zmienia zdanie. */
  thinkTicks: number;
  /** Tyle ticków po zamianie szuka samego siebie. */
  lostTicks: number;
  aimError: number;
  /** Szansa, że zauważy mocny cios, chwyt albo lecącą rzecz. */
  dodgeChance: number;
  /** Szansa, że w zasięgu od razu uderzy, a nie dopiero przy następnej myśli. */
  eagerness: number;
  /** Szansa, że w danej turze myśli o zamianie: oszczędza ciało, w które wejdzie, i bije to, w które wejdzie prowadzący. */
  foresight: number;
  /** Szansa, że zamiast bić, złapie. */
  grabbing: number;
  /** Ile razy na sekundę wciska klawisz, gdy ktoś go niesie. */
  mashing: number;
  /** Bije najbliższego i nic więcej go nie obchodzi. */
  brute?: boolean;
};

/** Głowa jednego gracza. Przechodzi razem z nim do nowego ciała. */
export type BotMind = {
  skill: BotSkill;
  rng: number;
  thinkAt: number;
  lostUntil: number;
  target: number;
  /** Numer rzeczy, po którą idzie, albo -1. */
  item: number;
  /** W którą stronę okrąża cel i do kiedy. */
  strafe: number;
  strafeUntil: number;
  /** Wygładzony krok, żeby nie dreptał w miejscu. */
  goX: number;
  goY: number;
  errorX: number;
  errorY: number;
  plans: boolean;
  /** Ostatnie zagrożenie, które już ocenił. */
  seen: string;
  hit: boolean;
  grab: boolean;
  /** Tyle ticków przed końcem chwytu rzuca, choćby celował krzywo. */
  patience: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({
  skill, rng: seed | 0, thinkAt: 0, lostUntil: 0, target: -1, item: -1, strafe: 1, strafeUntil: 0, goX: 0, goY: 0, errorX: 0, errorY: 0, plans: false, seen: '', hit: false, grab: false, patience: 0,
});

/** Po mocnym ciosie bot odskakuje na taką odległość, dopóki ręka nie jest prawie gotowa. */
const BACK = 130;
const BACK_TICKS = 14;
/** O tyle mniej kusi cel za każdego, kto już przy nim stoi. */
const CROWD = 0.2;
/** Jak mocno bot trzyma się środka sali. Bez tego odrzut spychał wszystkich pod ściany. */
const CENTRE = 0.4;
/** Najszybszy obrót na tick, około 7 stopni. Człowiek nie kręci się jak bąk, więc bot też nie. */
const MAX_TURN = 0.13;
const TURN_RATE = 0.3;
/** Jak szybko krok nadąża za zamiarem i jak mały zamiar bot pomija. */
const STEP_RATE = 0.16;
const STEP_MIN = 0.22;
/** Z tylu jednostek rzucony człowiek jeszcze doleci do okna. */
const HURL_RANGE = 215;

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function botInput(mind: BotMind, state: SwapState, player: number, hall: Hall): Input {
  const input: Input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, hit: false, grab: false, dash: false };
  const { skill } = mind;
  const { tick } = state;
  if (state.phase !== 'play') {
    mind.target = mind.item = -1;
    mind.thinkAt = 0;
    mind.lostUntil = state.phase === 'swap' ? state.phaseEndsAt + Math.floor(skill.lostTicks * (0.6 + 0.8 * nextRandom(mind))) : 0;
    mind.plans = nextRandom(mind) < skill.foresight;
    mind.goX = mind.goY = 0;
    return input;
  }
  const me = state.bodies[state.players[player]!.body]!;
  if (tick < mind.lostUntil || isDown(state, me) || isOut(state, me) || flies(state, me)) return input;
  if (me.heldBy >= 0) {
    // Puszcza i wciska na zmianę, tak jak człowiek, który wali w klawisz.
    input.hit = nextRandom(mind) < (skill.mashing * 2) / 60 ? !(me.keys & 1) : (me.keys & 1) === 1;
    return input;
  }
  if (me.holds >= 0) return carry(mind, state, player, me, hall, input);

  const held = itemOf(state, me.id);
  if (tick >= mind.thinkAt) think(mind, state, player, me, held !== undefined, hall);
  if (dodges(mind, state, me, hall)) {
    input.dash = true;
    // W bok, bo tam pięść i krzesło nie sięgają.
    input.moveX = -me.aimY * mind.strafe;
    input.moveY = me.aimX * mind.strafe;
    return input;
  }
  const target = state.bodies[mind.target];
  if (!target) return input;
  const heir = mind.plans ? state.bodies[state.players[player]!.next] : undefined;

  const d = distance(me, target) || 1;
  const toX = (target.x - me.x) / d;
  const toY = (target.y - me.y) / d;
  const goal = held ? undefined : state.items[mind.item];
  const fetch = goal && isFree(state, goal) ? goal : undefined;
  // Tort w oczach: macha tam, gdzie wydaje mu się, że ktoś jest.
  const blur = me.creamUntil > tick ? 1.1 : 1;
  const wrong = me.creamUntil > tick ? 0.9 : 0;
  if (fetch) turnTo(input, me, fetch.x - me.x, fetch.y - me.y);
  else {
    // Rzut celuje w miejsce, w którym cel dopiero będzie.
    const lead = held ? (d / ITEMS[held.kind].speed) * 0.8 * skill.eagerness : 0;
    turnTo(input, me, (target.x + target.vx * lead - me.x) * blur + (mind.errorX + wrong * mind.strafe) * d, (target.y + target.vy * lead - me.y) * blur + mind.errorY * d);
  }

  const close = RULES.punchReach + RULES.hitRadius;
  if (fetch) {
    const g = distance(me, fetch) || 1;
    input.moveX = (fetch.x - me.x) / g;
    input.moveY = (fetch.y - me.y) / g;
  } else if (held) {
    // Z rzeczą trzyma się odległość rzutu i chodzi bokiem.
    const want = between((d - 170) / 60, -0.8, 1);
    input.moveX = toX * want - toY * mind.strafe * 0.6;
    input.moveY = toY * want + toX * mind.strafe * 0.6;
  } else {
    // Po mocnym ciosie albo pudle odskakuje, a w środku serii napiera.
    const tired = me.punchReadyAt - tick > BACK_TICKS + 4;
    const want = tired ? between((d - BACK) / 40, -0.8, 0) : between((d - close * 0.72) / 25, 0.1, 1);
    const around = between((close * 2 - d) / close, 0.05, 0.4);
    input.moveX = toX * want - toY * mind.strafe * around;
    input.moveY = toY * want + toX * mind.strafe * around;
  }
  input.moveX += (1 - (2 * me.x) / hall.width) * CENTRE;
  input.moveY += (1 - (2 * me.y) / hall.height) * CENTRE;
  avoid(input, state, me, hall);
  smoothStep(mind, input);

  if (fetch) {
    input.grab = distance(me, fetch) < RULES.bodyRadius + RULES.itemReach && facing(me, fetch) > 0.5;
    return input;
  }
  if (!mind.hit || !isOpen(state, target) || isSafe(state, target)) return input;
  if (held) {
    // Rzut to wciśnięcie, więc między próbami klawisz musi się podnieść.
    const range = held.kind === 'bowl' ? 240 : Math.min(330, ITEMS[held.kind].range * 0.8);
    input.hit = !(me.keys & 1) && d < range && facing(me, target) > 0.93 && clear(hall, me, target);
  } else if (reaches(me, target)) {
    // Kto myśli o zamianie, ten nie macha, gdy pod pięść wszedł on sam z następnej tury.
    if (heir && isOpen(state, heir) && reaches(me, heir)) return input;
    if (mind.grab && me.combo === 0) input.grab = d < RULES.grabReach + RULES.hitRadius;
    else input.hit = true;
  }
  return input;
}

function think(mind: BotMind, state: SwapState, player: number, me: Body, armed: boolean, hall: Hall): void {
  const { skill } = mind;
  mind.thinkAt = state.tick + Math.floor(skill.thinkTicks * (0.7 + 0.6 * nextRandom(mind)));
  mind.target = chooseTarget(mind, state, player, me);
  mind.item = armed ? -1 : chooseItem(state, me, mind.target);
  mind.errorX = (nextRandom(mind) - 0.5) * 2 * skill.aimError;
  mind.errorY = (nextRandom(mind) - 0.5) * 2 * skill.aimError;
  if (state.tick >= mind.strafeUntil) {
    mind.strafe = nextRandom(mind) < 0.5 ? -1 : 1;
    mind.strafeUntil = state.tick + 50 + Math.floor(70 * nextRandom(mind));
  }
  // Kto zaczął serię, ten ją kończy.
  mind.hit = (me.combo > 0 && me.comboUntil > state.tick) || nextRandom(mind) < skill.eagerness;
  const prey = state.bodies[mind.target];
  // Najchętniej łapie kogoś, kto stoi blisko okna.
  const edge = prey && hall.exits.some((exit) => distance(prey, middle(hall, exit)) < HURL_RANGE) ? 2 : 1;
  mind.grab = nextRandom(mind) < skill.grabbing * edge;
  mind.patience = 12 + Math.floor(30 * nextRandom(mind));
}

/** Niesie kogoś i szuka, gdzie nim rzucić: najchętniej za okno, potem w tłum, a na końcu w ścianę. */
function carry(mind: BotMind, state: SwapState, player: number, me: Body, hall: Hall, input: Input): Input {
  const { next } = state.players[player]!;
  let best = -Infinity;
  let goal: Vec = { x: hall.width / 2, y: hall.height / 2 };
  let range = 0;
  const offer = (at: Vec, value: number, reach: number) => {
    const d = distance(me, at);
    // Obrót i dojście kosztują czas, a niesiony się wyrywa.
    const score = value - Math.max(0, d - reach) / 90 - (1 - facing(me, at)) * 0.6 - (clear(hall, me, at) ? 0 : 0.8);
    if (score > best) [best, goal, range] = [score, at, reach];
  };
  for (const exit of hall.exits) offer(middle(hall, exit), 3 * (0.4 + 0.6 * mind.skill.eagerness), HURL_RANGE);
  for (const b of state.bodies) {
    if (b === me || b.id === me.holds || !isOpen(state, b) || isSafe(state, b) || (mind.plans && b.id === next)) continue;
    offer(b, 1.5, 190);
  }
  turnTo(input, me, goal.x - me.x + mind.errorX * 60, goal.y - me.y + mind.errorY * 60);
  const d = distance(me, goal) || 1;
  if (d > range * 0.8) [input.moveX, input.moveY] = [(goal.x - me.x) / d, (goal.y - me.y) / d];
  const left = state.bodies[me.holds]!.holdUntil - state.tick;
  const ready = facing(me, goal) > 0.96 && d < range;
  // Warto poczekać z rzutem, aż będzie tuż przed zamianą.
  const early = mind.plans && ticksLeft(state) < left + 20 && ticksLeft(state) > 55;
  input.hit = !(me.keys & 1) && ((ready && !early) || left < mind.patience);
  return input;
}

const middle = (hall: Hall, exit: Exit): Vec => {
  const along = (exit.from + exit.to) / 2;
  return exit.side === 'top' ? { x: along, y: 0 } : { x: exit.side === 'left' ? 0 : hall.width, y: along };
};

/** Jak prosto patrzy na dane miejsce: 1 to dokładnie na wprost. */
function facing(me: Body, at: Vec): number {
  const d = distance(me, at) || 1;
  return ((at.x - me.x) * me.aimX + (at.y - me.y) * me.aimY) / d;
}

/** Obraca się w stronę celu płynnie, najwyżej o MAX_TURN na tick. */
function turnTo(input: Input, me: Body, x: number, y: number): void {
  const length = Math.sqrt(x * x + y * y);
  if (length < 1) return;
  let wantX = x / length;
  let wantY = y / length;
  // Cel dokładnie za plecami: najpierw bokiem, bo prosta droga prowadziłaby przez zero.
  if (wantX * me.aimX + wantY * me.aimY < -0.9) [wantX, wantY] = [-me.aimY, me.aimX];
  const turnX = wantX - me.aimX;
  const turnY = wantY - me.aimY;
  const turn = Math.min(TURN_RATE, MAX_TURN / Math.max(0.001, Math.sqrt(turnX * turnX + turnY * turnY)));
  input.lookX = me.aimX + turnX * turn;
  input.lookY = me.aimY + turnY * turn;
}

function smoothStep(mind: BotMind, input: Input): void {
  mind.goX += (input.moveX - mind.goX) * STEP_RATE;
  mind.goY += (input.moveY - mind.goY) * STEP_RATE;
  const small = mind.goX * mind.goX + mind.goY * mind.goY < STEP_MIN * STEP_MIN;
  [input.moveX, input.moveY] = small ? [0, 0] : [mind.goX, mind.goY];
}

/**
 * Kogo teraz obić: blisko, słabego, prowadzącego. Kto myśli o zamianie, ten nie rusza ciała, w które wejdzie,
 * a chętniej bije to, w które zaraz wejdzie prowadzący. Każde stracone tam serce to jego stracony punkt.
 */
function chooseTarget(mind: BotMind, state: SwapState, player: number, me: Body): number {
  const top = Math.max(...state.players.map((p) => p.points));
  const leader = state.players.find((p) => p.points === top && p.id !== player && top > 0);
  const { next } = state.players[player]!;
  // Im bliżej zamiany, tym ważniejsze jest, kto w kogo wejdzie.
  const late = 1 - ticksLeft(state) / RULES.turnTicks;
  let best = -1;
  let score = -Infinity;
  for (const body of state.bodies) {
    if (body === me || isDown(state, body) || isOut(state, body) || body.heldBy >= 0) continue;
    let value = -distance(me, body) / 80;
    if (!mind.skill.brute) {
      if (mind.plans && body.id === next) continue;
      // Kto padnie tuż przed zamianą, w tego ktoś wskoczy, a sprawca dostaje za to dodatkowe punkty.
      if (mind.plans && ticksLeft(state) < 170) value += (RULES.health - body.health) * 0.06;
      value += (RULES.health - body.health) * 0.09;
      if (leader && playerIn(state, body.id) === leader.id) value += 0.4;
      if (mind.plans && leader && leader.next === body.id) value += (0.4 + 0.12 * hearts(body)) * (0.4 + late);
      // W tłoku trudniej o czysty cios, a cała sala biłaby się w jednym kącie.
      for (const other of state.bodies) if (other !== body && other !== me && distance(other, body) < 90) value -= CROWD;
    }
    if (body.id === mind.target) value += 0.6;
    if (isSafe(state, body) || lies(state, body)) value -= 0.8;
    if (value > score) [best, score] = [body.id, value];
  }
  return best;
}

function chooseItem(state: SwapState, me: Body, target: number): number {
  const enemy = state.bodies[target];
  let near = enemy ? Math.min(220, distance(me, enemy) * 0.85) : 260;
  let best = -1;
  for (const item of state.items) {
    if (!isFree(state, item) || distance(me, item) >= near) continue;
    [best, near] = [item.id, distance(me, item)];
  }
  return best;
}

/** Każde zagrożenie bot ocenia raz: zauważył albo nie. */
function dodges(mind: BotMind, state: SwapState, me: Body, hall: Hall): boolean {
  if (state.tick < me.dashReadyAt || isSafe(state, me) || lies(state, me)) return false;
  let threat = '';
  for (const b of state.bodies) {
    if (b === me) continue;
    if (b.punchAt >= state.tick && b.strong && reaches(b, me)) threat = `m${b.id}:${b.punchAt}`;
    if (b.grabAt >= state.tick && reaches(b, me, RULES.grabReach)) threat = `c${b.id}:${b.grabAt}`;
    // Dwa razy dostał z rzędu, więc zaraz będzie mocny.
    if (me.stunnedUntil > state.tick && b.combo === 2 && b.comboUntil > state.tick && reaches(b, me)) threat = `s${b.id}:${b.comboUntil}`;
  }
  for (const i of state.items) {
    if (i.thrower < 0 || i.from === me.id) continue;
    const { speed, radius } = ITEMS[i.kind];
    const dx = me.x - i.x;
    const dy = me.y - i.y;
    const along = (dx * i.vx + dy * i.vy) / speed;
    if (along > 0 && along < 170 && dx * dx + dy * dy - along * along < (RULES.hitRadius + radius) * (RULES.hitRadius + radius)) threat = `r${i.id}:${i.from}`;
  }
  if (!threat || threat === mind.seen) return false;
  mind.seen = threat;
  // Unik w stronę okna skończyłby się na dworze.
  const far = RULES.dashSpeed * RULES.dashTicks;
  const landing = (side: number): Vec => ({ x: me.x - me.aimY * side * far, y: me.y + me.aimX * side * far });
  if (openingAt(hall, landing(mind.strafe)) >= 0) mind.strafe = -mind.strafe;
  return openingAt(hall, landing(mind.strafe)) < 0 && nextRandom(mind) < mind.skill.dodgeChance;
}

function avoid(input: Input, state: SwapState, me: Body, hall: Hall): void {
  for (const p of [...hall.pillars, ...hall.tables.filter((_, i) => state.tables[i]), ...state.puddles.map((q) => ({ x: q.x, y: q.y, r: RULES.puddleRadius * 0.6 }))]) {
    const dx = p.x - me.x;
    const dy = p.y - me.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const ahead = (dx * input.moveX + dy * input.moveY) / d;
    if (d > p.r + RULES.bodyRadius + 34 || ahead < 0.35) continue;
    const side = dx * input.moveY - dy * input.moveX > 0 ? 1 : -1;
    input.moveX += (-dy / d) * side * 1.1 - (dx / d) * 0.5;
    input.moveY += (dx / d) * side * 1.1 - (dy / d) * 0.5;
  }
}

/** Czy między nimi nie stoi popiersie. */
function clear(hall: Hall, a: Vec, b: Vec): boolean {
  const d = distance(a, b) || 1;
  const nx = (b.x - a.x) / d;
  const ny = (b.y - a.y) / d;
  return hall.pillars.every((p) => {
    const along = between((p.x - a.x) * nx + (p.y - a.y) * ny, 0, d);
    return distance(p, { x: a.x + nx * along, y: a.y + ny * along }) > p.r + 18;
  });
}
