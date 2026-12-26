import { nextRandom } from '../../sim/rng.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { VEHICLES, type Vehicle } from '../data/vehicles.ts';
import { steerTo } from './drive.ts';
import { ahead, IDLE_INPUT, isSpun, speedOf, turnAt, vehicleOf } from './race.ts';
import { pointAt } from './track.ts';
import type { Input, Racer, RallyState, Track } from './types.ts';

export type BotSkill = {
  /** Jaką część mocy wykorzystuje. */
  gas: number;
  /** Jak dokładnie trzyma się najlepszego toru jazdy: 0 to środek drogi. */
  line: number;
  /** Z jaką częścią możliwej prędkości wchodzi w zakręt. */
  nerve: number;
  /** O ile metrów zbacza. */
  wander: number;
  /** Jak często zauważa kałuże i błoto. */
  care: number;
  /** Szansa na użycie sprzętu w każdym ticku, w którym warto. */
  trigger: number;
};

/** Pamięć bota. Leży poza stanem gry, bo tak samo poza nim leży głowa człowieka. */
export type BotMind = { skill: BotSkill; rng: number; pick: number; readyAt: number; drift: number; driftAt: number; /** O ile metrów w bok omija przeszkodę. */ dodge: number; stuck: number; backUntil: number };

export function createBot(skill: BotSkill, seed: number): BotMind {
  const mind: BotMind = { skill, rng: seed | 0, pick: 0, readyAt: 0, drift: 0, driftAt: 0, dodge: 0, stuck: 0, backUntil: 0 };
  // Pierwsze losowania po podobnych ziarnach też są podobne.
  for (let i = 0; i < 4; i++) nextRandom(mind);
  mind.pick = Math.floor(nextRandom(mind) * VEHICLES.length);
  mind.readyAt = Math.floor((1.5 + nextRandom(mind) * 5) * TICKS_PER_SECOND);
  return mind;
}

/** Największa prędkość, z jaką pojazd zmieści się w zakręcie o tej krzywiźnie. */
function cornerSpeed(vehicle: Vehicle, bend: number): number {
  let slow = 5;
  let fast = 34;
  for (let i = 0; i < 9; i++) {
    const v = (slow + fast) / 2;
    if (turnAt(vehicle, v) > v * bend) slow = v;
    else fast = v;
  }
  return slow;
}

export function botInput(mind: BotMind, state: RallyState, id: number, track: Track): Input {
  if (state.phase === 'garage') return { ...IDLE_INPUT, pick: mind.pick, use: state.tick >= mind.readyAt };
  if (state.phase !== 'race') return IDLE_INPUT;
  const me = state.racers[id]!;
  if (me.finishedAt >= 0 || isSpun(state, me)) return IDLE_INPUT;
  const { skill } = mind;
  const vehicle = vehicleOf(me);
  const speed = speedOf(me);

  if (state.tick >= mind.driftAt) {
    mind.driftAt = state.tick + 50 + Math.floor(nextRandom(mind) * 60);
    mind.drift = (nextRandom(mind) - 0.5) * 2 * skill.wander;
    mind.dodge = nextRandom(mind) < skill.care ? 1 : 0;
  }

  // Po czołowym spotkaniu z wałem cofa i próbuje jeszcze raz.
  mind.stuck = speed < 1.2 && state.tick > state.startedAt + 40 ? mind.stuck + 1 : 0;
  if (mind.stuck > 45) {
    mind.stuck = 0;
    mind.backUntil = state.tick + 45;
  }

  const wide = vehicle.verge > 0.9;
  const { marks, step } = track;
  const look = 6 + speed * 0.5;
  const mark = (meters: number) => marks[(me.at + Math.round(meters / step)) % marks.length]!;
  const target = mark(look);
  let side = (wide ? target.cut : target.line) * skill.line + mind.drift;
  if (mind.dodge) side = around(state, me, track, look, side, vehicle);
  const most = track.half + (wide ? track.verge : 0) - 1.4;
  side = Math.max(-most, Math.min(most, side));
  const steer = steerTo(me, pointAt(track, me.travel + look, side));

  let allowed = 60;
  for (let d = 0; d < 34; d += 4) {
    const m = mark(d);
    const corner = cornerSpeed(vehicle, (wide ? m.cutBend : m.bend) * skill.line + bendOf(track, me.at + Math.round(d / step)) * (1 - skill.line)) * skill.nerve;
    allowed = Math.min(allowed, Math.sqrt(corner * corner + 2 * RULES.brake * 0.6 * d));
  }
  const gas = speed > allowed + 1.5 ? -1 : speed > allowed ? 0 : skill.gas;
  if (state.tick < mind.backUntil) return { ...IDLE_INPUT, steer: -steer, gas: -1 };
  return { ...IDLE_INPUT, steer, gas, use: me.charge >= 1 && worthIt(state, me, track) && nextRandom(mind) < skill.trigger };
}

/** Krzywizna środka drogi. */
function bendOf(track: Track, at: number): number {
  const n = track.marks.length;
  const a = track.marks[(at + n - 3) % n]!;
  const b = track.marks[(at + 3) % n]!;
  return Math.abs(a.tx * b.ty - a.ty * b.tx) / (6 * track.step);
}

/** Omija kałuże i błoto przed maską, a wolniejszego rywala bierze bokiem. */
function around(state: RallyState, me: Racer, track: Track, look: number, side: number, vehicle: Vehicle): number {
  let result = side;
  const aside = (x: number, y: number, need: number) => {
    const dx = x - me.x;
    const dy = y - me.y;
    const along = dx * me.hx + dy * me.hy;
    if (along < 0 || along > look + 12) return;
    const m = track.marks[(me.at + Math.round(along / track.step)) % track.marks.length]!;
    const there = -(x - m.x) * m.ty + (y - m.y) * m.tx;
    if (Math.abs(there - result) >= need) return;
    // Zjeżdża na tę stronę, po której jest bliżej, chyba że nie ma tam drogi.
    let to = result >= there ? there + need : there - need;
    if (Math.abs(to) > track.half - 0.8) to = result >= there ? there - need : there + need;
    result = to;
  };
  for (const p of state.puddles) aside(p.x, p.y, RULES.soup.r + 1.5);
  if (vehicle.mud < 0.9) for (const m of track.mud) aside(m.x, m.y, m.r + 0.7);
  for (const other of state.racers) if (other !== me && other.finishedAt < 0 && speedOf(other) < speedOf(me) - 0.5) aside(other.x, other.y, vehicle.radius + vehicleOf(other).radius + 0.3);
  return result;
}

function worthIt(state: RallyState, me: Racer, track: Track): boolean {
  switch (vehicleOf(me).gadget) {
    case 'gun': {
      const prey = ahead(state, me, RULES.gun.range * 0.85, RULES.gun.aim * 0.7);
      return !!prey && !vehicleOf(prey).armour;
    }
    case 'hook': {
      const prey = ahead(state, me, 27, 0.03);
      return !!prey && (prey.x - me.x) * (prey.x - me.x) + (prey.y - me.y) * (prey.y - me.y) > 70;
    }
    case 'rocket':
      return !!ahead(state, me, 45, 0.2);
    case 'soup':
      return state.racers.some((other) => other !== me && other.finishedAt < 0 && me.travel - other.travel > 3 && me.travel - other.travel < 26);
    case 'ram': {
      const bend = track.marks[(me.at + 8) % track.marks.length]!.cutBend;
      return !!ahead(state, me, 13, 0.25) || bend < 0.012;
    }
    case 'horn':
      return !!ahead(state, me, 9, 0.5) && state.tick % 97 === 0;
  }
}
