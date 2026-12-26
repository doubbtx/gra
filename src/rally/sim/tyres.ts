import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import type { Vehicle } from '../data/vehicles.ts';
import { VEHICLES } from '../data/vehicles.ts';
import { rotate } from './drive.ts';
import type { Racer } from './types.ts';

type Ground = 'road' | 'verge' | 'mud';
/** Opony liczą się dwa razy na tick, bo przy małej prędkości reagują gwałtownie. */
const PARTS = 2;
const DT = 1 / TICKS_PER_SECOND / PARTS;

/** Jaką część siły daje opona, która ślizga się pod takim kątem. Najpierw łapie, a gdy puści, trzyma trochę słabiej. */
export function hold(slip: number): number {
  const { bite, fade } = RULES.tyres;
  const x = slip * bite;
  return (x / Math.sqrt(1 + x * x)) * (1 - (fade * x * x) / (x * x + 5));
}

/** Pod jakim kątem opona daje taką część siły. */
const slipFor = (part: number): number => {
  const p = Math.max(-0.9, Math.min(0.9, part));
  return p / Math.sqrt(1 - p * p) / RULES.tyres.bite;
};

/** Przyczepność na danym podłożu. */
export function gripOn(vehicle: Vehicle, ground: Ground): number {
  if (ground === 'road') return vehicle.handling.grip;
  const { loose } = RULES.tyres;
  return vehicle.handling.grip * (loose + (1 - loose) * Math.max(0, vehicle[ground] - 0.6) * 2.5);
}

/** Najszybciej, jak da się przejechać zakręt o takiej krzywiźnie bez poślizgu. */
export const cornerSpeed = (vehicle: Vehicle, bend: number): number => Math.sqrt(vehicle.handling.grip / Math.max(bend, 0.004));

/** Ile skręcają przednie koła przy pełnym wciśnięciu klawisza. Im szybciej, tym mniej, bo bardziej skręcone i tak by nie trzymały. */
export function mostSteer(speed: number, grip: number): number {
  const { axle, bite } = RULES.tyres;
  return Math.min(RULES.tyres.steer, (2 * axle * grip) / (speed * speed) + 1.5 / bite);
}

/** Jeden tick jazdy na oponach. Tył puszcza od gazu, hamowania albo ręcznego, a dalej liczy się już tylko to, ile zostało przyczepności. */
export function tyres(r: Racer, gas: number, hand: boolean, top: number, push: number, ground: Ground): void {
  const { tyres: t } = RULES;
  const vehicle = VEHICLES[r.vehicle]!;
  const { handling } = vehicle;
  const grip = gripOn(vehicle, ground);
  const inertia = t.inertia * handling.heavy;

  for (let part = 0; part < PARTS; part++) {
    const u = r.vx * r.hx + r.vy * r.hy;
    const v = -r.vx * r.hy + r.vy * r.hx;
    const speed = Math.sqrt(u * u + v * v);
    const pace = Math.max(Math.abs(u), 4);

    // Ile siły ma do oddania każda oś.
    const front = grip * (0.5 - r.load);
    const rear = grip * handling.tail * (0.5 + r.load);

    // Silnik i hamulce.
    let engine = 0;
    let brake = 0;
    if (gas > 0 && !hand) engine = gas * vehicle.accel * push * Math.max(0, 1.25 - 0.95 * (speed / top)) * (speed < top ? 1 : 0);
    else if (gas < 0) brake = -gas * RULES.brake;
    else engine = -t.lift;
    const drive = Math.max(-rear, Math.min(rear, engine - brake * 0.4));
    const stop = Math.min(front * 0.95, brake * 0.6);
    const spare = (used: number, whole: number) => Math.sqrt(1 - Math.min(0.96, (used * used) / (whole * whole)));

    const nose = -v / pace;
    const deep = Math.abs(nose);
    const aid = Math.max(0, Math.min(1, (deep - t.aidFrom) / (t.aidFull - t.aidFrom)));

    // Na gazie w poślizgu tylne koła buksują: pchają dalej, ale na bok trzymają słabo. Dlatego gaz podtrzymuje poślizg, a puszczony go kończy.
    // Przy małej prędkości jeszcze nie, żeby po wyjechaniu z wału nie kręcić się w miejscu.
    const wheelspin = engine > 0 ? aid * Math.max(0, Math.min(1, (speed - t.spinFrom) / 5)) : 0;
    const used = engine > 0 ? engine + (rear - engine) * wheelspin : drive;
    const rearSlip = -(v - r.yaw * t.axle) / pace;
    // Dopóki koła trzymają, gaz zabiera im mniej. Tył ma uprzedzić, że zaraz puści.
    const taken = engine > 0 ? handling.power * (t.calmGas + (1 - t.calmGas) * wheelspin) : 1;
    const rearSide = rear * hold(rearSlip) * (hand ? t.lockedSide : spare(used * taken, rear));
    const rearLong = hand ? -rear * t.lockedDrag * Math.sign(u) : drive + Math.max(0, rear * t.thrust * Math.max(0.2, Math.min(1, (top - speed) / 5)) - drive) * wheelspin;

    // Kierowca: klawisz ustawia koła, a w poślizgu ręce same trzymają kontrę.
    const toward = (v + r.yaw * t.axle) / pace;
    let wheel = r.steer * mostSteer(speed, grip) * (1 - aid);
    if (aid > 0) {
      const d = Math.sign(nose);
      const rest = gas > 0 || hand ? handling.rest : 0;
      // Tyle skręca sam tor jazdy. Maska obracająca się w tym samym tempie trzyma stały kąt.
      const turn = (2 * rearSide * u + rearLong * -v) / (Math.max(speed, 5) * Math.max(speed, 5));
      const keep = slipFor(rearSide / front) - d * t.hold * (deep - rest) - t.calm * (r.yaw - turn);
      wheel += aid * (toward + keep + r.steer * t.keys);
    }
    wheel = Math.max(-handling.lock, Math.min(handling.lock, wheel));
    r.wheel = wheel;
    const frontSide = front * hold(wheel - toward) * spare(stop, front);

    const long = rearLong - stop * Math.sign(u) - frontSide * Math.max(-0.7, Math.min(0.7, wheel));
    const side = frontSide + rearSide;
    const drag = speed > top ? 1 - (1 - top / speed) * RULES.overspeed * DT : 1;
    r.vx = r.vx * drag + (r.hx * long - r.hy * side) * DT;
    r.vy = r.vy * drag + (r.hy * long + r.hx * side) * DT;
    r.yaw += ((frontSide - rearSide) * t.axle * DT) / inertia;
    r.load += (Math.max(-1, Math.min(1, long / grip)) * t.shift - r.load) * (t.settle / PARTS);
    rotate(r, r.yaw * DT);
  }
}

/** Jeden tick powolnego toczenia się: parkowanie, cofanie i ruszanie. */
export function roll(r: Racer, gas: number, hand: boolean, top: number, ground: Ground): void {
  const vehicle = VEHICLES[r.vehicle]!;
  const { crawl } = RULES;
  const dt = DT * PARTS;
  let along = r.vx * r.hx + r.vy * r.hy;
  let across = -r.vx * r.hy + r.vy * r.hx;
  if (hand) along -= Math.sign(along) * Math.min(Math.abs(along), 9 * dt);
  else if (gas > 0 && along < top) along = Math.min(top, along + gas * vehicle.accel * (1.25 - 0.95 * Math.max(0, along / top)) * dt);
  else if (gas < 0) along = along > 0 ? along + gas * RULES.brake * dt : Math.max(-RULES.reverseTop, along + gas * vehicle.accel * 0.7 * dt);
  else along -= along * RULES.coast * dt;
  across -= across * Math.min(1, crawl.grip * (gripOn(vehicle, ground) / vehicle.handling.grip) * dt);
  r.vx = r.hx * along - r.hy * across;
  r.vy = r.hy * along + r.hx * across;
  r.yaw = r.steer * crawl.turn * Math.max(-1, Math.min(1, along / 4));
  r.wheel = r.steer * 0.5;
  r.load *= 0.9;
  rotate(r, r.yaw * dt);
}
