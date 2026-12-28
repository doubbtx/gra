import { nextRandom } from '../../sim/rng.ts';
import { GAUGES, RULES, TICKS_PER_SECOND, type Gauge } from '../data/rules.ts';
import type { AirdropState, Flock, Input, Player } from './types.ts';

export const IDLE_INPUT: Input = { x: 0, y: 0, dive: false, tug: false, open: false, kick: false };
const DT = 1 / TICKS_PER_SECOND;
/** Najdłużej tyle trwa jeden skok, choćby nikt nic nie robił. */
const LONGEST = 45 * TICKS_PER_SECOND;

export function createAirdrop(players: number, seed: number): AirdropState {
  const state: AirdropState = {
    version: 1,
    tick: 0,
    phase: 'ready',
    phaseEndsAt: RULES.readyTicks,
    jump: 0,
    gauges: [],
    sea: 0,
    spot: { x: 0, y: 0 },
    cans: [],
    flocks: [],
    wind: { x: 0, y: 0 },
    players: Array.from({ length: players }, () => ({
      x: 0, y: 0, z: 0, vx: 0, vy: 0, fall: 0, how: 'wing', diving: false, openedAt: -1, openTick: 0, forcedBy: -1, downTick: 0, crashed: false, inside: false,
      tumbleUntil: 0, kickAt: 0, tugWhom: -1, tugged: 0, tugAt: 0, goose: -1, shaken: 0, loot: 0, gained: 0, points: 0, kicks: 0, cords: 0, crashes: 0, geese: 0, spited: 0, lowest: 0, rated: false, sick: 0,
    })),
    rng: seed | 0,
    events: [],
  };
  // Pierwsze liczby z sąsiednich ziaren są do siebie podobne.
  for (let i = 0; i < 4; i++) nextRandom(state);
  const broken: Gauge[] = GAUGES.slice(1);
  state.gauges = ['fine', ...Array.from({ length: RULES.jumps - 1 }, () => broken.splice(Math.floor(nextRandom(state) * broken.length), 1)[0]!)];
  state.sea = 80 + 10 * Math.floor(nextRandom(state) * 9);
  board(state);
  return state;
}

const between = (state: AirdropState, from: number, to: number): number => from + nextRandom(state) * (to - from);

/** Wszyscy wchodzą na skrzydło, a na dole i w powietrzu układa się nowy skok. */
function board(state: AirdropState): void {
  const { circle, cans, from, row, before } = RULES;
  state.spot = { x: between(state, -circle.off, circle.off), y: between(state, -circle.off, circle.off) };
  // Miejsca na skrzydle co skok są inne, żeby nikt nie miał zawsze najbliżej do puszek.
  const order = state.players.map((_, id) => id);
  for (let i = order.length - 1; i > 0; i--) {
    const k = Math.floor(nextRandom(state) * (i + 1));
    [order[i], order[k]] = [order[k]!, order[i]!];
  }
  order.forEach((id, place) => {
    Object.assign(state.players[id]!, {
      x: (place - (order.length - 1) / 2) * row, y: before, z: from, vx: 0, vy: 0, fall: 0, how: 'wing', diving: false, openedAt: -1, openTick: 0, forcedBy: -1, downTick: 0,
      crashed: false, inside: false, tumbleUntil: 0, kickAt: 0, tugWhom: -1, tugged: 0, tugAt: 0, goose: -1, shaken: 0, loot: 0, gained: 0,
    } satisfies Partial<Player>);
  });
  state.cans = [];
  const chains = cans.chains[state.players.length > 6 ? 1 : 0]!;
  // Wężyki zaczynają się obok siebie, a na dole schodzą się nad kołem. Tam zaczyna się przepychanie.
  for (let c = 0; c < chains; c++) {
    let x = ((c + 0.5) / chains - 0.5) * 130 + between(state, -8, 8);
    let y = before - 55 + between(state, -25, 15);
    let bend = nextRandom(state) < 0.5 ? -1 : 1;
    for (let i = 0; i < cans.long; i++) {
      state.cans.push({ x, y, z: cans.top - i * cans.gap - c * 11, worth: cans.points, by: -1 });
      const close = (i + 1) / cans.long;
      x += bend * between(state, 0.35, 1) * cans.sway + (state.spot.x - x) * close * 0.35;
      y += between(state, -1, 0.3) * cans.sway + (state.spot.y - y) * close * 0.35;
      if (nextRandom(state) < 0.6) bend = -bend;
    }
  }
  state.cans.push({ x: state.spot.x + between(state, -18, 18), y: state.spot.y + between(state, -18, 18), z: cans.goldAt, worth: cans.gold, by: -1 });

  const { geese, wind } = RULES;
  const [wayX, wayY] = toward(state);
  const blows = wind[state.jump] ?? 0;
  state.wind = { x: wayX * blows, y: wayY * blows };
  const count = geese.flocks[state.jump] ?? geese.flocks[geese.flocks.length - 1]!;
  state.flocks = Array.from({ length: count }, (_, i) => {
    // Ostatni klucz pilnuje koła, a reszta lata między puszkami.
    const last = i === count - 1;
    const z = last ? geese.over : geese.top - ((geese.top - geese.bottom) * (i + between(state, 0.2, 0.8))) / (count - 1);
    const near = state.cans.reduce((best, can) => (Math.abs(can.z - z) < Math.abs(best.z - z) ? can : best));
    const [x, y] = toward(state);
    const off = between(state, 10, 30);
    const at = last ? state.spot : near;
    return { x: at.x - x * off, y: at.y - y * off, z, vx: x * geese.glide, vy: y * geese.glide, gone: Array.from({ length: geese.birds }, () => false) };
  });
}

/** Losowy kierunek o długości jeden, bez kątów. */
function toward(state: AirdropState): [number, number] {
  for (;;) {
    const [x, y] = [between(state, -1, 1), between(state, -1, 1)];
    const far = Math.sqrt(x * x + y * y);
    if (far > 0.2 && far <= 1) return [x / far, y / far];
  }
}

/** Gdzie są gęsi z klucza: przewodnik z przodu, a za nim dwa ramiona. */
export function birdsOf(flock: Flock): { x: number; y: number }[] {
  const { gap, back } = RULES.geese;
  const far = Math.sqrt(flock.vx * flock.vx + flock.vy * flock.vy) || 1;
  const [x, y] = [flock.vx / far, flock.vy / far];
  return flock.gone.map((_, i) => {
    const row = Math.ceil(i / 2);
    const side = (i % 2 ? 1 : -1) * row * gap;
    return { x: flock.x - x * row * back - y * side, y: flock.y - y * row * back + x * side };
  });
}

export function step(state: AirdropState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'fall') fly(state, inputs);
  if (state.tick < state.phaseEndsAt) return;
  if (state.phase === 'ready') {
    state.phase = 'fall';
    state.phaseEndsAt = state.tick + LONGEST;
    for (const p of state.players) {
      p.how = 'air';
      p.vy = -RULES.forward;
      p.tumbleUntil = state.tick + p.sick * RULES.sickTicks;
    }
    state.events.push({ type: 'jump', jump: state.jump });
  } else if (state.phase === 'fall') {
    score(state);
    state.phase = 'show';
    state.phaseEndsAt = state.tick + RULES.showTicks;
    state.events.push({ type: 'show', jump: state.jump });
  } else if (state.jump + 1 < RULES.jumps) {
    state.jump++;
    board(state);
    state.phase = 'ready';
    state.phaseEndsAt = state.tick + RULES.readyTicks;
    state.events.push({ type: 'ready', jump: state.jump });
  } else {
    state.phase = 'over';
    state.events.push({ type: 'over' });
  }
}

export const isTumbling = (state: AirdropState, p: Player): boolean => state.tick < p.tumbleUntil;
const within = (a: Player, b: Player, side: number, tall: number): boolean => {
  const x = a.x - b.x;
  const y = a.y - b.y;
  return x * x + y * y <= side * side && Math.abs(a.z - b.z) <= tall;
};

/** Kogo da się teraz kopnąć albo złapać za linkę: najbliższy spadający w zasięgu, albo -1. Kto sam trzyma Twoją linkę, ma pierwszeństwo. */
export function preyOf(state: AirdropState, player: number): number {
  const me = state.players[player]!;
  let best = -1;
  let near = Infinity;
  state.players.forEach((other, id) => {
    if (id === player || other.how !== 'air' || !within(me, other, RULES.kick.reach, RULES.kick.tall)) return;
    const [x, y, z] = [me.x - other.x, me.y - other.y, me.z - other.z];
    const far = other.tugWhom === player ? -1 : x * x + y * y + z * z;
    if (far < near) [near, best] = [far, id];
  });
  return best;
}

function letGo(state: AirdropState, p: Player): void {
  if (p.tugWhom < 0) return;
  p.tugWhom = -1;
  p.tugged = 0;
  p.tugAt = state.tick + RULES.tug.again;
}

function open(state: AirdropState, player: number, by: number): void {
  const p = state.players[player]!;
  letGo(state, p);
  p.how = 'chute';
  p.diving = false;
  p.openedAt = p.z;
  p.openTick = state.tick;
  p.forcedBy = by;
  p.tumbleUntil = 0;
  p.shaken = 0;
  state.events.push({ type: 'open', player, by, z: p.z });
}

/** Jeden tick spadania, od rozkazów do lądowania. */
function fly(state: AirdropState, inputs: readonly Input[]): void {
  const { kick, tug, flat, dive, chute, rated, circle, cans, goose } = RULES;
  const { wind } = state;
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    if (p.how === 'air' && !isTumbling(state, p)) {
      if (input.kick && state.tick >= p.kickAt) {
        const whom = preyOf(state, id);
        p.kickAt = state.tick + (whom < 0 ? kick.miss : kick.again);
        if (whom < 0) state.events.push({ type: 'swing', player: id });
        else hoof(state, id, whom);
      }
      // Kto właśnie kopie, nie trzyma linki.
      const whom = input.tug && state.tick >= p.tugAt ? (p.tugWhom >= 0 ? p.tugWhom : preyOf(state, id)) : -1;
      const other = state.players[whom];
      if (!other || other.how !== 'air' || (p.tugWhom === whom && !within(p, other, tug.lost, tug.lost))) letGo(state, p);
      else if (p.tugWhom !== whom) {
        p.tugWhom = whom;
        p.tugged = 0;
        state.events.push({ type: 'grab', player: id, whom });
      } else if (++p.tugged >= tug.ticks) {
        p.loot += tug.points;
        p.cords++;
        other.spited++;
        letGo(state, p);
        open(state, whom, id);
      }
      if (input.open && p.how === 'air') open(state, id, -1);
    }
  });

  state.players.forEach((p, id) => {
    if (p.how !== 'air' && p.how !== 'chute') return;
    const input = inputs[id] ?? IDLE_INPUT;
    const tumbling = isTumbling(state, p);
    const long = Math.max(1, Math.sqrt(input.x * input.x + input.y * input.y));
    const [x, y] = tumbling ? [0, 0] : [input.x / long, input.y / long];
    p.diving = input.dive && !tumbling;
    if (p.how === 'air') {
      const way = p.diving ? dive : flat;
      const side = way.side * (p.rated ? rated.side : 1) * (p.goose >= 0 ? goose.side : 1);
      const turn = (tumbling ? 0.8 : RULES.turn) * DT;
      p.vx += (x * side + wind.x - p.vx) * turn;
      p.vy += (y * side + wind.y - p.vy) * turn;
      p.fall += (way.fall * (p.goose >= 0 ? goose.fall : 1) - p.fall) * RULES.ease * DT;
      const held = state.players[p.tugWhom];
      if (held) {
        // Trzyma się cudzego plecaka, więc leci razem z nim.
        p.vx += (held.vx + (held.x - p.x) * 1.5 - p.vx) * 0.2;
        p.vy += (held.vy + (held.y - p.y) * 1.5 - p.vy) * 0.2;
        p.fall += (held.fall + (p.z - held.z) * 1.5 - p.fall) * 0.2;
      }
    } else {
      p.vx += (x * chute.side + wind.x - p.vx) * chute.turn * DT;
      p.vy += (y * chute.side + wind.y - p.vy) * chute.turn * DT;
      const spread = state.tick - p.openTick >= lateOf(p);
      // Rozwijająca się czasza zdmuchuje gęś.
      if (spread) shoo(state, id);
      if (spread) p.fall += ((p.diving ? chute.spiral : chute.fall) - p.fall) * chute.brake * DT;
    }
    p.x += p.vx * DT;
    p.y += p.vy * DT;
    p.z -= p.fall * DT;
    if (p.how === 'air') {
      for (const can of state.cans) {
        if (can.by >= 0 || Math.abs(can.z - p.z) > 3) continue;
        const [far, off] = [can.x - p.x, can.y - p.y];
        if (far * far + off * off > cans.reach * cans.reach) continue;
        can.by = id;
        p.loot += can.worth;
        state.events.push({ type: 'can', player: id, worth: can.worth, x: can.x, y: can.y, z: can.z });
      }
      if (p.goose >= 0) {
        p.shaken = p.diving ? p.shaken + 1 : 0;
        if (p.shaken >= goose.shake) shoo(state, id);
        else if (p.loot > 0 && (state.tick - p.goose) % goose.eats === 0 && state.tick > p.goose) {
          p.loot--;
          state.events.push({ type: 'peck', player: id });
        }
      }
    }
    if (p.z > 0) return;
    p.z = 0;
    p.goose = -1;
    letGo(state, p);
    p.crashed = p.how === 'air' || p.fall > chute.limit;
    p.how = 'down';
    p.downTick = state.tick;
    p.vx = p.vy = p.fall = 0;
    if (p.crashed) {
      p.crashes++;
      state.events.push({ type: 'crash', player: id });
      return;
    }
    const [far, off] = [p.x - state.spot.x, p.y - state.spot.y];
    p.inside = far * far + off * off <= circle.radius * circle.radius;
    state.events.push({ type: 'land', player: id, inside: p.inside });
  });

  for (const flock of state.flocks) honk(state, flock);

  if (state.players.some((p) => p.how === 'air')) return;
  const last = Math.max(...state.players.map((p) => (p.how === 'chute' ? p.openTick : 0)));
  // Kto jeszcze wisi, ten nie zdążył do koła. Reszta nie będzie na niego czekać.
  if (!last || state.tick - Math.max(last, ...state.players.map((p) => p.openTick)) >= RULES.hangTicks) state.phaseEndsAt = state.tick;
}

/** Po ilu tickach od pociągnięcia linki spadochron zaczyna hamować. */
export const lateOf = (p: Player): number => (p.rated ? RULES.rated.late : RULES.chute.late) + (p.goose >= 0 ? RULES.goose.late : 0);

function shoo(state: AirdropState, player: number): void {
  const p = state.players[player]!;
  if (p.goose < 0) return;
  p.goose = -1;
  p.shaken = 0;
  state.events.push({ type: 'shoo', player });
}

function perch(state: AirdropState, player: number, from: number): void {
  const p = state.players[player]!;
  p.goose = state.tick;
  p.shaken = 0;
  p.geese++;
  state.events.push({ type: 'goose', player, from });
}

/** Klucz leci w stronę najbliższego, kto na niego spada, i czepia się każdego, kto wpadnie między gęsi. */
function honk(state: AirdropState, flock: Flock): void {
  const { geese } = RULES;
  let prey: Player | undefined;
  let near = Infinity;
  for (const p of state.players) {
    const above = p.z - flock.z;
    if (p.how !== 'air' || p.goose >= 0 || above < 0 || above > geese.sees) continue;
    const [x, y] = [p.x - flock.x, p.y - flock.y];
    if (x * x + y * y < near) [near, prey] = [x * x + y * y, p];
  }
  // Celuje tam, gdzie ofiara będzie, gdy spadnie na wysokość klucza. Gdy nikogo nie ma, krąży, nie dalej niż kawałek od koła.
  const time = prey ? (prey.z - flock.z) / Math.max(20, prey.fall) : 0;
  const target = prey ? { x: prey.x + prey.vx * time, y: prey.y + prey.vy * time } : state.spot;
  const [x, y] = [target.x - flock.x, target.y - flock.y];
  const far = Math.sqrt(x * x + y * y);
  const speed = prey ? geese.speed : geese.glide;
  // Klucz nie zawraca w miejscu, więc tuż przy ofierze leci dalej prosto.
  if (far > (prey ? 2 : 70)) {
    flock.vx += ((x / far) * speed - flock.vx) * geese.turn * DT;
    flock.vy += ((y / far) * speed - flock.vy) * geese.turn * DT;
  }
  flock.x += flock.vx * DT;
  flock.y += flock.vy * DT;
  if (!state.players.some((p) => p.how === 'air' && Math.abs(p.z - flock.z) <= 3)) return;
  const birds = birdsOf(flock);
  state.players.forEach((p, id) => {
    if (p.how !== 'air' || p.goose >= 0 || Math.abs(p.z - flock.z) > 3) return;
    const bird = birds.findIndex((b, i) => !flock.gone[i] && (b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y) <= geese.reach * geese.reach);
    if (bird < 0) return;
    flock.gone[bird] = true;
    letGo(state, p);
    p.tumbleUntil = Math.max(p.tumbleUntil, state.tick + geese.bump);
    perch(state, id, -1);
  });
}

function hoof(state: AirdropState, player: number, whom: number): void {
  const { kick } = RULES;
  const p = state.players[player]!;
  const other = state.players[whom]!;
  const [x, y] = [other.x - p.x, other.y - p.y];
  const far = Math.sqrt(x * x + y * y);
  // Kto leci dokładnie pod kimś, tego kopie się w prawo.
  const [wayX, wayY] = far > 0.01 ? [x / far, y / far] : [1, 0];
  letGo(state, p);
  letGo(state, other);
  other.vx += wayX * kick.push;
  other.vy += wayY * kick.push;
  other.tumbleUntil = state.tick + kick.tumble;
  other.spited++;
  p.vx -= wayX * kick.back;
  p.vy -= wayY * kick.back;
  p.kicks++;
  state.events.push({ type: 'kick', player, whom });
  // Gęś woli tego, kto nie wierzga.
  if (p.goose >= 0 && other.goose < 0) {
    p.goose = -1;
    p.shaken = 0;
    perch(state, whom, player);
  }
}

/** Punkty za to, jak nisko kto otworzył: najniższy z żywych dostaje tyle, ilu jest graczy, następny o jeden mniej. */
export function braveryOf(state: AirdropState): number[] {
  const alive = (p: Player): boolean => p.openedAt >= 0 && !p.crashed;
  return state.players.map((p) => (alive(p) ? state.players.length - state.players.filter((other) => alive(other) && other.openedAt < p.openedAt).length : 0));
}

function score(state: AirdropState): void {
  const bravery = braveryOf(state);
  state.players.forEach((p, id) => {
    p.gained = p.crashed ? 0 : (p.loot + bravery[id]!) * (p.inside ? 2 : 1);
    p.points += p.gained;
    if (!p.crashed && p.openedAt >= 0 && (!p.lowest || p.openedAt < p.lowest)) p.lowest = p.openedAt;
  });
}

/** Miejsca od 1. Przy tych samych punktach miejsce jest to samo. */
export const placesOf = (state: AirdropState): number[] => state.players.map((p) => 1 + state.players.filter((other) => other.points > p.points).length);
