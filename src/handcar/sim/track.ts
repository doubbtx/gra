import { nextRandom } from '../../sim/rng.ts';
import { RULES, SIDINGS } from '../data/rules.ts';
import type { Bend, Hill, Track } from './types.ts';

/** Losuje trasę: rozjazd, zakręt i tak w kółko, a co jakiś czas dwa zakręty pod rząd albo górka. Im dalej, tym więcej ostrych. */
export function createTrack(dice: { rng: number }): Track {
  const track: Track = { bends: [], forks: [], hills: [] };
  const { layout, bend, fork } = RULES;
  const gap = () => layout.gap[0] + nextRandom(dice) * (layout.gap[1] - layout.gap[0]);
  let at: number = layout.first;
  let way = nextRandom(dice) < 0.5 ? 1 : -1;
  let kind = Math.floor(nextRandom(dice) * 3);
  for (let n = 0; at < layout.whole; n++) {
    const twin = n % 2 === 1 && nextRandom(dice) < 0.3;
    if (n % 2) {
      for (let i = 0; i < (twin ? 2 : 1); i++) {
        const sharp = nextRandom(dice) < (n < 3 ? 0 : 0.35 + at / 3000);
        track.bends.push({ x: at, limit: sharp ? bend.sharp : bend.mild, sharp, turn: way * (sharp ? 0.52 : 0.3) });
        way = -way;
        at += bend.long + (i || !twin ? 0 : 8);
      }
      if (nextRandom(dice) < 0.3) way = -way;
    } else {
      // Pierwszy rozjazd jest zwykły, a potem co któryś stoi przestawiony u wszystkich.
      track.forks.push({ x: at, kind: SIDINGS[kind]!, bad: n > 0 && nextRandom(dice) < 0.28 });
      kind = (kind + 1 + Math.floor(nextRandom(dice) * 2)) % 3;
      at += fork.long;
    }
    at += gap();
  }
  for (let x = 130 + nextRandom(dice) * 60; x < layout.whole; ) {
    const long = 70 + nextRandom(dice) * 50;
    track.hills.push({ x, long, slope: (nextRandom(dice) < 0.5 ? 1 : -1) * RULES.hill.most * (0.6 + nextRandom(dice) * 0.4) });
    x += long + 40 + nextRandom(dice) * 110;
  }
  return track;
}

export const bendAt = (track: Track, x: number): Bend | undefined => track.bends.find((b) => x >= b.x && x < b.x + RULES.bend.long);
/** Ten zakręt, na którym się jest, albo następny. */
export const bendAhead = (track: Track, x: number): Bend | undefined => track.bends.find((b) => x < b.x + RULES.bend.long);
const rise = (h: Hill, x: number): number => {
  const t = (x - h.x) / h.long;
  return t <= 0 || t >= 1 ? 0 : h.slope * 4 * t * (1 - t);
};
/** Jak stromo jest pod górę. */
export const slopeAt = (track: Track, x: number): number => track.hills.reduce((sum, h) => sum + rise(h, x), 0);
