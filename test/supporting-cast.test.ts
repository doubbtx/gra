import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { posePrivate, privateModel } from '../src/nail/ui/models.ts';
import { cowModel, poseCow } from '../src/snipers/ui/models.ts';

test('szeregowy kuli się po zamachu, hełm osiada, a przy ograniczonym ruchu zostaje tylko zamknięcie oczu', () => {
  const man = privateModel();
  posePrivate(man, 0.11, true, false);
  assert.ok(man.shut.visible && man.head.position.y < 0 && man.helmet.position.y > 0);
  posePrivate(man, 0.11, true, true);
  assert.ok(man.shut.visible && !man.head.position.y && !man.helmet.position.y);
  posePrivate(man, 0.5, false, false);
  assert.ok(man.open.visible && !man.shut.visible && !man.helmet.rotation.z);
});

test('kłus krowy w obie strony bez poślizgu kopyta w podporze', () => {
  const cow = cowModel();
  for (const dir of [-1, 1]) {
    cow.root.rotation.y = dir < 0 ? Math.PI : 0;
    for (const [i, { hoof }] of cow.legs.entries()) {
      let start = 0;
      for (let j = 0; j <= 50; j++) {
        const d = ((i === 0 || i === 3 ? 0 : 0.5) + j / 100) * 1.52;
        cow.root.position.x = d * dir;
        poseCow(cow, d, false);
        const point = hoof.getWorldPosition(new THREE.Vector3());
        if (!j) start = point.x;
        assert.ok(Math.abs(point.x - start) < 1e-6 && Math.abs(point.y - 0.07) < 1e-6);
      }
    }
  }
});
