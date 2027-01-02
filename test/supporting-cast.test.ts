import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { guardModel, guardTurn, poseGuard } from '../src/corporal/ui/models.ts';
import { RULES } from '../src/corporal/data/rules.ts';
import { posePrivate, privateModel } from '../src/nail/ui/models.ts';
import { cowModel, poseCow } from '../src/snipers/ui/models.ts';
import { Flock } from '../src/airdrop/ui/geese.ts';

test('kapral nie zdradza zmyłki głową, gazetą ani latarką', () => {
  const a = guardModel(), b = guardModel();
  const turn = (g: typeof a, t: number, fake: boolean) => {
    const part = guardTurn('turn', t, fake);
    const lit = poseGuard(g, 'turn', t, part, Math.PI * (0.5 - part), t * 1000 / 60, false);
    g.root.updateMatrixWorld();
    return [lit, g.paper.visible, g.neck.matrixWorld.toArray(), g.torch.matrixWorld.toArray()];
  };
  for (let t = 0; t <= RULES.watch.feint / 2; t += 0.25) assert.deepEqual(turn(a, t, false), turn(b, t, true));
  assert.equal(guardTurn('turn', RULES.watch.warn, false), 1);
  assert.ok(guardTurn('turn', RULES.watch.feint, true) < 0.001);
  assert.equal(poseGuard(a, 'away', 0, 0, 0, 0, true), false);
  assert.ok(!a.torch.visible && a.paper.visible);
});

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

test('lotki gęsi są połączone ze skrzydłami i nie mnożą liczby siatek', () => {
  const birds = new Flock(4);
  const items = birds.root.children as THREE.InstancedMesh[];
  for (let t = 0; t < 6.3; t += 0.15) {
    birds.begin();
    for (let i = 0; i < 4; i++) birds.add(new THREE.Matrix4().makeTranslation(i, 2, 0), t, false);
    birds.end();
    assert.deepEqual(items.map(o => o.count), [4, 4, 8, 8]);
    for (let side = 0; side < 2; side++) {
      const arm = new THREE.Matrix4(), tip = new THREE.Matrix4();
      items[2]!.getMatrixAt(side, arm);
      items[3]!.getMatrixAt(side, tip);
      assert.ok(new THREE.Vector3(1.1, 0, 0).applyMatrix4(arm).distanceTo(new THREE.Vector3().setFromMatrixPosition(tip)) < 1e-6);
    }
  }
});
