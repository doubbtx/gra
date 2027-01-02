import { nextRandom } from '../../sim/rng.ts';
import type { Vec } from '../../sim/types.ts';
import { LOOKS } from '../data/look.ts';
import { planOf, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { ROUTE_COUNT, SQUARE, STREETS, streetOf, type Street } from '../data/square.ts';
import type { VipState } from './types.ts';

/** Trasa ministra z długościami odcinków, żeby po przejściu tylu metrów było wiadomo, gdzie jest. */
export type Route = { points: readonly Vec[]; at: readonly number[]; length: number; stops: readonly number[] };

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
export const dist = (ax: number, ay: number, bx: number, by: number): number => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

function makeRoute(routes: Street['routes'], index: number): Route {
  const [flipX, flipY] = [index & 1 ? -1 : 1, index & 2 ? -1 : 1];
  let points: Vec[] = routes[index >> 2]!.map(([x, y]) => ({ x: x * flipX, y: y * flipY }));
  // Ścięte rogi, żeby minister nie skręcał jak czołg.
  for (let turn = 0; turn < 2; turn++) {
    points = points.flatMap((p, i) => {
      const next = points[i + 1];
      if (!next) return [p];
      const cut = (t: number) => ({ x: p.x + (next.x - p.x) * t, y: p.y + (next.y - p.y) * t });
      return i ? [cut(0.25), cut(0.75)] : [p, cut(0.75)];
    });
  }
  const at = [0];
  points.slice(1).forEach((p, i) => at.push(at[i]! + dist(p.x, p.y, points[i]!.x, points[i]!.y)));
  const length = at.at(-1)!;
  return { points, at, length, stops: Array.from({ length: RULES.minister.stops }, (_, i) => (length * (i + 1)) / (RULES.minister.stops + 1)) };
}

/** Ta sama trasa odbita w górę i w dół. Zamachowcy nie wiedzą, która z dwóch jest prawdziwa. */
export const twinOf = (index: number): number => index ^ 2;
const ROUTE_LIST: readonly Route[] = STREETS.flatMap(({ routes }) => Array.from({ length: ROUTE_COUNT }, (_, i) => makeRoute(routes, i)));
export const routeOf = (state: Pick<VipState, 'routes' | 'round'>): Route => ROUTE_LIST[state.routes[state.round]!]!;
export const falseRouteOf = (state: Pick<VipState, 'routes' | 'round'>): Route => ROUTE_LIST[twinOf(state.routes[state.round]!)]!;

/** Miejsce i kierunek po tylu metrach trasy. */
export function along(route: Route, walked: number): Vec & { dirX: number; dirY: number } {
  const d = clamp(walked, 0, route.length);
  let i = 1;
  while (i < route.at.length - 1 && route.at[i]! < d) i++;
  const [a, b] = [route.points[i - 1]!, route.points[i]!];
  const long = route.at[i]! - route.at[i - 1]!;
  const t = (d - route.at[i - 1]!) / long;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dirX: (b.x - a.x) / long, dirY: (b.y - a.y) / long };
}

export const ministerAt = (state: Pick<VipState, 'routes' | 'round' | 'minister'>) => along(routeOf(state), state.minister.walked);

/** Ile metrów przeszedłby minister po tylu tickach od początku spaceru, gdyby nikt mu nie przeszkadzał. */
export function planned(route: Route, ticks: number): number {
  let left = Math.max(0, ticks);
  let from = 0;
  for (const stop of route.stops) {
    const walk = ((stop - from) / RULES.minister.speed) * TICKS_PER_SECOND;
    if (left < walk) return from + (left / TICKS_PER_SECOND) * RULES.minister.speed;
    left -= walk;
    if (left < RULES.minister.greetTicks) return stop;
    left -= RULES.minister.greetTicks;
    from = stop;
  }
  return Math.min(route.length, from + (left / TICKS_PER_SECOND) * RULES.minister.speed);
}

/** Wolne miejsce: na placu i poza pomnikiem, budkami i latarniami. */
export const isFree = (street: Street, x: number, y: number, gap: number = RULES.body): boolean =>
  Math.abs(x) <= street.w - gap && Math.abs(y) <= SQUARE.h - gap && !street.posts.some((p) => dist(x, y, p.x, p.y) < p.r + gap);

/** Czy da się przejść prosto z miejsca na miejsce. */
function isClear(street: Street, ax: number, ay: number, bx: number, by: number): boolean {
  const [dx, dy] = [bx - ax, by - ay];
  const long = dx * dx + dy * dy || 1;
  return !street.posts.some((p) => {
    const t = clamp(((p.x - ax) * dx + (p.y - ay) * dy) / long, 0, 1);
    return dist(ax + dx * t, ay + dy * t, p.x, p.y) < p.r + 0.45;
  });
}

/** Droga jednej osoby: w ticku `at[i]` rusza z `x[i]`, `y[i]` i dochodzi do następnego punktu w ticku `to[i]`, a potem stoi. */
type Way = { at: number[]; to: number[]; x: number[]; y: number[]; look: number };

/** Co ile ticków tłum sprawdza, czy nie wchodzi ministrowi w drogę. */
const GLANCE = 12;

function makeCrowd(seed: number, round: number, route: Route, street: Street): Way[] {
  const holder = { rng: (seed ^ Math.imul(round + 1, 0x9e3779b1)) | 0 };
  const plan = planOf(round);
  // Tyle ticków trwa runda razem z wybieraniem miejsca, z zapasem.
  const longest = planOf(0) + street.playTicks + RULES.tallyTicks;
  for (let i = 0; i < 4; i++) nextRandom(holder);
  const random = () => nextRandom(holder);
  const between = (low: number, high: number) => low + (high - low) * random();
  // Gdzie według planu będzie minister, co kilka ticków. Tłum schodzi mu z drogi, zamiast na niego wpadać.
  const visits = Array.from({ length: Math.ceil(longest / GLANCE) + 1 }, (_, i) => along(route, planned(route, i * GLANCE - plan)));
  const isApart = (ax: number, ay: number, bx: number, by: number, from: number, to: number, till: number) => {
    for (let tick = Math.max(plan, from); tick <= Math.min(longest, till); tick += GLANCE) {
      const t = clamp((tick - from) / (to - from), 0, 1);
      const m = visits[Math.floor(tick / GLANCE)]!;
      if (dist(ax + (bx - ax) * t, ay + (by - ay) * t, m.x, m.y) < 1.9) return false;
    }
    return true;
  };
  return Array.from({ length: street.people }, (_, who) => {
    // Połowa chce zobaczyć ministra z bliska, a reszta po prostu tędy idzie.
    const fan = who % 2 === 0;
    const spot = (tick: number): Vec => {
      for (let i = 0; i < 12; i++) {
        let [x, y] = [between(-street.w, street.w), between(-SQUARE.h, SQUARE.h)];
        if (fan) {
          const near = along(route, planned(route, tick - plan) + between(-3, 6));
          const a = between(-1, 1);
          const b = Math.sqrt(1 - a * a) * (random() < 0.5 ? -1 : 1);
          const far = between(2.6, 11);
          [x, y] = [near.x + a * far, near.y + b * far];
        }
        if (isFree(street, x, y, 0.6)) return { x, y };
      }
      return { x: street.w - 1, y: 0 };
    };
    const first = spot(0);
    const way: Way = { at: [], to: [], x: [first.x], y: [first.y], look: Math.floor(random() * LOOKS) };
    let tick = Math.round(between(0, 3) * TICKS_PER_SECOND);
    while (tick < longest) {
      const [x, y] = [way.x.at(-1)!, way.y.at(-1)!];
      let next = { x, y, walk: 1, wait: Math.round(TICKS_PER_SECOND * 0.7) };
      for (let i = 0; i < 14; i++) {
        const goal = spot(tick + 4 * TICKS_PER_SECOND);
        // Nikt nie idzie przez cały plac jednym ciągiem.
        const far = dist(x, y, goal.x, goal.y);
        const part = Math.min(1, between(3, 9) / Math.max(0.01, far));
        const [gx, gy] = [x + (goal.x - x) * part, y + (goal.y - y) * part];
        // Czasem ktoś po prostu się spieszy, więc bieg jeszcze niczego nie dowodzi.
        const pace = random() < 0.02 ? RULES.run * 0.9 : RULES.walk * between(0.9, 1.06);
        const walk = Math.max(1, Math.round(((far * part) / pace) * TICKS_PER_SECOND));
        const wait = Math.round(between(0.4, random() < 0.3 ? 6 : 2.6) * TICKS_PER_SECOND);
        if (far < 1.2 || !isFree(street, gx, gy, 0.6) || !isClear(street, x, y, gx, gy) || !isApart(x, y, gx, gy, tick, tick + walk, tick + walk + wait)) continue;
        next = { x: gx, y: gy, walk, wait };
        break;
      }
      way.at.push(tick);
      way.to.push(tick + next.walk);
      way.x.push(next.x);
      way.y.push(next.y);
      tick += next.walk + next.wait;
    }
    return way;
  });
}

/** Tłum układa się raz na rundę. Pamiętamy kilka ostatnich, bo mecz i jego przewidywana kopia mogą być w różnych rundach. */
const made: { seed: number; round: number; street: Street; ways: Way[] }[] = [];
function crowdOf(state: Pick<VipState, 'seed' | 'round' | 'routes'>): Way[] {
  const street = streetOf(state);
  const known = made.find((m) => m.seed === state.seed && m.round === state.round && m.street === street);
  if (known) return known.ways;
  const ways = makeCrowd(state.seed, state.round, routeOf(state), street);
  made.unshift({ seed: state.seed, round: state.round, street, ways });
  if (made.length > 6) made.pop();
  return ways;
}

export type Person = Vec & { dirX: number; dirY: number; walking: boolean; running: boolean };

/** Minister rozpycha tłum. Kto stoi bliżej niż ten promień, tego odsuwa, ale tak, żeby nikt nie przeskoczył. */
const PUSH = { from: 1.25, to: 2.3 };

/** Ile ticków minęło w tej rundzie, licząc od wybierania miejsc. */
export const roundTick = (state: Pick<VipState, 'tick' | 'phase' | 'phaseAt' | 'round'>): number => (state.phase === 'countdown' ? 0 : state.phase === 'plan' ? state.tick - state.phaseAt : planOf(state.round) + state.tick - state.phaseAt);

/** Gdzie jest ktoś z tłumu o tej godzinie. `clock` może być ułamkiem, żeby obraz był płynny. */
export function personAt(state: VipState, who: number, clock: number, minister: Vec | null): Person {
  const way = crowdOf(state)[who]!;
  let time = clock;
  for (const b of state.bystanders) if (b.who === who) time = bystanderClock(state, b, clock);
  let i = way.at.length - 1;
  while (i > 0 && way.at[i]! > time) i--;
  const [ax, ay, bx, by] = [way.x[i]!, way.y[i]!, way.x[i + 1]!, way.y[i + 1]!];
  const t = clamp((time - way.at[i]!) / (way.to[i]! - way.at[i]!), 0, 1);
  const long = dist(ax, ay, bx, by) || 1;
  const person: Person = { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, dirX: (bx - ax) / long, dirY: (by - ay) / long, walking: t > 0 && t < 1 && long > 0.05, running: false };
  // Metry na sekundę.
  person.running = person.walking && (long / (way.to[i]! - way.at[i]!)) * TICKS_PER_SECOND > RULES.walk * 1.4;
  if (minister) {
    const [dx, dy] = [person.x - minister.x, person.y - minister.y];
    const far = Math.sqrt(dx * dx + dy * dy);
    if (far < PUSH.to && far > 0.001) {
      const pushed = PUSH.from + (far / PUSH.to) * (PUSH.to - PUSH.from);
      person.x = minister.x + (dx / far) * pushed;
      person.y = minister.y + (dy / far) * pushed;
    }
  }
  return person;
}

/** Zegar kogoś, kto się przewrócił albo pokazuje dokumenty: staje na ten czas, a potem idzie dalej, jakby nic się nie stało. */
function bystanderClock(state: VipState, b: VipState['bystanders'][number], clock: number): number {
  const now = clock - roundTick(state) + state.tick;
  const pause = (from: number, ticks: number) => (from < 0 ? 0 : clamp(now - from, 0, ticks));
  return clock - b.delay - pause(b.fellAt, RULES.lunge.lieTicks) - pause(b.checkAt, RULES.check.ticks);
}

export const lookOf = (state: Pick<VipState, 'seed' | 'round' | 'routes'>, who: number): number => crowdOf(state)[who]!.look;

export const isDown = (b: VipState['bystanders'][number], tick: number): boolean => b.fellAt >= 0 && tick < b.fellAt + RULES.lunge.lieTicks;

/** Cały tłum w tym ticku. */
export function peopleAt(state: VipState): Person[] {
  const clock = roundTick(state);
  const minister = state.phase === 'plan' || state.phase === 'countdown' ? null : ministerAt(state);
  return Array.from({ length: streetOf(state).people }, (_, who) => personAt(state, who, clock, minister));
}
