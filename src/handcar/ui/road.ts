import * as THREE from 'three';
import { RULES } from '../data/rules.ts';
import { slopeAt } from '../sim/track.ts';
import type { Track } from '../sim/types.ts';

/** Odstęp między torami i to, o ile w prawo odchodzi bocznica. */
export const LANE = 3.6;
export const SIDE = 1.75;
/** Ile metrów toru jest za startem i za końcem trasy. */
export const BACK = 110;
const SPARE = 160;
/** Ile metrów od krawędzi nasypu stoją punkty przekroju zbocza i jak wysoko są przy zwykłych pagórkach. */
export const OUT = [0, 1.3, 3.2, 7, 14, 26, 42, 66] as const;
const RISE = [-0.05, -0.3, -0.15, 0.5, 1.9, 4.4, 8.5, 14] as const;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Liczba od 0 do 1 z numeru, zawsze ta sama. */
export const hash = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
/** O ile w bok odsunięta jest drezyna na bocznicy: `y` z zasad, od 0 do 1. */
export const aside = (y: number): number => y * y * (3 - 2 * y) * SIDE;

/** Trasa rozłożona w przestrzeni. Zasady liczą metry wzdłuż toru, a tu z tego wychodzi miejsce w okolicy. */
export class Road {
  readonly track: Track;
  /** Pół szerokości nasypu, na którym leżą wszystkie tory. */
  readonly half: number;
  readonly length: number;
  private readonly x: number[] = [];
  private readonly z: number[] = [];
  private readonly up: number[] = [];
  private readonly turn: number[] = [];
  private readonly squeeze: number[][];

  constructor(track: Track, lanes: number) {
    this.track = track;
    this.half = (lanes * LANE) / 2 + 1.6;
    this.length = RULES.layout.whole + SPARE;
    const n = BACK + this.length;
    const curve = Array.from({ length: n }, (_, i) => {
      const s = i - BACK + 0.5;
      const bend = track.bends.find((b) => s >= b.x && s < b.x + RULES.bend.long);
      if (!bend) return 0;
      // Łuk wchodzi i schodzi łagodnie, a w środku jest równy.
      const t = (s - bend.x) / RULES.bend.long;
      return (bend.turn / RULES.bend.long) * 1.25 * Math.min(1, t / 0.2, (1 - t) / 0.2);
    });
    let [x, z, up, turn] = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      this.x.push(x);
      this.z.push(z);
      this.up.push(up);
      this.turn.push(turn);
      turn += curve[i]!;
      x += Math.sin(turn);
      z -= Math.cos(turn);
      up += slopeAt(track, i - BACK);
    }
    // Po wewnętrznej łuku zbocze jest węższe, żeby się nie złożyło.
    this.squeeze = curve.map((_, i) => [-1, 1].map((side) => {
      let sharp = 1e-4;
      for (let j = Math.max(0, i - 26); j <= Math.min(n - 1, i + 26); j += 2) sharp = Math.max(sharp, curve[j]! * side);
      return Math.min(1, Math.max(5, 0.82 / sharp - this.half) / OUT.at(-1)!);
    }));
  }

  private mix(list: readonly number[], s: number): number {
    const at = Math.max(0, Math.min(list.length - 1.001, s + BACK));
    const i = Math.floor(at);
    return lerp(list[i]!, list[i + 1]!, at - i);
  }
  /** Kierunek jazdy jako obrót modelu, który patrzy w stronę +Z. */
  yaw(s: number): number {
    return Math.PI - this.mix(this.turn, s);
  }
  pitch(s: number): number {
    return -Math.atan(slopeAt(this.track, s));
  }
  at(s: number, side: number, high: number, out = new THREE.Vector3()): THREE.Vector3 {
    const turn = this.mix(this.turn, s);
    return out.set(this.mix(this.x, s) + Math.cos(turn) * side, this.mix(this.up, s) + high, this.mix(this.z, s) + Math.sin(turn) * side);
  }
  /** Punkt na zboczu: metr trasy, strona i numer punktu przekroju. */
  slope(s: number, side: -1 | 1, k: number, out = new THREE.Vector3()): THREE.Vector3 {
    const i = Math.max(0, Math.min(this.squeeze.length - 1, Math.round(s) + BACK));
    const wave = 0.55 + 0.5 * Math.sin(s / 41 + side * 2.3) + 0.35 * Math.sin(s / 17 + side * 5 + k * 0.4);
    const high = RISE[k]! * (k < 2 ? 1 : wave) + (k > 2 ? (hash(Math.floor(s / 3) * 3.7 + k * 7 + side * 31) - 0.5) * k * 0.14 : 0);
    return this.at(s, side * (this.half + OUT[k]! * this.squeeze[i]![side < 0 ? 0 : 1]!), high, out);
  }
  /** Miejsce na zboczu w dowolnej odległości od nasypu. */
  beside(s: number, side: -1 | 1, far: number): THREE.Vector3 {
    const k = Math.max(0, OUT.findIndex((d) => d > far) - 1);
    return this.slope(s, side, k).lerp(this.slope(s, side, k + 1), (far - OUT[k]!) / (OUT[k + 1]! - OUT[k]!));
  }
  /** Przesuwa i obraca rzecz tak, żeby stała na torze. */
  place(object: THREE.Object3D, s: number, side: number, high: number, yaw = 0): THREE.Object3D {
    this.at(s, side, high, object.position);
    object.rotation.set(this.pitch(s) * Math.cos(yaw), this.yaw(s) + yaw, this.pitch(s) * Math.sin(yaw), 'YXZ');
    return object;
  }
}
