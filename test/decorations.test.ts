import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Figure } from '../src/ui/figure.ts';
import { generalModel } from '../src/ui/model.ts';
import { GENERALS } from '../src/data/generals.ts';
import { JOINT } from '../src/ui/rig.ts';
import { contact, trimmings } from '../src/ui/decorations.ts';
import { advance, still, stride } from '../src/ui/moves.ts';

test('dwa stąpnięcia na cykl biegu, niezależnie od tempa odświeżania', () => {
  for (const hz of [20, 60, 144]) {
    const speed = 5;
    let pace = { phase: 0, power: 1, speed, pitch: 0 };
    const steps = [];
    for (let i = 0; i < hz; i++) {
      const next = advance(pace, speed, stride(speed) / speed / hz);
      const side = contact(pace, next, speed);
      if (side !== null) steps.push(side);
      pace = next;
    }
    assert.deepEqual(steps, [1, 0]);
    assert.equal(contact(pace, pace, speed), null);
  }
});

test('czapka wraca na głowę, a przy mniejszej ilości ruchu dodatki są nieruchome', () => {
  const rest = trimmings(still(), 0, false);
  assert.ok(trimmings(still(), 0.37, false).lift > 0.12);
  assert.deepEqual(trimmings(still(), 1, false), rest);
  for (const v of Object.values(trimmings(advance(still(), 6, 0.2), 0.37, true))) assert.ok(!v);
});

test('pióra i ordery Pompy mają własne mocowania, nie przesuwają twarzy ani rąk', () => {
  const model = generalModel(GENERALS[1]!);
  const f = new Figure({ generals: [model], hats: [] }, 0, false);
  const base = { speed: 0, sideSpeed: 0, loaded: false, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 0 };
  const bones = (f.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh).skeleton.bones;
  const hat = f.root.getObjectByName('hat')!;
  const sample = () => bones.map(b => b.quaternion.toArray());
  f.pose(base);
  const rest = sample();
  const top = hat.position.y;
  f.pose({ ...base, landing: 0.37 });
  const bounce = sample();
  assert.ok(hat.position.y > top + 0.12);
  assert.deepEqual(bounce.slice(0, JOINT.decorations), rest.slice(0, JOINT.decorations));
  assert.equal(model.mounts.filter(m => m.kind === 'wing').length, 2);
  assert.equal(model.mounts.filter(m => m.kind === 'medal').length, 5);
  for (let i = JOINT.decorations; i < bones.length; i++) assert.notDeepEqual(bounce[i], rest[i]);
  f.pose({ ...base, landing: 0.37 });
  assert.deepEqual(sample(), bounce);
  f.pose({ ...base, calm: true, landing: 0.37 });
  assert.equal(hat.position.y, top);
  assert.deepEqual(sample().slice(JOINT.decorations), rest.slice(JOINT.decorations));
});
