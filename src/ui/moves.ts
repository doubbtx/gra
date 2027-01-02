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

/** Czynność rąk. `since` to sekundy od uderzenia, przed nim ujemne. `lead` to czas na zebranie się, jeśli gra daje go z góry. */
export type Act = { kind: 'swing' | 'throw' | 'heave' | 'shove' | 'reach' | 'lift' | 'shoot'; since: number; lead?: number; /** Dokąd ma sięgnąć dłoń przy pchnięciu, gdy zasady są dłuższe od ręki. Ręka rośnie wtedy jak w kreskówce. */ far?: number | undefined };
type Point = readonly [x: number, y: number, z: number];
/** Nadgarstek lewej dłoni w układzie modelu, od podeszew. U prawej x zmienia znak. */
type Move = {
  /** Która ręka: prawa albo obie. */
  both?: boolean;
  gather: Point;
  strike: Point;
  /** Dokąd dłoń idzie jeszcze po uderzeniu, z rozpędu. */
  after: Point;
  /** Ile sekund trwa ten rozpęd i ile powrót. */
  follow: number;
  back: number;
  /** Pochylenie i skręt tułowia oraz obrót tego, co jest w dłoni: przy zebraniu się, uderzeniu i po nim. */
  lean: Point;
  twist: Point;
  pitch: Point;
};
const ACTS: Readonly<Record<Exclude<Act['kind'], 'shoot'>, Move>> = {
  swing: { gather: [0.62, 1.78, -0.16], strike: [0.3, 1.3, 0.74], after: [0.24, 0.9, 0.78], follow: 0.09, back: 0.24, lean: [-0.13, 0.17, 0.27], twist: [-0.32, 0.2, 0.34], pitch: [-0.9, 0.75, 1.5] },
  throw: { gather: [0.66, 1.58, -0.3], strike: [0.42, 1.72, 0.52], after: [0.22, 1.1, 0.8], follow: 0.12, back: 0.25, lean: [-0.15, 0.12, 0.26], twist: [-0.38, 0.14, 0.32], pitch: [-0.7, 0.3, 1.2] },
  heave: { both: true, gather: [0.4, 1.92, -0.12], strike: [0.34, 1.82, 0.5], after: [0.32, 1.22, 0.78], follow: 0.11, back: 0.22, lean: [-0.17, 0.16, 0.28], twist: [0, 0, 0], pitch: [0, 0, 0] },
  shove: { both: true, gather: [0.4, 1.1, 0.52], strike: [0.25, 1.24, 0.8], after: [0.25, 1.2, 0.8], follow: 0.08, back: 0.18, lean: [-0.12, 0.24, 0.21], twist: [0, 0, 0], pitch: [0, 0, 0] },
  reach: { gather: [0.5, 1.0, 0.5], strike: [0.26, 0.9, 0.78], after: [0.26, 0.9, 0.76], follow: 0.07, back: 0.22, lean: [0, 0.24, 0.2], twist: [0, 0.16, 0.12], pitch: [0, 0, 0] },
  lift: { both: true, gather: [0.46, 0.9, 0.5], strike: [0.34, 0.78, 0.72], after: [0.34, 1.05, 0.76], follow: 0.07, back: 0.2, lean: [0.1, 0.38, 0.12], twist: [0, 0, 0], pitch: [0, 0, 0] },
};
const SHOOT = 0.42;
export const actLength = (kind: Act['kind']): number => (kind === 'shoot' ? SHOOT : ACTS[kind].follow + ACTS[kind].back);
const between = (a: Point, b: Point, t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * Trzy fazy: zebranie się, uderzenie i powrót. Uderzenie wypada dokładnie w chwili `since` równej 0, także gdy gra
 * zgłasza je bez ostrzeżenia: wtedy zebrania się nie ma, bo zasady nie mogą na nie czekać.
 * `weight` mówi, jak mocno ręka słucha tego ruchu, a nie kroku.
 */
export function actPose({ kind, since, lead = 0, far }: Act) {
  if (kind === 'shoot' || since < -lead || since >= actLength(kind)) return null;
  const base = ACTS[kind];
  const move = far ? { ...base, strike: [base.strike[0], base.strike[1], far] as const, after: [base.after[0], base.after[1], far] as const } : base;
  const blow = Math.min(0.08, lead * 0.45);
  const early = since < 0;
  const weight = early ? span(since, -lead, -lead * 0.45) : 1 - span(since, move.follow, actLength(kind));
  const t = early ? clip(1 + since / blow) ** 2 : span(since, 0, move.follow);
  const [from, to] = early ? (['gather', 'strike'] as const) : (['strike', 'after'] as const);
  const step = (turn: Point) => (early ? turn[0] + (turn[1] - turn[0]) * t : turn[1] + (turn[2] - turn[1]) * t) * weight;
  return { both: move.both ?? false, weight, hand: between(move[from], move[to], t), lean: step(move.lean), twist: step(move.twist), pitch: step(move.pitch) };
}

/** Środek dłoni w układzie modelu, od podeszew, +X to lewa strona generała. `pitch` obraca to, co trzyma, a `weight` to siła uchwytu. */
export type Hold = { x: number; y: number; z: number; pitch?: number; weight?: number };
export type Hands = readonly [Hold | null, Hold | null];
/** Prawa dłoń w tym miejscu i lewa po drugiej stronie. */
export const pair = (x: number, y: number, z: number, weight = 1): Hands => [{ x: -x, y, z, weight }, { x, y, z, weight }];
/** Pięści w górze. Podskakują na zmianę, a przy ograniczonym ruchu stoją. */
export function cheer(seconds: number, calm = false, weight = 1): Hands {
  const wave = calm ? 0 : Math.sin(seconds * 9) * 0.1;
  return [{ x: -0.62, y: 1.9 + wave, z: 0.12, weight }, { x: 0.62, y: 1.9 - wave, z: 0.12, weight }];
}

/** Odrzut po strzale. `aim` trzyma lufę w górze, dopóki pusta ręka nie opadnie, a `kick` podrywa ją i cofa tułów. */
export function shotPose(act: Act | undefined) {
  if (act?.kind !== 'shoot' || act.since < 0 || act.since >= SHOOT) return { aim: 0, kick: 0 };
  return { aim: 1 - span(act.since, 0.13, SHOOT), kick: pulse(act.since, -0.02, 0.035, 0.24) };
}

/** Dwa sztywne odcinki od barku do nadgarstka. `pole` to strona, w którą wystaje łokieć. Za dalekiego miejsca ręka nie dosięga, tylko pokazuje w jego stronę. */
export function elbowAt(shoulder: Point, hand: Point, upper: number, lower: number, pole: Point): { elbow: Point; hand: Point } {
  const gap = between([0, 0, 0], [hand[0] - shoulder[0], hand[1] - shoulder[1], hand[2] - shoulder[2]], 1);
  const far = Math.hypot(...gap) || 1e-6;
  const d = Math.min((upper + lower) * 0.995, Math.max(Math.abs(upper - lower) + 0.02, far));
  const dir = gap.map((n) => n / far) as [number, number, number];
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, upper * upper - along * along));
  const dot = pole[0] * dir[0] + pole[1] * dir[1] + pole[2] * dir[2];
  const side = pole.map((n, i) => n - dir[i]! * dot) as [number, number, number];
  const size = Math.hypot(...side) || 1;
  const at = (i: 0 | 1 | 2) => shoulder[i] + dir[i] * along + (side[i] / size) * out;
  return { elbow: [at(0), at(1), at(2)], hand: [shoulder[0] + dir[0] * d, shoulder[1] + dir[1] * d, shoulder[2] + dir[2] * d] };
}

/** Nakładka na tułów i głowę w radianach. `neck` wysuwa głowę z ramion w metrach, `brim` zsuwa czapkę na nos, od 0 do 1, a `sink` obniża biodra, razem z `Pose.legs`.
 * `squash` ugniata tułów w dół (ujemny wyciąga), a `cap` unosi czapkę nad głowę w metrach.
 * `askew` przekrzywia ją na bakier. */
export type Body = { lean?: number; twist?: number; roll?: number; nod?: number; turn?: number; tilt?: number; neck?: number; brim?: number; sink?: number; squash?: number; cap?: number; askew?: number };

/** Płynne przejście przez kolejne punkty: pierwsza liczba to chwila, reszta to wartości. */
function track(t: number, points: readonly (readonly number[])[]): number[] {
  const next = points.findIndex(([at]) => at! > t);
  if (next <= 0) return (next ? points.at(-1)! : points[0]!).slice(1);
  const [a, b] = [points[next - 1]!, points[next]!];
  const k = span(t, a[0]!, b[0]!);
  return a.slice(1).map((v, i) => v + (b[i + 1]! - v) * k);
}

/** Zebranie się kończy się, zanim łopata zacznie spadać. Od `SHOVEL_DROP` do 1 ręce spadają razem z nią. */
export const SHOVEL_DROP = 0.76;
// Chwila, prawa dłoń w układzie modelu, pochylenie, skręt i o ile generał się wychyla.
const READY = [0.02, 1.82, 0.13, -0.36, -0.2, 0.3] as const;
const SLAM = [-0.1, 1.46, 0.74, 0.46, 0.14, 0.3] as const;
export type Heft = { hand: Point; body: Body; lift: number };
/** Cios łopatą oburącz. `t` od 0 do 1 to droga do uderzenia, a `after` ticki po nim. Przy pudle łopata grzęźnie, `stuck` to od 0 do 1 całe uwalnianie jej. */
export function shovelPose(t: number, after: number, stuck = -1): Heft & { pull: number } {
  const heft = (v: readonly number[]) => ({ hand: [v[0]!, v[1]!, v[2]!] as Point, body: { lean: v[3]!, twist: v[4]!, nod: -v[3]! * 0.35 }, lift: v[5]! });
  if (after < 0) {
    if (t <= SHOVEL_DROP) return { ...heft(track(t, [[0, -0.1, 1.05, 0.72, 0.16, 0, 0], [0.42, -0.02, 1.76, 0.2, -0.24, -0.1, 0.3], [SHOVEL_DROP, ...READY]])), pull: 0 };
    const fall = clip((t - SHOVEL_DROP) / (1 - SHOVEL_DROP)) ** 2;
    return { ...heft(READY.map((v, i) => v + (SLAM[i]! - v) * fall)), pull: 0 };
  }
  if (stuck < 0) return { ...heft(track(after, [[0, ...SLAM], [5, -0.1, 1.42, 0.74, 0.52, 0.14, 0.26], [16, -0.1, 1.05, 0.72, 0.1, 0, 0]])), pull: 0 };
  // Szarpie raz, potem mocniej, a za trzecim razem łopata puszcza.
  const pull = pulse(stuck, 0.16, 0.28, 0.4) * 0.7 + pulse(stuck, 0.42, 0.56, 0.68) + span(stuck, 0.72, 0.86) * 1.2;
  const done = span(stuck, 0.86, 1);
  const mix = (a: number, b: number) => a + (b - a) * done;
  return { hand: [-0.1, mix(1.46 - 0.06 * pull, 1.05), 0.74], body: { lean: mix(0.44 - 0.85 * pull, 0.1), twist: 0.16 * pull, nod: 0.2 * pull }, lift: mix(0.3, 0), pull };
}

/** Dostał z góry. Głowa wbija się w ramiona, a potem ciało osuwa się na dno. `sink` i `hang` od 0 do 1, ticki od ciosu. */
export function bonkPose(since: number) {
  const hit = clip(since / 3);
  const deep = hit * (1 - 0.45 * span(since, 6, 14) - 0.3 * span(since, 48, 64));
  return {
    body: { neck: -0.3 * deep, lean: 0.14 * hit, tilt: 0.24 * span(since, 8, 20), roll: -0.16 * span(since, 12, 26), brim: hit * (1 - 0.62 * span(since, 6, 12)) * (1 - span(since, 50, 66)) } satisfies Body,
    press: hit * (1 - span(since, 5, 13)), cross: hit, sink: span(since, 12, 27), hang: hit * (1 - span(since, 56, 62)),
  };
}

/** Wygląda z dziury. Rozgląda się w lewo i w prawo, a z rosnącą pulą (`greed` od 0 do 1) wyciąga szyję i coraz bardziej się trzęsie. */
export function peekPose(ticks: number, greed: number, seconds: number, calm = false): { body: Body; rise: number } {
  const look = pulse(ticks, 2, 12, 24) - pulse(ticks, 22, 34, 48);
  const shake = calm ? 0 : greed;
  const proud = span(greed, 0.62, 0.72);
  return {
    body: { turn: calm ? 0 : look * 0.75, neck: -0.07 * (1 - span(ticks, 26, 48)) + 0.13 * proud, roll: Math.sin(seconds * 57) * 0.022 * shake, lean: 0.1 * greed + Math.sin(seconds * 71) * 0.012 * shake, nod: -0.12 * proud, tilt: calm ? 0 : Math.sin(seconds * 5) * 0.14 * proud },
    rise: -0.24 * (1 - span(ticks, 20, 48)) + 0.1 * proud,
  };
}

/** Noga ustawiona ręcznie. `out` odwraca kolano na zewnątrz, a `wide` i `fore` wysuwają całą nogę w bok i w przód spod brzucha. */
export type Limb = { thigh: number; knee: number; ankle: number; out: number; wide?: number; fore?: number };
export type Legs = readonly [Limb, Limb];
/** Stopy stoją na ziemi, a biodra są niżej o `sink` metrów. `step` wysuwa lewą nogę i cofa prawą. */
export const stance = (sink: number, step = 0, out = 0): Legs => [-step, step].map((z) => ({ ...bend(HIP - sink - ANKLE - 0.0105, z, 0), out })) as unknown as Legs;
/** Wierzga nogami i macha rękami w powietrzu. */
export function flail(seconds: number): { hands: readonly [Point, Point]; legs: Legs } {
  const a = seconds * 17;
  const hand = (s: number): Point => [s * 0.78, 1.34 + 0.34 * Math.sin(a + s), 0.12 + 0.34 * Math.cos(a + s)];
  const leg = (s: number): Limb => ({ thigh: -0.35 + 0.75 * s * Math.sin(a * 0.8), knee: 0.75 + 0.45 * s * Math.cos(a * 0.8), ankle: 0.2, out: 0.3 });
  return { hands: [hand(-1), hand(1)], legs: [leg(-1), leg(1)] };
}

/** Kierunek z dwóch kątów: w bok od przodu, dodatni w lewo generała, i w górę. */
export const wayOf = (side: number, up: number): Point => [Math.sin(side) * Math.cos(up), Math.sin(up), Math.cos(side) * Math.cos(up)];
export type Swing = 'hit' | 'perfect' | 'weak' | 'tap' | 'miss';
/** Kij oburącz: prawa dłoń, kierunek grubego końca i ciało. `free` to lewa dłoń, gdy puściła kij, a `spin` obrót całej postaci. */
export type Bat = { hand: Point; way: Point; body: Body; legs: Legs; free: Point | null; spin: number };
// Prawa dłoń, kij w bok i w górę, pochylenie, skręt, głowa, ugięcie kolan i wykrok.
const REST_BAT = [-0.26, 1.34, 0.42, -2.45, 0.98, -0.03, -0.28, 0, 0.02, 0.05] as const;
const COIL_BAT = [-0.3, 1.44, 0.34, -2.8, 0.8, -0.2, -0.64, 0.06, 0.13, 0.12] as const;
/** Ile trwa ruch po uderzeniu. Potem kij czeka już nad barkiem. */
export const SWING_TIME: Readonly<Record<Swing, number>> = { hit: 0.52, perfect: 0.72, weak: 0.72, tap: 0.55, miss: 0.66 };

/**
 * Uderzenie kijem. Kliknięcie to już kontakt, więc w chwili 0 kij dotyka granatu w miejscu `at`, a zebranie się pokazuje
 * `coil` od 0 do 1, póki granat leci. `long` to sekundy blokady po pudle.
 */
export function batPose(coil: number, seconds: number, swing?: { kind: Swing; since: number; at: Point; long?: number }, calm = false): Bat {
  const wind = ease(clip(coil));
  const ready = REST_BAT.map((v, i) => v + (COIL_BAT[i]! - v) * wind);
  if (!calm) {
    ready[3]! += Math.cos(seconds * 7) * 0.13;
    ready[4]! += Math.sin(seconds * 7) * 0.08;
  }
  let now = ready;
  let free: Point | null = null;
  let spin = 0;
  let roll = 0;
  if (swing && swing.since >= 0 && swing.since < (swing.kind === 'miss' ? (swing.long ?? 0.43) + 0.23 : SWING_TIME[swing.kind])) {
    const { kind, since: t, at } = swing;
    const from = kind === 'tap' ? [-0.05, 1.1, 0.74] : [0.02, 1.24, 0.64];
    const [x, y, z] = [at[0] - from[0]!, at[1] - from[1]!, at[2] - from[2]!];
    const side = Math.atan2(x, z);
    const up = Math.atan2(y, Math.sqrt(x * x + z * z));
    const over = [0.04, 1.34, 0.66, 0.1, 1.3, 0, 0, 0, 0.04, 0.08];
    if (kind === 'tap') {
      now = track(t, [[0, ...from, side, up, 0.16, 0.05, 0.05, 0.12, 0.05], [0.09, -0.1, 1.5, 0.55, -0.3, 1.05, -0.08, 0, -0.2, 0, 0.05], [0.17, -0.06, 1.72, 0.42, -0.2, 1.35, -0.2, 0, -0.42, 0, 0.05], [0.33, -0.06, 1.7, 0.42, -0.2, 1.35, -0.18, 0, -0.42, 0, 0.05], [0.55, ...ready]]);
    } else if (kind === 'weak') {
      now = track(t, [[0, ...from, side, up, 0.08, 0.15, 0, 0.07, 0.16], [0.07, 0.06, 1.22, 0.56, 0.35, 0.02, 0.14, 0.3, 0.1, 0.05, 0.14], [0.5, 0, 1.15, 0.58, 0.1, 0.1, 0.08, 0.1, 0.16, 0.03, 0.1], [0.72, ...ready]]);
      const buzz = calm ? 0 : 1 - span(t, 0.2, 0.5);
      now[3]! += Math.sin(t * 95) * 0.24 * buzz;
      now[4]! += Math.sin(t * 77) * 0.13 * buzz;
      // Lewa dłoń puszcza kij i się otrzepuje.
      if (t > 0.1 && t < 0.54) free = [0.5 + (calm ? 0 : Math.sin(t * 70) * 0.1), 1.3, 0.6];
    } else if (kind === 'miss') {
      const long = swing.long ?? 0.43;
      const turn = clip(t / (long * 0.76));
      spin = calm ? 0 : TAU * (1 - (1 - turn) * (1 - turn));
      now = track(t, [[0, ...from, side, up, 0.12, 0.2, 0, 0.1, 0.18], [0.07, 0.08, 1.24, 0.58, 0.5, 0.04, 0.16, 0.5, 0, 0.08, 0.16], [long * 0.74, 0.12, 1.2, 0.58, 0.75, -0.05, 0.05, 0.55, 0, 0.05, 0.05], [long, 0.02, 1.24, 0.7, 0.2, 0.35, 0.05, 0, 0, 0.1, 0.14], [long + 0.23, ...ready]]);
      // Łapie równowagę, przechylając się z nogi na nogę.
      const off = t - long * 0.6;
      if (!calm && off > 0) roll = Math.sin(off * 20) * 0.3 * (1 - span(t, long * 0.8, long + 0.2));
    } else {
      const best = kind === 'perfect';
      const [stop, over1, end] = best ? [0.44, 0.58, 0.72] : [0.2, 0.36, 0.52];
      const done = [0.34, 1.5, 0.34, best ? 2.75 : 2.3, best ? 0.35 : 0.55, best ? -0.1 : 0, best ? 1.3 : 0.9, 0, best ? 0.1 : 0.06, best ? 0.2 : 0.16];
      now = track(t, [[0, ...from, side, up, 0.14, 0.18, 0, 0.09, 0.2], [0.05, 0.18, 1.32, 0.56, 0.75, 0.22, 0.1, 0.62, 0, 0.09, 0.2], [0.12, ...done], [stop, ...done], [over1, ...over], [end, ...ready]]);
    }
  }
  const [hx, hy, hz, side, up, lean, twist, nod, sink, step] = now as [number, number, number, number, number, number, number, number, number, number];
  return { hand: [hx, hy, hz], way: wayOf(side, up), body: { lean, twist, nod, roll, turn: -twist * 0.75, sink }, legs: stance(sink, step, 0.25), free, spin };
}

/** Rzut od dołu zza worków. W chwili 0 granat opuszcza dłoń. Lewa ręka opiera się cały czas o worki. */
export function lobPose(since: number): { hand: Point; body: Body } {
  const [x, y, z, lean, twist] = track(since, [[0, -0.34, 1.7, 0.55, 0.05, 0.3], [0.12, -0.28, 2, 0.32, -0.08, 0.4], [0.28, -0.28, 2, 0.32, -0.08, 0.4], [0.55, -0.46, 1.16, 0.56, 0.2, 0]]) as [number, number, number, number, number];
  return { hand: [x, y, z], body: { lean, twist, turn: -twist * 0.75 } };
}

export type Stand = { hands?: Hands; body: Body; legs?: Legs };
/** Przysiad z dłońmi na czapce. `k` od 0 do 1. Na dole czubek czapki jest nieco ponad metr nad ziemią. */
export const squatPose = (k: number): Stand => ({
  hands: pair(0.3, 2.05 - 0.25 * k, 0.1, k),
  body: { sink: 0.44 * k, squash: 0.26 * k, neck: -0.25 * k, lean: 0.1 * k },
  legs: stance(0.44 * k, 0, 1.1 * k).map((leg) => ({ ...leg, wide: 0.26 * k, fore: 0.16 * k })) as unknown as Legs,
});

/**
 * Skok w miejscu: kolana pod brodę, ręce w górę. `t` i `air` w tickach od odbicia i całego lotu. Nogi są podkurczone od
 * `low` ticków po odbiciu do `low` przed lądowaniem. `pulled` od 0 do 1 to ściągnięcie na ziemię, jakby ktoś szarpnął za nogi.
 */
export function leapPose(t: number, air: number, low: number, pulled = 0, calm = false): Stand {
  const tuck = ease(clip(t / low)) * ease(clip((air - t) / low)) * (1 - pulled);
  const leg = (s: number): Limb => ({ thigh: -2 * tuck, knee: 1.9 * tuck, ankle: -0.1 * tuck + 0.5 * pulled, out: 0.35 * tuck + 0.02 * s, wide: 0.1 * tuck, fore: 0.42 * tuck });
  const up = Math.max(tuck, pulled);
  // Czapka nie nadąża za głową, gdy ta zaczyna spadać.
  const cap = calm ? 0 : 0.5 * span(t, air * 0.4, air * 0.68) * (1 - span(t, air * 0.84, air * 1.3)) + 0.22 * pulled;
  return {
    hands: pair(0.44 + 0.1 * pulled, 1.3 + 0.72 * up, 0.16, up),
    body: { lean: 0.2 * tuck, squash: 0.06 * tuck - 0.16 * pulled, cap, nod: -0.15 * tuck },
    legs: [leg(-1), leg(1)],
  };
}

/** Uniknął na styk: łapie równowagę na jednej nodze, a potem ociera czoło. */
export const WOBBLE = 0.95;
export function wobblePose(t: number, side: number, calm = false): Stand {
  const k = calm ? 0 : pulse(t, 0, 0.08, 0.5);
  const relief = pulse(t, 0.42, 0.56, WOBBLE);
  const sway = Math.sin(t * 19) * k;
  const [down, lifted] = [stance(0.03 * k, 0)[0], { thigh: -1.05 * k, knee: 1.15 * k, ankle: 0.2 * k, out: 0.5 * k }];
  const wing = (s: number): Hold => ({ x: s * 0.84, y: 1.32 - s * sway * 0.45, z: 0.14, weight: k });
  const wipe: Hold = { x: -0.12 - 0.2 * span(t, 0.58, 0.78), y: 1.84, z: 0.4, weight: relief };
  return {
    hands: [relief > 0 ? wipe : wing(-1), wing(1)],
    body: { roll: side * (0.16 * k + 0.2 * sway), lean: 0.08 * relief, neck: -0.05 * relief, sink: 0.03 * k, nod: 0.1 * relief },
    legs: side < 0 ? [down, lifted] : [lifted, down],
  };
}

/** Zgięty wpół na szlabanie, który dmuchnął go w brzuch. `k` od 0 do 1. */
export const foldPose = (k: number): Stand => ({
  hands: [{ x: -0.34, y: 1.5, z: 0.86, weight: k }, { x: 0.34, y: 1.5, z: 0.86, weight: k }],
  body: { lean: 1.25 * k, nod: 0.3 * k, cap: 0.12 * k },
  legs: [{ thigh: -0.75 * k, knee: 0.25 * k, ankle: 0, out: 0.1 }, { thigh: -0.95 * k, knee: 0.35 * k, ankle: 0, out: 0.1 }],
});

/** Korba: środek koła na wysokości `y`, rączka `z` przed generałem i promień `r`, w metrach modelu. */
export type Crank = { y: number; z: number; r: number };
/**
 * Kręci oburącz całym ciałem. Na wejściu sekundy od początku kręcenia i obroty na sekundę, na wyjściu dłonie, ciało i nogi,
 * a `angle` to obrót koła: od góry w stronę lewej ręki generała, czyli dla koła twarzą do niego `rotation.z = -angle`.
 */
export function crankPose(seconds: number, at: Crank, pace = 2): { angle: number; hands: readonly [Point, Point]; body: Body; legs: Legs } {
  const angle = TAU * pace * seconds;
  const [x, y] = [Math.sin(angle) * at.r, at.y + Math.cos(angle) * at.r];
  // Na dole obrotu przysiada, na górze się prostuje.
  const low = (1 - Math.cos(angle)) / 2;
  const sink = 0.03 + 0.2 * low;
  return {
    angle, hands: [[x, y, at.z + 0.06], [x, y, at.z + 0.14]],
    body: { sink, lean: 0.06 + 0.18 * low, twist: 0.24 * Math.sin(angle), roll: -0.13 * Math.sin(angle), turn: -0.18 * Math.sin(angle), nod: -0.2 * low },
    legs: stance(sink, 0.12, 0.35),
  };
}
/** Opiera się łokciem o skrzynkę korby, na wysokości `y`, i rozgląda się, kogo by tu zmieść. */
export const loungePose = (seconds: number, y: number, z: number, calm = false): Stand => ({
  hands: [{ x: -0.66, y: 0.98, z: 0.12 }, { x: 0.3, y: y + 0.1, z }],
  body: { lean: 0.2, roll: -0.14, twist: -0.16, sink: 0.03, turn: calm ? 0.1 : 0.75 * Math.sin(seconds * 0.9), tilt: 0.12 },
  legs: stance(0.03, 0.1, 0.25),
});

/** Radość wygranych, każdemu inna. `hop` i `spin` to podskok w metrach i obrót całej postaci. */
export const JOYS = 5;
export function joyPose(kind: number, seconds: number, calm = false): Stand & { hop: number; spin: number } {
  const t = calm ? 0 : seconds;
  const beat = Math.abs(Math.sin(t * 5.2));
  const jump = (high: number) => (calm ? 0 : beat * high);
  switch (kind % JOYS) {
    // Jedna pięść w górę i w dół, druga na biodrze.
    case 1: return { hands: [{ x: -0.42, y: 1.62 + 0.34 * beat, z: 0.24 }, { x: 0.64, y: 0.98, z: 0.1 }], body: { roll: 0.08 * Math.sin(t * 5.2), nod: -0.1 }, hop: jump(0.14), spin: 0 };
    // Tańczy z rękami na biodrach.
    case 2: {
      const sway = Math.sin(t * 6.4);
      const sink = 0.06 + 0.05 * Math.cos(t * 12.8);
      return { hands: [{ x: -0.64, y: 0.98, z: 0.14 }, { x: 0.64, y: 0.98, z: 0.14 }], body: { roll: 0.2 * sway, twist: 0.3 * sway, tilt: -0.2 * sway, sink: calm ? 0 : sink }, legs: stance(calm ? 0 : sink, 0.05 * sway, 0.4), hop: 0, spin: 0 };
    }
    // Macha obiema rękami nad głową z boku na bok.
    case 3: {
      const sway = Math.sin(t * 5);
      return { hands: [{ x: -0.34 + 0.24 * sway, y: 2, z: 0.16 }, { x: 0.34 + 0.24 * sway, y: 2, z: 0.16 }], body: { roll: -0.15 * sway, tilt: 0.1 * sway }, hop: jump(0.1), spin: 0 };
    }
    // Kręci się w kółko z rozłożonymi rękami.
    case 4: return { hands: pair(0.84, 1.42, 0.14), body: { nod: -0.25 }, hop: jump(0.08), spin: t * 6 };
    default: return { hands: cheer(seconds, calm), body: {}, hop: jump(0.3), spin: 0 };
  }
}

/** Rzuca się brzuchem na krawędź przed sobą: jedna noga idzie w górę. `k` od 0 do 1, a `lean` to pochylenie na końcu. */
export const lungePose = (k: number, lean = 0.95): Stand => ({
  body: { lean: lean * k, nod: -0.5 * lean * k, twist: 0.3 * k },
  legs: [{ thigh: 0.35 * k, knee: 0.1 * k, ankle: -0.4 * k, out: 0.05 }, { thigh: 1.15 * k, knee: 0.95 * k, ankle: 0.4 * k, out: 0.2 * k }],
});

/** Co robi z tym, co wyjął z paczki. Rzecz jest w prawej dłoni albo między dłońmi. */
export type Treat = 'eat' | 'drink' | 'stash' | 'hug';
/** `k` od 0 do 1, a potem dłonie wracają same. `tilt` przechyla trzymaną rzecz, a `size` ją zmniejsza. */
export function treatPose(kind: Treat, k: number): Stand & { tilt: number; size: number } {
  const up = span(k, 0, 0.3) * (1 - span(k, 0.78, 1));
  const other: Hold = { x: 0.6, y: 1, z: 0.3 };
  if (kind === 'eat') {
    // Dwa kłapnięcia.
    const bite = pulse(k, 0.28, 0.4, 0.52) + pulse(k, 0.55, 0.68, 0.82);
    return { hands: [{ x: -0.2, y: 1.15 + 0.42 * up, z: 0.62 - 0.06 * bite }, other], body: { nod: 0.22 * bite - 0.1 * up, lean: 0.14 * bite, squash: 0.05 * bite }, tilt: 0, size: 1 - 0.55 * span(k, 0.35, 0.8) };
  }
  if (kind === 'drink') return { hands: [{ x: -0.22, y: 1.15 + 0.62 * up, z: 0.56 }, other], body: { nod: -0.55 * up, lean: -0.22 * up }, tilt: 2.1 * up, size: 1 };
  const inside = span(k, 0.35, 0.8);
  const front = 0.66 - 0.2 * inside;
  return {
    hands: [{ x: -0.26 + 0.16 * inside, y: 1.15 + 0.1 * up, z: front }, { x: 0.3 - 0.1 * inside, y: 1.12 + 0.1 * up, z: front + 0.02 }],
    // Gotówkę chowa za pazuchę i rozgląda się, a słoik przytula.
    body: kind === 'stash' ? { nod: 0.2, lean: 0.14 * up, turn: 0.7 * Math.sin(k * TAU), neck: -0.08 * up } : { roll: 0.14 * Math.sin(k * TAU), tilt: 0.24 * up },
    tilt: 0, size: kind === 'stash' ? 1 - 0.9 * inside : 1,
  };
}

/** Czyta rachunek: papier rozwija się w dół (`long` od 0 do 1), a ramiona opadają. `k` od 0 do 1. */
export const billPose = (k: number): Stand & { long: number } => ({
  hands: pair(0.3, 1.46 - 0.26 * span(k, 0.4, 0.95), 0.64),
  body: { nod: 0.1 + 0.3 * span(k, 0.1, 0.8), neck: -0.1 * span(k, 0.4, 0.9), lean: 0.2 * span(k, 0.45, 1), sink: 0.1 * span(k, 0.45, 1) },
  legs: stance(0.1 * span(k, 0.45, 1), 0, 0.3), long: 0.12 + 0.88 * span(k, 0.08, 0.6),
});

/** Biegnie w miejscu i macha nad głową, żeby odgonić ptaka. */
export function shooPose(seconds: number, calm = false): Stand {
  const a = calm ? 0.8 : seconds * 20;
  const leg = (s: number): Limb => { const up = calm ? 0 : Math.max(0, s * Math.sin(a * 0.9)); return { thigh: -1.15 * up, knee: 1.3 * up, ankle: 0.1 * up, out: 0.25, fore: 0.2 * up }; };
  return {
    hands: [{ x: -0.5 + 0.16 * Math.sin(a), y: 1.98 + 0.14 * Math.cos(a), z: 0.22 }, { x: 0.5 + 0.16 * Math.sin(a + 1.4), y: 1.98 + 0.14 * Math.cos(a + 1.4), z: 0.22 }],
    body: { nod: 0.3, neck: -0.08, roll: calm ? 0 : 0.1 * Math.sin(a * 0.9) }, legs: [leg(-1), leg(1)],
  };
}

/** Dmucha na przytrzaśniętą dłoń. `puff` to siła dmuchnięcia od 0 do 1. */
export function blowPose(seconds: number, calm = false): Stand & { puff: number } {
  const puff = Math.max(0, Math.sin(seconds * 13));
  return { hands: [{ x: -0.2 + (calm ? 0 : 0.03 * Math.sin(seconds * 47)), y: 1.5, z: 0.72 }, { x: 0.12, y: 1.24, z: 0.64 }], body: { nod: 0.16 + 0.12 * puff, lean: 0.06 + 0.07 * puff }, puff };
}

/** Liże naklejkę, zanim ją przyklepie. */
export const lickPose = (): Stand => ({ hands: [{ x: -0.1, y: 1.6, z: 0.56 }, null], body: { nod: -0.2, lean: -0.08 } });
/** „To nie ja”: ręce za plecami, kołysze się na piętach i patrzy w bok. `k` od 0 do 1. */
export function innocentPose(k: number, calm = false): Stand {
  const on = span(k, 0, 0.15) * (1 - span(k, 0.85, 1));
  const sway = calm ? 0 : Math.sin(k * 14);
  return { hands: pair(0.52, 0.98, -0.34, on), body: { turn: 1.05 * on, nod: -0.3 * on, lean: on * (-0.06 + 0.05 * sway), neck: 0.04 * on } };
}
/** Osmalony po wybuchu: ręce sztywno w bok, lekko się chwieje. */
export function singedPose(seconds: number, calm = false): Stand {
  const sway = calm ? 0 : Math.sin(seconds * 7) * 0.07;
  return { hands: pair(0.84, 1.12, 0.2), body: { roll: sway, tilt: -sway, askew: 0.42, cap: 0.03 }, legs: stance(0.02, 0, 0.4) };
}

/** Rozpacz po fatalnym zakupie: łapie się za czapkę, kolana miękną, siada na ziemi i kręci głową. Sekundy od chwili, gdy zobaczył, co kupił. */
export const DESPAIR = 1.7;
export function despairPose(t: number, calm = false): Stand {
  const grab = span(t, 0, 0.28);
  const melt = span(t, 0.35, 0.95);
  const sit = span(t, 0.95, 1.3);
  const after = calm ? 0 : span(t, 1.3, DESPAIR);
  const sink = 0.2 * melt + 0.16 * sit;
  const [a, b] = stance(sink * (1 - sit) + 0.001, 0, 0.5 * melt);
  const seat = (leg: Limb): Limb => ({ thigh: leg.thigh * (1 - sit) - 1.5 * sit, knee: leg.knee * (1 - sit) + 0.08 * sit, ankle: leg.ankle * (1 - sit) - 0.1 * sit, out: 0.5 * melt - 0.15 * sit, wide: 0.06 * sit, fore: 0.42 * sit });
  return {
    hands: pair(0.3, 1.98, 0.16, grab),
    body: {
      sink, squash: 0.05 * melt + 0.1 * pulse(t, 1.15, 1.32, 1.6), lean: -0.12 * pulse(t, 0, 0.2, 0.6) + 0.14 * sit, nod: -0.35 * pulse(t, 0, 0.25, 0.8) + 0.25 * sit,
      turn: 0.45 * after * Math.sin((t - 1.3) * 5.5), neck: -0.08 * melt, roll: calm ? 0 : 0.05 * melt * (1 - sit) * Math.sin(t * 24),
    },
    legs: [seat(a), seat(b)],
  };
}

/**
 * Zatyka uszy i kuli się przy wystrzale działa. `k` od 0 do 1 to skulenie, zwykle rosnące tuż przed strzałem, a `since` to
 * sekundy od huku. Huk wciska go jeszcze niżej, a czapka podskakuje.
 */
export function plugPose(k: number, since = -1, calm = false): Stand {
  const jolt = since < 0 ? 0 : pulse(since, -0.01, 0.05, 0.45);
  const sink = 0.13 * k + 0.08 * jolt;
  return {
    hands: pair(0.37, 1.7 - 0.06 * k, 0.06, clip(k * 2)),
    body: { sink, squash: 0.08 * k + 0.12 * jolt, neck: -0.16 * k - 0.05 * jolt, lean: 0.24 * k, nod: 0.16 * k, cap: calm || since < 0 ? 0 : 0.3 * pulse(since, 0, 0.13, 0.42), roll: calm || since < 0 ? 0 : 0.05 * Math.sin(since * 60) * jolt },
    legs: stance(sink, 0, -0.3 * k),
  };
}
