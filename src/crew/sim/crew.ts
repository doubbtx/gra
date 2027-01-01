import { nextRandom } from '../../sim/rng.ts';
import { RECRUIT } from '../data/bots.ts';
import { PRICES, RULES } from '../data/rules.ts';
import { createMind, drive, gun } from './bots.ts';
import { flightTo, gapTo, gardenOf, SPREAD, type Garden, type Thing } from './garden.ts';
import type { CrewState, Input, Player, Tank, Vec } from './types.ts';

export const IDLE_INPUT: Input = { left: 0, right: 0, boost: false, lookX: 0, lookY: 0, lift: 0, fire: false, w: false, a: false, s: false, d: false };
export type Role = 'driver' | 'gunner';
export type Seat = { tank: number; role: Role; mate: number };

/** Ile czołgów jeździ przy tylu graczach. */
export const tanksFor = (players: number): number => Math.max(RULES.tanks, Math.ceil(players / 2));
export const groundOf = (state: CrewState): Garden => gardenOf(state.seed, state.tanks.length);
export const isDown = (state: CrewState, tank: Tank): boolean => state.tick < tank.downUntil;
export const isSafe = (state: CrewState, tank: Tank): boolean => state.tick < tank.safeUntil;
/** Prędkość wzdłuż kadłuba. */
export const speedOf = (tank: Tank): number => (tank.left + tank.right) / 2;
/** Obrót kadłuba w radianach na sekundę, w prawo dodatni. */
export const spinOf = (tank: Tank): number => (tank.left - tank.right) / RULES.tank.span;
export const isBroken = (state: CrewState, thing: number): boolean => ((state.broken[Math.floor(thing / 30)]! >> thing % 30) & 1) === 1;

/** Gdzie i z kim gracz siedzi w tej rundzie. */
export function seatOf(state: CrewState, player: number): Seat {
  const tank = state.roster[state.round]!.findIndex((crew) => crew.includes(player));
  const [driver, gunner] = state.roster[state.round]![tank]!;
  return driver === player ? { tank, role: 'driver', mate: gunner } : { tank, role: 'gunner', mate: driver };
}

/** Klawisze do ładowania: 0 to W, 1 to A, 2 to S, a 3 to D. */
export function keysOf(state: CrewState, index: number): number[] {
  const { code } = state.tanks[index]!;
  return Array.from({ length: stepsFor(state, index) }, (_, i) => (code >> (i * 2)) & 3);
}
export const stepsFor = (state: CrewState, index: number): number => (crewOf(state, index).some((p) => p.loader) ? RULES.loader.steps : RULES.load.steps);
export const isLoaded = (state: CrewState, index: number): boolean => state.tanks[index]!.ammo > 0 && state.tanks[index]!.step >= stepsFor(state, index);

/** Płynna fala od -1 do 1, bez sinusa, żeby w każdej przeglądarce wychodziła taka sama. */
function wave(at: number): number {
  const t = at - Math.floor(at);
  const x = t < 0.25 ? t * 4 : t < 0.75 ? 2 - t * 4 : t * 4 - 4;
  return x * (1.5 - 0.5 * x * x);
}

/** Dokąd naprawdę patrzy lufa razem z bujaniem. Celownik rysuje się z tych samych liczb, więc zawsze mówi prawdę. */
export function barrelOf({ tick }: Pick<CrewState, 'tick'>, tank: Tank): { x: number; y: number; lift: number } {
  const { side, up, period } = RULES.rock;
  const turn = tank.rock * side * wave(tick / period);
  const { x, y } = unit(tank.gunX - tank.gunY * turn, tank.gunY + tank.gunX * turn);
  return { x, y, lift: tank.lift + tank.rock * up * wave(tick / (period * 0.62) + 0.3) };
}

/** Jak wysoko jest pocisk po tylu metrach. */
export const heightAt = (lift: number, far: number): number => {
  const { speed, drop, high } = RULES.shell;
  const time = far / speed;
  return high + lift * far - (drop * time * time) / 2;
};

/**
 * Pary na całą partię. Każdy co rundę siedzi z kimś innym, a w dwóch kolejnych rundach raz prowadzi i raz strzela.
 * Dwie rundy par tworzą razem kółka o parzystej liczbie osób, więc kierowców da się wskazać co drugą osobę.
 */
export function rosterOf(players: number, holder: { rng: number }): CrewState['roster'] {
  const seats = tanksFor(players) * 2;
  const order = Array.from({ length: seats }, (_, i) => i);
  for (let i = seats - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(holder) * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  // Pierwszy siedzi, a reszta przesuwa się co rundę o jedno miejsce dookoła stołu.
  const pairs = Array.from({ length: RULES.rounds }, (_, round) => {
    const spot = (i: number) => (i === 0 ? order[0]! : order[1 + ((i - 1 + round) % (seats - 1))]!);
    return Array.from({ length: seats / 2 }, (_, i) => [spot(i), spot(seats - 1 - i)] as const);
  });
  const roster: CrewState['roster'] = [];
  for (let round = 0; round < RULES.rounds; round += 2) {
    const mate = (list: (typeof pairs)[number], who: number) => {
      const pair = list.find((p) => p.includes(who))!;
      return pair[0] === who ? pair[1] : pair[0];
    };
    const [now, next] = [pairs[round]!, pairs[round + 1]!];
    const drives = new Map<number, boolean>();
    for (const start of order) {
      const first = nextRandom(holder) < 0.5;
      for (let who = start; !drives.has(who); ) {
        const other = mate(now, who);
        drives.set(who, first).set(other, !first);
        who = mate(next, other);
      }
    }
    roster.push(now.map(([a, b]) => (drives.get(a) ? [a, b] : [b, a])), next.map(([a, b]) => (drives.get(a) ? [b, a] : [a, b])));
  }
  return roster;
}

export function createCrew(players: number, seed: number): CrewState {
  const holder = { rng: seed | 0 };
  const roster = rosterOf(players, holder);
  const garden = gardenOf(seed, tanksFor(players));
  const state: CrewState = {
    version: 1,
    tick: 0,
    phase: 'seats',
    phaseEndsAt: RULES.seatsTicks,
    round: 0,
    seed,
    roster,
    players: Array.from({ length: players }, (): Player => ({ points: 0, gained: 0, hits: 0, downs: 0, mess: 0, loader: false })),
    tanks: [],
    shells: [],
    shots: 0,
    crates: [],
    broken: new Array<number>(Math.ceil(garden.things.length / 30)).fill(0),
    minds: [],
    rng: holder.rng,
    events: [],
  };
  for (let i = 0; i < tanksFor(players) * 2; i++) state.minds.push(createMind(seed + 977 * (i + 1)));
  deploy(state);
  return state;
}

/** Ustawia czołgi i skrzynie na nową rundę. To, co rozjechane, zostaje rozjechane. */
function deploy(state: CrewState): void {
  const { crossings, width, height } = gardenOf(state.seed, state.roster[0]!.length);
  state.shells = [];
  state.tanks = [];
  state.crates = [];
  const first = crossings[Math.floor(nextRandom(state) * crossings.length)]!;
  for (let i = 0; i < state.roster[0]!.length; i++) {
    const { x, y } = i ? farthest(crossings, state.tanks) : first;
    // Lufą wzdłuż dłuższej alejki, czyli mniej więcej do środka.
    const across = Math.abs(width / 2 - x) > Math.abs(height / 2 - y);
    const dirX = across ? Math.sign(width / 2 - x) || 1 : 0;
    const dirY = across ? 0 : Math.sign(height / 2 - y) || 1;
    state.tanks.push({ x, y, dirX, dirY, gunX: dirX, gunY: dirY, swing: 0, lift: 0.1, rock: 0, left: 0, right: 0, pushX: 0, pushY: 0, health: RULES.tank.health, ammo: RULES.ammo.start, code: 0, step: RULES.load.steps, keyAt: 0, boostUntil: 0, boostAt: 0, cookAt: 0, downUntil: 0, safeUntil: 0 });
  }
  // W większych ogródkach jest też więcej skrzyń.
  const more = Math.max(1, state.tanks.length / 4);
  for (const kind of ['ammo', 'repair'] as const) for (let i = 0; i < Math.round(RULES.crates[kind] * more); i++) state.crates.push({ kind, spot: freeSpot(state), backAt: 0 });
  for (const mind of state.minds) Object.assign(mind, createMind(mind.rng));
}

/** Skrzyżowanie najdalej od wszystkich podanych miejsc. */
function farthest(crossings: readonly Vec[], from: readonly Vec[]): Vec {
  let best = crossings[0]!;
  let most = -1;
  for (const spot of crossings) {
    const near = Math.min(...from.map((f) => Math.abs(f.x - spot.x) + Math.abs(f.y - spot.y)));
    if (near <= most) continue;
    most = near;
    best = spot;
  }
  return best;
}

/** Wolne skrzyżowanie na skrzynię, nie pod samym czołgiem. */
function freeSpot(state: CrewState): number {
  const { crossings } = groundOf(state);
  const free = crossings.flatMap((spot, i) => (state.crates.some((c) => c.spot === i) || state.tanks.some((t) => Math.abs(t.x - spot.x) + Math.abs(t.y - spot.y) < 12) ? [] : [i]));
  return free.length ? free[Math.min(free.length - 1, Math.floor(nextRandom(state) * free.length))]! : 0;
}

/** Miejsca od 1. Przy remisie wyżej jest ten, komu rzadziej rozbijali czołg. */
export function placesOf({ players }: CrewState): number[] {
  return players.map((p) => 1 + players.filter((o) => o.points > p.points || (o.points === p.points && o.downs < p.downs)).length);
}

/** Czołg, w którym siedzi prowadzący, albo -1, gdy prowadzi więcej czołgów naraz. */
export function leaderOf({ players, roster, round }: CrewState): number {
  const top = Math.max(1, ...players.map((p) => p.points));
  const tanks = roster[round]!.flatMap((crew, i) => (crew.some((who) => players[who]?.points === top) ? [i] : []));
  return tanks.length === 1 ? tanks[0]! : -1;
}

export function step(state: CrewState, inputs: readonly (Input | undefined)[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  const { tick } = state;
  if (state.phase !== 'play') {
    if (tick < state.phaseEndsAt) return;
    if (state.phase === 'seats') {
      state.phase = 'play';
      state.phaseEndsAt = tick + RULES.playTicks;
      state.events.push({ type: 'go' });
    } else if (state.round + 1 < RULES.rounds) {
      state.round++;
      state.phase = 'seats';
      state.phaseEndsAt = tick + RULES.seatsTicks;
      for (const p of state.players) p.gained = 0;
      deploy(state);
      state.events.push({ type: 'seats', round: state.round });
    } else {
      state.phase = 'over';
      state.events.push({ type: 'over' });
    }
    return;
  }

  const garden = groundOf(state);
  const crews = state.roster[state.round]!;
  // Rekruci patrzą na ten sam obraz co gracze, więc najpierw wszyscy decydują, a dopiero potem coś się rusza.
  const orders = crews.map(([driver, gunner], i): [Input, Input] => [
    driver < state.players.length ? (inputs[driver] ?? IDLE_INPUT) : drive(state.minds[i * 2]!, RECRUIT, state, i),
    gunner < state.players.length ? (inputs[gunner] ?? IDLE_INPUT) : gun(state.minds[i * 2 + 1]!, RECRUIT, state, i),
  ]);
  state.tanks.forEach((tank, i) => {
    if (tank.downUntil === tick) revive(state, tank, i);
    if (isDown(state, tank)) return;
    move(state, garden, tank, i, orders[i]![0]);
    aim(state, tank, i, orders[i]![1]);
  });
  collide(state);
  state.tanks.forEach((tank, i) => !isDown(state, tank) && settle(state, garden, tank, i));
  fly(state, garden);
  supply(state, garden);

  if (state.phaseEndsAt - tick === RULES.warningTicks) state.events.push({ type: 'warning' });
  if (tick < state.phaseEndsAt) return;
  state.phase = 'pause';
  state.phaseEndsAt = tick + RULES.pauseTicks;
  state.shells = [];
  state.events.push({ type: 'end' });
}

const crewOf = (state: CrewState, tank: number): Player[] => state.roster[state.round]![tank]!.flatMap((who) => state.players[who] ?? []);
const unit = (x: number, y: number): Vec => {
  const d = Math.sqrt(x * x + y * y) || 1;
  return { x: x / d, y: y / d };
};
const limit = (value: number, most: number) => Math.max(-most, Math.min(most, value));

const shake = (tank: Tank, by: number) => void (tank.rock = Math.min(1, tank.rock + by));

function move(state: CrewState, garden: Garden, tank: Tank, index: number, { left, right, boost }: Input): void {
  const { tick } = state;
  const { tank: body, boost: rush, rock } = RULES;
  if (boost && tick >= tank.boostAt) {
    tank.boostUntil = tick + rush.ticks;
    tank.boostAt = tick + rush.readyTicks;
    state.events.push({ type: 'boost', tank: index });
  }
  const rushing = tick < tank.boostUntil;
  const heavy = crewOf(state, index).some((p) => p.loader) ? RULES.loader.gain : 1;
  const before = speedOf(tank);
  // W zrywie obie gąsienice pędzą, a dźwignie tylko trochę poprawiają kierunek.
  const track = (now: number, lever: number, other: number) => {
    const pull = limit(lever, 1);
    const wanted = rushing ? rush.speed + (pull - limit(other, 1)) * 2 : pull * (pull < 0 ? body.back : body.forward);
    const slowing = Math.abs(wanted) < Math.abs(now) || wanted * now < 0;
    return now + limit(wanted - now, (slowing ? body.stop : (rushing ? rush.gain : body.gain) * heavy) / 60);
  };
  [tank.left, tank.right] = [track(tank.left, left, right), track(tank.right, right, left)];
  const turn = spinOf(tank) / 60;
  const spin = (x: number, y: number) => unit(x - y * turn, y + x * turn);
  const dir = spin(tank.dirX, tank.dirY);
  // Kadłub zabiera wieżę ze sobą.
  const gunDir = spin(tank.gunX, tank.gunY);
  Object.assign(tank, { dirX: dir.x, dirY: dir.y, gunX: gunDir.x, gunY: gunDir.y });

  const speed = speedOf(tank);
  const jerk = Math.min(1, (Math.abs(speed - before) * 60) / body.gain) * rock.gain + Math.min(1, Math.abs(turn * 60) / 2) * rock.turn + Math.min(1, Math.abs(speed) / body.forward) * rock.drive;
  tank.rock = Math.max(tank.rock * rock.fade, Math.min(1, tank.rock + (jerk - tank.rock) * 0.06));
  tank.x += (tank.dirX * speed + tank.pushX) / 60;
  tank.y += (tank.dirY * speed + tank.pushY) / 60;
  tank.pushX *= body.push;
  tank.pushY *= body.push;

  // Płoty, szklarnie i krasnale idą pod gąsienice.
  const driver = state.players[state.roster[state.round]![index]![0]];
  garden.things.forEach((thing, i) => {
    const reach = body.radius + SPREAD[thing.kind];
    const dx = thing.x - tank.x;
    const dy = thing.y - tank.y;
    if (dx > reach || dx < -reach || dy > reach || dy < -reach || isBroken(state, i)) return;
    const wide = thing.kind === 'fence' ? (thing.along ? Math.abs(dy) < body.radius && Math.abs(dx) < reach : Math.abs(dx) < body.radius && Math.abs(dy) < reach) : dx * dx + dy * dy < reach * reach;
    if (!wide) return;
    crash(state, i, index, thing, driver);
    shake(tank, rock.crash);
    if (!rushing) brake(tank, RULES.crash);
  });
}

const brake = (tank: Tank, by: number) => {
  tank.left *= by;
  tank.right *= by;
};

/** Rachunek dostaje ten, kto to zrobił: kierowca albo działonowy. */
function crash(state: CrewState, thing: number, index: number, { x, y, kind }: Thing, who: Player | undefined): void {
  const slot = Math.floor(thing / 30);
  state.broken[slot] = state.broken[slot]! | (1 << thing % 30);
  state.events.push({ type: 'crash', tank: index, thing, x, y });
  if (who) who.mess += PRICES[kind];
}

const KEYS = ['w', 'a', 's', 'd'] as const;

/** Działonowy ładuje: dobry klawisz wsuwa pocisk dalej, a zły go upuszcza. */
function load(state: CrewState, tank: Tank, index: number, input: Input): void {
  const { tick } = state;
  const steps = stepsFor(state, index);
  if (!tank.ammo || tank.step >= steps || tick < tank.keyAt) return;
  const wanted = keysOf(state, index)[tank.step]!;
  if (!input[KEYS[wanted]!]) {
    // Dobry klawisz ma pierwszeństwo, bo przez słabe łącze dwa naciśnięcia potrafią przyjść naraz.
    if (!KEYS.some((key) => input[key])) return;
    tank.step = 0;
    tank.keyAt = tick + RULES.load.dropTicks;
    return void state.events.push({ type: 'drop', tank: index });
  }
  tank.step++;
  tank.keyAt = tick + RULES.load.gapTicks;
  state.events.push({ type: tank.step >= steps ? 'loaded' : 'click', tank: index });
}

function aim(state: CrewState, tank: Tank, index: number, input: Input): void {
  const { tick } = state;
  const { shell, turret } = RULES;
  const { lookX, lookY, lift, fire } = input;
  let wanted = 0;
  if (lookX || lookY) {
    const want = unit(lookX, lookY);
    const side = tank.gunX * want.y - tank.gunY * want.x;
    const off = tank.gunX * want.x + tank.gunY * want.y > 0 ? side : side < 0 ? -1.6 : 1.6;
    // Tak szybko, żeby zdążyć wyhamować na celu.
    wanted = limit(off * 7, turret.speed);
    tank.lift += limit(Math.max(turret.lift.low, Math.min(turret.lift.high, lift)) - tank.lift, turret.lift.speed / 60);
  }
  tank.swing += limit(wanted - tank.swing, turret.gain / 60);
  const by = tank.swing / 60;
  const gunDir = unit(tank.gunX - tank.gunY * by, tank.gunY + tank.gunX * by);
  Object.assign(tank, { gunX: gunDir.x, gunY: gunDir.y });

  load(state, tank, index, input);
  if (!fire || !isLoaded(state, index)) return;
  const barrel = barrelOf(state, tank);
  tank.ammo--;
  tank.step = 0;
  tank.keyAt = tick + RULES.load.gapTicks;
  tank.code = Math.floor(nextRandom(state) * 64);
  shake(tank, RULES.rock.shot);
  // Kto strzela, ten już nie jest nietykalny.
  tank.safeUntil = Math.min(tank.safeUntil, tick);
  const x = tank.x + barrel.x * shell.muzzle;
  const y = tank.y + barrel.y * shell.muzzle;
  state.events.push({ type: 'shot', tank: index, x, y });
  // Lufa wsunięta za mur trafia w ten mur.
  const free = flightTo(groundOf(state), tank.x, tank.y, x, y, shell.high);
  if (free < 1) return void state.events.push({ type: 'boom', x: tank.x + (x - tank.x) * free, y: tank.y + (y - tank.y) * free });
  state.shells.push({ id: state.shots++, x, y, z: heightAt(barrel.lift, shell.muzzle), dx: barrel.x, dy: barrel.y, dz: barrel.lift * shell.speed - (shell.drop * shell.muzzle) / shell.speed, by: index });
}

/** Czołgi wpadają na siebie. Zryw prosto w kogoś to taran. */
function collide(state: CrewState): void {
  const { tanks, tick } = state;
  const reach = RULES.tank.radius * 2;
  for (let a = 0; a < tanks.length; a++) {
    for (let b = a + 1; b < tanks.length; b++) {
      const [one, two] = [tanks[a]!, tanks[b]!];
      if (isDown(state, one) || isDown(state, two)) continue;
      const dx = two.x - one.x;
      const dy = two.y - one.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= reach * reach) continue;
      const d = Math.sqrt(d2) || 1;
      const [nx, ny] = [dx / d, dy / d];
      const half = (reach - d) / 2;
      one.x -= nx * half;
      one.y -= ny * half;
      two.x += nx * half;
      two.y += ny * half;
      const into = (t: Tank, sign: number) => (t.dirX * nx + t.dirY * ny) * sign * speedOf(t);
      const [fast, slow] = [into(one, 1), into(two, -1)];
      const closing = fast + slow;
      const { ram, shove } = RULES.boost;
      const [rushA, rushB] = [tick < one.boostUntil && fast > ram, tick < two.boostUntil && slow > ram];
      if (closing > 3) state.events.push({ type: 'bump', tank: fast > slow ? a : b, speed: closing });
      for (const [t, into, sign] of [[one, fast, 1], [two, slow, -1]] as const) {
        if (into > 0) brake(t, 0.35);
        if (closing > 3) shake(t, RULES.rock.bump);
        // Zryw kończy się na zderzaku.
        if (closing > 3) t.boostUntil = Math.min(t.boostUntil, tick);
        const shoved = sign > 0 ? rushB : rushA;
        const force = shoved ? shove : Math.min(4, Math.max(0, closing) * 0.4);
        t.pushX -= nx * sign * force;
        t.pushY -= ny * sign * force;
      }
      const at = { x: one.x + nx * RULES.tank.radius, y: one.y + ny * RULES.tank.radius };
      if (rushA) harm(state, b, a, at, { x: nx, y: ny }, true);
      if (rushB) harm(state, a, b, at, { x: -nx, y: -ny }, true);
    }
  }
}

/** Mury, drzewa i brzeg ogródków. */
function settle(state: CrewState, { solids, width, height }: Garden, tank: Tank, index: number): void {
  const r = RULES.tank.radius;
  const block = (nx: number, ny: number, by: number) => {
    tank.x += nx * by;
    tank.y += ny * by;
    // Ile z prędkości idzie prosto w mur: tyle się traci.
    const facing = tank.dirX * nx + tank.dirY * ny;
    const hit = -facing * speedOf(tank);
    if (hit <= 0) return;
    if (hit > 5) {
      state.events.push({ type: 'bump', tank: index, speed: hit });
      shake(tank, RULES.rock.bump);
    }
    brake(tank, 1 - facing * facing);
  };
  for (const s of solids) {
    if (Math.abs(s.x - tank.x) > 6 || Math.abs(s.y - tank.y) > 6) continue;
    const gap = gapTo(s, tank.x, tank.y);
    if (gap >= r) continue;
    let nx = tank.x - s.x;
    let ny = tank.y - s.y;
    if (!('r' in s)) {
      nx = tank.x - Math.max(s.x - s.w / 2, Math.min(s.x + s.w / 2, tank.x));
      ny = tank.y - Math.max(s.y - s.h / 2, Math.min(s.y + s.h / 2, tank.y));
      // Środek czołgu w murze: wypycha w bok, do którego bliżej.
      if (!nx && !ny) {
        const [ox, oy] = [tank.x - s.x, tank.y - s.y];
        if (s.w / 2 - Math.abs(ox) < s.h / 2 - Math.abs(oy)) nx = Math.sign(ox) || 1;
        else ny = Math.sign(oy) || 1;
      }
    }
    const n = unit(nx, ny);
    block(n.x, n.y, r - gap);
  }
  if (tank.x < r) block(1, 0, r - tank.x);
  if (tank.x > width - r) block(-1, 0, tank.x - width + r);
  if (tank.y < r) block(0, 1, r - tank.y);
  if (tank.y > height - r) block(0, -1, tank.y - height + r);
}

function fly(state: CrewState, garden: Garden): void {
  const { shell, tank: body, rock } = RULES;
  const stride = shell.speed / 60;
  state.shells = state.shells.filter((s) => {
    s.dz -= shell.drop / 60;
    s.z += s.dz / 60;
    const free = flightTo(garden, s.x, s.y, s.x + s.dx * stride, s.y + s.dy * stride, s.z);
    const x = s.x + s.dx * stride * free;
    const y = s.y + s.dy * stride * free;
    for (const [i, tank] of state.tanks.entries()) {
      if (i === s.by || isDown(state, tank) || s.z > body.height) continue;
      const along = (x - tank.x) * tank.dirX + (y - tank.y) * tank.dirY;
      const across = (y - tank.y) * tank.dirX - (x - tank.x) * tank.dirY;
      if (Math.abs(along) > body.halfLength + 0.2 || Math.abs(across) > body.halfWidth + 0.2) continue;
      harm(state, i, s.by, { x, y }, { x: s.dx, y: s.dy }, false);
      return false;
    }
    garden.things.forEach((thing, i) => {
      // Szklarnia nie zatrzymuje pocisku, ale też mu się nie opiera.
      if (thing.kind === 'glass' && s.z < 2.3 && (thing.x - x) * (thing.x - x) + (thing.y - y) * (thing.y - y) < 3 && !isBroken(state, i)) crash(state, i, s.by, thing, state.players[state.roster[state.round]![s.by]![1]]);
    });
    s.x = x;
    s.y = y;
    if (free === 1 && s.z > 0) return true;
    // Wybuch tuż obok nic nie zrywa, ale trzęsie całą załogą.
    for (const tank of state.tanks) {
      const [dx, dy] = [tank.x - x, tank.y - y];
      const far = Math.sqrt(dx * dx + dy * dy);
      if (far > shell.blast + body.radius || isDown(state, tank)) continue;
      shake(tank, rock.near);
      tank.pushX += (dx / (far || 1)) * 3;
      tank.pushY += (dy / (far || 1)) * 3;
    }
    state.events.push({ type: 'boom', x, y });
    return false;
  });
}

/** Strzał albo taran. `from` to kierunek, z którego przyszedł. */
function harm(state: CrewState, index: number, by: number, at: Vec, from: Vec, ram: boolean): void {
  const tank = state.tanks[index]!;
  const { points } = RULES;
  if (isSafe(state, tank)) return void state.events.push({ type: 'ping', tank: index, x: at.x, y: at.y });
  const rear = from.x * tank.dirX + from.y * tank.dirY > RULES.rear;
  const plates = Math.min(tank.health, rear ? 2 : 1);
  const leader = leaderOf(state) === index;
  tank.health -= plates;
  shake(tank, RULES.rock.hit);
  if (!ram) {
    tank.pushX += from.x * 3;
    tank.pushY += from.y * 3;
  }
  const wrecked = tank.health <= 0;
  const gain = plates * points.plate + (wrecked ? points.wreck + (leader ? points.leader : 0) : 0);
  for (const p of crewOf(state, by)) {
    p.points += gain;
    p.gained += gain;
  }
  const author = state.players[state.roster[state.round]![by]![ram ? 0 : 1]];
  if (author) author.hits += plates;
  state.events.push({ type: 'hit', tank: index, by, x: at.x, y: at.y, plates, rear, ram });
  if (!wrecked) return;
  tank.downUntil = state.tick + RULES.downTicks;
  tank.left = tank.right = tank.swing = tank.pushX = tank.pushY = tank.boostUntil = 0;
  for (const p of crewOf(state, index)) p.downs++;
  state.events.push({ type: 'wreck', tank: index, by, leader });
}

function revive(state: CrewState, tank: Tank, index: number): void {
  const { crossings } = groundOf(state);
  const others = state.tanks.filter((t) => t !== tank && !isDown(state, t));
  const { x, y } = others.length ? farthest(crossings, others) : crossings[0]!;
  Object.assign(tank, { x, y, health: RULES.tank.health, ammo: Math.max(tank.ammo, RULES.ammo.start), step: RULES.load.steps, rock: 0, cookAt: 0, boostAt: 0, safeUntil: state.tick + RULES.safeTicks });
  state.events.push({ type: 'back', tank: index });
}

/** Skrzynie i kucharz, który podaje pociski, gdy prawie nic nie zostało. */
function supply(state: CrewState, { crossings }: Garden): void {
  const { ammo, crates, tank: body } = RULES;
  const { tick } = state;
  state.tanks.forEach((tank, i) => {
    if (isDown(state, tank)) return;
    for (const crate of state.crates) {
      if (crate.backAt) continue;
      const { x, y } = crossings[crate.spot]!;
      const useful = crate.kind === 'ammo' ? tank.ammo < ammo.most : tank.health < body.health;
      if (!useful || (tank.x - x) * (tank.x - x) + (tank.y - y) * (tank.y - y) > crates.reach * crates.reach) continue;
      if (crate.kind === 'ammo') tank.ammo = Math.min(ammo.most, tank.ammo + ammo.crate);
      else tank.health++;
      crate.backAt = tick + crates.backTicks[crate.kind];
      state.events.push({ type: 'crate', tank: i, kind: crate.kind });
    }
    if (tank.ammo >= ammo.least) tank.cookAt = 0;
    else if (!tank.cookAt) tank.cookAt = tick + ammo.cookTicks;
    else if (tick >= tank.cookAt) {
      tank.ammo++;
      tank.cookAt = 0;
    }
  });
  for (const crate of state.crates) {
    if (!crate.backAt || tick < crate.backAt) continue;
    crate.spot = freeSpot(state);
    crate.backAt = 0;
  }
}

/** Ile przęseł płotu, szklarni i reszty już nie ma. Do rachunku na koniec. */
export function damages(state: CrewState): Record<string, number> {
  const bill: Record<string, number> = { fence: 0, glass: 0, gnome: 0, flamingo: 0, pool: 0, bench: 0 };
  groundOf(state).things.forEach((thing, i) => isBroken(state, i) && bill[thing.kind]!++);
  return bill;
}

