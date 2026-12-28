import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apart } from '../src/ui/apart.ts';

test('podpisy nie wchodzą na siebie, a te z daleka zostają na miejscu', () => {
  const spots = [{ id: 0, x: 100, y: 200 }, { id: 1, x: 130, y: 205 }, { id: 2, x: 110, y: 190 }, { id: 3, x: 400, y: 200 }, { id: 4, x: 150, y: 170 }];
  const placed = apart(spots, 96, 27);
  assert.equal(placed.length, spots.length);
  for (const a of placed) for (const b of placed) if (a.id < b.id) assert.ok(Math.abs(a.x - b.x) >= 96 || Math.abs(a.y - b.y) >= 27, `${a.id} i ${b.id}`);
  assert.equal(placed.find((p) => p.id === 1)!.y, 205);
  assert.equal(placed.find((p) => p.id === 3)!.y, 200);
});
