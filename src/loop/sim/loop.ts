import { clamp, distance } from '../../sim/geometry.ts';
import { RULES } from '../data/rules.ts';
import type { Actor, Crate, Floor, Input, LoopState, Point, Tape } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, shove: false };

export function createLoop(floor: Floor): LoopState {
  const state: LoopState = {
    version: 2, tick: 0, phase: 'countdown', phaseEndsAt: RULES.firstCountdownTicks, startedAt: 0, round: 0,
    players: floor.docks.map((_, id) => ({ id, points: 0, copyPoints: 0, shoves: 0, steals: 0, falls: 0, robbedUntil: 0, rounds: [] })),
    actors: [], crates: [], flights: [], tapes: [], recording: [], events: [],
  };
  openRound(state, floor);
  return state;
}

/** Skrzynie wracają na miejsca, a wszyscy, z kopiami włącznie, stają przy swoich paletach. */
function openRound(state: LoopState, floor: Floor): void {
  const { players, tapes } = state;
  state.crates = floor.crates.map((c, id) => ({ id, kind: c.kind, x: c.x, y: c.y, state: 'air', by: -1, freeAt: 0, of: -1 }));
  state.flights = [];
  state.actors = [...players.map((p) => ({ owner: p.id, tape: -1 })), ...tapes.map((t, tape) => ({ owner: t.owner, tape }))].map(({ owner, tape }, id) => {
    const dock = floor.docks[owner]!;
    const far = distance(dock, { x: 0, y: 0 });
    return {
      id, owner, tape, x: dock.x, y: dock.y, vx: 0, vy: 0, faceX: 0 - dock.x / far, faceY: 0 - dock.y / far,
      crate: -1, stunnedUntil: 0, mercyUntil: 0, shoveReadyAt: 0, handsAt: 0, down: false,
    };
  });
  state.recording = players.map((p) => ({ owner: p.id, round: state.round, path: [], shoves: [], throws: [], steals: [], grabs: [] }));
  for (const p of players) p.rounds.push(0);
}

/** Przesuwa grę o jeden tick. Zmienia przekazany stan. `inputs[i]` to rozkaz gracza numer i. */
export function step(state: LoopState, inputs: readonly Input[], floor: Floor): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'work') work(state, inputs, floor);
  if (state.tick < state.phaseEndsAt) return;
  if (state.phase === 'countdown') {
    state.phase = 'work';
    state.startedAt = state.tick;
    state.phaseEndsAt = state.tick + RULES.workTicks;
    state.events.push({ type: 'go', round: state.round });
  } else if (state.phase === 'work') {
    state.tapes.push(...state.recording);
    state.recording = [];
    state.events.push({ type: 'roundOver', round: state.round });
    if (state.round === RULES.rounds - 1) {
      state.phase = 'over';
      state.events.push({ type: 'over' });
      return;
    }
    state.phase = 'break';
    state.phaseEndsAt = state.tick + RULES.breakTicks;
  } else {
    state.phase = 'countdown';
    state.phaseEndsAt = state.tick + RULES.countdownTicks;
    state.round++;
    openRound(state, floor);
  }
}

function work(state: LoopState, inputs: readonly Input[], floor: Floor): void {
  const t = state.tick - state.startedAt - 1;
  const live = state.actors.filter((a) => a.tape < 0);
  land(state, floor, t);
  for (const a of live) move(state, a, inputs[a.owner] ?? IDLE_INPUT);
  collide(live, floor);
  for (const a of state.actors) if (a.tape >= 0 && !a.down) replay(a, state.tapes[a.tape]!, t);
  act(state, inputs, floor, t);
  fly(state, floor);
  trip(state);
  grab(state, t);
  deliver(state, floor);
  for (const a of live) if (t % RULES.tapeEvery === 0) state.recording[a.owner]!.path.push(whole(a.x), whole(a.y));
}

/** Dodanie zera zamienia -0 na 0. JSON nie zna minus zera, więc stan po zapisie byłby inny. */
const whole = (v: number) => Math.round(v) + 0;

function land(state: LoopState, floor: Floor, t: number): void {
  const wave = RULES.deliveries.indexOf(t);
  if (wave < 0) return;
  for (const crate of state.crates) if (floor.crates[crate.id]!.wave === wave) crate.state = 'floor';
  state.events.push({ type: 'landed', wave });
}

export function speedOf(state: LoopState, a: Actor): number {
  if (a.crate < 0) return RULES.runSpeed;
  return RULES.runSpeed * (state.crates[a.crate]!.kind === 'heavy' ? RULES.heavySpeed : RULES.carrySpeed);
}

function move(state: LoopState, a: Actor, input: Input): void {
  const stunned = state.tick < a.stunnedUntil;
  const long = stunned ? 0 : Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
  const shod = state.players[a.owner]!.shod;
  const top = (speedOf(state, a) * (shod ? RULES.shoes.speed : 1)) / Math.max(1, long);
  const response = stunned ? 0.07 : RULES.runResponse * (shod && !long ? RULES.shoes.stop : 1);
  a.vx += ((long ? input.moveX * top : 0) - a.vx) * response;
  a.vy += ((long ? input.moveY * top : 0) - a.vy) * response;
  a.x += a.vx;
  a.y += a.vy;
  if (!long) return;
  a.faceX = input.moveX / long;
  a.faceY = input.moveY / long;
}

/** Żywi odbijają się od siebie, od słupów i od ściany. Kopie są tylko nagraniem, więc przez nie się przechodzi. */
function collide(live: readonly Actor[], floor: Floor): void {
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i]!;
      const b = live[j]!;
      const d = distance(a, b);
      const overlap = RULES.playerRadius * 2 - d;
      if (overlap <= 0 || d === 0) continue;
      const x = ((b.x - a.x) / d) * (overlap / 2);
      const y = ((b.y - a.y) / d) * (overlap / 2);
      a.x -= x;
      a.y -= y;
      b.x += x;
      b.y += y;
    }
  }
  for (const a of live) {
    for (const pillar of floor.pillars) {
      const d = distance(a, pillar);
      const need = pillar.r + RULES.playerRadius;
      if (d >= need || d === 0) continue;
      a.x = pillar.x + ((a.x - pillar.x) / d) * need;
      a.y = pillar.y + ((a.y - pillar.y) / d) * need;
    }
    const far = distance(a, { x: 0, y: 0 });
    const most = floor.radius - RULES.playerRadius;
    if (far <= most) continue;
    a.x *= most / far;
    a.y *= most / far;
  }
}

/** Gdzie był nagrany gracz w ticku `t` swojej zmiany. */
export function placeOn(tape: Tape, t: number): Point {
  const last = tape.path.length / 2 - 1;
  const at = clamp(t / RULES.tapeEvery, 0, last);
  const from = Math.floor(at);
  const to = Math.min(last, from + 1);
  const part = at - from;
  const { path } = tape;
  return { x: path[from * 2]! * (1 - part) + path[to * 2]! * part, y: path[from * 2 + 1]! * (1 - part) + path[to * 2 + 1]! * part };
}

function replay(a: Actor, tape: Tape, t: number): void {
  const { x, y } = placeOn(tape, t);
  a.vx = x - a.x;
  a.vy = y - a.y;
  a.x = x;
  a.y = y;
  const speed = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
  if (speed < 0.8) return;
  a.faceX = a.vx / speed;
  a.faceY = a.vy / speed;
}

/** Jeden klawisz: ze skrzynią rzuca, przy cudzej palecie kradnie, a poza tym pcha. Kopia robi to samo co wtedy, o ile ma czym. */
function act(state: LoopState, inputs: readonly Input[], floor: Floor, t: number): void {
  const hits: { by: Actor; victim: Actor }[] = [];
  for (const by of state.actors) {
    if (by.down) continue;
    if (by.tape >= 0) {
      const tape = state.tapes[by.tape]!;
      const thrown = tape.throws.find((e) => e.at === t);
      if (thrown && by.crate >= 0) toss(state, by, thrown.x, thrown.y);
      const stolen = tape.steals.find((e) => e.at === t);
      if (stolen && canSteal(state, by, stolen.dock, floor)) steal(state, by, stolen.dock);
      const taped = tape.shoves.find((e) => e.at === t);
      if (!taped) continue;
      by.faceX = taped.x;
      by.faceY = taped.y;
    } else {
      if (!inputs[by.owner]?.shove || state.tick < by.stunnedUntil || state.tick < by.handsAt) continue;
      const tape = state.recording[by.owner]!;
      if (by.crate >= 0) {
        const { x, y } = aimed(state, by, floor);
        tape.throws.push({ at: t, x, y });
        toss(state, by, x, y);
        continue;
      }
      const ready = state.tick >= by.shoveReadyAt;
      // Kto stoi przed nosem, ten jest ważniejszy niż paleta za jego plecami.
      const dock = ready && state.actors.some((a) => canShove(state, by, a)) ? -1 : state.players.findIndex((p) => canSteal(state, by, p.id, floor));
      if (dock >= 0) {
        tape.steals.push({ at: t, dock });
        steal(state, by, dock);
        continue;
      }
      if (!ready) continue;
      by.shoveReadyAt = state.tick + RULES.shoveCooldownTicks;
      by.vx += by.faceX * RULES.shoveLunge;
      by.vy += by.faceY * RULES.shoveLunge;
      tape.shoves.push({ at: t, x: by.faceX, y: by.faceY });
    }
    state.events.push({ type: 'shove', actor: by.id });
    for (const victim of state.actors) if (canShove(state, by, victim)) hits.push({ by, victim });
  }
  for (const { by, victim } of hits) fell(state, by, victim, by.faceX, by.faceY, 'shove');
}

/** Ktoś się przewraca i gubi to, co niósł. Kopia nie wstaje już do końca zmiany. */
function fell(state: LoopState, by: Actor, victim: Actor, x: number, y: number, how: 'shove' | 'crate' | 'trip'): void {
  if (victim.down) return;
  const crate = drop(state, victim);
  if (victim.tape >= 0) {
    victim.down = true;
    victim.vx = victim.vy = 0;
  } else {
    state.players[victim.owner]!.falls++;
    victim.vx = x * RULES.shoveSpeed;
    victim.vy = y * RULES.shoveSpeed;
    victim.stunnedUntil = state.tick + RULES.shoveStunTicks;
    victim.mercyUntil = victim.stunnedUntil + RULES.mercyTicks;
  }
  state.players[by.owner]!.shoves++;
  state.events.push({ type: 'shoved', actor: by.id, victim: victim.id, crate, how });
}

/** Dokąd poleci skrzynia: kierunek, miejsce i to, co tam jest. */
export type Aim = Point & { at: Point; on: 'home' | 'rival' | 'floor' };

/** Leci przed siebie, a jeśli mniej więcej tam jest własna paleta albo rywal, to dokładnie w nich. */
export function aimed(state: LoopState, by: Actor, floor: Floor): Aim {
  const range = RULES.throwRange[state.crates[by.crate]!.kind];
  let best: Aim = { x: by.faceX, y: by.faceY, at: { x: by.x + by.faceX * range, y: by.y + by.faceY * range }, on: 'floor' };
  let most = RULES.throwAim;
  const consider = (p: Point, reach: number, on: Aim['on']) => {
    const d = distance(by, p);
    if (d > reach || d < 1) return;
    const cos = ((p.x - by.x) * by.faceX + (p.y - by.y) * by.faceY) / d;
    if (cos <= most) return;
    most = cos;
    best = { x: (p.x - by.x) / d, y: (p.y - by.y) / d, at: { x: p.x, y: p.y }, on };
  };
  consider(floor.docks[by.owner]!, range + RULES.dockRadius, 'home');
  for (const a of state.actors) if (canHit(state, by, a)) consider(a, range + RULES.crateHit, 'rival');
  return best;
}

const canHit = (state: LoopState, by: Actor, victim: Actor): boolean => by.owner !== victim.owner && !victim.down && state.tick >= victim.mercyUntil;

function toss(state: LoopState, by: Actor, x: number, y: number): void {
  const crate = state.crates[by.crate]!;
  by.crate = -1;
  by.faceX = x;
  by.faceY = y;
  by.handsAt = state.tick + RULES.gripTicks;
  Object.assign(crate, { state: 'flying', by: by.id, x: by.x, y: by.y } satisfies Partial<Crate>);
  state.flights.push({ crate: crate.id, by: by.id, vx: x * RULES.throwSpeed, vy: y * RULES.throwSpeed, until: state.tick + Math.round(RULES.throwRange[crate.kind] / RULES.throwSpeed) });
  state.events.push({ type: 'throw', actor: by.id, crate: crate.id });
}

/** Skrzynie w locie. Na własnej palecie liczą się od razu, a kogo trafią, ten leży. */
function fly(state: LoopState, floor: Floor): void {
  state.flights = state.flights.filter((f) => {
    const crate = state.crates[f.crate]!;
    const by = state.actors[f.by]!;
    crate.x += f.vx;
    crate.y += f.vy;
    if (distance(crate, floor.docks[by.owner]!) <= RULES.dockRadius) {
      score(state, by, crate);
      return false;
    }
    const victim = state.actors.find((a) => canHit(state, by, a) && distance(a, crate) < RULES.crateHit);
    if (victim) fell(state, by, victim, f.vx / RULES.throwSpeed, f.vy / RULES.throwSpeed, 'crate');
    const pillar = floor.pillars.find((p) => distance(p, crate) < p.r + RULES.crateHalf);
    const most = floor.radius - RULES.crateHalf;
    const out = distance(crate, { x: 0, y: 0 });
    if (!victim && !pillar && out < most && state.tick < f.until) return true;
    // Od słupa i ściany odskakuje, żeby zawsze dało się po nią dojść.
    if (pillar) {
      const d = distance(pillar, crate) || 1;
      const need = (pillar.r + RULES.crateHalf * 1.5) / d;
      crate.x = pillar.x + (crate.x - pillar.x) * need;
      crate.y = pillar.y + (crate.y - pillar.y) * need;
    }
    if (out > most) {
      crate.x *= most / out;
      crate.y *= most / out;
    }
    Object.assign(crate, { state: 'floor', by: f.by, of: by.owner, freeAt: state.tick + (victim ? RULES.dropTicks : 6) } satisfies Partial<Crate>);
    state.events.push({ type: 'drop', crate: crate.id });
    return false;
  });
}

/** Cudza kopia nie patrzy pod nogi, więc przewraca się o rzuconą skrzynię. Każda skrzynia działa raz. */
function trip(state: LoopState): void {
  for (const crate of state.crates) {
    if (crate.state !== 'floor' || crate.of < 0) continue;
    const victim = state.actors.find((a) => a.tape >= 0 && !a.down && a.owner !== crate.of && distance(a, crate) < RULES.tripReach);
    if (!victim) continue;
    crate.of = -1;
    fell(state, state.actors[crate.by]!, victim, 0, 0, 'trip');
  }
}

/** Wierzchnia skrzynia na czyjejś palecie, czyli ostatnia odstawiona. */
export function topOf(state: LoopState, dock: number): Crate | null {
  let top: Crate | null = null;
  for (const c of state.crates) if (c.state === 'done' && c.of === dock && (!top || c.freeAt >= top.freeAt)) top = c;
  return top;
}

export function canSteal(state: LoopState, by: Actor, dock: number, floor: Floor): boolean {
  if (by.owner === dock || by.crate >= 0 || state.tick < state.players[dock]!.robbedUntil) return false;
  return distance(by, floor.docks[dock]!) <= RULES.dockRadius + RULES.stealReach && !!topOf(state, dock);
}

/** Skrzynia zmienia właściciela, a z nią punkty: poprzedni traci je od razu, a złodziej dostanie dopiero u siebie. */
function steal(state: LoopState, by: Actor, dock: number): void {
  const crate = topOf(state, dock)!;
  const points = RULES.points[crate.kind];
  const owner = state.players[dock]!;
  owner.points -= points;
  owner.rounds[state.round]! -= points;
  if (state.actors[crate.by]!.tape >= 0) owner.copyPoints -= points;
  owner.robbedUntil = state.tick + RULES.robbedTicks;
  state.players[by.owner]!.steals++;
  by.crate = crate.id;
  by.handsAt = state.tick + RULES.gripTicks;
  Object.assign(crate, { state: 'carried', by: by.id, of: -1 } satisfies Partial<Crate>);
  state.events.push({ type: 'steal', actor: by.id, victim: dock, crate: crate.id, points });
}

/** Pchnięcie sięga przed siebie i nie rusza własnych kopii. */
export function canShove(state: LoopState, by: Actor, victim: Actor): boolean {
  if (by.owner === victim.owner || victim.down || state.tick < victim.mercyUntil) return false;
  const d = distance(by, victim);
  if (d > RULES.playerRadius * 2 + RULES.shoveReach) return false;
  return (victim.x - by.x) * by.faceX + (victim.y - by.y) * by.faceY >= d * 0.4;
}

function drop(state: LoopState, a: Actor): number {
  const id = a.crate;
  if (id < 0) return -1;
  a.crate = -1;
  Object.assign(state.crates[id]!, { state: 'floor', by: -1, x: a.x, y: a.y, freeAt: state.tick + RULES.dropTicks, of: -1 } satisfies Partial<Crate>);
  return id;
}

export const GRAB_DISTANCE = RULES.playerRadius + RULES.crateHalf + RULES.grabReach;

/** Skrzynię bierze się samym wejściem w nią. Gdy dwóch sięga naraz, dostaje ten, kto jest bliżej. */
function grab(state: LoopState, t: number): void {
  const free = state.actors.filter((a) => a.crate < 0 && !a.down && state.tick >= a.stunnedUntil && state.tick >= a.handsAt);
  for (const crate of state.crates) {
    if (crate.state !== 'floor' || state.tick < crate.freeAt) continue;
    let best: Actor | null = null;
    let near = GRAB_DISTANCE;
    for (const a of free) {
      if (a.crate >= 0 || (a.tape >= 0 && crate.of >= 0 && crate.of !== a.owner) || Math.abs(a.x - crate.x) > near || Math.abs(a.y - crate.y) > near) continue;
      const d = distance(a, crate);
      if (d >= near) continue;
      near = d;
      best = a;
    }
    if (!best) continue;
    best.crate = crate.id;
    best.handsAt = state.tick + RULES.gripTicks;
    crate.state = 'carried';
    crate.by = best.id;
    crate.of = -1;
    if (best.tape < 0) state.recording[best.owner]!.grabs.push({ at: t, crate: crate.id });
    state.events.push({ type: 'grab', actor: best.id, crate: crate.id });
  }
}

function deliver(state: LoopState, floor: Floor): void {
  for (const a of state.actors) {
    if (a.crate < 0) continue;
    const crate = state.crates[a.crate]!;
    crate.x = a.x;
    crate.y = a.y;
    if (distance(a, floor.docks[a.owner]!) <= RULES.dockRadius) score(state, a, crate);
  }
}

/** Skrzynia ląduje na palecie i daje punkty. */
function score(state: LoopState, a: Actor, crate: Crate): void {
  const points = RULES.points[crate.kind];
  const player = state.players[a.owner]!;
  if (a.crate === crate.id) a.crate = -1;
  Object.assign(crate, { state: 'done', by: a.id, of: a.owner, freeAt: state.tick } satisfies Partial<Crate>);
  player.points += points;
  player.rounds[state.round]! += points;
  if (a.tape >= 0) player.copyPoints += points;
  state.events.push({ type: 'deliver', actor: a.id, crate: crate.id, points });
}

/** Miejsca według punktów. Remis daje to samo miejsce. */
export function placesOf(state: LoopState): number[] {
  return state.players.map((p) => 1 + state.players.filter((q) => q.points > p.points).length);
}
