import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RULES } from '../src/palki/data/rules.ts';
import { bombPose, dumpPose, FUSE, GRAB, grabPose, highOf, liftOf, lowOf, MISS, missPose, reachOf, slipOf, tuckedAt, waitPose } from '../src/palki/ui/poses.ts';

const numbers = (it: unknown): number[] => (typeof it === 'number' ? [it] : it && typeof it === 'object' ? Object.values(it).flatMap(numbers) : []);

test('Łap pałki: dłoń jest u celu w ticku chwytu, a skok już trwa', () => {
  assert.equal(reachOf(0, true), 1);
  assert.equal(reachOf(0, false), 1);
  assert.ok(liftOf(3, 0) > 0.6 * (3 - 1.92));
  assert.equal(liftOf(3, GRAB), 0);
  assert.equal(liftOf(1, 5), 0, 'po nisko lecącą nie skacze');
  assert.ok(reachOf(GRAB, true) === 0 && reachOf(GRAB, false) === 0);
});

test('Łap pałki: wysoko skacze, w połowie się wychyla, nisko siada na dwa sposoby', () => {
  assert.deepEqual([highOf(2.5), lowOf(2.5), highOf(1.4), lowOf(1.4), highOf(0.5), lowOf(0.5)], [1, 0, 0, 0, 0, 1]);
  const [split, knees, mid] = [grabPose(0.5, 6, 1, true), grabPose(0.5, 6, 1, false), grabPose(1.4, 6, 1, true)];
  assert.ok(split.legs![0].out > 1.2 && knees.legs![0].knee > 2);
  assert.ok(split.body.sink! > mid.body.sink! && knees.body.sink! > mid.body.sink!);
});

test('Łap pałki: po pudle patrzy na dłoń, potem na podłogę, a zasady puszczają go wcześniej', () => {
  assert.equal(missPose(15, 1).gaze, 'hand');
  assert.equal(missPose(40, 1).gaze, 'floor');
  assert.equal(missPose(15, 1).fist, 1);
  assert.ok(MISS > RULES.lock);
});

test('Łap pałki: granat wybucha po chwili dumy, ale zanim minie ogłuszenie', () => {
  assert.ok(FUSE < RULES.grenade.stun - 20);
  const [proud, doubt] = [bombPose(7, 1), bombPose(FUSE - 2, 1)];
  assert.ok(proud.mood === 'joy' && proud.body.nod! < 0);
  assert.ok(doubt.mood === 'fear' && doubt.body.nod! > 0 && doubt.gaze === 'hand');
});

test('Łap pałki: im więcej pałek pod pachą, tym gorzej je utrzymać', () => {
  const worst = (load: number) => Math.max(...Array.from({ length: 400 }, (_, i) => slipOf(load, i / 40)));
  assert.equal(worst(2), 0);
  assert.ok(worst(6) > worst(4) && worst(4) > worst(3) && worst(3) > 0);
  assert.equal(slipOf(6, 1.1, true), 0, 'bez ruchu nic się nie zsuwa');
  assert.ok(Math.abs(waitPose(6, 1, 0, true).body.roll!) > Math.abs(waitPose(1, 1, 0, true).body.roll!));
});

test('Łap pałki: w pozach nie ma dziur', () => {
  for (const calm of [false, true]) for (const s of [-1, 1]) for (let k = 0; k <= 60; k += 0.5) {
    for (const h of [0.3, 0.9, 1.5, 2.2, 3.7]) for (const split of [false, true]) assert.ok(numbers(grabPose(h, k, s, split, calm)).every(Number.isFinite));
    assert.ok(numbers([missPose(k, s), bombPose(k, s, calm), dumpPose(k / 60, s), waitPose(k % 7 | 0, s, k, calm)]).every(Number.isFinite));
    for (let slot = 0; slot < 6; slot++) {
      const { way } = tuckedAt(slot, 6, s * (k / 60), 1.1, k, calm);
      assert.ok(Math.abs(way[0] ** 2 + way[1] ** 2 + way[2] ** 2 - 1) < 1e-9);
    }
  }
});
