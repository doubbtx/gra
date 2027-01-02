import type { Figure } from './figure.ts';

// Na kogo patrzy generał i jak skręca głowę. Liczby bez three.js, żeby dało się je sprawdzić testem.

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Najdalszy skręt szyi, w radianach: około 60 stopni w bok. Resztę robią oczy. */
export const TURN = 1.05;
const NOD = 0.5;
/** Tyle oko skręca samo, zanim dojdzie do brzegu białka. */
const EYE = 0.62;

export type Gaze = { yaw: number; pitch: number; vy: number; vp: number; eyeX: number; eyeY: number };
export const ahead = (): Gaze => ({ yaw: 0, pitch: 0, vy: 0, vp: 0, eyeX: 0, eyeY: 0 });

/** Sprężyna bez przeskakiwania przez cel. Prędkość nie skacze, więc zmiana celu w pół obrotu nie szarpie głową. */
function spring(x: number, v: number, to: number, rate: number, dt: number): [number, number] {
  const gap = x - to;
  const push = (v + gap * rate) * dt;
  const fade = Math.exp(-rate * dt);
  return [to + (gap + push) * fade, (v - push * rate) * fade];
}

/** `x`, `y` i `z` to miejsce celu względem głowy, gdy +Z jest przed generałem. Bez celu głowa wraca na wprost. */
export function follow(g: Gaze, at: { x: number; y: number; z: number } | null, dt: number): Gaze {
  if (!dt) return g;
  let [yaw, pitch] = [0, 0];
  if (at) {
    const turn = Math.atan2(at.x, at.z);
    // Kogoś dokładnie za plecami nie widać. Dzięki temu głowa nie przeskakuje z lewego ramienia na prawe.
    const seen = clamp((2.75 - Math.abs(turn)) / 0.7, 0, 1);
    yaw = turn * seen;
    pitch = Math.atan2(at.y, Math.max(0.35, Math.hypot(at.x, at.z))) * seen;
  }
  const [toYaw, toPitch] = [clamp(yaw * 0.86, -TURN, TURN), clamp(pitch * 0.8, -NOD, NOD)];
  const [nextYaw, vy] = spring(g.yaw, g.vy, toYaw, 9, dt);
  const [nextPitch, vp] = spring(g.pitch, g.vp, toPitch, 9, dt);
  // Oczy są szybsze od szyi: najpierw uciekają w bok, a potem wracają, gdy głowa dogoni.
  const quick = 1 - Math.exp(-22 * dt);
  return {
    yaw: clamp(nextYaw, -TURN, TURN), pitch: clamp(nextPitch, -NOD, NOD), vy, vp,
    eyeX: g.eyeX + (clamp((yaw - nextYaw) / EYE, -1, 1) - g.eyeX) * quick,
    eyeY: g.eyeY + (clamp((pitch - nextPitch) / EYE, -1, 1) - g.eyeY) * quick,
  };
}

const BEAT = 4.5;
const SHUT = 0.17;
/** Zamknięcie powiek o tej sekundzie. Odstęp między mrugnięciami to zawsze od 3 do 6 sekund, a `seed` przesuwa każdego o co innego. */
export function blinkAt(seconds: number, seed: number): number {
  if (seconds < 0.25) return 0;
  const t = seconds + ((seed * 0.618034) % 1) * BEAT;
  const beat = Math.floor(t / BEAT);
  const late = Math.abs(Math.sin((beat + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1;
  const at = (t - beat * BEAT - late * (BEAT / 3 - SHUT / 3)) / SHUT;
  return at <= 0 || at >= 1 ? 0 : Math.min(1, 1.7 * Math.sin(Math.PI * at));
}

type Spot = { x: number; y: number; z: number };
export type Watch = { at: number; since: number };
/** Poniżej tylu sekund nikt nie zmienia celu, chyba że stanie się coś ważnego. */
const HOLD = 1.1;

/**
 * Na kogo patrzeć. `cost` to odległość, a Infinity znaczy, że tego kogoś nie ma albo nie widać.
 * `must` to ktoś ważniejszy od najbliższego: cel, prowadzący albo ten, kto właśnie oberwał.
 */
export function choose(now: Watch, costs: readonly number[], must: number, dt: number): Watch {
  if (must >= 0 && costs[must]! < Infinity) return must === now.at ? { at: must, since: now.since + dt } : { at: must, since: 0 };
  let best = -1;
  costs.forEach((cost, i) => cost < Infinity && (best < 0 || cost < costs[best]!) && (best = i));
  const kept = now.at >= 0 && costs[now.at]! < Infinity;
  // Nowy musi być wyraźnie bliżej, inaczej dwóch rywali w tej samej odległości kręciłoby głową w kółko.
  if (kept && (now.since < HOLD || costs[best]! > costs[now.at]! * 0.75)) return { at: now.at, since: now.since + dt };
  return { at: best, since: 0 };
}

type Attention = {
  focus?: number | ((id: number) => number);
  range?: number;
  eye?: (Spot & { id: number }) | undefined;
  also?: readonly Spot[];
  clear?: (from: Spot, to: Spot) => boolean;
};
const STARE = 1.3;

/** Pilnuje spojrzeń wszystkich generałów w jednym widoku. Miejsca głów bierze z tego, co było narysowane klatkę wcześniej. */
export class Glances {
  private readonly watch: Watch[] = [];
  private struck = -1;
  private left = 0;
  private readonly hits: (object | undefined)[] = [];

  /** Ten sam obiekt służy kolejnym partiom. */
  reset(): void {
    this.watch.length = this.hits.length = 0;
    this.struck = -1;
    this.left = 0;
  }

  /** Wszyscy w pobliżu spojrzą na tę osobę. Kto oberwał, tego `update` zauważa sam. */
  notice(id: number, seconds = STARE): void {
    this.struck = id;
    this.left = seconds;
  }

  /**
   * Wołać przed `pose`. `focus` podaje, kto jest ważny dla danej osoby, albo -1. `range` jest w metrach sceny.
   * `eye` to gracz widziany z własnych oczu: nie ma go na obrazku, ale inni mają patrzeć w kamerę. `also` to miejsca,
   * które nie są generałami, na przykład kapral albo skrzynia: w `focus` mają numery po ostatnim graczu i nikt nie patrzy na nie sam z siebie.
   * `clear` mówi, czy z miejsca na miejsce coś widać.
   */
  update(figures: readonly (Figure | null | undefined)[], dt: number, { focus, range = 9, eye, also = [], clear }: Attention = {}): void {
    this.left = Math.max(0, this.left - dt);
    const spots = figures.map((figure, id): Spot | null => {
      if (figure?.struck !== this.hits[id]) {
        this.hits[id] = figure?.struck;
        if (figure?.struck) this.notice(id);
      }
      return eye?.id === id ? eye : figure?.shown ? figure.headAt() : null;
    });
    const people = spots.length;
    spots.push(...also);
    figures.forEach((figure, id) => {
      const me = spots[id];
      if (!figure?.shown || !me) return;
      const costs = spots.map((spot, other) => {
        if (!spot || other === id || other >= people) return Infinity;
        const far = Math.hypot(spot.x - me.x, spot.z - me.z);
        // Kto stoi przed generałem, jest ważniejszy od kogoś za plecami.
        return far > range || (clear && !clear(me, spot)) ? Infinity : far * (1.5 - 0.5 * figure.facing(spot));
      });
      const own = typeof focus === 'function' ? focus(id) : focus ?? -1;
      const must = this.left > 0 && this.struck !== id && costs[this.struck]! < Infinity ? this.struck : own === id ? -1 : own;
      // Ważna osoba przyciąga wzrok także z daleka.
      if (must >= 0 && spots[must] && costs[must] === Infinity) costs[must] = 99;
      const watch = (this.watch[id] = choose(this.watch[id] ?? { at: -1, since: 0 }, costs, must, dt));
      figure.look = watch.at < 0 ? null : spots[watch.at]!;
    });
  }
}
