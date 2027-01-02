import type { BotSkill } from '../data/bots.ts';
import {
  BALL, CANNON, CHASSIS, CLAWS, COIL, COMBOS, DRILL, FIST, FLAME, FRONT, GUN, HARPOON, MAGNET, MINES, MORTAR, OIL, PROD, REAR, ROCKET, ROLLER, ROOF, SAW, SLOTS, SMOKE, SOUP, SPIKES, SPRING, TOOLS, WATER, WEDGE,
} from '../data/parts.ts';
import { RULES as R } from '../data/rules.ts';
import { BARREL, GRILL, MACHINES } from '../data/yards.ts';
import { inZone, machinesOf, phaseOf, works } from './machines.ts';
import { bare, driveOf, floats, fullHp, gap, halfOf, has, IDLE_INPUT, isIn, pilesOf, ray, smokeAt, standing, wholeOf } from './scrap.ts';
import type { Input, Player, ScrapState } from './types.ts';

type Point = { x: number; y: number };

export type BotMind = {
  skill: BotSkill;
  rng: number;
  /** Auto, które chce mieć, i numer bitwy, na którą je wymyślił. */
  want: number[];
  battle: number;
  next: number;
  target: number;
  chosen: number;
  /** Od którego ticku ma okazję do strzału. */
  seen: number;
  near: number;
  error: number;
  shaken: number;
  /** Cofanie po zaklinowaniu: do kiedy i w którą stronę. */
  back: number;
  side: number;
  stuck: number;
  way: number;
  /** Przejażdżka: do kiedy jedzie byle gdzie i dokąd. */
  roam: number;
  spot: Point;
  /** Przycisk, do którego jedzie, i do kiedy mu się chce. */
  lever: Point | null;
  tired: number;
  /** Gdzie ostatnio widział cel. */
  saw: { x: number; y: number; vx: number; vy: number; at: number; who: number };
  /** Ruch korbą, na który czeka, i kiedy go zrobi. */
  stroke: number;
  hands: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed >>> 0, want: [], battle: -1, next: 40, target: -1, chosen: -999, seen: 0, near: 0, error: 0, shaken: 0, back: 0, side: 1, stuck: 0, way: 0, roam: 0, spot: { x: 0, y: 0 }, lever: null, tired: 0, saw: { x: 0, y: 0, vx: 0, vy: 0, at: -999, who: -1 }, stroke: -1, hands: 0 });

function random(mind: BotMind): number {
  mind.rng = (Math.imul(mind.rng, 1664525) + 1013904223) >>> 0;
  return mind.rng / 4294967296;
}

/** Auto na tę bitwę. Przy wymianie zmienia najwyżej tyle części, ile wolno. */
function design(state: ScrapState, mind: BotMind, p: Player): number[] {
  const pickOf = (slot: number) => state.offer[slot]![Math.floor(random(mind) * 3)]!;
  const possible = COMBOS.filter(({ parts }) => parts.every(([slot, part]) => state.offer[slot]!.includes(part)) && parts.filter(([slot, part]) => p.base[slot] !== part).length <= p.swaps);
  const want = state.battle ? [...p.base] : SLOTS.map((_, slot) => pickOf(slot));
  if (possible.length && random(mind) < mind.skill.combo) for (const [slot, part] of possible[Math.floor(random(mind) * possible.length)]!.parts) want[slot] = part;
  // Resztę wymian zużywa na chybił trafił.
  if (state.battle) for (let left = p.swaps - want.filter((part, slot) => part !== p.base[slot]).length; left > 0; left--) {
    const slot = Math.floor(random(mind) * SLOTS.length);
    if (random(mind) < 0.6 && want[slot] === p.base[slot] && !COMBOS.some(({ parts }) => parts.some(([at]) => at === slot) && parts.every(([at, part]) => want[at] === part))) want[slot] = pickOf(slot);
  }
  return want;
}

function build(state: ScrapState, mind: BotMind, p: Player): Input {
  if (mind.battle !== state.battle) {
    mind.battle = state.battle;
    mind.want = design(state, mind, p);
    mind.next = state.tick + 50 + Math.floor(random(mind) * 120);
  }
  if (p.done || state.tick < mind.next) return IDLE_INPUT;
  mind.next = state.tick + 20 + Math.floor(random(mind) * 60);
  const slot = mind.want.findIndex((part, at) => p.car[at] !== part);
  if (slot < 0) return { ...IDLE_INPUT, done: true };
  return { ...IDLE_INPUT, pick: 1 + slot * 3 + state.offer[slot]!.indexOf(mind.want[slot]!) };
}

function choose(state: ScrapState, mind: BotMind, id: number): number {
  const p = state.players[id]!;
  let best = -1;
  let least = Infinity;
  state.players.forEach((q, other) => {
    if (other === id || !isIn(q)) return;
    let cost = gap(p, q) + random(mind) * 14 + (q.hp / fullHp(q)) * (mind.skill.clever ? 50 : 21);
    // Kogoś, przy kim już ktoś jest, zostawia w spokoju. Inaczej wszyscy zjeżdżali się w jedną kupę.
    state.players.forEach((o, k) => {
      if (k !== id && k !== other && isIn(o) && gap(o, q) < 13 && gap(o, q) < gap(p, q)) cost += 16;
    });
    if (p.foe === other) cost -= 14;
    if (p.hooked === other) cost -= 40;
    if (mind.skill.clever && state.tick < q.tipped) cost -= 12;
    if (mind.skill.clever && bare(q)) cost -= 14;
    if (mind.skill.clever && q.stall) cost -= 10;
    if (mind.skill.clever && has(p, FRONT, FLAME) && state.tick < q.oily) cost -= 8;
    if (mind.skill.clever && has(p, FRONT, PROD) && state.tick < q.wet) cost -= 10;
    if (mind.skill.clever) {
      // Woli kogoś odwróconego bokiem albo tyłem, stojącego i już przez siebie obitego.
      const d = gap(p, q) || 1;
      cost += (((p.x - q.x) * q.hx + (p.y - q.y) * q.hy) / d) * 12 - (1 - q.hp / fullHp(q)) * 12 + Math.sqrt(q.vx * q.vx + q.vy * q.vy) * 12;
    }
    if (cost < least) [best, least] = [other, cost];
  });
  return best;
}

/** Czy ktoś zaraz wjedzie w `p`. */
function charging(p: Player, other: Player): boolean {
  const d = gap(p, other) || 1;
  const [x, y] = [(p.x - other.x) / d, (p.y - other.y) / d];
  return d < 10 && other.hx * x + other.hy * y > 0.85 && (other.vx - p.vx) * x + (other.vy - p.vy) * y > 0.09;
}

/** Kierownica w stronę punktu. */
function steerTo(p: Player, goal: Point): number {
  const d = gap(p, goal) || 1;
  const cross = ((goal.x - p.x) * p.hy - (goal.y - p.y) * p.hx) / d;
  const ahead = ((goal.x - p.x) * p.hx + (goal.y - p.y) * p.hy) / d;
  if (ahead < 0) return cross >= 0 ? 1 : -1;
  return Math.max(-1, Math.min(1, cross * 3.2));
}

/** Omija sterty, ściany, a bystry także miny, ogień i cień z dźwigu. */
function dodge(state: ScrapState, mind: BotMind, id: number, goal: Point): Point {
  const p = state.players[id]!;
  const half = halfOf(state) - 2.6;
  const d = gap(p, goal) || 1;
  const [x, y] = [(goal.x - p.x) / d, (goal.y - p.y) / d];
  const things = pilesOf(state).filter((pile) => standing(pile, half + 3)).map((pile) => ({ x: pile.x, y: pile.y, r: pile.r + 1.5 }));
  for (const barrel of state.barrels) things.push({ x: barrel.x, y: barrel.y, r: BARREL.r + 1.4 });
  machinesOf(state).forEach((machine, k) => {
    // Słaby ucieka dopiero, gdy maszyna już działa, a bystry słyszy syrenę.
    const { phase } = phaseOf(state, k);
    if (phase === 'idle' || (phase === 'warn' && !mind.skill.clever) || inZone(machine, p, 1)) return;
    const { long } = MACHINES[machine.kind]!;
    if (machine.kind !== GRILL) things.push({ x: machine.x, y: machine.y, r: long + 1.2 });
    else for (const k of [-0.7, 0, 0.7]) things.push({ x: machine.x + machine.hx * long * k, y: machine.y + machine.hy * long * k, r: 3.2 });
  });
  if (mind.skill.clever) {
    for (const spot of state.spots) if (!floats(p) && spot.kind !== 'smoke' && !(spot.kind === 'mine' && spot.by === id)) things.push({ x: spot.x, y: spot.y, r: spot.r + 0.4 });
    for (const junk of state.junk) things.push({ x: junk.x, y: junk.y, r: R.crane.r + 1.2 });
  }
  let near = Math.min(d, 11);
  let aside: Point | null = null;
  for (const thing of things) {
    const along = (thing.x - p.x) * x + (thing.y - p.y) * y;
    const off = (thing.x - p.x) * y - (thing.y - p.y) * x;
    if (along < 0.5 || along - thing.r > near || Math.abs(off) > thing.r + 1.2) continue;
    near = along - thing.r;
    const way = off > 0 ? -1 : 1;
    aside = { x: thing.x + y * way * (thing.r + 2.2), y: thing.y - x * way * (thing.r + 2.2) };
  }
  const to = aside ?? goal;
  return { x: Math.max(-half, Math.min(half, to.x)), y: Math.max(-half, Math.min(half, to.y)) };
}

/** Przycisk w pobliżu, przy którego maszynie ktoś właśnie stoi. */
function leverFor(state: ScrapState, mind: BotMind, id: number): Point | null {
  const p = state.players[id]!;
  let best: Point | null = null;
  let near = mind.skill.clever ? 15 : 11;
  machinesOf(state).forEach((machine, k) => {
    if (state.tick < state.machines[k]!.next || !works(state, machine) || inZone(machine, p, 1)) return;
    if (!state.players.some((q, other) => other !== id && isIn(q) && inZone(machine, q, 1.5))) return;
    for (const [x, y] of machine.buttons) {
      const d = gap(p, { x, y });
      if (d < near && works(state, { x, y })) [best, near] = [{ x, y }, d];
    }
  });
  return best;
}

/** Ucieka spod maszyny, która już wyje. */
function escape(state: ScrapState, mind: BotMind, p: Player): Point | null {
  if (!mind.skill.clever) return null;
  const k = machinesOf(state).findIndex((machine, at) => phaseOf(state, at).phase !== 'idle' && works(state, machine) && inZone(machine, p, 1.2));
  if (k < 0) return null;
  const { x, y, hx, hy, kind } = machinesOf(state)[k]!;
  if (kind === GRILL) {
    const way = (p.x - x) * hy - (p.y - y) * hx >= 0 ? 1 : -1;
    return { x: p.x + hy * way * 8, y: p.y - hx * way * 8 };
  }
  // Najszybciej jest tam, dokąd już patrzy maska.
  const out = (p.x - x) * p.hx + (p.y - y) * p.hy > -1 ? 1 : -1;
  return { x: p.x + p.hx * out * 12, y: p.y + p.hy * out * 12 };
}

function crane(state: ScrapState, mind: BotMind, id: number): Input {
  const p = state.players[id]!;
  if (state.tick >= mind.chosen + 200 || !state.players[mind.target] || !isIn(state.players[mind.target]!)) {
    mind.chosen = state.tick;
    mind.target = choose(state, mind, id);
  }
  const q = state.players[mind.target];
  if (!q) return IDLE_INPUT;
  const ahead = R.crane.fall * (mind.skill.clever ? 0.6 : 0.35);
  const goal = { x: q.x + q.vx * ahead, y: q.y + q.vy * ahead };
  return { ...IDLE_INPUT, x: goal.x / wholeOf(state), y: goal.y / wholeOf(state), roof: gap(p, goal) < (mind.skill.clever ? 1 : 2.4) };
}

/** Najbliższa maszyna, pod którą warto kogoś podrzucić. */
function delivery(state: ScrapState, p: Player): Point | null {
  let best: Point | null = null;
  let near = 24;
  machinesOf(state).forEach((machine) => {
    const d = gap(p, machine);
    if (d < near && works(state, machine)) [best, near] = [{ x: machine.x, y: machine.y }, d];
  });
  return best;
}

/** Kręci korbą: bystry prawie zawsze w rytm, słaby co drugi raz. */
function crank(mind: BotMind, p: Player, tick: number): boolean {
  if (mind.stroke !== p.crankAt) {
    mind.stroke = p.crankAt;
    mind.hands = p.crankAt + R.stall.beat + Math.round((random(mind) * 2 - 1) * (mind.skill.clever ? 8 : 15));
  }
  return tick + 1 === mind.hands;
}

export function botInput(mind: BotMind, state: ScrapState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  const { tick } = state;
  if (state.phase === 'build') return build(state, mind, p);
  if (state.phase !== 'fight' || skill.odd === 'still') return IDLE_INPUT;
  if (!isIn(p)) return crane(state, mind, id);
  if (skill.odd === 'blind' || skill.odd === 'spam') {
    if (tick >= mind.chosen + 70) {
      mind.chosen = tick;
      mind.way = random(mind) * 2 - 1;
      mind.side = random(mind) < 0.2 ? -1 : 1;
    }
    const spam = skill.odd === 'spam';
    return { ...IDLE_INPUT, gas: mind.side, steer: mind.way, x: p.hx, y: p.hy, roof: spam, front: spam, rear: spam };
  }

  if (tick >= mind.chosen + 170 || !state.players[mind.target] || !isIn(state.players[mind.target]!)) {
    mind.chosen = tick;
    mind.target = choose(state, mind, id);
    if (random(mind) < skill.roam) {
      mind.roam = tick + 50 + Math.floor(random(mind) * 90);
      mind.spot = { x: (random(mind) * 2 - 1) * halfOf(state) * 0.8, y: (random(mind) * 2 - 1) * halfOf(state) * 0.8 };
    }
    mind.lever = random(mind) < skill.lever ? leverFor(state, mind, id) : null;
    mind.tired = tick + 150;
  }
  if (tick >= mind.shaken) {
    mind.shaken = tick + skill.shake;
    mind.error = (random(mind) + random(mind) - 1) * skill.error;
  }
  if (skill.clever && !skill.odd) {
    // Ktoś pędzi na niego z boku albo z tyłu: odwraca się do niego maską.
    const rush = state.players.findIndex((other, k) => k !== id && isIn(other) && charging(p, other));
    if (rush >= 0 && rush !== mind.target) {
      mind.target = rush;
      mind.chosen = tick - 110;
    }
  }
  const q = state.players[mind.target];
  if (!q) return IDLE_INPUT;
  const d = gap(p, q) || 1;
  // Przez szybę w grochówce widzi tylko od czasu do czasu i byle jak.
  const dirty = tick < p.blind;
  if (tick >= mind.saw.at + skill.lag + (dirty ? 50 : 0) || mind.saw.who !== mind.target) mind.saw = { x: q.x, y: q.y, vx: q.vx, vy: q.vy, at: tick, who: mind.target };
  const { saw } = mind;
  const nose = ((q.x - p.x) * p.hx + (q.y - p.y) * p.hy) / d;
  const behind = state.players.some((other, k) => k !== id && isIn(other) && gap(p, other) < 13 && ((other.x - p.x) * p.hx + (other.y - p.y) * p.hy) / gap(p, other) < -0.7);
  const input: Input = { ...IDLE_INPUT, gas: 1 };

  // Dokąd jedzie: z bronią na styk prosto w cel, bez niej trzyma się z daleka i krąży.
  const contact = p.parts[FRONT]! > 0 || p.car[CHASSIS] === ROLLER;
  const coward = skill.odd === 'coward';
  const hurt = skill.clever && p.hp < fullHp(p) * 0.2 && !contact;
  let goal: Point;
  if (tick < mind.roam) goal = mind.spot;
  else if (coward || hurt) goal = { x: p.x * 2 - q.x, y: p.y * 2 - q.y };
  else if (contact) {
    // Z bliska celuje prosto w niego, inaczej przejechałby mu przed maską.
    const ahead = skill.clever && d < 7 ? 4 : Math.min(40, d / 0.35) * (skill.clever ? 0.7 : 0.35);
    goal = { x: saw.x + saw.vx * ahead, y: saw.y + saw.vy * ahead };
    // Odsłonięty bak: celuje w zderzak, a nie w środek auta.
    if (skill.clever && bare(q) && d < 14) goal = { x: goal.x - q.hx * 2.2, y: goal.y - q.hy * 2.2 };
  } else {
    const off = d < 11 ? -1 : d > 20 ? 1 : 0.1;
    goal = { x: p.x + ((q.x - p.x) / d) * off * 12 + ((q.y - p.y) / d) * 10 * mind.side, y: p.y + ((q.y - p.y) / d) * off * 12 - ((q.x - p.x) / d) * 10 * mind.side };
  }
  if (mind.lever && !coward) {
    if (tick >= mind.tired || gap(p, mind.lever) < 1.4) mind.lever = null;
    else goal = mind.lever;
  }
  goal = escape(state, mind, p) ?? goal;
  // Złapanego w szczypce bystry wiezie pod najbliższą maszynę.
  if (skill.clever && p.grab >= 0) goal = delivery(state, p) ?? goal;
  const half = halfOf(state) - 3;
  if (Math.max(Math.abs(goal.x), Math.abs(goal.y)) > half + 4) goal = { x: goal.x * 0.3 + q.hy * 5, y: goal.y * 0.3 - q.hx * 5 };
  const to = dodge(state, mind, id, goal);
  input.steer = steerTo(p, to);
  // Za ostry zakręt na pełnym gazie to kółko w miejscu.
  if (Math.abs(input.steer) > 0.95 && gap(p, to) < 7 && p.vx * p.hx + p.vy * p.hy > 0.14) input.gas = 0;

  const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
  const pressing = contact && d < 4.6 && nose > 0.7;
  mind.stuck = speed < 0.04 && !pressing ? mind.stuck + 1 : 0;
  if (mind.stuck > 40) {
    mind.back = tick + 45;
    mind.stuck = 0;
    mind.side = -mind.side;
  }
  // Po zderzeniu cofa się i nabiera rozpędu, jeśli ma broń na rozpęd.
  if (pressing && speed < 0.05 && (has(p, FRONT, SPIKES) || has(p, FRONT, WEDGE) || (skill.clever && tick < p.waits[FRONT]!)) && tick > mind.back + 60) mind.back = tick + 55;
  // Z kulą na łańcuchu gąsienice kręcą bączka, a reszta ostro skręca tuż przed celem.
  if (has(p, REAR, BALL) && d < 7.5 && tick >= mind.back && (skill.clever || d < 5) && !(contact && nose > 0.8 && d < 4.6)) {
    input.steer = mind.side > 0 ? 1 : -1;
    if (driveOf(p).pivot) input.gas = 0.2;
  }
  if (tick < mind.back) {
    input.gas = -1;
    input.steer = mind.side * 0.6;
  }
  if (p.stall) input.rear = crank(mind, p, tick);
  if (skill.odd === 'unarmed') return input;

  // Celowanie z poprawką na ruch.
  const kind = p.car[ROOF]!;
  const flight = kind === CANNON ? d / R.cannon.speed : kind === HARPOON ? d / R.harpoon.speed : kind === SOUP ? d / R.soup.speed : 0;
  const lead = flight * (skill.clever ? 0.95 : 0.6);
  let [x, y] = [saw.x + saw.vx * lead - p.x, saw.y + saw.vy * lead - p.y];
  const long = Math.sqrt(x * x + y * y) || 1;
  const miss = mind.error + (dirty ? mind.side * 0.3 : 0);
  [x, y] = [x / long + (y / long) * miss, y / long - (x / long) * miss];
  Object.assign(input, { x, y });

  const clear = !smokeAt(state, q) && ray(state, p.x, p.y, (q.x - p.x) / d, (q.y - p.y) / d, d, id).player === mind.target;
  // Moździerz strzela ponad stertami.
  if (!clear && (kind !== MORTAR || smokeAt(state, q))) mind.seen = tick;
  const ready = tick - mind.seen > skill.react;
  const range = [R.cannon.range * 0.7, R.gun.range * 0.75, R.water.range, R.magnet.range, R.harpoon.range * 0.8, R.mortar.range, R.coil.range, R.soup.range * 0.8][kind]!;
  // Prąd na broń z przodu musi zostać.
  const keep = !skill.clever || !contact ? 0 : p.car[FRONT] === PROD ? R.prod.cost + 4 : p.car[FRONT] === SAW || p.car[FRONT] === FLAME || p.car[FRONT] === DRILL ? 22 : p.car[FRONT] === FIST ? R.fist.cost : p.car[FRONT] === CLAWS ? R.claws.cost + 10 : 0;
  if (ready && d < range && p.energy > keep) {
    if (kind === WATER) input.roof = !skill.clever || q.wet - tick < 60 || d < 9 || tick < p.burning;
    else if (kind === MAGNET) input.roof = nose > 0.5 && d > 2.5;
    else if (kind === HARPOON) input.roof = p.hooked < 0 && d > 5 && (nose > 0.3 || !contact);
    else if (kind === CANNON) input.roof = d > 3.5;
    else if (kind === MORTAR) input.roof = d > R.mortar.least + 1;
    else if (kind === SOUP) input.roof = q.blind < tick + 60;
    else input.roof = kind === GUN || kind === COIL;
  }

  const front = p.car[FRONT]!;
  if (front === SAW || front === DRILL) input.front = d < 5 && nose > 0.5;
  // Ogniem najlepiej trzymać się kilka metrów za celem, zamiast się z nim przepychać.
  if (skill.clever && front === FLAME && contact && d < 5 && nose > 0.8 && tick >= mind.back && tick >= q.tipped) input.gas = -0.4;
  if (front === FLAME) input.front = (d < R.flame.range && nose > R.flame.cone - 0.05) || (skill.clever && state.spots.some((s) => s.kind === 'oil' && gap(s, q) < s.r + 1 && gap(s, p) > s.r + 1.5 && gap(s, p) < R.flame.range + 1 && ((s.x - p.x) * p.hx + (s.y - p.y) * p.hy) / gap(s, p) > 0.9));
  if (front === PROD) input.front = d < 5.2 && nose > 0.6 && (!skill.clever || p.waits[FRONT]! <= tick);

  if (front === FIST) input.front = d < 5.6 && nose > 0.8;
  if (front === CLAWS) input.front = p.grab >= 0 || (d < 5 && nose > 0.7);

  // Na broń z przodu też trzeba zauważyć, że ktoś jest przed maską.
  if (!input.front) mind.near = tick;
  else if (tick - mind.near < skill.react * 0.6) input.front = false;

  const held = state.players.some((other) => other.hooked === id || other.held === id);
  const rear = p.car[REAR]!;
  const wish = (rear === OIL || rear === MINES) ? behind : rear === ROCKET ? contact && nose > 0.96 && d > 6 && d < 20 && clear : rear === SMOKE ? held || (d < 14 && p.hp < fullHp(p) * 0.5)
    // Skacze komuś na dach, gdy wychodzi mu z rachunku odległość, albo ucieka z liny.
    : rear === SPRING ? (nose > 0.9 && Math.abs(d - speed * R.spring.ticks - R.spring.push * R.spring.ticks) < 2.2) || (skill.clever && held && random(mind) < 0.1)
    : rear === TOOLS ? p.hp < fullHp(p) - R.tools.hp || p.parts.some((left, slot) => slot > 0 && left <= 0) : false;
  if (!p.stall) input.rear = wish && tick - mind.seen > skill.react * 0.5 && p.energy > 25 && random(mind) < (skill.clever ? 0.25 : 0.06);
  return input;
}
