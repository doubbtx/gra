/** Wszystkie odległości w lokalnych metrach modelu, cykl od 0 do 1 to dwa kroki. */
const TAU = Math.PI * 2;
const clip = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => n * n * (3 - 2 * n);
export const HIP = 0.62;
export const THIGH = 0.24;
export const ANKLE = 0.095;
const CALF = HIP - ANKLE - THIGH;

export type Pace = { phase: number; power: number; speed: number; pitch: number };
export const still = (): Pace => ({ phase: 0, power: 0, speed: 0, pitch: 0 });

/** Długość cyklu zamiast zegara wspólnego dla wszystkich. Przy pełnym biegu są krótkie chwile bez podparcia. */
export const stride = (speed: number) => 1.12 + Math.min(speed, 9) * 0.25;

export function advance(prev: Pace, speed: number, dt: number): Pace {
  if (!dt) return prev;
  const power = prev.power + (clip(speed / 4) - prev.power) * (1 - Math.exp(-19 * dt));
  // Szybka i wolna odpowiedź na zmianę prędkości. Przy zatrzymaniu różnica zmienia znak.
  const lag = prev.speed + (speed - prev.speed) * (1 - Math.exp(-6 * dt));
  const pitch = prev.pitch + (Math.max(-1, Math.min(1, (speed - lag) / 2.8)) - prev.pitch) * (1 - Math.exp(-18 * dt));
  const phase = (prev.phase + speed * dt / stride(speed)) % 1;
  return { phase: power < 0.001 ? 0 : phase, power: power < 0.001 ? 0 : power, speed: lag, pitch };
}

/** Biodro siada na nodze podporowej. Ciężki mundur opada odrobinę później. */
export function trunk(p: Pace, calm: boolean) {
  const angle = TAU * p.phase;
  const weight = calm ? 0 : p.power;
  const hip = -0.084 * p.power;
  const lift = (offset: number) => 0.111 * weight * ease(clip((0.5 - 0.5 * Math.cos(2 * (angle - offset)) - 0.4) / 0.6));
  return {
    hip: hip + lift(0),
    belly: hip + lift(0.39),
    lean: calm ? 0 : weight * 0.155 + p.pitch * 0.29,
    twist: Math.sin(angle) * 0.19 * weight,
    roll: Math.cos(angle) * 0.062 * weight,
    nod: weight * (0.08 * Math.cos(2 * angle - 1.2) - 0.085),
  };
}

/** Stopa cofa się względem biodra dokładnie o przebytą drogę, potem pięta idzie w górę.
 * Z pozycji kostki wyliczamy kąty obu odcinków nogi o stałej długości. */
export function legPose(phase: number, speed: number, power: number, hip: number, back: number, sole: number, planted = 0) {
  const length = stride(speed);
  const reach = 0.26 * Math.sqrt(power);
  const half = reach / length;
  const t = (phase + 0.5) % 1 - 0.5;
  let z = -t * length;
  let lift = 0;
  let toe = 0;
  if (Math.abs(t) > half) {
    const u = (phase - half) / (1 - 2 * half);
    const wave = Math.sin(Math.PI * u);
    // Przejście przez skrajne położenia bez nagłego odwrócenia stopy.
    const extra = (length - 2 * reach) / TAU;
    const push = extra * Math.sin(TAU * u) * Math.exp(-1.35 * wave * wave);
    const limit = 0.205 * Math.sqrt(power);
    z = -reach * Math.cos(Math.PI * u) - (limit ? limit * Math.tanh(push / limit) : 0);
    const kick = back * Math.sin(TAU * u);
    lift = power * wave * (0.235 + 0.085 * kick);
    toe = power * wave * (0.32 + 0.69 * kick);
  }
  z *= back;
  const y = HIP + hip - (ANKLE + sole * Math.min(1, 16 * power + 16 * planted) + lift);
  return bend(y, z, toe);
}

function bend(y: number, z: number, toe: number) {
  const d = Math.min(THIGH + CALF, Math.hypot(y, z));
  const knee = Math.acos(Math.min(1, (d * d - THIGH * THIGH - CALF * CALF) / (2 * THIGH * CALF)));
  const thigh = -Math.atan2(z, y) - Math.atan2(CALF * Math.sin(knee), THIGH + CALF * Math.cos(knee));
  return { thigh, knee, ankle: toe - thigh - knee };
}

/** Gdy lewa noga wychodzi, lewy łokieć zostaje z tyłu. Dłoń lekko spóźnia się za rękawem. */
export function armPose(phase: number, power: number, back: number) {
  const angle = TAU * phase;
  const swing = -Math.sin(angle - 0.16) * back;
  return {
    shoulder: (0.21 + 0.92 * swing) * power,
    elbow: (0.035 + 0.49 * swing) * power,
    wrist: Math.sin(angle - 0.62) * 0.32 * back * power,
    out: (0.23 + 0.025 * swing) * power,
  };
}

/** Każdy odcinek jest liczony od 0 do 1 z czasu gry, także w powtórce i po pauzie. */
export type Motion = { kind: 'jump' | 'land' | 'fall' | 'rise' | 'pushup'; at: number };
const span = (t: number, a: number, b: number) => ease(clip((t - a) / (b - a)));
const pulse = (t: number, a: number, peak: number, b: number) => span(t, a, peak) - span(t, peak, b);

/** Najpierw obrót z pleców lub z pompki, potem podparcie i wyprost. */
export const turnUp = (t: number) => span(t, 0, 0.6);

export function motionPose({ kind, at }: Motion) {
  const t = clip(at);
  if (kind === 'jump' || kind === 'land') {
    const air = kind === 'jump';
    const takeoff = air ? pulse(t, 0, 0.06, 0.18) : 0;
    const stretch = air ? pulse(t, 0.07, 0.2, 0.42) : 0;
    const tuck = air ? pulse(t, 0.13, 0.52, 0.95) : 0;
    const swing = air ? pulse(t, 0.04, 0.32, 0.9) : 0;
    const press = air ? takeoff * 0.68 : pulse(t, 0, 0.3, 0.93);
    const settle = air ? 0 : pulse(t, 0.44, 0.74, 1);
    const weight = air ? span(t, 0, 0.06) : 1 - span(t, 0.46, 1);
    return {
      weight, hip: -0.162 * press, scale: 1 - 0.105 * press + 0.082 * stretch + 0.036 * settle,
      lean: 0.34 * press + 0.12 * tuck - 0.08 * stretch, roll: 0, nod: -0.18 * press - 0.13 * tuck,
      flat: 0, tuck, split: 0.83 * tuck, kneel: 0,
      shoulder: 0.58 * press - 1.25 * swing - 0.33, elbow: -0.21 * swing,
      out: 0.57 - 0.28 * swing, brace: 0,
    };
  }
  const prone = kind === 'pushup';
  const fall = kind === 'fall';
  const turn = fall ? 0 : turnUp(t);
  const flail = fall ? pulse(t, 0, 0.5, 1) : 0;
  const sit = fall || prone ? 0 : pulse(t, 0, 0.35, 0.66);
  const kneel = fall ? 0 : pulse(t, 0.25, 0.61, 1);
  const brace = fall ? 0 : pulse(t, 0.14, 0.52, 0.91);
  const flat = prone ? 0 : 1 - turn;
  return {
    weight: fall ? span(t, 0, 0.27) : 1 - span(t, 0.76, 1),
    hip: -0.235 * kneel, scale: 1 - 0.045 * kneel,
    lean: 0.37 * sit + 0.40 * brace, roll: 0.32 * brace, nod: 0.28 * flat - 0.33 * brace,
    flat, tuck: 0.26 * flat + 0.62 * flail + 0.42 * sit, split: 0.43 * flail + 0.12 * flat, kneel,
    shoulder: -0.95 * flail + 0.33 * flat - 0.51 * brace - (prone ? 1.5 * (1 - turn) : 0),
    elbow: -0.36 * flail, out: 0.78 * flat + 0.35 * flail + 0.21 * brace, brace,
  };
}

export type MotionPose = ReturnType<typeof motionPose>;

/** Przy klęku jeden but jest z przodu, drugi pod plecami. Oba zostają podeszwą na ziemi. */
export function motionLeg(m: MotionPose, side: number, sole: number) {
  const z = (side < 0 ? 0.26 : -0.25) * m.kneel;
  const y = HIP + m.hip - ANKLE - sole;
  const planted = bend(y, z, 0);
  const fold = m.tuck;
  const thigh = planted.thigh - 1.09 * fold + side * m.split;
  const knee = planted.knee + 1.28 * fold;
  return { thigh, knee, ankle: 0.27 * fold - thigh - knee };
}

/** Kierunek odrzutu na planszy, siła od 0 do 1 i moment kontaktu w krokach symulacji. */
export type Impact = { x: number; z: number; force: number; tick: number };
/** Kierunek w układzie postaci. +X w bok, +Z w przód. */
export type Hit = { side: number; forward: number; force: number; at: number };
export const HIT_TICKS = 18;

export function hitAt(hit: Impact | undefined, now: number, yaw: number): Hit | undefined {
  if (!hit) return undefined;
  const at = (now - hit.tick) / HIT_TICKS;
  const size = Math.hypot(hit.x, hit.z);
  if (at < 0 || at >= 1 || size < 1e-6) return undefined;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return {
    side: (hit.x * cos - hit.z * sin) / size,
    forward: (hit.x * sin + hit.z * cos) / size,
    force: clip(hit.force), at,
  };
}

/** Najpierw odskakuje głowa, po niej cięższy tułów. Jeden mały powrót i koniec.
 * Brak informacji o kierunku zostawia samo ugięcie nóg. */
export function hitPose(hit: Hit | undefined, stunLeft: number, calm: boolean) {
  const t = hit?.at ?? 1;
  const power = calm ? 0 : hit?.force ?? 0;
  const head = power * (0.32 * pulse(t, 0, 0.13, 0.47) - 0.073 * pulse(t, 0.31, 0.54, 0.88));
  const body = power * (0.43 * pulse(t, 0, 0.24, 0.68) - 0.059 * pulse(t, 0.54, 0.72, 1));
  const slump = span(stunLeft, 0, 7) * span(t, 0, 0.36);
  const side = hit?.side ?? 0;
  const forward = hit?.forward ?? 0;
  return { hip: -0.145 * slump, pitch: body * forward, roll: -body * side, nod: head * forward, tilt: -head * side, slump };
}
