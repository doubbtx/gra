import { nextRandom } from '../../sim/rng.ts';
import type { BlockKind } from '../data/rules.ts';
import { RULES } from '../data/rules.ts';
import type { Block } from './types.ts';

const SIZE: Record<BlockKind, number> = { trees: 2.1, house: 2.4, pond: 2.3, hay: 1.3, church: 2.6 };
const ORDER: BlockKind[] = ['church', 'trees', 'house', 'pond', 'trees', 'hay', 'trees', 'house', 'hay', 'pond', 'trees', 'hay', 'trees', 'house', 'trees', 'hay'];

type Spot = { x: number; y: number };
const far = (a: Spot, b: Spot) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

/** Co stoi na polu: między wszystkim zmieści się działo, a przy brzegu jest pusto. */
export function createField(dice: { rng: number }, w: number, h: number): Block[] {
  const blocks: Block[] = [];
  const many = Math.round((w * h) / 120);
  for (let i = 0; i < many; i++) {
    const kind = ORDER[i % ORDER.length]!;
    const r = SIZE[kind];
    for (let n = 0; n < 40; n++) {
      const spot = { x: 3 + r + nextRandom(dice) * (w - 6 - 2 * r), y: 3 + r + nextRandom(dice) * (h - 6 - 2 * r) };
      if (blocks.some((b) => far(b, spot) < b.r + r + RULES.gun.r * 2 + 1)) continue;
      blocks.push({ ...spot, r, kind });
      break;
    }
  }
  return blocks;
}

/** Losowe wolne miejsce, jak najdalej od `others`. */
export function freeSpot(dice: { rng: number }, w: number, h: number, blocks: readonly Block[], others: readonly Spot[], tries = 30, edge = 2): Spot {
  let best: Spot = { x: w / 2, y: h / 2 };
  let most = -1;
  for (let n = 0; n < tries; n++) {
    const spot = { x: edge + nextRandom(dice) * (w - edge * 2), y: edge + nextRandom(dice) * (h - edge * 2) };
    if (blocks.some((b) => far(b, spot) < b.r + 1.5)) continue;
    const gap = others.reduce((least, o) => Math.min(least, far(o, spot)), 999);
    if (gap > most) [best, most] = [spot, gap];
  }
  return best;
}
