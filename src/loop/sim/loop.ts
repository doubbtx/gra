import { clamp, distance } from '../../sim/geometry.ts';
import { RULES } from '../data/rules.ts';
import type { Actor, Crate, Floor, Input, LoopState, Point, Tape } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, shove: false };

export function createLoop(floor: Floor): LoopState {
  const state: LoopState = {
    version: 1, tick: 0, phase: 'countdown', phaseEndsAt: RULES.firstCountdownTicks, startedAt: 0, round: 0,
    players: floor.docks.map((_, id) => ({ id, points: 0, copyPoints: 0, shoves: 0, rounds: [] })),
    actors: [], crates: [], tapes: [], recording: [], events: [],
  };
  openRound(state, floor);
  return state;
}

/** Skrzynie wracają na miejsca, a wszyscy, z kopiami włącznie, stają przy swoich paletach. */
function openRound(state: LoopState, floor: Floor): void {
  const { players, tapes } = state;
  state.crates = floor.crates.map((c, id) => ({ id, kind: c.kind, x: c.x, y: c.y, state: 'air', by: -1, freeAt: 0 }));
  state.actors = [...players.map((p) => ({ owner: p.id, tape: -1 })), ...tapes.map((t, tape) => ({ owner: t.owner, tape }))].map(({ owner, tape }, id) => {
    const dock = floor.docks[owner]!;
    const far = distance(dock, { x: 0, y: 0 });
    return {
      id, owner, tape, x: dock.x, y: dock.y, vx: 0, vy: 0, faceX: 0 - dock.x / far, faceY: 0 - dock.y / far,
      crate: -1, stunnedUntil: 0, mercyUntil: 0, shoveReadyAt: 0, down: false,
    };
  });
  state.recording = players.map((p) => ({ owner: p.id, round: state.round, path: [], shoves: [], grabs: [] }));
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
  shove(state, inputs, t);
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
  const top = speedOf(state, a) / Math.max(1, long);
  const response = stunned ? 0.07 : RULES.runResponse;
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

function shove(state: LoopState, inputs: readonly Input[], t: number): void {
  const hits: { by: Actor; victim: Actor }[] = [];
  for (const by of state.actors) {
    if (by.down) continue;
    if (by.tape < 0) {
      if (!inputs[by.owner]?.shove || state.tick < by.shoveReadyAt || state.tick < by.stunnedUntil || by.crate >= 0) continue;
      by.shoveReadyAt = state.tick + RULES.shoveCooldownTicks;
      by.vx += by.faceX * RULES.shoveLunge;
      by.vy += by.faceY * RULES.shoveLunge;
      state.recording[by.owner]!.shoves.push({ at: t, x: by.faceX, y: by.faceY });
    } else {
      const taped = state.tapes[by.tape]!.shoves.find((s) => s.at === t);
      if (!taped) continue;
      by.faceX = taped.x;
      by.faceY = taped.y;
    }
    state.events.push({ type: 'shove', actor: by.id });
    for (const victim of state.actors) if (canShove(state, by, victim)) hits.push({ by, victim });
  }
  for (const { by, victim } of hits) {
    if (victim.down) continue;
    const crate = drop(state, victim);
    if (victim.tape >= 0) {
      victim.down = true;
      victim.vx = victim.vy = 0;
    } else {
      victim.vx = by.faceX * RULES.shoveSpeed;
      victim.vy = by.faceY * RULES.shoveSpeed;
      victim.stunnedUntil = state.tick + RULES.shoveStunTicks;
      victim.mercyUntil = victim.stunnedUntil + RULES.mercyTicks;
    }
    state.players[by.owner]!.shoves++;
    state.events.push({ type: 'shoved', actor: by.id, victim: victim.id, crate });
  }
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
  Object.assign(state.crates[id]!, { state: 'floor', by: -1, x: a.x, y: a.y, freeAt: state.tick + RULES.dropTicks } satisfies Partial<Crate>);
  return id;
}

export const GRAB_DISTANCE = RULES.playerRadius + RULES.crateHalf + RULES.grabReach;

/** Skrzynię bierze się samym wejściem w nią. Gdy dwóch sięga naraz, dostaje ten, kto jest bliżej. */
function grab(state: LoopState, t: number): void {
  const free = state.actors.filter((a) => a.crate < 0 && !a.down && state.tick >= a.stunnedUntil);
  for (const crate of state.crates) {
    if (crate.state !== 'floor' || state.tick < crate.freeAt) continue;
    let best: Actor | null = null;
    let near = GRAB_DISTANCE;
    for (const a of free) {
      if (a.crate >= 0 || Math.abs(a.x - crate.x) > near || Math.abs(a.y - crate.y) > near) continue;
      const d = distance(a, crate);
      if (d >= near) continue;
      near = d;
      best = a;
    }
    if (!best) continue;
    best.crate = crate.id;
    crate.state = 'carried';
    crate.by = best.id;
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
    if (distance(a, floor.docks[a.owner]!) > RULES.dockRadius) continue;
    const points = RULES.points[crate.kind];
    const player = state.players[a.owner]!;
    crate.state = 'done';
    a.crate = -1;
    player.points += points;
    player.rounds[state.round]! += points;
    if (a.tape >= 0) player.copyPoints += points;
    state.events.push({ type: 'deliver', actor: a.id, crate: crate.id, points });
  }
}

/** Miejsca według punktów. Remis daje to samo miejsce. */
export function placesOf(state: LoopState): number[] {
  return state.players.map((p) => 1 + state.players.filter((q) => q.points > p.points).length);
}
