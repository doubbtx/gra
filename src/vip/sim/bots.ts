import { nextRandom } from '../../sim/rng.ts';
import type { Vec } from '../../sim/types.ts';
import { fits } from '../data/look.ts';
import { CROWD, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { SQUARE, streetOf, windowSpot } from '../data/square.ts';
import { along, dist, falseRouteOf, isDown, isFree, lookOf, ministerAt, peopleAt, routeOf, type Person, type Route } from './crowd.ts';
import { eyeOf, gateAt, heightOf, isExposed, isJailed, isOnStairs, isOnStreet, isPushed, isSwapped, spreadOf, steadyOf, trace } from './shots.ts';
import type { Input, Player, Point, VipState } from './types.ts';
import { canAct, canPush, canStart, handTarget, hasRoofLeft, IDLE_INPUT, isLunging, isRaised, OWN, ownBox, pickAt, pointed, rangeOf } from './vip.ts';

export type BotSkill = { calm: number; aim: number; react: readonly [low: number, high: number]; eyes: number; doubt: number; read: number };

export type BotMind = {
  rng: number;
  skill: BotSkill;
  round: number;
  /** Kiedy ustawia się przed rundą. */
  placeAt: number;
  /** Punkt, do którego teraz idzie, i kiedy pomyśli od nowa. */
  goal: Vec;
  thinkAt: number;
  running: boolean;
  /** Po tym ticku wolno strzelić. Przy karabinie to moment, w którym uzna, że wymierzył. */
  throwAt: number;
  /** Kto wzbudził podejrzenia i kiedy ruszy na niego. -1 to nikt. */
  suspect: number;
  chaseAt: number;
  quitAt: number;
  /** O kim już zdecydował, że go nie zauważył: numer i do kiedy. */
  ignored: { who: number; until: number }[];
  /** Kiedy znowu zajrzy do listu i kogo już sprawdził. */
  listAt: number;
  cleared: number[];
  /** Czy widać ministra i kiedy sprawdzi to znowu. */
  clear: boolean;
  lookAt: number;
  /** Do której kamienicy idzie, albo -1. */
  house: number;
  /** O ile metrów chybi następny strzał. */
  off: Point;
  /** O tej wspinaczce po schodach już zdecydował. */
  heardAt: number;
};

export function createBot(skill: BotSkill, seed: number): BotMind {
  const mind: BotMind = { rng: seed | 0, skill, round: -1, placeAt: 0, goal: { x: 0, y: 0 }, thinkAt: 0, running: false, throwAt: 0, suspect: -1, chaseAt: 0, quitAt: 0, ignored: [], listAt: 0, cleared: [], clear: false, lookAt: 0, house: -1, off: { x: 0, y: 0, z: 0 }, heardAt: -1 };
  for (let i = 0; i < 4; i++) nextRandom(mind);
  return mind;
}

const s = (seconds: number) => Math.round(seconds * TICKS_PER_SECOND);

/** Tłum liczy się raz na tick, choć pyta o niego kilka botów. */
const seen = new WeakMap<VipState, { tick: number; people: Person[] }>();
export function peopleNow(state: VipState): Person[] {
  const known = seen.get(state);
  if (known?.tick === state.tick) return known.people;
  const people = peopleAt(state);
  seen.set(state, { tick: state.tick, people });
  return people;
}

/** Omija pomnik i budki: gdy coś stoi na drodze, idzie bokiem, po krótszej stronie. */
function steer(state: VipState, p: Player, goal: Vec, run: boolean, stop = 0.35): Pick<Input, 'moveX' | 'moveY' | 'run'> {
  let [dx, dy] = [goal.x - p.x, goal.y - p.y];
  const far = Math.sqrt(dx * dx + dy * dy);
  if (far < stop) return { moveX: 0, moveY: 0, run: false };
  [dx, dy] = [dx / far, dy / far];
  for (const post of streetOf(state).posts) {
    const [ox, oy] = [post.x - p.x, post.y - p.y];
    const ahead = ox * dx + oy * dy;
    const side = ox * dy - oy * dx;
    const gap = post.r + 0.7;
    if (ahead < 0 || ahead > far + 0.3 || Math.abs(side) > gap || ahead > gap + 2.5) continue;
    const near = Math.sqrt(ox * ox + oy * oy);
    const turn = side > 0 ? 1 : -1;
    // Po stycznej do słupa, z małym odejściem, gdy stoi się tuż przy nim.
    [dx, dy] = [(-oy / near) * turn - (ox / near) * (near < gap ? 0.5 : 0), (ox / near) * turn - (oy / near) * (near < gap ? 0.5 : 0)];
    break;
  }
  const long = Math.sqrt(dx * dx + dy * dy) || 1;
  return { moveX: dx / long, moveY: dy / long, run };
}

const between = (mind: BotMind, low: number, high: number) => low + (high - low) * nextRandom(mind);

export function botInput(mind: BotMind, state: VipState, player: number): Input {
  const p = state.players[player]!;
  if (state.phase === 'plan') return place(mind, state, p);
  if (state.phase !== 'play' || isJailed(state, p) || isOnStairs(p) || !canAct(state, p)) return IDLE_INPUT;
  if (p.window >= 0) return shooter(mind, state, p, player);
  if (p.roof) return marksman(mind, state, p, player);
  if (p.guard) return guard(mind, state, p, player);
  return p.role === 'gun' ? pistol(mind, state, p) : p.role === 'bomb' ? bomber(mind, state, p, player) : stray(mind, state, p);
}

/** Wybór roli i miejsca. */
function place(mind: BotMind, state: VipState, p: Player): Input {
  if (mind.round !== state.round) Object.assign(mind, { round: state.round, placeAt: state.phaseAt + s(between(mind, 1.5, 9)), suspect: -1, thinkAt: 0, throwAt: 0, ignored: [], listAt: 0, cleared: [], house: -1, heardAt: -1 });
  if (state.tick < mind.placeAt || p.placed) return IDLE_INPUT;
  const roll = nextRandom(mind);
  if (p.guard) {
    if (roll < 0.34 && hasRoofLeft(state, p)) return { ...IDLE_INPUT, x: between(mind, 9 - streetOf(state).w, streetOf(state).w - 9), y: nextRandom(mind) < 0.5 ? -15 : 15, z: 10, act: true };
    const suit = roll < 0.72;
    const at = along(routeOf(state), suit ? between(mind, 1, 7) : between(mind, 6, 22));
    return somewhere(mind, state, p, at, suit ? 3 : 5, suit);
  }
  if (roll < 0.4) {
    const at = windowSpot(streetOf(state), Math.floor(nextRandom(mind) * streetOf(state).windows.length));
    const input = { ...IDLE_INPUT, x: at.x, y: at.y, z: at.z, act: true };
    return pickAt(state, p, input) ? input : IDLE_INPUT;
  }
  // Którędy pójdzie minister, tylko zgaduje.
  const route = nextRandom(mind) < 0.5 ? routeOf(state) : falseRouteOf(state);
  const bomb = roll > 0.7;
  return somewhere(mind, state, p, along(route, between(mind, 14, route.length - 8)), bomb ? 1.4 : 5, !bomb);
}

function somewhere(mind: BotMind, state: VipState, p: Player, at: Vec, gap: number, act: boolean): Input {
  for (let i = 0; i < 10; i++) {
    const [x, y] = [at.x + between(mind, -gap, gap), at.y + between(mind, -gap, gap)];
    if (canStart(state, p, x, y)) return { ...IDLE_INPUT, x, y, act, trick: !act };
  }
  return IDLE_INPUT;
}

/** Miejsce obok trasy, tyle metrów przed ministrem i tyle w bok. */
function beside(state: VipState, forward: number, side: number, route: Route = routeOf(state)): Vec {
  const at = along(route, state.minister.walked + forward);
  const x = Math.max(-streetOf(state).w + 1, Math.min(streetOf(state).w - 1, at.x - at.dirY * side));
  const y = Math.max(-SQUARE.h + 1, Math.min(SQUARE.h - 1, at.y + at.dirX * side));
  return isFree(streetOf(state), x, y) ? { x, y } : { x: at.x, y: at.y };
}

/** Losuje, o ile chybi następny strzał z tej odległości. */
function wobble(mind: BotMind, far: number): void {
  const error = (1 - mind.skill.aim) * 1.25 * Math.min(1.4, far / 20);
  mind.off = { x: between(mind, -error, error), y: between(mind, -error, error), z: between(mind, -error, error) };
}

/** Czy już wymierzone. Dobry strzelec czuje, ile trzeba z tej odległości, a słabszy pudłuje, bo się spieszy. */
const isReady = (mind: BotMind, state: VipState, p: Player, far: number): boolean => state.tick >= p.readyAt && spreadOf(p, steadyOf(state, p)) * far < 0.36 + (1 - mind.skill.aim) * 1.1;

/** Strzelec w oknie: wystaje tylko wtedy, gdy ma do czego mierzyć. */
function shooter(mind: BotMind, state: VipState, p: Player, player: number): Input {
  const { skill } = mind;
  const climber = state.players.find((o) => o.guard && isOnStairs(o) && !o.leaving && o.house === p.house);
  if (climber && mind.heardAt !== climber.stairsAt) {
    mind.heardAt = climber.stairsAt;
    mind.quitAt = nextRandom(mind) < skill.read ? state.tick + s(between(mind, 0.2, 0.8)) : 0;
  }
  if (climber && mind.quitAt && state.tick >= mind.quitAt) return { ...IDLE_INPUT, use: !p.used };
  const m = ministerAt(state);
  if (isSwapped(state) || isPushed(state)) return IDLE_INPUT;
  const eye = eyeOf(state, p);
  if (state.tick >= mind.lookAt) {
    mind.lookAt = state.tick + 8;
    mind.clear = trace(state, player, eye, { x: m.x, y: m.y, z: 1.2 }, RULES.rifle.far, peopleNow(state)).target === 'minister';
    if (mind.clear) mind.throwAt = state.tick + s(0.7);
    else if (p.scopeAt < 0 && nextRandom(mind) < 0.012) return { ...IDLE_INPUT, moveX: nextRandom(mind) < 0.5 ? -1 : 1 };
  }
  // Gdy na chwilę ktoś zasłoni, mierzy dalej.
  if (!mind.clear && state.tick > mind.throwAt) return IDLE_INPUT;
  if (p.scopeAt < 0) wobble(mind, dist(eye.x, eye.y, m.x, m.y));
  const ready = isReady(mind, state, p, dist(eye.x, eye.y, m.x, m.y));
  return { ...IDLE_INPUT, x: m.x + mind.off.x, y: m.y + mind.off.y, z: 1.2 + mind.off.z, trick: true, act: ready && mind.clear && !p.held };
}

/** Strzelec, który uciekł schodami, szuka innej bramy. */
function stray(mind: BotMind, state: VipState, p: Player): Input {
  if (mind.house < 0 || state.tick >= mind.thinkAt) {
    const list = streetOf(state).houses.map((h, i) => ({ i, far: dist(h.x, h.side * SQUARE.h, p.x, p.y) })).filter(({ i }) => i !== p.house).sort((a, b) => a.far - b.far);
    mind.house = list[Math.floor(nextRandom(mind) * 3)]!.i;
    mind.thinkAt = state.tick + s(14);
  }
  return toGate(state, p, mind.house, nextRandom(mind) > mind.skill.calm * 0.9);
}
function toGate(state: VipState, p: Player, house: number, run: boolean): Input {
  const h = streetOf(state).houses[house]!;
  if (gateAt(state, p) === house) return { ...IDLE_INPUT, use: !p.used };
  return { ...IDLE_INPUT, ...steer(state, p, { x: h.x, y: h.side * (SQUARE.h - 0.8) }, run) };
}

/** Czy na linii strzału z pistoletu nikt nie stoi. `wary` to miejsce, które zostawia na skok obstawy. */
function isOpen(state: VipState, p: Player, to: Vec, people: readonly Person[], wary: number): boolean {
  const far = dist(p.x, p.y, to.x, to.y);
  const [dx, dy] = [(to.x - p.x) / far, (to.y - p.y) / far];
  const blocks = (o: Vec, gap: number) => {
    const t = (o.x - p.x) * dx + (o.y - p.y) * dy;
    return t > 0.2 && t < far && Math.abs((o.x - p.x) * dy - (o.y - p.y) * dx) < gap;
  };
  return !state.players.some((o) => o !== p && isOnStreet(state, o) && blocks(o, 0.45 + (o.guard ? wary : 0))) && !people.some((o) => blocks(o, 0.4));
}

function pistol(mind: BotMind, state: VipState, p: Player): Input {
  const { skill } = mind;
  const m = ministerAt(state);
  const people = peopleNow(state);
  const far = dist(p.x, p.y, m.x, m.y);
  const guards = state.players.filter((o) => o.guard && isOnStreet(state, o) && o.role === 'suit');
  const close = Math.min(99, ...guards.map((g) => dist(g.x, g.y, p.x, p.y)));
  const quiet = !isSwapped(state) && !isPushed(state);
  const wary = 0.3 * skill.aim;
  if (p.outAt >= 0) {
    const error = (1 - skill.aim) * 1.9;
    if (isRaised(state, p) && mind.throwAt < p.outAt) mind.throwAt = state.tick + s(between(mind, 0, 0.6 * (1 - skill.aim)));
    const ready = mind.throwAt > p.outAt && state.tick >= mind.throwAt;
    const late = state.tick > p.outAt + s(3);
    if (ready && ((quiet && far < rangeOf(p) - 0.2 && isOpen(state, p, m, people, 0)) || late)) return { ...IDLE_INPUT, x: m.x + between(mind, -error, error), y: m.y + between(mind, -error, error) };
    return { ...IDLE_INPUT, ...(far > 2.3 ? steer(state, p, m, false) : {}), x: m.x, y: m.y, act: true };
  }
  if (quiet && far < rangeOf(p) + 0.6 && state.tick >= p.readyAt && isOpen(state, p, m, people, wary) && (close > 4.4 - 1.6 * skill.aim || nextRandom(mind) > 0.985)) return { ...IDLE_INPUT, x: m.x, y: m.y, act: !p.held };
  if (state.tick >= mind.thinkAt) {
    const calm = nextRandom(mind) < skill.calm;
    // Przy obstawie biega tylko ten, kto nie myśli.
    mind.running = (!calm || far > 7) && (close > 7 || nextRandom(mind) > skill.calm);
    const loaded = state.tick > p.readyAt - s(1.5);
    // Im lepszy, tym więcej miejsc porównuje i tym chętniej staje tam, gdzie nie ma obstawy.
    let best = -1;
    for (let i = 0; i < 1 + Math.round(skill.calm * 4); i++) {
      const side = (nextRandom(mind) < 0.5 ? -1 : 1) * (loaded ? between(mind, 1.6, 3.4) : between(mind, 6, 10));
      const goal = beside(state, between(mind, 1, far > 14 ? 14 : 6), side);
      const room = Math.min(9, ...guards.map((g) => dist(g.x, g.y, goal.x, goal.y))) - dist(p.x, p.y, goal.x, goal.y) * 0.2;
      if (room > best || best < 0) [best, mind.goal] = [Math.max(0, room), goal];
    }
    mind.thinkAt = state.tick + s(between(mind, 1.2, 2.8));
  }
  return { ...IDLE_INPUT, x: m.x, y: m.y, ...steer(state, p, mind.goal, mind.running) };
}

/** Bomba w kartonie: stoi na trasie, a ten, kto ją postawił, czeka w tłumie, aż minister podejdzie. */
function bomber(mind: BotMind, state: VipState, p: Player, player: number): Input {
  const { skill } = mind;
  const m = ministerAt(state);
  const route = routeOf(state);
  const look: Input = { ...IDLE_INPUT, x: m.x, y: m.y };
  const reach = RULES.bomb.blast * (0.6 + 0.3 * skill.aim);
  const box = ownBox(state, player);
  if (p.handAt >= 0) return { ...look, use: true };
  if (box && !isSwapped(state) && dist(m.x, m.y, box.x, box.y) < reach && dist(p.x, p.y, box.x, box.y) < RULES.bomb.reach - 0.5) {
    if (mind.throwAt < state.tick - s(3)) mind.throwAt = state.tick + s(between(mind, 0, 0.9 * (1 - skill.aim)));
    if (state.tick >= mind.throwAt) return { ...look, act: !p.held };
  }
  // Po kilku metrach widać, którą trasą idzie. Drugi karton stawia na niej, kawałek przed ministrem, a ten na złej trasie zabiera.
  const known = state.minister.walked > 7;
  const passes = (at: Vec): boolean => {
    for (let d = state.minister.walked + 1; d < route.length; d += 1.5) {
      const on = along(route, d);
      if (dist(on.x, on.y, at.x, at.y) < reach) return true;
    }
    return false;
  };
  const mine = state.boxes.filter((b) => b.by === player && b.firedAt < 0);
  if (p.box && known && mine.length < RULES.bomb.most) {
    if (state.tick >= mind.thinkAt) {
      const near = dist(p.x, p.y, m.x, m.y);
      mind.goal = beside(state, between(mind, 7, 9) + Math.min(6, near * 0.3), between(mind, -1.1, 1.1));
      mind.thinkAt = state.tick + s(5);
    }
    if (dist(p.x, p.y, mind.goal.x, mind.goal.y) < 0.9 && handTarget(state, p, player) === OWN) return { ...look, use: !p.used };
    return { ...look, ...steer(state, p, mind.goal, dist(p.x, p.y, mind.goal.x, mind.goal.y) > 4 && nextRandom(mind) > skill.calm * 0.3) };
  }
  const lost = known ? mine.find((b) => !passes(b) && dist(b.x, b.y, m.x, m.y) > reach + 1) : undefined;
  if (lost && !p.box) {
    if (handTarget(state, p, player) === lost.id) return { ...look, use: !p.used };
    return { ...look, ...steer(state, p, lost, nextRandom(mind) > skill.calm * 0.6, 0.9) };
  }
  // Czeka w bezpiecznej odległości od własnej bomby, ale w zasięgu pilota.
  const wait = mine.find(passes) ?? mine[0];
  if (!wait) return { ...look, ...steer(state, p, mind.goal, false) };
  const far = dist(p.x, p.y, wait.x, wait.y);
  if (far < 5 || far > 13) {
    const away = { x: wait.x + ((p.x - wait.x) / (far || 1)) * 7 + 0.3, y: wait.y + ((p.y - wait.y) / (far || 1)) * 7 };
    return { ...look, ...steer(state, p, isFree(streetOf(state), away.x, away.y) ? away : beside(state, 4, 8), false) };
  }
  return look;
}

/** Ktoś, kogo obstawa zauważyła. Im dalej, tym więcej głów zasłania. */
function notice(mind: BotMind, state: VipState, who: number, far: number, chance: number, reach: number): void {
  const { skill } = mind;
  if (mind.suspect >= 0 || far > reach || mind.ignored.some((i) => i.who === who)) return;
  if (nextRandom(mind) < chance * skill.eyes * (1 - far / (reach * 1.35))) {
    mind.suspect = who;
    mind.chaseAt = state.tick + s(between(mind, skill.react[0], skill.react[1]));
    mind.quitAt = mind.chaseAt + s(3.4);
  } else mind.ignored.push({ who, until: state.tick + s(1.2) });
}

/** Snajper na dachu: szuka błysku w oknach naprzeciwko i pistoletów na ulicy. */
function marksman(mind: BotMind, state: VipState, p: Player, player: number): Input {
  const m = ministerAt(state);
  mind.ignored = mind.ignored.filter((i) => i.until > state.tick);
  const shows = (o: Player) => isExposed(state, o) || (isOnStreet(state, o) && o.outAt >= 0);
  if (mind.suspect < 0) state.players.forEach((o, i) => !o.guard && shows(o) && (o.window < 0 || o.y * p.y < 0) && notice(mind, state, CROWD + i, dist(p.x, p.y, o.x, o.y), o.window >= 0 ? 0.9 : 0.5, 60));
  if (mind.suspect >= 0) {
    const o = state.players[mind.suspect - CROWD]!;
    if (!shows(o) || state.tick > mind.quitAt + s(2)) {
      mind.suspect = -1;
      return IDLE_INPUT;
    }
    if (state.tick < mind.chaseAt) return IDLE_INPUT;
    if (p.scopeAt < 0) wobble(mind, dist(p.x, p.y, o.x, o.y) * 0.8);
    const at = { x: o.x + mind.off.x, y: o.y + mind.off.y, z: heightOf(state, o) + 1.3 + mind.off.z };
    const ready = isReady(mind, state, p, dist(p.x, p.y, o.x, o.y));
    // Na ulicy najpierw sprawdza, czy nikt nie stoi na linii.
    const sure = !ready || o.window >= 0 || trace(state, player, eyeOf(state, p), { ...at, x: o.x, y: o.y }, RULES.rifle.far, peopleNow(state)).who === mind.suspect;
    return { ...IDLE_INPUT, ...at, trick: true, act: ready && sure && !p.held };
  }
  const gap = m.x - p.x;
  return { ...IDLE_INPUT, x: m.x, y: m.y, moveX: Math.abs(gap) > 7 ? Math.sign(gap) : 0 };
}

/** Punkt, w którym jest teraz podejrzany: ktoś z tłumu albo gracz. Null, gdy już go nie ma. */
function whereIs(state: VipState, who: number, people: readonly Person[]): (Vec & { vx: number; vy: number }) | null {
  if (who < CROWD) return { ...people[who]!, vx: 0, vy: 0 };
  const o = state.players[who - CROWD]!;
  return isOnStreet(state, o) ? o : null;
}

/** Z tak daleka bot rozpoznaje płaszcz i czapkę z listu. */
const LOOKOUT = 11;
/** Jak łatwo wziąć biegnącego za zamachowca. Mnoży to `doubt`. */
const RUNNER = 0.32;

function guard(mind: BotMind, state: VipState, p: Player, player: number): Input {
  const { skill } = mind;
  const people = peopleNow(state);
  const m = ministerAt(state);
  if (isLunging(state, p)) return IDLE_INPUT;
  const input: Input = { ...IDLE_INPUT, x: m.x, y: m.y };
  const suit = p.role !== 'plain';

  // Zaczętą robotę kończy.
  if (p.handAt >= 0) return { ...input, use: true };
  if (p.checkAt >= 0) {
    const at = p.checkWho < CROWD ? people[p.checkWho]! : state.players[p.checkWho - CROWD]!;
    return { ...input, ...steer(state, p, at, true, 1.3), x: at.x, y: at.y, act: true };
  }
  // Tyka w kartonie.
  const ticking = state.boxes.filter((b) => b.by >= 0 && b.firedAt < 0 && dist(b.x, b.y, p.x, p.y) < RULES.bomb.ticking).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
  if (ticking && !mind.ignored.some((i) => i.who === -10 - ticking.id)) {
    // W gwarze nie każdy to usłyszy.
    if (nextRandom(mind) < 0.045 * (1.15 - skill.eyes)) mind.ignored.push({ who: -10 - ticking.id, until: state.tick + s(6) });
    if (dist(ticking.x, ticking.y, p.x, p.y) < RULES.bomb.grab - 0.2) return { ...input, use: !p.used };
    return { ...input, ...steer(state, p, ticking, true, 0.8) };
  }
  // Ktoś wyciągnął pistolet tuż przy ministrze: na ziemię z nim.
  const danger = state.players.some((o) => !o.guard && isOnStreet(state, o) && o.outAt >= 0 && dist(o.x, o.y, m.x, m.y) < 5);
  if (danger && canPush(state, p) && nextRandom(mind) < 0.03 * skill.eyes) return { ...input, trick: !p.tricked };

  mind.ignored = mind.ignored.filter((i) => i.until > state.tick);
  // Błysk w oknie, a brama niedaleko: biegnie na górę.
  if (mind.house < 0 && !suit) state.players.forEach((o) => {
    const h = o.window >= 0 ? streetOf(state).houses[o.house]! : null;
    if (!h || !isExposed(state, o) || mind.house >= 0) return;
    const far = dist(h.x, h.side * SQUARE.h, p.x, p.y);
    if (far < 20 && nextRandom(mind) < 0.006 * skill.eyes) Object.assign(mind, { house: o.house, thinkAt: state.tick + s(9) });
  });
  if (mind.house >= 0) {
    if (state.tick >= mind.thinkAt) mind.house = -1;
    else if (gateAt(state, p) === mind.house) {
      const house = mind.house;
      mind.house = -1;
      return toGate(state, p, house, true);
    } else return { ...input, ...toGate(state, p, mind.house, true) };
  }
  if (mind.suspect < 0) {
    // Widać tylko to, co widzi każdy: kto trzyma pistolet, kto biegnie i kogo wskazał kolega.
    const look = (who: number, x: number, y: number, chance: number, reach: number) => notice(mind, state, who, dist(p.x, p.y, x, y), chance, reach);
    state.players.forEach((o, i) => {
      if (o.guard || !isOnStreet(state, o)) return;
      if (o.outAt >= 0) look(CROWD + i, o.x, o.y, 1, 13);
      else if (o.handAt >= 0) look(CROWD + i, o.x, o.y, 0.6, 10);
      else if (o.vx * o.vx + o.vy * o.vy > 7) look(CROWD + i, o.x, o.y, RUNNER * skill.doubt, 9);
    });
    // Czasem biegnie ktoś zupełnie niewinny.
    people.forEach((o, who) => o.running && look(who, o.x, o.y, RUNNER * skill.doubt, 9));
    for (const o of state.players) if (o !== p && o.guard && o.mark >= 0 && state.tick < o.markUntil) {
      const at = whereIs(state, o.mark, people);
      if (at) look(o.mark, at.x, at.y, 0.8 * skill.doubt, 12);
    }
    // List gończy: z dwiema cechami warto się już rozejrzeć. Kogo raz sprawdził, tego zostawia w spokoju.
    const wanted = p.hunt >= 0 ? state.players[p.hunt]! : null;
    if (mind.suspect < 0 && wanted && wanted.known >= 2 && state.tick >= mind.listAt) {
      mind.listAt = state.tick + s(between(mind, 0.6, 1.5));
      if (nextRandom(mind) < skill.read) {
        let [best, least] = [-1, LOOKOUT];
        const check = (who: number, o: Vec, look: number) => {
          const far = dist(p.x, p.y, o.x, o.y);
          if (far < least && fits(look, wanted.look, wanted.known) && !mind.cleared.includes(who)) [best, least] = [who, far];
        };
        people.forEach((o, who) => check(who, o, lookOf(state, who)));
        state.players.forEach((o, i) => !o.guard && isOnStreet(state, o) && check(CROWD + i, o, o.look));
        if (best >= 0) Object.assign(mind, { suspect: best, chaseAt: state.tick + s(between(mind, skill.react[0], skill.react[1])), quitAt: state.tick + s(6) });
      }
    }
    // Tajniak bez listu sprawdza po prostu tych, którzy stoją przy trasie.
    if (!suit && mind.suspect < 0 && nextRandom(mind) < 0.004) {
      const who = people.findIndex((o, i) => dist(o.x, o.y, p.x, p.y) < 2.6 && !mind.cleared.includes(i));
      if (who >= 0) Object.assign(mind, { suspect: who, chaseAt: state.tick + s(0.2), quitAt: state.tick + s(2) });
    }
  }
  if (mind.suspect >= 0) {
    const who = mind.suspect;
    const at = whereIs(state, who, people);
    if (!at || state.tick > mind.quitAt || dist(at.x, at.y, m.x, m.y) > (suit ? 14 : 24) || (who < CROWD && state.bystanders.some((b) => b.who === who && isDown(b, state.tick)))) {
      mind.ignored.push({ who, until: state.tick + s(2.5) });
      mind.suspect = -1;
    } else if (state.tick >= mind.chaseAt) {
      const far = dist(p.x, p.y, at.x, at.y);
      const lead = suit ? far / RULES.lunge.speed : 0;
      const error = suit ? (1 - skill.aim) * 0.8 : 0;
      const goal = { x: at.x + at.vx * lead + between(mind, -error, error), y: at.y + at.vy * lead + between(mind, -error, error) };
      // Widzi, na kogo skoczy. Gdy to ktoś inny, zwykle się wstrzymuje.
      if (far < (suit ? 3 : 1.9) && !p.held && state.tick >= p.readyAt && (pointed(state, p, goal.x, goal.y, suit ? RULES.lunge.far : RULES.check.reach, people) === who || nextRandom(mind) < 0.03 * (1 - skill.aim))) {
        mind.suspect = -1;
        if (who < CROWD) mind.cleared.push(who);
        return { ...input, ...goal, act: true };
      }
      return { ...input, ...goal, ...steer(state, p, at, true), trick: !suit && far > 6 && !p.tricked && p.mark !== who };
    }
  }
  if (state.tick >= mind.thinkAt) {
    const slots = state.players.filter((o) => o.guard && isOnStreet(state, o));
    const mine = Math.max(0, slots.indexOf(p));
    // Garnitur idzie przy ministrze, a tajniak kawałek przed nim i zagląda do tortów po drodze.
    if (suit) mind.goal = { x: between(mind, 0, 3.2) - (mine > 1 ? 1.6 : 0), y: (mine % 2 ? -1 : 1) * between(mind, 1.1, 2.2) };
    else {
      const from = state.minister.walked;
      const near = state.boxes.filter((b) => b.firedAt < 0 && !mind.cleared.includes(-10 - b.id)).map((b) => {
        let far = 99;
        for (let d = from + 2; d < from + 18; d += 2) {
          const at = along(routeOf(state), d);
          far = Math.min(far, dist(at.x, at.y, b.x, b.y) + (d - from) * 0.1);
        }
        return { b, far };
      }).sort((a, b) => a.far - b.far)[0];
      if (near && near.far < 4.5 && nextRandom(mind) < skill.read + 0.2) {
        mind.goal = { x: near.b.x + 0.8, y: near.b.y };
        mind.cleared.push(-10 - near.b.id);
      } else mind.goal = beside(state, between(mind, 4, 12), between(mind, -4, 4));
    }
    mind.thinkAt = state.tick + s(suit ? between(mind, 0.8, 2) : between(mind, 2, 4));
  }
  let spot = suit ? beside(state, mind.goal.x, mind.goal.y) : mind.goal;
  // Błysk lunety: garnitur staje między oknem a ministrem. Kto słabiej patrzy, ten zauważa to rzadziej.
  const glint = suit && skill.eyes * 97 > (player * 37 + Math.floor(state.tick / 240) * 53) % 100 ? state.players.find((o) => isExposed(state, o) && state.tick > o.scopeAt + s(skill.react[1])) : undefined;
  if (glint) {
    const long = dist(glint.x, glint.y, m.x, m.y) || 1;
    spot = { x: m.x + ((glint.x - m.x) / long) * 1.05, y: m.y + ((glint.y - m.y) / long) * 1.05 };
  }
  const far = dist(p.x, p.y, spot.x, spot.y);
  return { ...input, ...(far > (glint ? 0.3 : 0.8) ? steer(state, p, spot, suit ? far > 2 || !!glint : far > 5 || nextRandom(mind) > skill.calm) : {}) };
}
