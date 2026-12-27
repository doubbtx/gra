import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import { CORK_SPEED, WEAPONS, type WeaponKey } from '../data/weapons.ts';
import { distance, gone, guards, hatRange, hatReady, isOpen, isSafe, lies, openingAt, reaches, swings, takers, weaponOf } from './brawl.ts';
import type { Body, Hall, Input, SwapState, Vec } from './types.ts';

export type BotSkill = {
  /** Co ile ticków bot zmienia zdanie. */
  thinkTicks: number;
  /** Tyle ticków po zamianie szuka samego siebie. */
  lostTicks: number;
  aimError: number;
  /** Szansa, że zauważy zamach, korek albo lecącą czapkę. */
  dodgeChance: number;
  /** Szansa, że w zasięgu od razu uderzy, a nie dopiero przy następnej myśli. */
  eagerness: number;
  /** Szansa, że rzuci czapką z głową, czyli w kogoś, kto ma lepiej. Bez tego rzuca w kogokolwiek. */
  foresight: number;
  /** Czy w ogóle rzuca czapką. */
  hats: boolean;
};

/** Głowa jednego gracza. Przechodzi razem z nim do nowego ciała. */
export type BotMind = {
  skill: BotSkill;
  rng: number;
  /** Broń, którą chce wziąć, i kiedy się na nią zdecyduje. */
  pick: number;
  pickAt: number;
  /** Ciało, w którym się ostatnio widział. */
  body: number;
  /** Ciało, z którego sam wyskoczył. Zna je najlepiej, więc wie, że wystarczy je dobić. */
  old: number;
  thinkAt: number;
  lostUntil: number;
  target: number;
  /** W kogo rzuca czapką albo -1. */
  victim: number;
  /** W którą stronę okrąża cel i do kiedy. */
  strafe: number;
  strafeUntil: number;
  /** Wygładzony krok, żeby nie dreptał w miejscu. */
  goX: number;
  goY: number;
  errorX: number;
  errorY: number;
  /** Ostatnie zagrożenie, które już ocenił. */
  seen: string;
  hit: boolean;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({
  skill, rng: seed | 0, pick: -1, pickAt: 0, body: -1, old: -1, thinkAt: 0, lostUntil: 0, target: -1, victim: -1, strafe: 1, strafeUntil: 0, goX: 0, goY: 0, errorX: 0, errorY: 0, seen: '', hit: false,
});

/** Z jakiej odległości bot bije daną bronią. Z halabardą trzyma się dalej, bo z bliska nie trafia. */
const IDEAL: Record<WeaponKey, number> = { pan: 84, sabre: 82, halberd: 150, hammer: 84, champagne: 270, lid: 72 };
/** Ile bot daje za daną broń, licząc w sercach. */
const WORTH: Record<Hall['key'], Record<WeaponKey, number>> = {
  ballroom: { pan: 0.3, sabre: 0.3, halberd: 0.2, hammer: 0, champagne: 0.1, lid: -0.2 },
  // Na dachu liczy się to, co daleko odrzuca.
  roof: { pan: 0.7, sabre: 0, halberd: 0.1, hammer: 0.4, champagne: -0.4, lid: -0.2 },
};
/** Po ciosie odskakuje na taką odległość, dopóki ręka nie jest prawie gotowa. */
const BACK = 150;
const BACK_TICKS = 16;
/** O tyle mniej kusi cel za każdego, kto już przy nim stoi. */
const CROWD = 0.2;
/** Jak mocno bot trzyma się środka sali. Bez tego odrzut spychał wszystkich pod ściany. */
const CENTRE = 0.4;
/** Na dachu od tylu jednostek przed krawędzią bot cofa się ze strachu, a kogoś tak blisko krawędzi sam chętnie spycha. */
const BRINK = 120;
const FEAR = 1.1;
const SHOVE = 1.1;
/** Najszybszy obrót na tick, około 7 stopni. Człowiek nie kręci się jak bąk, więc bot też nie. */
const MAX_TURN = 0.13;
const TURN_RATE = 0.3;
/** Jak szybko krok nadąża za zamiarem i jak mały zamiar bot pomija. */
const STEP_RATE = 0.16;
const STEP_MIN = 0.22;
/** O tyle serc lepiej musi mieć ktoś, żeby opłacało się oddać za niego czapkę. */
const BARGAIN = 0.95;

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function botInput(mind: BotMind, state: SwapState, player: number, hall: Hall): Input {
  const input: Input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, hit: false, hat: false, dash: false, pick: -1 };
  const { skill } = mind;
  const { tick } = state;
  if (state.phase === 'choose') {
    input.pick = choose(mind, state, player);
    return input;
  }
  const me = state.bodies[state.players[player]!.body]!;
  if (state.phase !== 'play') return input;
  if (mind.body !== me.id) {
    // Obudził się w kimś innym i najpierw musi się znaleźć. Kto sam rzucił czapką, ten wie, dokąd leci.
    if (mind.body >= 0) mind.lostUntil = tick + (mind.victim === me.id ? 0 : RULES.swapTicks + Math.floor(skill.lostTicks * (0.6 + 0.8 * nextRandom(mind))));
    Object.assign(mind, { old: mind.victim === me.id ? mind.body : -1, body: me.id, target: -1, victim: -1, thinkAt: 0, goX: 0, goY: 0 });
  }
  if (tick < mind.lostUntil || gone(state, me) || lies(state, me) || me.flightUntil > tick) return input;

  if (tick >= mind.thinkAt) think(mind, state, player, me, hall);
  if (dodges(mind, state, player, me, hall)) {
    input.dash = true;
    // W bok, bo tam ani młot, ani czapka nie sięgają.
    input.moveX = -me.aimY * mind.strafe;
    input.moveY = me.aimX * mind.strafe;
    return input;
  }
  const target = state.bodies[mind.target];
  if (!target) return input;
  const weapon = weaponOf(me);
  const victim = hatReady(state, player) && !swings(state, me) ? state.bodies[mind.victim] : undefined;
  const throwing = victim && isOpen(state, victim) && !isSafe(state, victim) ? victim : undefined;

  const mark = throwing ?? target;
  const d = distance(me, mark) || 1;
  // Czapka i korek lecą, więc celuje się w miejsce, w którym cel dopiero będzie.
  const speed = throwing ? RULES.hat.speed : weapon.shape === 'shot' ? CORK_SPEED : 0;
  const lead = speed ? (d / speed) * 0.8 * skill.eagerness : 0;
  turnTo(input, me, mark.x + mark.vx * lead - me.x + mind.errorX * d, mark.y + mark.vy * lead - me.y + mind.errorY * d);

  const gap = distance(me, target) || 1;
  const toX = (target.x - me.x) / gap;
  const toY = (target.y - me.y) / gap;
  const ideal = IDEAL[weapon.key];
  // Po ciosie odskakuje, a z gotową bronią trzyma odległość, z której trafia.
  const tired = !swings(state, me) && me.readyAt - tick > BACK_TICKS;
  const want = tired ? between((gap - Math.max(BACK, ideal)) / 40, -0.9, 0.2) : between((gap - ideal * 0.92) / 25, -0.9, 1);
  const around = between((ideal * 2 - gap) / ideal, 0.1, tired ? 0.6 : 0.35);
  input.moveX = toX * want - toY * mind.strafe * around + (1 - (2 * me.x) / hall.width) * CENTRE;
  input.moveY = toY * want + toX * mind.strafe * around + (1 - (2 * me.y) / hall.height) * CENTRE;
  if (hall.open) fear(input, me, hall, skill);
  avoid(input, state, me, hall);
  smoothStep(mind, input);

  if (throwing) {
    input.hat = facing(me, throwing) > 0.97 && d < hatRange(state, player) * 0.85 && clear(hall, me, throwing) && !guards(state, throwing);
    return input;
  }
  if (!mind.hit || !isOpen(state, target) || isSafe(state, target)) return input;
  if (weapon.shape === 'shot') input.hit = gap < weapon.reach * 0.7 && clear(hall, me, target);
  // Długi zamach zaczyna się wcześniej, bo cel jeszcze podejdzie.
  else input.hit = reaches(me, target) || (weapon.windup > 24 && gap < weapon.reach + weapon.wide + 25);
  return input;
}

/** Bierze to, co wylosował, a gdy ktoś był szybszy, pierwszą wolną. */
function choose(mind: BotMind, state: SwapState, player: number): number {
  if (mind.pick < 0) {
    mind.pick = Math.floor(nextRandom(mind) * WEAPONS.length);
    mind.pickAt = 50 + Math.floor(200 * nextRandom(mind));
  }
  const { pick } = state.players[player]!;
  if (pick >= 0 || state.tick < mind.pickAt) return pick;
  for (let i = 0; i < WEAPONS.length && takers(state, mind.pick) >= RULES.sameWeapon; i++) mind.pick = (mind.pick + 1) % WEAPONS.length;
  return mind.pick;
}

function think(mind: BotMind, state: SwapState, player: number, me: Body, hall: Hall): void {
  const { skill } = mind;
  mind.thinkAt = state.tick + Math.floor(skill.thinkTicks * (0.7 + 0.6 * nextRandom(mind)));
  mind.target = chooseTarget(mind, state, player, me, hall);
  mind.victim = skill.hats && hatReady(state, player) ? chooseVictim(mind, state, player, me, hall) : -1;
  mind.errorX = (nextRandom(mind) - 0.5) * 2 * skill.aimError;
  mind.errorY = (nextRandom(mind) - 0.5) * 2 * skill.aimError;
  if (state.tick >= mind.strafeUntil) {
    mind.strafe = nextRandom(mind) < 0.5 ? -1 : 1;
    mind.strafeUntil = state.tick + 50 + Math.floor(70 * nextRandom(mind));
  }
  mind.hit = nextRandom(mind) < skill.eagerness;
}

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

/** Jak daleko jest najbliższa krawędź. */
const brink = (hall: Hall, at: Vec): number => Math.min(at.x, at.y, hall.width - at.x, hall.height - at.y);

/** Przy krawędzi dachu lepszy gracz wcześniej wraca na środek. */
function fear(input: Input, me: Body, hall: Hall, skill: BotSkill): void {
  const push = (deep: number) => Math.max(0, 1 - deep / BRINK) * FEAR * (0.4 + 0.6 * skill.foresight);
  input.moveX += push(me.x) - push(hall.width - me.x);
  input.moveY += push(me.y) - push(hall.height - me.y);
}

function smoothStep(mind: BotMind, input: Input): void {
  mind.goX += (input.moveX - mind.goX) * STEP_RATE;
  mind.goY += (input.moveY - mind.goY) * STEP_RATE;
  const small = mind.goX * mind.goX + mind.goY * mind.goY < STEP_MIN * STEP_MIN;
  [input.moveX, input.moveY] = small ? [0, 0] : [mind.goX, mind.goY];
}

/** Kogo teraz obić: blisko, słabego, prowadzącego. */
function chooseTarget(mind: BotMind, state: SwapState, player: number, me: Body, hall: Hall): number {
  const top = Math.max(...state.players.map((p) => p.points));
  const leader = state.players.find((p) => p.points === top && p.id !== player && top > 0);
  let best = -1;
  let score = -Infinity;
  for (const body of state.bodies) {
    if (body === me || gone(state, body)) continue;
    let value = -distance(me, body) / 80 + (RULES.health - body.health) * 0.7;
    if (leader?.body === body.id) value += 0.3;
    if (body.id === mind.old) value += mind.skill.foresight;
    // Spycha się tego, kto stoi bliżej krawędzi niż ja.
    if (hall.open) value += Math.max(0, 1 - brink(hall, body) / BRINK) * (brink(hall, body) < brink(hall, me) ? SHOVE : 0) * mind.skill.foresight;
    // W tłoku trudniej o czysty cios, a cała sala biłaby się w jednym kącie.
    for (const other of state.bodies) if (other !== body && other !== me && distance(other, body) < 90) value -= CROWD;
    // Na pokrywę idzie się tylko wtedy, gdy nie ma nikogo lepszego.
    if (guards(state, body) && weaponOf(me).shape !== 'slam') value -= 0.5;
    if (body.id === mind.target) value += 0.6;
    if (isSafe(state, body) || lies(state, body)) value -= 0.8;
    if (value > score) [best, score] = [body.id, value];
  }
  return best;
}

/** W kogo rzucić czapką. Kto myśli, ten rzuca dopiero wtedy, gdy ktoś ma więcej serc albo lepszą broń. */
function chooseVictim(mind: BotMind, state: SwapState, player: number, me: Body, hall: Hall): number {
  const smart = nextRandom(mind) < mind.skill.foresight;
  let best = -1;
  let score = smart ? BARGAIN : -Infinity;
  if (!smart && nextRandom(mind) > 0.12) return -1;
  for (const body of state.bodies) {
    const d = distance(me, body);
    if (body === me || !isOpen(state, body) || isSafe(state, body) || d > hatRange(state, player) * 0.8 || guards(state, body) || !clear(hall, me, body)) continue;
    const gain = body.health - me.health + WORTH[hall.key][weaponOf(body).key] - WORTH[hall.key][weaponOf(me).key] - (smart ? d / 1400 : d / 200);
    if (gain > score) [best, score] = [body.id, gain];
  }
  return best;
}

/** Każde zagrożenie bot ocenia raz: zauważył albo nie. */
function dodges(mind: BotMind, state: SwapState, player: number, me: Body, hall: Hall): boolean {
  if (state.tick < me.dashReadyAt || isSafe(state, me)) return false;
  let threat = '';
  for (const b of state.bodies) {
    if (b === me || !swings(state, b)) continue;
    // Przed długim zamachem odskakuje się dopiero na końcu, bo inaczej bijący zdąży się obrócić.
    if (b.strikeAt - state.tick <= 11 && reaches(b, me) && !guards(state, me)) threat = `b${b.id}:${b.strikeAt}`;
  }
  const comes = (at: { x: number; y: number; vx: number; vy: number }, radius: number): boolean => {
    const speed = Math.sqrt(at.vx * at.vx + at.vy * at.vy) || 1;
    const dx = me.x - at.x;
    const dy = me.y - at.y;
    const along = (dx * at.vx + dy * at.vy) / speed;
    return along > 0 && along < 170 && dx * dx + dy * dy - along * along < (RULES.hitRadius + radius) * (RULES.hitRadius + radius);
  };
  state.hats.forEach((hat, i) => {
    if (hat.mode !== 'fly' || hat.from === me.id || i === player || !comes(hat, RULES.hat.radius)) return;
    // Z ostatnim sercem dobrze jest dać się zamienić.
    if (mind.skill.foresight > 0.5 && me.health < state.bodies[state.players[i]!.body]!.health) return;
    threat = `c${i}:${hat.readyAt}`;
  });
  state.corks.forEach((cork, i) => {
    if (cork.by >= 0 && i !== me.id && comes(cork, 9) && !guards(state, me)) threat = `k${i}:${state.bodies[i]!.readyAt}`;
  });
  if (!threat || threat === mind.seen) return false;
  mind.seen = threat;
  // Unik w stronę okna skończyłby się na dworze.
  const far = RULES.dashSpeed * RULES.dashTicks;
  const landing = (side: number): Vec => ({ x: me.x - me.aimY * side * far, y: me.y + me.aimX * side * far });
  if (openingAt(hall, landing(mind.strafe)) >= 0) mind.strafe = -mind.strafe;
  return openingAt(hall, landing(mind.strafe)) < 0 && nextRandom(mind) < mind.skill.dodgeChance;
}

function avoid(input: Input, state: SwapState, me: Body, hall: Hall): void {
  for (const p of [...hall.pillars, ...hall.tables.filter((_, i) => !state.tables[i])]) {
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
