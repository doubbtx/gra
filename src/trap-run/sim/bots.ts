import { isFree } from '../../sim/geometry.ts';
import { nextRandom } from '../../sim/rng.ts';
import { RULES, TRAP_SIZE } from '../data/rules.ts';
import { bulletOf, canKneel, gunnerOf, isExposed, LYING, sightOf } from './gun.ts';
import { airTime, canFire, canShove, IDLE_INPUT } from './race.ts';
import { arenaOf, buildWay, distanceToFinish, gapAt, holeAt, isOn, isSnow, phaseOf, SOLID, springsAt, strikes, type Way } from './track.ts';
import type { Gap, Input, Player, RunState, Track, Trap } from './types.ts';

export type BotSkill = {
  /** Co ile ticków wybiera kierunek na nowo. */
  thinkTicks: number;
  /** Szansa, że w ogóle zauważy, że pułapka została odpalona. */
  notice: number;
  /** Po tylu tickach od odpalenia dociera do niego, że coś mruga. */
  reactTicks: number;
  /** Na ile ticków naprzód układa sobie bieg. */
  sight: number;
  /** Szansa, że na klocku odbije się od razu, w rytmie, zamiast stawać i celować. */
  rhythm: number;
  /** O ile ticków najwyżej myli się w chwili wybicia. */
  jumpError: number;
  /** O ile najwyżej myli się, celując w środek klocka, w jednostkach toru. */
  hopError: number;
  /** Szansa, że przed gotową pułapką stanie i poczeka, aż wieża się nabierze. */
  bait: number;
  /** Szansa na pchnięcie w każdym ticku, w którym ma kogo pchnąć. */
  shoveChance: number;
  /** W wieży: o ile najwyżej myli się, zgadując, gdzie będzie biegnący. */
  aimError: number;
  /** W wieży: na ilu złapanych naraz czeka, zanim odpali. */
  patience: number;
  /** W wieży: tyle najwyżej zwleka z następnym odpaleniem. */
  waitTicks: number;
  /** Szansa, że zboczy po nabój, który leży na następnym odcinku. */
  greed: number;
  /** Szansa, że z nabojem położy się przy karabinie, zamiast nieść go na metę. */
  snipe: number;
  /** O ile najwyżej myli się, celując z karabinu. */
  aimDrift: number;
  /** W wieży: szansa, że w danej chwili woli kucać, gdy ktoś do niej celuje. */
  nerves: number;
};

/** Pamięć bota. Leży poza stanem gry, bo tak samo poza nim leży głowa człowieka. */
export type BotMind = {
  skill: BotSkill;
  rng: number;
  round: number;
  heading: number;
  thinkAt: number;
  /** Czy zauważył daną pułapkę. Klucz to jej numer. */
  noticed: Record<number, boolean>;
  /** Do kiedy czeka przed daną pułapką. */
  waits: Record<number, number>;
  jumpError: number;
  /** Czy omija dany skrót. Klucz to numer skrótu. */
  avoid: Record<number, boolean>;
  /** Gdzie chce wylądować po tym skoku. */
  leap: { x: number; y: number } | null;
  /** Czy z tego klocka chce się od razu odbić dalej. */
  bounce: boolean;
  /** O ile w tej chwili chwieje się na belce. */
  wobble: number;
  /** Do kiedy czeka, aż ktoś zwolni klocek. */
  queueUntil: number;
  /** Od tego ticku rozgląda się, co odpalić. */
  fireAt: number;
  /** Czy idzie po dany nabój. Klucz to jego numer. */
  wants: Record<number, boolean>;
  /** Czy chce strzelić z karabinu, jeśli będzie miał czym. */
  snipes: boolean;
  miss: { y: number; z: number };
  /** Do kiedy trzyma się tego, że kuca albo stoi. */
  duckAt: number;
  ducks: boolean;
};

export function createBot(skill: BotSkill, seed: number): BotMind {
  return { skill, rng: seed | 0, round: -1, heading: 0, thinkAt: 0, noticed: {}, waits: {}, jumpError: 0, avoid: {}, leap: null, bounce: false, wobble: 0, queueUntil: 0, fireAt: 0, wants: {}, snipes: false, miss: { y: 0, z: 0 }, duckAt: 0, ducks: false };
}

/** Mapy toru dla każdego układu: czy most stoi i które skróty bot omija. Liczą się raz, gdy są potrzebne. */
const maps = new WeakMap<Track, Map<string, Way>>();
function wayFor(track: Track, noBridge: boolean, avoid: readonly number[]): Way {
  let known = maps.get(track);
  if (!known) maps.set(track, (known = new Map()));
  const key = `${noBridge}:${avoid.join()}`;
  let way = known.get(key);
  if (!way) known.set(key, (way = buildWay(track, noBridge, avoid)));
  return way;
}

/** Kierunki, w które bot potrafi biec: prosto, coraz bardziej w bok i trochę do tyłu. */
const HEADINGS = [0, 0.2, -0.2, 0.45, -0.45, 0.8, -0.8, 1.4, -1.4, 3, -3, 40, -40].map((side) => {
  const d = Math.sqrt(1 + side * side);
  return { x: 1 / d, y: side / d };
});
// Na końcu stanie w miejscu: czasem najlepiej poczekać, aż wybuchnie.
HEADINGS.push({ x: -0.5, y: Math.sqrt(0.75) }, { x: -0.5, y: -Math.sqrt(0.75) }, { x: -1, y: 0 }, { x: 0, y: 0 });

/** Gdzie bot widzi siebie po kilku krokach. */
type Mark = { x: number; y: number; vx: number; vy: number; hit: number };

/** Tyle ticków mija między kolejnymi punktami, w których bot wyobraża sobie siebie. */
const STRIDE = 3;
const KEPT = 1 - RULES.runResponse;
const TURN = 1 - KEPT * KEPT * KEPT;

export function botInput(mind: BotMind, state: RunState, id: number, track: Track): Input {
  const me = state.players[id]!;
  if (state.round !== mind.round) {
    mind.round = state.round;
    mind.noticed = {};
    mind.waits = {};
    mind.avoid = {};
    mind.leap = null;
    mind.bounce = false;
    mind.wants = {};
    mind.snipes = nextRandom(mind) < mind.skill.snipe;
    mind.thinkAt = mind.fireAt = mind.queueUntil = mind.duckAt = 0;
    mind.jumpError = roll(mind) * mind.skill.jumpError;
  }
  if (state.phase !== 'race' || me.place === 'below') return IDLE_INPUT;
  if (me.place === 'tower') return state.stormAt < 0 ? pullLever(mind, state, me, track) : brawl(mind, state, me, track);
  if (me.downUntil > 0) {
    mind.leap = null;
    mind.thinkAt = mind.queueUntil = 0;
    mind.jumpError = roll(mind) * mind.skill.jumpError;
    return IDLE_INPUT;
  }
  return run(mind, state, me, track);
}

/** Losowa liczba od -1 do 1. */
function roll(mind: BotMind): number {
  return nextRandom(mind) * 2 - 1;
}

// Bieg

function run(mind: BotMind, state: RunState, me: Player, track: Track): Input {
  if (me.kneelAt >= 0) return takeAim(mind, state, me);
  const gap = hopNear(mind, state, me, track);
  if (gap) return hop(mind, state, me, gap, track);
  const beams = track.gaps.find((g) => g.paths && me.x > g.col * track.cell - 150 && me.x < (g.col + g.cols) * track.cell + 20);
  if (beams) return balance(mind, state, me, beams, track);
  mind.leap = null;
  if (mind.snipes && state.stormAt < 0 && bulletOf(state, me) >= 0 && !gunnerOf(state) && Math.abs(me.x - track.gun.x) < 88 && state.players.some(isExposed)) {
    return { ...goTo(me, track.gun.x - 38, track.gun.y), fire: canKneel(state, me, track) };
  }
  if (state.tick >= mind.thinkAt) {
    mind.thinkAt = state.tick + mind.skill.thinkTicks;
    mind.heading = bestHeading(mind, state, me, track);
  }
  if (isBaiting(mind, state, me, track)) return { ...IDLE_INPUT, moveX: me.vx > 1 ? -1 : 0 };
  if (needsRunUp(state, me, track)) return { ...IDLE_INPUT, moveX: -1 };
  const dir = HEADINGS[mind.heading]!;
  const jump = wantsJump(mind, state, me, dir, track);
  if (jump) mind.jumpError = roll(mind) * mind.skill.jumpError;
  return { ...IDLE_INPUT, moveX: dir.x, moveY: dir.y, jump, shove: wantsShove(mind, state, me) };
}

function wantsShove(mind: BotMind, state: RunState, me: Player): boolean {
  return state.tick >= me.shoveReadyAt && state.players.some((p) => p !== me && canShove(state, me, p)) && nextRandom(mind) < mind.skill.shoveChance;
}

/** Nabój nad tą przepaścią, po który bot chce zboczyć. Decyduje raz, przed wejściem. */
function bulletIn(mind: BotMind, state: RunState, me: Player, gap: Gap, track: Track): { x: number; y: number } | undefined {
  const { cell } = track;
  const n = track.bullets.findIndex((b) => b.x > gap.col * cell && b.x < (gap.col + gap.cols) * cell);
  if (n < 0 || state.bullets[n] !== LYING || me.x > track.bullets[n]!.x + 25 || bulletOf(state, me) >= 0) return undefined;
  return (mind.wants[n] ??= nextRandom(mind) < mind.skill.greed) ? track.bullets[n] : undefined;
}

/** Tyle ticków bot leży przy karabinie, zanim uzna, że się nie opłaca. */
const PATIENCE = 150;

/** Przy karabinie: prowadzi lufę na sterującego i strzela, gdy celownik akurat na niego najedzie. */
function takeAim(mind: BotMind, state: RunState, me: Player): Input {
  const { gun } = RULES;
  const since = state.tick - me.kneelAt;
  const sight = sightOf(state, me);
  const up = state.players.filter((p) => p.side === 'tower' && p.place === 'tower');
  // Gdy w wieży wszyscy tylko kucają, szkoda czasu: lepiej donieść nabój na metę.
  if (!up.length || (since > PATIENCE && !up.some(isExposed))) {
    mind.snipes = false;
    return { ...IDLE_INPUT, jump: true };
  }
  if (state.tick >= mind.thinkAt) {
    mind.thinkAt = state.tick + 40;
    mind.miss = { y: roll(mind) * mind.skill.aimDrift, z: roll(mind) * mind.skill.aimDrift };
  }
  const cost = (p: Player) => Math.abs(p.y - me.aimY) + (isExposed(p) ? 0 : 200);
  const to = up.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const [y, z] = [to.y + mind.miss.y, (gun.low + gun.high) / 2 + mind.miss.z];
  const on = isExposed(to) && Math.abs(sight.y - y) < gun.half && Math.abs(sight.z - z) < (gun.high - gun.low) / 2;
  const steer = (d: number) => Math.max(-1, Math.min(1, d / 12));
  return { ...IDLE_INPUT, moveX: steer(z - me.aimZ), moveY: steer(y - me.aimY), fire: since > gun.settle * 0.7 && ((on && nextRandom(mind) < 0.2) || since > PATIENCE + 60) };
}

// Klocki

const isOnTrack = (p: Player) => p.place === 'track' && p.downUntil === 0;

/** Czy most albo palety już runęły, a bot o tym wie. Dziurę w ziemi prędzej czy później zobaczy każdy. */
function isGone(mind: BotMind, state: RunState, trap: Trap): boolean {
  return trap.firedAt >= 0 && (sees(mind, state, trap) || state.tick - springsAt(trap) > RULES.collapseTicks);
}

/** Przepaść z klockami, przed którą albo nad którą bot właśnie jest. Dopóki stoi most, klocka nie potrzebuje. */
function hopNear(mind: BotMind, state: RunState, me: Player, track: Track): Gap | undefined {
  const { cell } = track;
  const gap = track.gaps.find((g) => g.hop && me.x > g.col * cell - 150 && me.x < (g.col + g.cols) * cell);
  const bridge = gap && state.traps.find((t) => t.kind === 'bridge' && t.col === gap.col);
  return bridge && !isGone(mind, state, bridge) ? undefined : gap;
}

/** Prostokąt, na którym bot chce stanąć. */
type Spot = { left: number; right: number; top: number; bottom: number };
/** Tyle miejsca od krawędzi zostawia sobie bot, gdy ma z czego. */
const RIM = 34;

/** Najbliższe klocki przed botem, a za ostatnimi drugi brzeg. */
function nextSpot(mind: BotMind, state: RunState, me: Player, gap: Gap, track: Track): Spot {
  const { cell, rows } = track;
  const fallen = state.traps.some((t) => t.kind === 'stones' && t.col === gap.col && isGone(mind, state, t));
  const ahead = gap.stones.filter((s) => s.col * cell > me.x && !(s.loose && fallen));
  const first = Math.min(...ahead.map((s) => Math.floor(s.col)));
  let best: Spot = { left: (gap.col + gap.cols) * cell, right: (gap.col + gap.cols + 1) * cell, top: 0, bottom: rows * cell };
  let least = Infinity;
  for (const s of ahead) {
    if (Math.floor(s.col) !== first) continue;
    const spot = { left: s.col * cell, right: (s.col + s.cols) * cell, top: s.row * cell, bottom: (s.row + s.rows) * cell };
    // Szeroka paleta kusi, bo łatwiej na nią trafić.
    const cost = Math.abs(me.y - within(me.y, spot.top, spot.bottom)) - (s.loose ? 70 : 0);
    if (cost >= least) continue;
    least = cost;
    best = spot;
  }
  return best;
}

/** Miejsce między `from` a `to` najbliższe `value`, z zapasem od brzegów, jeśli jest z czego. */
function within(value: number, from: number, to: number): number {
  const rim = Math.min(RIM, (to - from) / 2);
  return Math.min(to - rim, Math.max(from + rim, value));
}

/** Idzie do punktu i zatrzymuje się w nim. */
function goTo(me: Player, x: number, y: number): Input {
  const moveX = (x - me.x - me.vx * 3) / 18;
  const moveY = (y - me.y - me.vy * 3) / 18;
  const d = Math.max(1, Math.sqrt(moveX * moveX + moveY * moveY));
  return { ...IDLE_INPUT, moveX: moveX / d, moveY: moveY / d };
}

/** Skakanie po klockach: stanąć, wycelować w następny, rozpędzić się i w powietrzu poprawić lot. */
function hop(mind: BotMind, state: RunState, me: Player, gap: Gap, track: Track): Input {
  const { cell } = track;
  if (me.z > 0) {
    if (!mind.leap) return { ...IDLE_INPUT, moveX: 1 };
    // Tyle ticków zostało do lądowania. W powietrzu skręca się powoli, więc poprawka jest z zapasem.
    const left = Math.max(1, airTime(me));
    const steer = (from: number, to: number, v: number) => ((to - from) / left - v) / 1.6 + (to - from) / left / RULES.runSpeed;
    const x = steer(me.x, mind.leap.x, me.vx);
    const y = steer(me.y, mind.leap.y, me.vy);
    const d = Math.max(1, Math.sqrt(x * x + y * y));
    // Odbija się tylko wtedy, gdy następny klocek jest mniej więcej na wprost, a za nim jeszcze coś stoi.
    if (mind.bounce && left <= 2) {
      const spot = nextSpot(mind, state, { ...me, ...mind.leap }, gap, track);
      const next = { x: spot.left + Math.min(50, (spot.right - spot.left) / 2), y: within(mind.leap.y, spot.top, spot.bottom) };
      mind.bounce = false;
      if (Math.abs(next.y - mind.leap.y) < 70 && next.x - mind.leap.x < 215 && mind.leap.x < (gap.col + gap.cols) * cell && !state.players.some((p) => p !== me && isOnTrack(p) && Math.abs(p.x - next.x) + Math.abs(p.y - next.y) < 90)) {
        mind.leap = { x: next.x + roll(mind) * mind.skill.hopError, y: next.y + roll(mind) * mind.skill.hopError };
        mind.bounce = nextRandom(mind) < mind.skill.rhythm;
        return { ...IDLE_INPUT, moveX: x / d, moveY: y / d, jump: true };
      }
    }
    return { ...IDLE_INPUT, moveX: x / d, moveY: y / d };
  }
  mind.leap = null;
  const start = gap.col * cell;
  const here = me.x < start ? null : gap.stones.find((s) => me.x > s.col * cell - RULES.stoneEdge && me.x < (s.col + s.cols) * cell + RULES.stoneEdge && me.y > s.row * cell - RULES.stoneEdge && me.y < (s.row + s.rows) * cell + RULES.stoneEdge);
  const edge = here ? (here.col + here.cols) * cell : start;
  const toward = bulletIn(mind, state, me, gap, track)?.y ?? me.y;
  const spot = nextSpot(mind, state, { ...me, y: toward }, gap, track);
  const y = within(toward, spot.top, spot.bottom);
  // Na klocku nie zejdzie się dalej w bok niż do jego brzegu.
  const lane = here ? within(y, here.row * cell, (here.row + here.rows) * cell) : y;
  const kettle = state.traps.find((t) => t.kind === 'ball' && t.col >= gap.col && t.col < gap.col + gap.cols && sees(mind, state, t));
  // Przed kotłem ucieka na dalszą połowę klocka.
  const back = kettle ? (here && (kettle.col + 0.5) * cell < edge ? edge - 22 : (here ? here.col * cell : start - cell) + 22) : edge - (here ? 46 : 70);
  const landing = { x: spot.left + Math.min(50, (spot.right - spot.left) / 2), y };
  if (state.tick - me.landedAt < RULES.landingTicks) return { ...goTo(me, back, lane), shove: wantsShove(mind, state, me) };

  // Gdy na klocku już ktoś stoi, bot chwilę czeka, aż się zwolni.
  const crowd = state.players.filter((p) => p !== me && p.place === 'track' && p.downUntil === 0 && p.x > spot.left - 60 && p.x < spot.right && p.y > spot.top - 20 && p.y < spot.bottom + 20).length;
  const full = spot.bottom - spot.top < 300 && crowd >= (spot.bottom - spot.top > 150 ? 2 : 1);
  if (!full) mind.queueUntil = 0;
  else mind.queueUntil ||= state.tick + 45 + Math.floor(nextRandom(mind) * 40);
  const waits = full && state.tick < mind.queueUntil;
  if (waits || (kettle && isSwept(state, me, landing, kettle, track))) return { ...goTo(me, back, lane), shove: wantsShove(mind, state, me) };

  // Najpierw ustawia się na wprost, potem biegnie do krawędzi.
  const aside = Math.abs(me.y - lane);
  if (aside > 22 && edge - me.x < 60) return { ...goTo(me, edge - 70, lane), shove: wantsShove(mind, state, me) };
  const jump = edge - me.x < 16 + me.vx * 1.5;
  if (jump) {
    mind.leap = { x: landing.x + roll(mind) * mind.skill.hopError, y: landing.y + roll(mind) * mind.skill.hopError };
    mind.bounce = !kettle && nextRandom(mind) < mind.skill.rhythm;
  }
  const toY = Math.max(-1, Math.min(1, (lane - me.y - me.vy * 3) / 18));
  return { ...IDLE_INPUT, moveX: Math.sqrt(1 - toY * toY * 0.5), moveY: toY, jump, shove: wantsShove(mind, state, me) };
}

// Belki

/** Rzut punktu na łamaną: jak daleko od niej jest i ile drogi ma za sobą. */
function along(path: readonly { x: number; y: number }[], p: { x: number; y: number }): { off: number; at: number } {
  let best = { off: Infinity, at: 0 };
  let passed = 0;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const long = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (long * long)));
    const off = Math.abs(a.x + (b.x - a.x) * t - p.x) + Math.abs(a.y + (b.y - a.y) * t - p.y);
    if (off < best.off) best = { off, at: passed + long * t };
    passed += long;
  }
  return best;
}

/** Punkt łamanej tyle drogi od jej początku. Odcinki są równoległe do osi. */
function pointOn(path: readonly { x: number; y: number }[], at: number): { x: number; y: number } {
  let left = at;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const long = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    if (left <= long) return { x: a.x + ((b.x - a.x) * left) / long, y: a.y + ((b.y - a.y) * left) / long };
    left -= long;
  }
  return path.at(-1)!;
}

/** Przejście po belce: patrzeć kawałek przed siebie, nie wchodzić pod kocioł i nie wpadać na tego z przodu. */
function balance(mind: BotMind, state: RunState, me: Player, gap: Gap, track: Track): Input {
  const { cell } = track;
  const paths = gap.paths!.map((path) => path.map(([col, row]) => ({ x: col * cell, y: row * cell })));
  const start = gap.col * cell;
  const bullet = bulletIn(mind, state, me, gap, track);
  const own = paths.reduce((a, b) => (Math.abs(b[0]!.y - me.y) < Math.abs(a[0]!.y - me.y) && me.x < start ? b : me.x >= start && along(b, me).off < along(a, me).off ? b : a));
  const shove = wantsShove(mind, state, me);
  // Nabój leży na przedłużeniu pierwszego odcinka belki, za zakrętem.
  const spur = bullet && (me.x < start - 40 ? paths : [own]).find((p) => Math.abs(p[1]!.y - bullet.y) < 5);
  const path = spur ? [spur[0]!, spur[1]!, bullet] : own;
  const [, corner] = own;
  if (!spur && me.x > corner!.x + 14 && Math.abs(me.y - corner!.y) < 40 && Math.abs(own[2]!.y - corner!.y) > 60) return { ...goTo(me, corner!.x, corner!.y), shove };
  if (me.x < start && start - me.x < 55 && Math.abs(me.y - path[0]!.y) > 16) return { ...goTo(me, start - 60, path[0]!.y), shove };
  const { at } = along(path, me);
  if (state.tick >= mind.thinkAt) {
    mind.thinkAt = state.tick + mind.skill.thinkTicks;
    mind.wobble = roll(mind) * mind.skill.hopError * 0.4;
  }
  const kettle = state.traps.find((t) => t.kind === 'ball' && t.col >= gap.col && t.col < gap.col + gap.cols && sees(mind, state, t));
  if (kettle) for (let t = 0; t <= 66; t += 3) {
    const p = pointOn(path, at + RULES.runSpeed * t);
    // Kto już stoi pod kotłem, ten ucieka do przodu.
    if (t > 6 && strikes(track, kettle, p.x, p.y, 0, state.tick + t)) return { ...goTo(me, pointOn(path, at - 8).x, pointOn(path, at - 8).y), shove };
  }
  const ahead = state.players.some((p) => p !== me && p.place === 'track' && p.downUntil === 0 && along(path, p).off < 40 && along(path, p).at > at + 5 && along(path, p).at < at + 62);
  const to = pointOn(path, at + 34);
  const [x, y] = [to.x - me.x, to.y - me.y + (me.x > start ? mind.wobble : 0)];
  const d = Math.max(1, Math.sqrt(x * x + y * y));
  const pace = ahead ? 0.45 : 1;
  return { ...IDLE_INPUT, moveX: (x / d) * pace, moveY: (y / d) * pace, shove };
}

/** Czy kocioł trafi kogoś, kto teraz skoczy w to miejsce. */
function isSwept(state: RunState, me: Player, to: { x: number; y: number }, kettle: Trap, track: Track): boolean {
  const flight = (2 * RULES.jumpSpeed) / RULES.gravity;
  for (let t = 0; t <= flight + 20; t += 3) {
    const k = Math.min(1, t / flight);
    for (const slack of [-5, 5]) if (strikes(track, kettle, me.x + (to.x - me.x) * k, me.y + (to.y - me.y) * k, 0, state.tick + t + slack)) return true;
  }
  return false;
}

/** Czy bot wie, że ta pułapka zaraz zadziała albo już działa. */
function sees(mind: BotMind, state: RunState, trap: Trap): boolean {
  const phase = phaseOf(trap, state.tick);
  if (phase !== 'warning' && phase !== 'active') return false;
  if (state.tick - trap.firedAt < mind.skill.reactTicks) return false;
  return (mind.noticed[trap.id] ??= nextRandom(mind) < mind.skill.notice);
}

/** Staje przed gotową pułapką i udaje, że zaraz wbiegnie. Każdą próbuje tak najwyżej raz. */
function isBaiting(mind: BotMind, state: RunState, me: Player, track: Track): boolean {
  if (state.stormAt >= 0 || state.phaseEndsAt - state.tick < 700) return false;
  for (const trap of state.traps) {
    if (trap.firedAt >= 0) continue;
    const before = trap.col * track.cell - me.x;
    if (before < 15 || before > 130 || me.y < trap.row * track.cell || me.y > (trap.row + TRAP_SIZE[trap.kind].rows) * track.cell) continue;
    const until = (mind.waits[trap.id] ??= nextRandom(mind) < mind.skill.bait ? state.tick + 20 + Math.floor(nextRandom(mind) * 45) : 0);
    if (state.tick < until) return true;
  }
  return false;
}

/** Których skrótów bot nie chce. Decyduje raz, przed wejściem, według tego, ile zapadni jest tam jeszcze gotowych. */
function avoided(mind: BotMind, state: RunState, me: Player, track: Track): number[] {
  const list: number[] = [];
  track.shortcuts.forEach((s, n) => {
    const before = s.col * track.cell - me.x;
    if (before < 0 && n in mind.avoid) return mind.avoid[n] && list.push(n);
    if (before > 600) return delete mind.avoid[n];
    const armed = state.traps.filter((t) => t.firedAt < 0 && t.col >= s.col && t.col < s.col + s.cols && t.row === s.row).length;
    if (!armed || state.stormAt >= 0) mind.avoid[n] = false;
    else mind.avoid[n] ??= nextRandom(mind) < armed * 0.25;
    return mind.avoid[n] && list.push(n);
  });
  return list;
}

/** Co bot potrafi zrobić po pierwszych krokach: biec dalej tak samo, prosto, stanąć albo się cofnąć. */
const STRAIGHT = 0;
const BACK = HEADINGS.length - 2;
const STAND = HEADINGS.length - 1;
/** Bot nie przechodzi na styk: sprawdza też miejsca i chwile tuż obok. */
const MARGIN = [[0, 0, 0], [16, 16, 1], [-16, -16, 2], [16, -16, 1], [-16, 16, 2]] as const;
/** Tyle ticków biegnie w wybranym kierunku, zanim w wyobraźni zmieni zdanie. */
const COMMIT = 12;

function bestHeading(mind: BotMind, state: RunState, me: Player, track: Track): number {
  const arena = arenaOf(track);
  const { sight } = mind.skill;
  const traps = state.traps.filter((t) => {
    const x = t.col * track.cell;
    return x < me.x + sight * 6 && x + TRAP_SIZE[t.kind].cols * track.cell > me.x - 250 && sees(mind, state, t);
  });
  const fallen = state.traps.some((t) => t.kind === 'bridge' && isGone(mind, state, t));
  const way = wayFor(track, fallen, avoided(mind, state, me, track));
  const start = distanceToFinish(way, me.x, me.y);
  const safe = state.tick >= me.mercyUntil;
  const deadly = (x: number, y: number, then: number) => {
    // Przez rów i zapadnię da się skoczyć, więc tu liczy się tylko to, co trzeba ominąć.
    if (isChasm(track, x) && holeAt(track, state.traps, x, y, then) !== SOLID) return true;
    return traps.some((t) => {
      if (t.kind === 'ice') return phaseOf(t, then) === 'active' && isOn(track, t, x, y, -20) && !isOn(track, t, me.x, me.y);
      return safe && phaseOf(t, then) === 'active' && MARGIN.some(([dx, dy, dt]) => strikes(track, t, x + dx, y + dy, 0, then - dt));
    });
  };
  /** Biegnie w wyobraźni od `from` do `to` ticków naprzód. `hit` to tick, w którym by oberwał, albo -1. */
  const imagine = (at: Mark, dir: { x: number; y: number }, from: number, to: number): Mark => {
    let { x, y, vx, vy } = at;
    for (let ahead = from + STRIDE; ahead <= to; ahead += STRIDE) {
      const speed = RULES.runSpeed * (isSnow(track, x, y) ? RULES.snowSpeed : 1);
      vx += (dir.x * speed - vx) * TURN;
      vy += (dir.y * speed - vy) * TURN;
      const nextX = x + vx * STRIDE;
      const nextY = y + vy * STRIDE;
      if (!isFree(arena, nextX, nextY, RULES.playerRadius - 2)) return { x, y, vx: 0, vy: 0, hit: deadly(x, y, state.tick + ahead) ? ahead : -1 };
      x = nextX;
      y = nextY;
      if (deadly(x, y, state.tick + ahead)) return { x, y, vx, vy, hit: ahead };
    }
    return { x, y, vx, vy, hit: -1 };
  };
  const scoreOf = (end: Mark) => start - distanceToFinish(way, end.x, end.y) - (end.hit < 0 ? 0 : 900 - 6 * end.hit);
  let best = mind.heading;
  let bestScore = -Infinity;
  HEADINGS.forEach((dir, i) => {
    const near = imagine({ ...me, hit: -1 }, dir, 0, COMMIT);
    let score = -Infinity;
    if (near.hit >= 0) score = scoreOf(near);
    else for (const next of new Set([i, STRAIGHT, BACK, STAND])) score = Math.max(score, scoreOf(imagine(near, HEADINGS[next]!, COMMIT, sight)));
    // Rów trzeba przeskoczyć na wprost i z rozpędu.
    if (dir.x < 0.85 && ditches(track).some((g) => g.col * track.cell > me.x && g.col * track.cell < me.x + 150)) score -= 60;
    score += (i === mind.heading ? 12 : 0) + nextRandom(mind) * 4;
    if (score <= bestScore) return;
    best = i;
    bestScore = score;
  });
  return best;
}

/** Zwykłe rowy, przez które skacze się na wprost. */
const ditches = (track: Track) => track.gaps.filter((g) => !g.stones.length);

/** Rozpadlina z mostem. Klocki i belki bot przechodzi osobno, więc z daleka się ich nie boi. */
function isChasm(track: Track, x: number): boolean {
  const gap = gapAt(track, x);
  return gap !== undefined && track.traps.some((t) => t.kind === 'bridge' && t.col === gap.col);
}

/** Tuż przed rowem i bez rozpędu: skok się nie uda, więc trzeba się cofnąć. */
function needsRunUp(state: RunState, me: Player, track: Track): boolean {
  if (me.z > 0 || state.tick < me.stunnedUntil) return false;
  return ditches(track).some((g) => {
    const before = g.col * track.cell - me.x;
    // Kto już się cofa, cofa się dalej, aż będzie miał miejsce.
    return before > 0 && before < (me.vx < 0 ? 75 : 40) && me.vx < RULES.runSpeed * 0.62;
  });
}

/** Skacze, gdy za chwilę wpadłby do dziury albo pod bal. Im gorszy bot, tym bardziej nie w porę. */
function wantsJump(mind: BotMind, state: RunState, me: Player, dir: { x: number; y: number }, track: Track): boolean {
  if (me.z > 0 || state.tick < me.stunnedUntil || dir.x < 0.3 && dir.x > -0.4) return false;
  const known = state.traps.filter((t) => (t.kind === 'trapdoor' || t.kind === 'logs') && sees(mind, state, t));
  for (let ahead = 1; ahead <= 26; ahead += 2) {
    const x = me.x + me.vx * ahead;
    const y = me.y + me.vy * ahead;
    const then = state.tick + ahead;
    if (known.some((t) => t.kind === 'logs' && strikes(track, t, x, y, 0, then))) return ahead <= 15 + mind.jumpError * 0.6;
    if (isChasm(track, x)) return false;
    const hole = holeAt(track, known, x, y, then);
    if (hole === SOLID) continue;
    // Bez rozpędu skok jest krótki, więc lepiej podbiec do samej krawędzi.
    return ahead <= 9 * Math.min(1, Math.max(0.2, me.vx / RULES.runSpeed)) + mind.jumpError;
  }
  return false;
}

// Wieża

/** Która pułapka złapie teraz najwięcej osób, jeśli nikt nie zareaguje. Bot czeka na grupę, ale nie w nieskończoność. */
function pullLever(mind: BotMind, state: RunState, me: Player, track: Track): Input {
  if (me.place !== 'tower') return IDLE_INPUT;
  const gunner = gunnerOf(state);
  if (gunner && state.tick - gunner.kneelAt > mind.skill.reactTicks) {
    if (state.tick >= mind.duckAt) {
      mind.duckAt = state.tick + 30 + Math.floor(nextRandom(mind) * 45);
      mind.ducks = nextRandom(mind) < mind.skill.nerves;
    }
    if (mind.ducks) return { ...IDLE_INPUT, jump: true };
  }
  if (state.tick < me.triggerReadyAt) {
    mind.fireAt = me.triggerReadyAt + Math.floor(nextRandom(mind) * mind.skill.waitTicks);
    return IDLE_INPUT;
  }
  if (state.tick < mind.fireAt || (state.tick + me.id * 3) % 6) return IDLE_INPUT;
  const runners = state.players.filter((p) => p.place === 'track' && p.downUntil === 0);
  const error = roll(mind) * mind.skill.aimError;
  let best = -1;
  let bestWorth = 0;
  for (const trap of state.traps) {
    if (!canFire(state, me, trap)) continue;
    const end = (trap.col + TRAP_SIZE[trap.kind].cols) * track.cell;
    const worth = runners.reduce((sum, p) => sum + chance(state, trap, p, error, track), 0);
    // Gdy przed pułapką zostało mało osób, nie ma na co czekać.
    const left = state.players.filter((p) => p.place === 'track' && p.x < end).length;
    if (worth < Math.min(mind.skill.patience, left * 0.45) || worth <= bestWorth) continue;
    best = trap.id;
    bestWorth = worth;
  }
  return best < 0 ? IDLE_INPUT : { ...IDLE_INPUT, target: best, fire: true };
}

/** Szansa, że ten biegnący da się złapać, jeśli pobiegnie dalej tak jak teraz. */
function chance(state: RunState, trap: Trap, p: Player, error: number, track: Track): number {
  const from = trap.col * track.cell - p.x;
  if (from > 420 || p.x > (trap.col + TRAP_SIZE[trap.kind].cols) * track.cell || p.x > track.finishX) return 0;
  const fired = { ...trap, firedAt: state.tick };
  const springs = springsAt(fired);
  const wait = springs - state.tick;
  const window = { mine: RULES.activeTicks.mine, ice: 40, trapdoor: 22, ball: 60, logs: 90, bridge: 6, stones: 40 }[trap.kind];
  for (let t = 0; t <= window; t += trap.kind === 'mine' || trap.kind === 'bridge' ? 2 : 4) {
    const x = p.x + p.vx * (wait + t) + error * 4;
    const y = p.y + p.vy * (wait + t) * 0.6;
    if (trap.kind === 'ice') {
      if (isOn(track, trap, x, y) && p.vx > 3) return 0.7;
    } else if (trap.kind === 'stones') {
      // Kto wisi w powietrzu albo stoi na małym klocku, tego palety nie ruszą.
      if (track.gaps.some((g) => g.stones.some((s) => s.loose && p.x + 130 > s.col * track.cell && p.x < (s.col + s.cols) * track.cell && p.y > s.row * track.cell - 20 && p.y < (s.row + s.rows) * track.cell + 20))) return 0.7;
      return 0;
    } else if (trap.kind === 'trapdoor' || trap.kind === 'bridge') {
      if (holeAt(track, [fired], x, y, springs + t) === trap.id) return trap.kind === 'bridge' ? 0.95 : 0.8;
    } else if (strikes(track, fired, x, y, 0, springs + t)) return trap.kind === 'logs' ? 0.6 : 0.75;
  }
  return 0;
}

/** Bójka na wieży: zajść kogoś od środka podłogi i pchnąć na zewnątrz. */
function brawl(mind: BotMind, state: RunState, me: Player, track: Track): Input {
  const { tower } = track;
  const middle = { x: tower.x + tower.w / 2, y: tower.y + tower.h / 2 };
  let target: Player | null = null;
  let bestScore = Infinity;
  for (const p of state.players) {
    if (p === me || p.place !== 'tower') continue;
    const dx = p.x - me.x;
    const dy = p.y - me.y;
    // Za sterującego jest więcej, więc po niego warto pójść dalej.
    const score = Math.sqrt(dx * dx + dy * dy) - (p.side === 'tower' ? 160 : 0) + (state.tick < p.mercyUntil ? 200 : 0);
    if (score >= bestScore) continue;
    target = p;
    bestScore = score;
  }
  const edge = Math.min(me.x - tower.x, me.y - tower.y, tower.x + tower.w - me.x, tower.y + tower.h - me.y);
  const go = (x: number, y: number, shove = false): Input => {
    const d = Math.max(1, Math.sqrt((x - me.x) * (x - me.x) + (y - me.y) * (y - me.y)));
    return { ...IDLE_INPUT, moveX: (x - me.x) / d, moveY: (y - me.y) / d, shove };
  };
  if (!target || edge < 55) return go(middle.x, middle.y, target !== null && canShove(state, me, target) && nextRandom(mind) < mind.skill.shoveChance);
  const outX = target.x - middle.x;
  const outY = target.y - middle.y;
  const out = Math.max(1, Math.sqrt(outX * outX + outY * outY));
  const facing = ((target.x - me.x) * outX + (target.y - me.y) * outY) / out;
  if (canShove(state, me, target) && state.tick >= me.shoveReadyAt) {
    return go(target.x, target.y, nextRandom(mind) < mind.skill.shoveChance * (facing > 0 ? 3 : 1));
  }
  // Najpierw staje między celem a środkiem, żeby pchnąć go na zewnątrz.
  if (facing < 0 && out > 60) return go(target.x - (outX / out) * 70, target.y - (outY / out) * 70);
  return go(target.x, target.y);
}
