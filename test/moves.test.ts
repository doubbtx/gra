import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GENERALS } from '../src/data/generals.ts';
import { Figure } from '../src/ui/figure.ts';
import { bodyRadius, generalModel } from '../src/ui/model.ts';
import { JOINT } from '../src/ui/rig.ts';
import { ANKLE, HIP, THIGH, advance, armPose, legPose, still, stride, trunk } from '../src/ui/moves.ts';

test('stopa w podporze stoi w miejscu, w przeniesieniu mieści się nad ziemią', () => {
  for (const speed of [0.6, 2.3, 5, 7, 8.7]) for (const back of [-1, 1]) {
    const power = Math.min(1, speed / 4);
    for (let i = 0; i < 400; i++) {
      const phase = i / 400;
      const { hip } = trunk({ phase, speed, power, pitch: 0 }, false);
      const { thigh, knee, ankle } = legPose(phase, speed, power, hip, back, 0.0105);
      const calf = HIP - ANKLE - THIGH;
      const y = HIP + hip - THIGH * Math.cos(thigh) - calf * Math.cos(thigh + knee);
      const z = -THIGH * Math.sin(thigh) - calf * Math.sin(thigh + knee);
      const toe = thigh + knee + ankle;
      // Dolna krawędź elipsoidy buta z model.ts.
      const bottom = y - 0.09 * Math.sin(toe) - Math.hypot(0.1054 * Math.cos(toe), 0.248 * Math.sin(toe));
      assert.ok(bottom >= 0);
      const distance = (phase - Math.round(phase)) * stride(speed);
      if (Math.abs(distance) < 0.26 * Math.sqrt(power)) {
        assert.ok(bottom < 0.001);
        assert.ok(Math.abs(distance + z * back) < 0.0001);
      }
    }
  }
});

test('ruszanie, hamowanie, pauza, przeciwny wymach oraz spokojny tułów przy ograniczeniu ruchu', () => {
  const start = advance(still(), 6, 0.05);
  const run = advance(start, 6, 1);
  const stop = advance(run, 0, 0.05);
  assert.ok(trunk(start, false).lean > trunk(run, false).lean);
  assert.ok(trunk(stop, false).lean < 0);
  assert.deepEqual(advance(run, 0, 0), run);
  assert.deepEqual(trunk(run, true), trunk({ ...run, phase: 0.5 }, true));
  assert.equal(trunk(stop, true).lean, 0);
  const arm = armPose(0.25, 1, 1);
  assert.ok(arm.shoulder < 0 && armPose(0.75, 1, 1).shoulder > 0);
  assert.ok(legPose(0.25, 5, 1, 0, 1, 0.0105).knee > 0.5);
});

test('dłonie mijają brzuch, kopie współdzielą geometrię, ale każda ma własne stawy', () => {
  for (const general of [GENERALS[2]!, GENERALS[7]!, { ...GENERALS[0]!, girth: 1.12, build: 'closet', back: 'cape', gloves: '#f0c419' } as const]) {
    const art = { generals: [generalModel(general)], hats: [] };
    const f = new Figure(art, 0, false);
    const copy = new Figure(art, 0, false);
    const skin = f.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
    const other = copy.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
    assert.equal(skin.geometry, other.geometry);
    assert.notEqual(skin.skeleton, other.skeleton);
    const body = skin.skeleton.bones[JOINT.body]!;
    for (let i = 0; i < 150; i++) {
      f.pose({ loaded: false, speed: 5, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: i * 10, dt: 0.01 });
      f.root.updateMatrixWorld(true);
      for (const arm of [JOINT.leftArm, JOINT.rightArm]) {
        const glove = skin.skeleton.bones[arm + 2]!.localToWorld(new THREE.Vector3(0, 0, 0.08));
        const { x, y, z } = body.worldToLocal(glove);
        assert.ok(Math.hypot(x, z) > bodyRadius(general, y) * general.girth + 0.135);
      }
    }
  }
});

test('nieruchomy kierowca Rajdu nadal składa się z tułowia, rąk i czapki', async () => {
  const { driverMesh } = await import('../src/rally/ui/vehicles.ts');
  const { hatMesh } = await import('../src/ui/model.ts');
  const g = GENERALS[0]!;
  const art = { generals: [generalModel(g)], hats: [hatMesh(g)] };
  const driver = driverMesh(art, 0);
  assert.ok(driver.geometry.getAttribute('position').count > art.hats[0]!.geometry.getAttribute('position').count);
});

test('odbicie, podciągnięcie nóg, lądowanie i kolejny skok w tym samym ticku', async () => {
  const { jumpMotion } = await import('../src/trap-run/ui/fall.ts');
  const { RULES } = await import('../src/trap-run/data/rules.ts');
  const { motionPose, motionLeg } = await import('../src/ui/moves.ts');
  const leap = jumpMotion(RULES.jumpSpeed, 0, 0, 0.5)!;
  assert.equal(leap.kind, 'jump');
  assert.equal(leap.at, 0);
  const mid = motionPose(jumpMotion(0, 70, 18, 1)!);
  assert.ok(motionLeg(mid, 1, 0.0105).knee > 1.2);
  assert.ok(mid.shoulder < -1);
  assert.ok(motionPose({ kind: 'jump', at: 0.2 }).scale > 1);
  const end = motionPose({ kind: 'jump', at: 1 });
  const start = motionPose(jumpMotion(0, 0, 0, 0)!);
  assert.deepEqual(end, start);
  const press = motionPose(jumpMotion(0, 0, 4, 0)!);
  assert.ok(press.scale < 0.93 && press.hip < -0.13);
  assert.equal(motionPose(jumpMotion(0, 0, RULES.landingTicks, 0)!).weight, 0);
  assert.equal(jumpMotion(0, 0, RULES.landingTicks + 1, 0), undefined);
});

test('z pleców przez klęk na jedno kolano do pełnego wyprostu na koniec upadku', async () => {
  const { fallMotion, tiltOf } = await import('../src/trap-run/ui/fall.ts');
  const { motionPose, motionLeg } = await import('../src/ui/moves.ts');
  const fall = { since: 20, air: 0, how: 'ice', until: 72 } as const;
  assert.equal(fallMotion({ ...fall, how: 'shove' }, 23), undefined);
  assert.deepEqual(motionPose(fallMotion(fall, 58)!), motionPose({ kind: 'rise', at: 0 }));
  const kneel = motionPose(fallMotion(fall, 66.5)!);
  assert.ok(kneel.hip < -0.21 && kneel.brace > 0.7);
  const front = motionLeg(kneel, -1, 0.0105);
  const rear = motionLeg(kneel, 1, 0.0105);
  assert.ok(front.thigh < rear.thigh - 1);
  assert.equal(Math.abs(tiltOf(fall, 66.5, false)), 0);
  assert.equal(fallMotion(fall, 72), undefined);
  assert.equal(motionPose({ kind: 'rise', at: 1 }).weight, 0);
});

test('ograniczenie ruchu pomija dodatkową pozę, a pauza i odrodzenie nie pozostawiają odkształcenia', () => {
  const art = { generals: [generalModel(GENERALS[0]!)], hats: [] };
  const f = new Figure(art, 0, false);
  const base = { speed: 0, loaded: false, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 0 };
  const motion = { kind: 'land', at: 0.3 } as const;
  const snapshot = () => {
    f.root.updateMatrixWorld(true);
    const skin = f.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
    return skin.skeleton.bones.map(b => b.matrixWorld.toArray());
  };
  f.pose(base);
  const rest = snapshot();
  f.pose({ ...base, motion });
  const bent = snapshot();
  assert.notDeepEqual(bent, rest);
  f.pose({ ...base, motion });
  assert.deepEqual(snapshot(), bent);
  f.pose({ ...base, motion, calm: true });
  assert.deepEqual(snapshot(), rest);
  f.pose({ ...base, motion });
  f.pose(base);
  assert.deepEqual(snapshot(), rest);
});

test('ruch kończyn przy upadku nie zmienia toru lotu ani czasu zniknięcia', () => {
  const art = { generals: [generalModel(GENERALS[0]!)], hats: [] };
  const still = new Figure(art, 0);
  const moving = new Figure(art, 0);
  for (const f of [still, moving]) f.launch(2, 4, 3, -2);
  let onBack = false;
  for (let i = 0; i < 160; i++) {
    assert.equal(still.tumble(1 / 60), moving.tumble(1 / 60, undefined, false));
    assert.deepEqual(moving.flight, still.flight);
    assert.deepEqual(moving.root.position, still.root.position);
    assert.ok(moving.root.quaternion.equals(still.root.quaternion));
    if (i === 30) {
      const knee = (f: Figure) => (f.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh).skeleton.bones[JOINT.leftLeg + 1]!;
      assert.ok(knee(moving).rotation.x > knee(still).rotation.x + 0.4);
    }
    if (moving.flight?.down) onBack = true;
  }
  assert.ok(onBack);
  assert.equal(moving.flight, null);
});
