import * as T from 'three';
import { ball, group, path, put } from './kit.ts';

// Jedna twarz dla gestów z poczekalni i dla zwykłej figurki. Gesty mają osobne bryły, a figurka stawy w tym samym szkielecie,
// więc obie tylko przesuwają, obracają i skalują te same części.

/** Środek głowy w układzie modelu. */
export const FACE = { y: 1.71, z: 0.02 } as const;

/** Wszystko od 0 do 1, chyba że napisano inaczej. Zera to zwykła twarz generała, czyli niewyspana. */
export type Expression = {
  /** Oczy zamknięte ze śmiechu albo bólu i samo mrugnięcie. */
  shut: number;
  blink: number;
  /** Jedno oko przymknięte mocniej, prawe generała. */
  wink: number;
  /** Brwi w górę, ujemne w dół. */
  brow: number;
  /** Dodatni przechył brwi to złość, ujemny to strach. */
  slant: number;
  open: number;
  /** Wyszczerzone zęby. */
  grin: number;
  up: number;
  flutter: number;
  wide: number;
  /** Dokąd patrzą oczy, od -1 do 1: w stronę +X i w górę. */
  lookX: number;
  lookY: number;
  /** Zez: obie źrenice do nosa. */
  cross: number;
};
export const PLAIN: Expression = { shut: 0, blink: 0, wink: 0, brow: 0, slant: 0, open: 0, grin: 0, up: 0, flutter: 0, wide: 0, lookX: 0, lookY: 0, cross: 0 };

export type EyeParts = { s: number; white: T.Object3D; pupil: T.Object3D; lid: T.Object3D; brow: T.Object3D; stache?: T.Object3D; arc: T.Object3D };
export type FaceParts = { eyes: readonly EyeParts[]; lips: T.Object3D; teeth: T.Object3D; /** Zwykłe, zamknięte usta figurki. Gesty ich nie mają. */ mouth?: T.Object3D };

/** Zamknięte oko. Środek w zerze. */
export const arcPart = (): T.Mesh => path([[-0.074, -0.012, 0], [0, 0.025, 0.013], [0.073, -0.012, 0]], 0.016, '#382223', 'matte', 10);
/** Otwarte usta z językiem i górne zęby. Środek w zerze. */
export const lipsPart = (): T.Group => group(ball(0.1, '#481c24', 'matte', [1, 1, 0.32]), put(ball(0.065, '#ee6d69', 'matte', [1, 0.47, 0.23]), 0, -0.052, 0.021));
export const teethPart = (): T.Mesh => put(ball(0.08, '#fff8e9', 'matte', [1, 0.27, 0.15]), 0, 0.061, 0.024);

const show = (part: T.Object3D, on: boolean) => {
  part.visible = on;
  // Staw szkieletu nie umie zniknąć, więc ściska swoją część do punktu.
  if (on) part.scale.setScalar(1);
  else part.scale.setScalar(0);
};
/** O ile źrenica cofa się razem z krzywizną białka. */
const bulge = (x: number, y: number) => 0.064 * Math.sqrt(Math.max(0, 1 - (x / 0.08) ** 2 - (y / 0.084) ** 2));

/** `tilt` to przechył brwi w spoczynku. W stawach siedzi już w bryle. */
export function applyFace({ eyes, lips, teeth, mouth }: FaceParts, e: Expression, tilt = 0): void {
  for (const { s, white, pupil, lid, brow, stache, arc } of eyes) {
    const closed = Math.min(1, Math.max(e.blink, e.shut, s < 0 ? e.wink : 0));
    const open = closed < 0.81;
    for (const part of [white, pupil, lid]) show(part, open);
    show(arc, !open);
    arc.position.set(s * 0.125, 0.058, 0.297);
    arc.rotation.set(0, s * 0.25, 0);
    if (open) {
      white.scale.set(1 + 0.1 * e.wide, (1 - closed * 0.86) * (1 + 0.24 * e.wide), 1);
      pupil.scale.set(1 - 0.22 * e.wide, (1 - closed * 0.86) * (1 - 0.22 * e.wide), 1);
      const rest = -s * 0.018;
      // Przy nosie miejsca jest mniej, więc oko po tej stronie dochodzi do tego samego brzegu białka.
      const x = Math.max(-0.05, Math.min(0.05, rest + 0.044 * e.lookX * (1 - e.cross) - s * 0.05 * e.cross)) - rest;
      const y = 0.033 * e.up + 0.03 * e.lookY;
      pupil.position.set(s * 0.1 + x, 0.062 + y, 0.302 + (x || e.lookY ? bulge(rest + x, y - 0.008) - bulge(rest, -0.008) : 0));
    }
    brow.position.y = 0.168 + 0.033 * e.brow - 0.033 * e.shut + 0.006 * e.wide;
    brow.rotation.z = s * (tilt - 0.55 * e.grin - 0.5 * e.shut + 0.34 * e.slant);
    lid.position.y = 0.128 + 0.026 * e.brow - 0.055 * closed + 0.03 * e.wide;
    if (stache) {
      stache.position.y = -0.135 + 0.035 * e.open + 0.012 * e.flutter;
      stache.rotation.z = s * (0.125 * e.grin + 0.11 * e.flutter);
    }
  }
  const talking = !mouth || e.open + e.grin > 0.03;
  if (mouth) show(mouth, !talking);
  show(lips, talking);
  lips.position.set(0, -0.225, 0.275 + 0.022 * e.open);
  if (talking) lips.scale.set(0.65 + 0.38 * e.open + 0.38 * e.grin, 0.27 + 0.72 * e.open, 0.89);
  show(teeth, e.grin > 0.28);
}

/** Miny, które podają minigry i sama figurka. */
export type Mood = 'hurt' | 'fear' | 'joy' | 'anger' | 'tired';
export const MOODS: Readonly<Record<Mood, Partial<Expression>>> = {
  hurt: { wink: 1, shut: 0.34, brow: -0.5, slant: 1.1, open: 0.34, grin: 0.8 },
  fear: { wide: 1, brow: 0.15, slant: -2.1, open: 0.6 },
  joy: { grin: 1, open: 0.6, brow: 0.35, flutter: 1 },
  anger: { brow: -0.9, slant: 1.9, shut: 0.16, grin: 0.5, open: 0.12 },
  tired: { shut: 0.5, slant: -1.5, open: 0.5, brow: 0.1 },
};
export type Moods = Record<Mood, number>;
export const calmFace = (): Moods => ({ hurt: 0, fear: 0, joy: 0, anger: 0, tired: 0 });

/** Miny zachodzą na siebie przy zmianie, ale razem nigdy nie są mocniejsze niż jedna pełna. */
export function mixMoods(moods: Moods): Expression {
  const e = { ...PLAIN };
  const sum = Math.max(1, moods.hurt + moods.fear + moods.joy + moods.anger + moods.tired);
  for (const mood of Object.keys(MOODS) as Mood[]) {
    const power = moods[mood] / sum;
    if (power > 0.001) for (const [key, value] of Object.entries(MOODS[mood]) as [keyof Expression, number][]) e[key] += value * power;
  }
  return e;
}
