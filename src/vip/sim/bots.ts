import { nextRandom } from '../../sim/rng.ts';
import type { Vec } from '../../sim/types.ts';
import { fits } from '../data/look.ts';
import { CROWD, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { BAKERIES, POSTS, SQUARE } from '../data/square.ts';
import { along, dist, hasCake, isDown, isFree, lookOf, ministerAt, peopleAt, routeOf, type Person } from './crowd.ts';
import type { Input, Player, VipState } from './types.ts';
import { canAct, canStart, dressTarget, IDLE_INPUT, isChanged, isJailed, isLunging, isRaised, LOW, lungeTarget, plantTarget, rangeOf } from './vip.ts';

export type BotSkill = { calm: number; aim: number; react: readonly [low: number, high: number]; eyes: number; doubt: number; sly: number; read: number };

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
  /** Po tym ticku wolno rzucić. */
  throwAt: number;
  /** Kto wzbudził podejrzenia i kiedy ruszy na niego. -1 to nikt. */
  suspect: number;
  chaseAt: number;
  quitAt: number;
  /** O kim już zdecydował, że go nie zauważył: numer i do kiedy. */
  ignored: { who: number; until: number }[];
  trickAt: number;
  jump: boolean;
  /** Kiedy znowu zajrzy do listu albo pomyśli o przebraniu, i kogo już sprawdził skokiem. */
  listAt: number;
  cleared: number[];
};

export function createBot(skill: BotSkill, seed: number): BotMind {
  const mind: BotMind = { rng: seed | 0, skill, round: -1, placeAt: 0, goal: { x: 0, y: 0 }, thinkAt: 0, running: false, throwAt: 0, suspect: -1, chaseAt: 0, quitAt: 0, ignored: [], trickAt: 0, jump: false, listAt: 0, cleared: [] };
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
function steer(p: Player, goal: Vec, run: boolean): Pick<Input, 'moveX' | 'moveY' | 'run'> {
  let [dx, dy] = [goal.x - p.x, goal.y - p.y];
  const far = Math.sqrt(dx * dx + dy * dy);
  if (far < 0.35) return { moveX: 0, moveY: 0, run: false };
  [dx, dy] = [dx / far, dy / far];
  for (const post of POSTS) {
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
  if (state.phase !== 'play' || isJailed(state, p)) return IDLE_INPUT;
  return p.guard ? guard(mind, state, p) : attack(mind, state, p);
}

function place(mind: BotMind, state: VipState, p: Player): Input {
  if (mind.round !== state.round) Object.assign(mind, { round: state.round, placeAt: state.phaseAt + s(between(mind, 1, 5)), suspect: -1, thinkAt: 0, throwAt: 0, ignored: [], trickAt: 0, listAt: 0, cleared: [] });
  if (state.tick < mind.placeAt || p.placed) return IDLE_INPUT;
  const route = routeOf(state);
  // Obstawa staje przy limuzynie i kawałek dalej. Atak wmieszany w tłum po drodze, ale skąd idzie minister, tylko zgaduje.
  const at = along(route, p.guard ? between(mind, 1, 9) : between(mind, 12, route.length - 8));
  for (let i = 0; i < 8; i++) {
    const [x, y] = [at.x + between(mind, -5, 5), at.y + between(mind, -5, 5)];
    if (canStart(state, p, x, y)) return { ...IDLE_INPUT, x, y, act: true };
  }
  return IDLE_INPUT;
}

/** Miejsce obok ministra, trochę przed nim. */
function beside(state: VipState, forward: number, side: number): Vec {
  const m = ministerAt(state);
  const at = along(routeOf(state), state.minister.walked + forward);
  const x = Math.max(-SQUARE.w + 1, Math.min(SQUARE.w - 1, at.x - m.dirY * side));
  const y = Math.max(-SQUARE.h + 1, Math.min(SQUARE.h - 1, at.y + m.dirX * side));
  return isFree(x, y) ? { x, y } : { x: m.x, y: m.y };
}

/** Czy na linii rzutu nikt nie stoi: obstawa nigdzie, a tłum pod koniec lotu. `wary` to miejsce, które zostawia na skok obstawy. */
function isOpen(state: VipState, p: Player, to: Vec, people: readonly Person[], wary: number): boolean {
  const far = dist(p.x, p.y, to.x, to.y);
  const [dx, dy] = [(to.x - p.x) / far, (to.y - p.y) / far];
  const blocks = (o: Vec, from: number, gap: number) => {
    const t = (o.x - p.x) * dx + (o.y - p.y) * dy;
    const side = Math.abs((o.x - p.x) * dy - (o.y - p.y) * dx);
    return t > from && t < far && side < gap;
  };
  return !state.players.some((o) => o.guard && blocks(o, 0.4, 0.6 + wary)) && !people.some((o) => blocks(o, Math.max(0.8, far - LOW), RULES.cake.crowd));
}

function attack(mind: BotMind, state: VipState, p: Player): Input {
  const { skill } = mind;
  const m = ministerAt(state);
  const people = peopleNow(state);
  const far = dist(p.x, p.y, m.x, m.y);
  if (!canAct(state, p)) return IDLE_INPUT;
  const moving = state.tick >= state.minister.waitUntil;
  const lead = (far / RULES.cake.speed) * RULES.minister.speed;
  const target = moving ? along(routeOf(state), state.minister.walked + lead) : m;
  const wiping = state.minister.dirtyAt >= 0 && state.tick < state.minister.dirtyAt + RULES.minister.wipeTicks - s(0.6);
  const guards = state.players.filter((o) => o.guard);
  const wary = 0.25 + 0.6 * skill.aim;
  const close = Math.min(99, ...guards.map((g) => dist(g.x, g.y, p.x, p.y)));

  if (p.outAt >= 0) {
    const aim = { x: target.x, y: target.y };
    const error = (1 - skill.aim) * 2;
    if (isRaised(state, p) && mind.throwAt < p.outAt) mind.throwAt = state.tick + s(between(mind, 0, 0.8 * (1 - skill.aim)));
    const ready = mind.throwAt > p.outAt && state.tick >= mind.throwAt;
    const late = state.tick > p.outAt + s(2.6);
    if (ready && (late || (far < rangeOf(p) && !wiping && isOpen(state, p, aim, people, wary)))) return { ...IDLE_INPUT, x: aim.x + between(mind, -error, error), y: aim.y + between(mind, -error, error) };
    const step = steer(p, target, false);
    return { ...IDLE_INPUT, ...(far > 4.5 ? step : {}), x: aim.x, y: aim.y, act: true };
  }

  // Zaczętą zamianę ubrań kończy, chyba że obstawa stoi już obok.
  if (p.dressAt >= 0) return { ...IDLE_INPUT, x: m.x, y: m.y, dress: close > 2.6 };
  if (state.tick >= mind.listAt) {
    mind.listAt = state.tick + s(between(mind, 0.7, 1.6));
    if (p.known >= 1 && !isChanged(p) && close > 4 && nextRandom(mind) < skill.read && dressTarget(state, p, people) >= 0) return { ...IDLE_INPUT, x: m.x, y: m.y, dress: !p.dressed };
  }

  if (p.cakes === 0) {
    const shop = [...BAKERIES].sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0]!;
    const near = dist(shop.x, shop.y, p.x, p.y) < shop.r + 1.1;
    return { ...IDLE_INPUT, x: m.x, y: m.y, ...(near ? {} : steer(p, shop, far > 12 && mind.running)) };
  }
  const steady = !wiping && far < rangeOf(p) - 0.8 && far > 1.6;
  // Wyjmuje tort, gdy ma czysty rzut. Rozważny czeka też, aż obstawa odejdzie.
  if (steady && state.tick >= p.readyAt && state.tick >= mind.thinkAt - s(0.4) && isOpen(state, p, target, people, wary) && (close > 5.6 - 2 * skill.aim || nextRandom(mind) > 0.985 + 0.012 * skill.calm)) {
    return { ...IDLE_INPUT, x: target.x, y: target.y, act: !p.held };
  }
  if (state.tick >= mind.thinkAt) {
    const calm = nextRandom(mind) < skill.calm;
    // Przy obstawie biega tylko ten, kto nie myśli.
    mind.running = (!calm || far > 12) && (close > 9 || nextRandom(mind) > skill.calm);
    // Im lepszy, tym więcej miejsc porównuje i tym chętniej staje tam, gdzie nie ma obstawy.
    let best = -1;
    for (let i = 0; i < 1 + Math.round(skill.calm * 4); i++) {
      const side = (nextRandom(mind) < 0.5 ? -1 : 1) * between(mind, 4.2, 7.4);
      const goal = beside(state, between(mind, 1.5, far > 14 ? 14 : 7), side);
      const room = Math.min(9, ...guards.map((g) => dist(g.x, g.y, goal.x, goal.y))) - dist(p.x, p.y, goal.x, goal.y) * 0.2;
      if (room > best || best < 0) [best, mind.goal] = [Math.max(0, room), goal];
    }
    mind.thinkAt = state.tick + s(between(mind, 1.6, 3.6));
  }
  let trick = false;
  if (state.tick >= mind.trickAt) {
    // Podrzuca, gdy obstawa patrzy w tę stronę, a sam ma jeszcze drugi tort.
    if (p.cakes > 1 && close < 9 && far < 9 && nextRandom(mind) < skill.sly) trick = plantTarget(state, p, people) >= 0;
    mind.trickAt = state.tick + s(between(mind, 3, 6));
  }
  return { ...IDLE_INPUT, x: m.x, y: m.y, ...steer(p, mind.goal, mind.running), trick: trick && !p.tricked };
}

/** Punkt, w którym jest teraz podejrzany: ktoś z tłumu albo gracz. Null, gdy już go nie ma. */
function whereIs(state: VipState, who: number, people: readonly Person[]): (Vec & { vx: number; vy: number }) | null {
  if (who < CROWD) return { ...people[who]!, vx: 0, vy: 0 };
  const o = state.players[who - CROWD]!;
  return isJailed(state, o) ? null : o;
}

/** Z tak daleka bot rozpoznaje płaszcz i czapkę z listu. */
const LOOKOUT = 11;

/** Jak łatwo wziąć biegnącego za zamachowca. Mnoży to `doubt`. */
const RUNNER = 0.32;

function guard(mind: BotMind, state: VipState, p: Player): Input {
  const { skill } = mind;
  const people = peopleNow(state);
  const m = ministerAt(state);
  if (!canAct(state, p) || isLunging(state, p)) return IDLE_INPUT;
  const input: Input = { ...IDLE_INPUT, x: m.x, y: m.y };

  // Lecący tort: kto jest blisko toru, ten się rzuca.
  for (const c of state.cakes) {
    const t = (state.tick - c.at) / (c.lands - c.at);
    const [x, y] = [c.x + (c.toX - c.x) * Math.min(1, t + 0.35), c.y + (c.toY - c.y) * Math.min(1, t + 0.35)];
    const far = dist(p.x, p.y, x, y);
    if (far < 2.6 && far > 0.3 && !p.held && nextRandom(mind) < 0.008 + 0.05 * skill.aim * skill.eyes) return { ...input, x, y, act: true };
  }

  mind.ignored = mind.ignored.filter((i) => i.until > state.tick);
  if (mind.suspect < 0) {
    // Widać tylko to, co widzi każdy: kto trzyma tort, kto biegnie i kogo wskazał kolega.
    const notice = (who: number, x: number, y: number, chance: number, reach: number) => {
      const far = dist(p.x, p.y, x, y);
      if (mind.suspect >= 0 || far > reach || mind.ignored.some((i) => i.who === who)) return;
      // Im dalej, tym więcej głów zasłania.
      if (nextRandom(mind) < chance * skill.eyes * (1 - far / 16)) {
        mind.suspect = who;
        mind.chaseAt = state.tick + s(between(mind, skill.react[0], skill.react[1]));
        mind.quitAt = mind.chaseAt + s(3.2);
      } else mind.ignored.push({ who, until: state.tick + s(1.2) });
    };
    state.players.forEach((o, i) => {
      if (o.guard || isJailed(state, o)) return;
      if (o.outAt >= 0) notice(CROWD + i, o.x, o.y, 1, 13);
      else if (o.vx * o.vx + o.vy * o.vy > 7) notice(CROWD + i, o.x, o.y, RUNNER * skill.doubt, 9);
    });
    // Czasem biegnie ktoś zupełnie niewinny.
    people.forEach((o, who) => o.running && notice(who, o.x, o.y, RUNNER * skill.doubt, 9));
    for (const b of state.bystanders) if (hasCake(b, state.tick)) notice(b.who, people[b.who]!.x, people[b.who]!.y, 0.08 + skill.doubt, 13);
    for (const o of state.players) if (o !== p && o.guard && o.mark >= 0 && state.tick < o.markUntil) {
      const at = whereIs(state, o.mark, people);
      if (at) notice(o.mark, at.x, at.y, 0.8 * skill.doubt, 12);
    }
    // Zamiana ubrań też wygląda podejrzanie.
    state.players.forEach((o, i) => o.dressAt >= 0 && !o.guard && notice(CROWD + i, o.x, o.y, 0.5, 10));
    // List gończy: z dwiema cechami warto się już rozejrzeć. Kogo raz niesłusznie powalił, tego zostawia w spokoju.
    const wanted = p.hunt >= 0 ? state.players[p.hunt]! : null;
    if (mind.suspect < 0 && wanted && wanted.known >= 2 && state.tick >= mind.listAt) {
      mind.listAt = state.tick + s(between(mind, 0.6, 1.5));
      if (nextRandom(mind) < skill.read) {
        let [best, least] = [-1, LOOKOUT];
        const check = (who: number, o: Vec, look: number) => {
          const far = dist(p.x, p.y, o.x, o.y);
          if (far < least && fits(look, wanted.seen, wanted.known) && !mind.cleared.includes(who)) [best, least] = [who, far];
        };
        people.forEach((o, who) => check(who, o, lookOf(state, who)));
        state.players.forEach((o, i) => !o.guard && !isJailed(state, o) && check(CROWD + i, o, o.look));
        if (best >= 0) Object.assign(mind, { suspect: best, chaseAt: state.tick + s(between(mind, skill.react[0], skill.react[1])), quitAt: state.tick + s(5) });
      }
    }
    // Komuś z tłumu też nie zawsze się wierzy.
    if (mind.suspect < 0 && nextRandom(mind) < 0.0006 * skill.doubt) {
      const who = people.findIndex((o) => dist(o.x, o.y, p.x, p.y) < 3.4);
      if (who >= 0 && !state.bystanders.some((b) => b.who === who && isDown(b, state.tick))) Object.assign(mind, { suspect: who, chaseAt: state.tick + s(0.3), quitAt: state.tick + s(2) });
    }
  }
  if (mind.suspect >= 0) {
    const at = whereIs(state, mind.suspect, people);
    const who = mind.suspect;
    const hot = who < CROWD ? state.bystanders.some((b) => b.who === who && hasCake(b, state.tick)) : state.players[who - CROWD]!.outAt >= 0;
    if (!at || state.tick > mind.quitAt || dist(at.x, at.y, m.x, m.y) > 14) {
      mind.ignored.push({ who, until: state.tick + s(2.5) });
      mind.suspect = -1;
    } else if (state.tick >= mind.chaseAt) {
      const far = dist(p.x, p.y, at.x, at.y);
      const lead = far / RULES.lunge.speed;
      const error = (1 - skill.aim) * 0.8;
      const goal = { x: at.x + at.vx * lead + between(mind, -error, error), y: at.y + at.vy * lead + between(mind, -error, error) };
      // Widzi, na kogo skoczy. Gdy to ktoś inny, zwykle się wstrzymuje.
      if (far < 3 && !p.held && (lungeTarget(state, p, goal.x, goal.y, people) === who || nextRandom(mind) < 0.03 * (1 - skill.aim))) {
        mind.suspect = -1;
        if (who < CROWD) mind.cleared.push(who);
        return { ...input, ...goal, act: true };
      }
      const trick = hot && far > 5 && state.tick >= mind.trickAt;
      if (trick) mind.trickAt = state.tick + s(6);
      return { ...input, ...goal, ...steer(p, at, true), trick };
    }
  }
  if (state.tick >= mind.thinkAt) {
    const slots = state.players.filter((o) => o.guard);
    const mine = slots.indexOf(p);
    const side = (mine % 2 ? -1 : 1) * between(mind, 1.3, 2.6);
    mind.goal = { x: between(mind, 0, 3.2) - (mine > 1 ? 1.6 : 0), y: side };
    mind.thinkAt = state.tick + s(between(mind, 0.8, 2));
  }
  const spot = beside(state, mind.goal.x, mind.goal.y);
  const far = dist(p.x, p.y, spot.x, spot.y);
  return { ...input, ...(far > 0.8 ? steer(p, spot, far > 2) : {}) };
}
