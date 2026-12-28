import { test } from 'node:test';
import assert from 'node:assert/strict';
import { axis, bindings, movement, names } from '../src/ui/xbox-layout.ts';
import { PADS } from '../src/ui/pads.ts';

test('Xbox: małe odchylenia gałki nie poruszają celownikiem', () => {
  for (const n of [-0.14, 0, 0.15]) assert.ok(axis(n) === 0);
  assert.equal(axis(1), 1);
  assert.equal(axis(-1), -1);
});
test('Xbox: ruch po skosie, pojedyncza postawa, bieg i dwie gąsienice', () => {
  assert.deepEqual(movement('one-bullet', 1, -1, 0, false), ['KeyD', 'KeyW']);
  assert.deepEqual(movement('parade', 0.7, -1, 0, false), ['KeyW']);
  assert.deepEqual(movement('vip', 0, 0.95, 0, false), ['KeyS', 'ShiftLeft']);
  assert.deepEqual(movement('crew', 1, -1, 1, true), ['ArrowDown', 'KeyW']);
  assert.deepEqual(movement('bomb', 1, 1, 1, false), []);
});
test('Xbox: każda gra ma sterowanie, View i Menu zostają wolne', () => {
  for (const game of Object.keys(PADS) as (keyof typeof PADS)[]) {
    const map = bindings(game);
    assert.ok(Object.keys(map).length, game);
    for (const n of Object.keys(map)) assert.ok(names[+n] && +n !== 8 && +n !== 9, game);
  }
  assert.equal(bindings('rally')[7]?.[0], 'KeyW');
  assert.equal(bindings('planes')[7]?.[0], 'left');
  assert.equal(bindings('dictation')[3]?.[0], 'type');
  assert.equal(bindings('liar')[3]?.[0], 'Space');
});
