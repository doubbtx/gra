import { pair, stance, type Legs, type Stand } from '../../ui/moves.ts';

/** Ruchy na podeście. Czyste funkcje: ticki i sekundy na wejściu, poza na wyjściu. Kliknięcie to już chwyt, więc dłoń jest u celu od razu, a reszta ciała ją dogania. */
type Spot = readonly [x: number, y: number, z: number];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const span = (v: number, a: number, b: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const at = (v: Spot) => ({ x: v[0], y: v[1], z: v[2] });

/** Tyle ticków mija od złapania granatu do wybuchu: duma, spojrzenie w dół i dopiero huk. Zasady ogłuszają od razu. */
export const FUSE = 24;
/** Ile ticków trwa chwyt, a ile żal po pudle. */
export const GRAB = 26;
export const MISS = 52;
/** Od tylu ticków po chwycie ręka niesie pałkę pod pachę, i ile tam leci. */
export const TUCK = 13;
export const TUCKED = 9;

/** Jak mocno to jest skok, a jak mocno schylenie się. `h` to wysokość rzeczy nad podestem. */
export const highOf = (h: number): number => span(h, 1.6, 2);
export const lowOf = (h: number): number => 1 - span(h, 0.95, 1.35);
/** Dłoń jest u celu w ticku chwytu, a potem puszcza. */
export const reachOf = (k: number, held: boolean): number => (k < 0 ? 0 : 1 - span(k, held ? TUCK - 4 : 10, held ? TUCK + 5 : 20));
/** O ile metrów generał jest nad podestem. Od razu prawie cały skok, bo ręka już trzyma. */
export const liftOf = (h: number, k: number): number => (k < 0 || k > 24 ? 0 : Math.max(0, h - 1.92) * (0.7 + 0.3 * span(k, 0, 3)) * (1 - span(k, 8, 22)));

/** Czeka: ugięty, rozstawione ręce, a pod jedną pachą `load` pałek. `side` to ręka, którą je trzyma: -1 prawa, 1 lewa. */
export function waitPose(load: number, side: number, seconds: number, calm = false): Stand {
  const sway = calm ? 0 : Math.sin(seconds * 3.3);
  const heavy = load / 6;
  const slip = slipOf(load, seconds, calm);
  const sink = 0.1 + 0.05 * heavy;
  const hug = (s: number): Spot => {
    const k = load ? clamp(s * side) : 0;
    return [s * mix(0.8 - 0.03 * sway, 0.4, k), mix(1.44 + 0.06 * sway * s, 0.98 - 0.1 * slip, k), mix(0.42, 0.66, k)];
  };
  // Przechyla się w stronę ciężaru, a gdy pałki się zsuwają, podbija je biodrem.
  return {
    hands: [at(hug(-1)), at(hug(1))],
    body: { sink, lean: 0.12 + 0.05 * heavy, roll: -side * (0.05 * sway * (1 - heavy) + 0.16 * heavy - 0.13 * slip), tilt: side * 0.14 * heavy, nod: -0.06 },
    legs: stance(sink, 0, 0.5),
  };
}
/** Jak bardzo pałki się właśnie zsuwają, od 0 do 1. Od trzech w górę, i im ich więcej, tym częściej. */
export function slipOf(load: number, seconds: number, calm = false): number {
  if (calm || load < 3) return 0;
  const long = 3.4 - 0.35 * load;
  const t = (seconds % long) / long;
  return span(t, 0.2, 0.72) * (1 - span(t, 0.74, 0.86)) * (load / 6);
}

/** Łapie: wysoko wyskakuje, w połowie wychyla się w bok, a nisko robi szpagat albo pada na kolana. `s` to ręka, a `split` wybiera jedno z dwóch. */
export function grabPose(h: number, k: number, s: number, split: boolean, calm = false): Stand {
  const on = (0.5 + 0.5 * span(k, 0, 3)) * (1 - span(k, 15, GRAB));
  const [high, low] = [highOf(h) * on, lowOf(h) * on];
  const mid = on - high - low;
  const air = clamp(liftOf(h, k) * 2.5);
  // Lądowanie po skoku jest ciężkie.
  const thud = highOf(h) * span(k, 18, 22) * (1 - span(k, 22, GRAB));
  const sink = mix(0.06, split ? 0.33 : 0.28, low) + 0.14 * mid + 0.16 * thud;
  const ground = stance(sink, 0.16 * mid * s, 0.35 + 0.25 * mid);
  const legs = ground.map((leg, i) => {
    const own = (i ? 1 : -1) === s;
    // W powietrzu jedno kolano idzie pod brodę, a druga noga zostaje z tyłu.
    const fly = own ? { thigh: 0.35, knee: 0.5, ankle: 0.5, out: 0.2 } : { thigh: -1.1, knee: 1.5, ankle: 0.3, out: 0.35 };
    // `out` obraca nogę wokół pionu, więc szpagat to noga uniesiona w przód i obrócona w bok.
    const down = split ? { thigh: -1.3, knee: 0.05, ankle: 0.1, out: 1.45 } : { thigh: -0.5, knee: 2.05, ankle: 1.2, out: 0.3 };
    const blend = (key: 'thigh' | 'knee' | 'ankle' | 'out') => mix(mix(leg[key], fly[key], air), down[key], low);
    return { thigh: blend('thigh'), knee: blend('knee'), ankle: blend('ankle'), out: blend('out'), wide: (split ? 0.28 : 0.16) * low, fore: (split ? 0.06 : 0.42) * low };
  }) as unknown as Legs;
  const free: Spot = [-s * mix(0.72, 0.84, high + low), 1.3 + 0.5 * low - 0.2 * high, 0.2 - 0.25 * high];
  const mine: Spot = [s * 0.7, 1.5, 0.5];
  return {
    hands: s < 0 ? [at(mine), at(free)] : [at(free), at(mine)],
    body: {
      sink, lean: 0.06 + 0.3 * low - 0.1 * high, roll: -s * (0.24 * mid + 0.16 * low + 0.1 * high), twist: s * 0.24 * mid, nod: -0.25 * high + 0.1 * low,
      tilt: calm ? 0 : -s * 0.12 * mid, neck: 0.07 * high, cap: 0.08 * air * span(k, 6, 12), squash: 0.1 * low + 0.12 * thud,
    },
    legs,
  };
}

export type Story = Stand & { /** Gdzie patrzy: na dłoń albo na podłogę. */ gaze: 'hand' | 'floor' | null; mood: 'joy' | 'fear' | 'anger' | 'tired'; fist: number };
/** Pudło. Zaciska dłoń na powietrzu, ogląda ją z bliska, a potem patrzy na podłogę. */
export function missPose(k: number, s: number): Story {
  const hold = span(k, 8, 14) * (1 - span(k, 27, 36));
  const sad = span(k, 27, 36) * (1 - span(k, MISS - 8, MISS));
  const mine: Spot = [s * mix(mix(0.8, 0.26, hold), 0.62, sad), mix(mix(1.44, 1.46, hold), 0.82, sad), mix(mix(0.42, 0.78, hold), 0.3, sad)];
  const other: Spot = [-s * mix(0.8, 0.62, sad), mix(1.44, 0.84, sad), mix(0.42, 0.26, sad)];
  const sink = 0.1 - 0.03 * sad;
  return {
    hands: s < 0 ? [at(mine), at(other)] : [at(other), at(mine)], legs: stance(sink, 0, 0.45),
    body: { sink, lean: 0.1 + 0.12 * sad, turn: 0.22 * s * hold, nod: 0.14 * hold + 0.5 * sad, tilt: -0.12 * s * hold, neck: -0.05 * sad },
    gaze: k < 8 ? null : k < 29 ? 'hand' : sad > 0.3 ? 'floor' : null, mood: k < 29 ? 'anger' : 'tired', fist: 1 - span(k, 30, 38),
  };
}

/** Granat zamiast pałki: pręży się i podnosi go nad głowę, zerka w dół, na to, co trzyma, i wtedy wybucha. */
export function bombPose(k: number, s: number, calm = false): Story {
  const proud = span(k, 1, 5) * (1 - span(k, 10, 14));
  const doubt = span(k, 10, 15);
  const shake = calm ? 0 : Math.sin(k * 2.6) * 0.03 * span(k, 15, 18);
  const mine: Spot = [s * mix(0.56, 0.3, doubt) + shake, mix(2, 1.3, doubt), mix(0.3, 0.84, doubt)];
  const hip: Spot = [-s * 0.64, 0.92, 0.18];
  const other: Spot = [mix(hip[0], -s * 0.9, doubt), mix(hip[1], 1.6, doubt), mix(hip[2], 0.1, doubt)];
  return {
    hands: s < 0 ? [at(mine), at(other)] : [at(other), at(mine)], legs: stance(0.03 + 0.07 * doubt, 0, 0.3),
    body: { sink: 0.03 + 0.07 * doubt, lean: -0.16 * proud - 0.12 * doubt, nod: -0.22 * proud + 0.34 * doubt, neck: 0.06 * proud - 0.04 * doubt, turn: 0.15 * s * doubt },
    gaze: k >= 10 ? 'hand' : null, mood: k < 13 ? 'joy' : 'fear', fist: 0.8,
  };
}

/** Koniec serii: wyrzuca wszystko spod pachy do beczki po stronie `to`. `k` od 0 do 1. */
export function dumpPose(k: number, to: number): Stand {
  const go = span(k, 0, 0.35) * (1 - span(k, 0.8, 1));
  return { hands: pair(0.5, 1.15, 0.74).map((hand) => hand && { ...hand, x: hand.x + to * 0.3 * go }) as unknown as Stand['hands'], body: { sink: 0.06, twist: to * 0.45 * go, lean: 0.24 * go, turn: to * 0.2 * go }, legs: stance(0.06, 0, 0.35) };
}

export type Tucked = { at: Spot; /** Oś pałki, długości 1. */ way: Spot };
/** Pałka numer `slot` z `load` trzymanych pod pachą, w układzie postaci. `side` od -1 do 1, w połowie drogi cały pęk leci przed brzuchem. */
export function tuckedAt(slot: number, load: number, side: number, girth: number, seconds: number, calm = false): Tucked {
  const over = 1 - side * side;
  const slip = slipOf(load, seconds, calm);
  const [col, row] = [slot % 2, Math.floor(slot / 2)];
  const loose = calm ? 0 : (load / 6) * Math.sin(seconds * 9 + slot * 2.1) * 0.05;
  // Każda następna sterczy bardziej na boki.
  const fan = (slot - (load - 1) / 2) * 0.17 + loose;
  const out = side * (0.5 * girth + 0.12 + 0.1 * col);
  const way: Spot = [side * 0.32 + fan, 0.86, 0.5];
  const long = Math.sqrt(way[0] ** 2 + way[1] ** 2 + way[2] ** 2);
  return { at: [out, 1.02 + 0.09 * row - 0.22 * slip + 0.3 * over, 0.3 + 0.08 * col + 0.06 * row + 0.5 * over], way: [way[0] / long, way[1] / long, way[2] / long] };
}

/** Palec numer `i` od 0 do 3, a ostatni to kciuk. Oddaje kąt w bok i zgięcie od 0 do 1. */
export function fingerAt(i: number, fist: number, restless: number, seconds: number): { out: number; curl: number } {
  const wave = restless * (0.3 + 0.3 * Math.sin(seconds * 11 - i * 1.1));
  return { out: i === 3 ? 1.75 : (i - 1) * 0.52, curl: Math.max(fist, wave) };
}
