import * as THREE from 'three';
import { PLACES, type Place } from '../data/look.ts';
import type { PartKey } from '../data/track.ts';
import type { Track } from '../sim/track.ts';

/** Ile metrów od krawędzi drogi stoją punkty przekroju zbocza. */
export const OUT = [0, 0.9, 2.4, 4.6, 8.5, 15, 26, 42, 66] as const;
type Slope = 'up' | 'down' | 'cliff' | 'flat' | 'cut';
const SLOPES: Record<Slope, readonly number[]> = {
  up: [0, 0.15, 0.9, 2.3, 4.6, 8, 13, 19, 27],
  down: [0, -0.1, -0.6, -1.5, -2.9, -4.8, -7.5, -10, -12],
  cliff: [0, -0.7, -7, -17, -25, -28, -30, -30, -29],
  flat: [0, 0, 0.02, 0.05, 0.1, 0.3, 1, 3, 7],
  cut: [0, 0.3, 5.5, 9.5, 12, 14, 16, 18, 22],
};
/** Jak wygląda zbocze po lewej i po prawej, zanim odcinek się odwróci. */
const SIDES: Record<PartKey, readonly [Slope, Slope]> = {
  start: ['up', 'down'], meadow: ['flat', 'down'], gates: ['up', 'down'], bends: ['up', 'cliff'], fork: ['down', 'up'], column: ['flat', 'up'], bridge: ['down', 'down'],
  cows: ['up', 'flat'], train: ['up', 'down'], market: ['flat', 'flat'], tunnel: ['cut', 'cut'], quarry: ['cliff', 'up'], goal: ['flat', 'up'],
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Liczba od 0 do 1 z numeru, zawsze ta sama. */
export const hash = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Trasa rozłożona w przestrzeni. Zasady liczą metry wzdłuż i w poprzek, a tu z tego wychodzi miejsce na górze. */
export class Road {
  readonly track: Track;
  readonly places: readonly Place[];
  private readonly x: number[] = [];
  private readonly z: number[] = [];
  private readonly up: number[] = [];
  private readonly turn: number[] = [];
  /** Wysokość zbocza nad drogą: metr, strona (0 lewa) i punkt przekroju. */
  private readonly sides: number[][][];
  /** Ile razy węższe jest zbocze po wewnętrznej ostrego zakrętu, żeby się nie złożyło. */
  private readonly squeeze: number[][];

  constructor(track: Track) {
    this.track = track;
    const n = track.bend.length;
    let [x, z, up, turn] = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      this.x.push(x);
      this.z.push(z);
      this.up.push(up);
      this.turn.push(turn);
      turn += track.bend[i]!;
      x += Math.sin(turn);
      z -= Math.cos(turn);
      up -= track.drop[i]!;
    }
    const partAt = (i: number) => track.parts.find((p) => i < p.to) ?? track.parts.at(-1)!;
    this.places = Array.from({ length: n }, (_, i) => PLACES[partAt(i).key]);
    const raw = Array.from({ length: n }, (_, i) => {
      const part = partAt(i);
      const [left, right] = SIDES[part.key];
      return (part.flip > 0 ? [left, right] : [right, left]).map((slope) => SLOPES[slope]);
    });
    const flats = track.things.filter((it) => it.kind === 'train');
    const gaps = track.things.filter((it) => it.kind === 'gap' && it.w > 4);
    this.sides = raw.map((_, i) => [0, 1].map((side) => OUT.map((_, k) => {
      let [sum, count] = [0, 0];
      // Im dalej od drogi, tym łagodniej jedno zbocze przechodzi w drugie.
      const wide = 7 + k * 5;
      for (let j = Math.max(0, i - wide); j <= Math.min(n - 1, i + wide); j++) [sum, count] = [sum + raw[j]![side]![k]!, count + 1];
      let high = sum / count + (k > 2 ? (hash(i * 0.11 + k * 7 + side * 31) * 0.3 + hash(Math.floor(i / 7) + k * 3 + side * 17) - 0.65) * k * 0.28 : 0);
      for (const it of flats) high *= 1 - Math.max(0, Math.min(1, (15 + k * 2 - Math.abs(i - it.y)) / (8 + k * 3)));
      // Przez zerwany most widać dolinę w poprzek drogi.
      for (const it of gaps) if (i >= it.y && i <= it.y + it.long) high = -24;
      return high;
    })));
    this.squeeze = raw.map((_, i) => [-1, 1].map((side) => {
      let sharp = 1e-4;
      for (let j = Math.max(0, i - 24); j <= Math.min(n - 1, i + 24); j++) sharp = Math.max(sharp, track.bend[j]! * side);
      return Math.min(1, Math.max(4, 0.72 / sharp - track.half[i]!) / OUT.at(-1)!);
    }));
  }

  private mix(list: readonly number[], y: number): number {
    const at = Math.max(0, Math.min(list.length - 1.001, y));
    const i = Math.floor(at);
    return lerp(list[i]!, list[i + 1]!, at - i);
  }
  half(y: number): number {
    return this.mix(this.track.half, y);
  }
  /** Kierunek jazdy jako obrót modelu, który patrzy w stronę +Z. */
  yaw(y: number): number {
    return Math.PI - this.mix(this.turn, y);
  }
  pitch(y: number): number {
    return Math.atan(this.mix(this.track.drop, y));
  }
  at(y: number, x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
    const turn = this.mix(this.turn, y);
    // Przed startem i za końcem droga idzie dalej prosto.
    const past = Math.min(0, y) + Math.max(0, y - this.x.length + 1.001);
    return out.set(this.mix(this.x, y) + Math.cos(turn) * x + Math.sin(turn) * past, this.mix(this.up, y) + z - past * 0.05, this.mix(this.z, y) + Math.sin(turn) * x - Math.cos(turn) * past);
  }
  /** Punkt na zboczu: metr trasy, strona i numer punktu przekroju. */
  slope(y: number, side: -1 | 1, k: number, out = new THREE.Vector3()): THREE.Vector3 {
    const i = Math.max(0, Math.min(this.sides.length - 1, Math.round(y)));
    const s = side < 0 ? 0 : 1;
    return this.at(y, side * (this.half(y) + OUT[k]! * this.squeeze[i]![s]!), this.sides[i]![s]![k]!, out);
  }
  /** Miejsce na zboczu w dowolnej odległości od drogi i to, jak stromo tam jest. */
  beside(y: number, side: -1 | 1, far: number): { at: THREE.Vector3; steep: number } {
    const k = Math.max(0, OUT.findIndex((d) => d > far) - 1);
    const t = (far - OUT[k]!) / (OUT[k + 1]! - OUT[k]!);
    const [a, b] = [this.slope(y, side, k), this.slope(y, side, k + 1)];
    return { at: a.clone().lerp(b, t), steep: Math.abs(b.y - a.y) / (OUT[k + 1]! - OUT[k]!) };
  }
  /** Przesuwa i obraca rzecz tak, żeby stała na drodze. */
  place(object: THREE.Object3D, y: number, x: number, z: number, yaw = 0): THREE.Object3D {
    this.at(y, x, z, object.position);
    object.rotation.set(this.pitch(y) * Math.cos(yaw), this.yaw(y) + yaw, this.pitch(y) * Math.sin(yaw), 'YXZ');
    return object;
  }
}
