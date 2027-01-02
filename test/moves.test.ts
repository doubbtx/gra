import { RULES as SZLABAN } from '../src/szlaban/data/rules.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GENERALS } from '../src/data/generals.ts';
import { calmFace, mixMoods, MOODS, type Mood } from '../src/ui/face.ts';
import { Figure, type Pose } from '../src/ui/figure.ts';
import { ahead, blinkAt, choose, follow, Glances, TURN } from '../src/ui/gaze.ts';
import { bodyRadius, generalModel } from '../src/ui/model.ts';
import { JOINT } from '../src/ui/rig.ts';
import { ANKLE, HIP, THIGH, HIT_TICKS, actLength, actPose, advance, armPose, cheer, elbowAt, hitAt, hitPose, legPose, batPose, lobPose, stance, SWING_TIME, type Swing, bonkPose, peekPose, SHOVEL_DROP, shovelPose, shotPose, still, stride, trunk, type Act, crankPose, leapPose, squatPose, joyPose, JOYS, DESPAIR, despairPose, plugPose, billPose, blowPose, lungePose, shooPose, singedPose, treatPose } from '../src/ui/moves.ts';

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
  const { jumpMotion, RULES } = await import('../ruchy/fall.ts');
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
  const { fallMotion, tiltOf } = await import('../ruchy/fall.ts');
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

test('odrzut zgadza się z kierunkiem na planszy po obrocie postaci i rośnie z siłą', () => {
  const blow = { x: 0, z: -5, force: 1, tick: 40 };
  const react = (yaw: number, force = 1) => hitPose(hitAt({ ...blow, force }, 42, yaw), 0, false);
  const front = react(0);
  assert.ok(front.nod < front.pitch && front.pitch < 0);
  assert.equal(react(Math.PI / 2).roll, front.pitch);
  assert.equal(react(-Math.PI / 2).tilt, -front.nod);
  assert.equal(react(Math.PI).pitch, -front.pitch);
  assert.equal(react(0, 0.5).pitch, front.pitch / 2);
  assert.ok(hitPose(hitAt(blow, 44, 0), 0, false).pitch < front.pitch);
  assert.equal(hitAt(blow, 39, 0), undefined);
  assert.equal(hitAt(blow, 40 + HIT_TICKS, 0), undefined);
  assert.equal(hitAt({ ...blow, z: 0 }, 42, 0), undefined);
  const calm = hitPose(hitAt(blow, 44, 0), 20, true);
  assert.ok(!calm.pitch && !calm.nod && !calm.roll && !calm.tilt);
  assert.equal(hitPose(undefined, 20, false).slump, 1);
  assert.equal(hitPose(undefined, 0, false).slump, 0);
});

test('ogłuszenie zgina kolana i opuszcza obie dłonie bez przesuwania stóp ani zajętej ręki', () => {
  const base = { speed: 0, loaded: false, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 0 };
  for (const general of [GENERALS[2]!, GENERALS[7]!, { ...GENERALS[0]!, girth: 1.12, build: 'closet', back: 'cape', gloves: '#f0c419' } as const]) {
    const f = new Figure({ generals: [generalModel(general)], hats: [] }, 0, false);
    const bones = (f.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh).skeleton.bones;
    const pos = (i: number) => bones[i]!.getWorldPosition(new THREE.Vector3());
    f.pose(base);
    const hands = [JOINT.leftArm, JOINT.rightArm];
    const rest = hands.map(i => pos(i + 2));
    f.receiveHit(10, 0, -1, 0.75);
    for (let t = 0; t <= 36; t += 0.5) {
      f.pose({ ...base, hit: f.hitAt(t + 10), stunned: t < 36, stunLeft: 36 - t });
      f.root.updateMatrixWorld(true);
      for (const i of [JOINT.leftLeg, JOINT.rightLeg]) {
        const foot = pos(i + 2);
        assert.ok(Math.abs(foot.z) < 1e-6 && foot.y >= ANKLE - 1e-6);
        if (t === 20) assert.ok(bones[i + 1]!.rotation.x > 1.4);
      }
      hands.forEach((i, k) => {
        if (t === 20) assert.ok(pos(i + 2).y < rest[k]!.y - 0.2);
        if (t === 36) assert.deepEqual(pos(i + 2), rest[k]);
        const glove = bones[i + 2]!.localToWorld(new THREE.Vector3(0, 0, 0.08));
        const { x, y, z } = bones[JOINT.body]!.worldToLocal(glove);
        assert.ok(Math.hypot(x, z) > bodyRadius(general, y) * general.girth + 0.135);
      });
    }
    f.pose({ ...base, holdRight: true, stunned: true, stunLeft: 20 });
    assert.equal(bones[JOINT.rightArm]!.rotation.x, 0);
    assert.ok(bones[JOINT.leftArm]!.rotation.x > 0);
    assert.equal(f.hitAt(12), undefined);
  }
});

test('każdy mruga co trzy do sześciu sekund i w swoim czasie', () => {
  const starts = (seed: number) => {
    const at: number[] = [];
    for (let t = 1, shut = false; t < 90; t += 1 / 120) {
      const now = blinkAt(t, seed) > 0;
      if (now && !shut) at.push(t);
      shut = now;
    }
    return at;
  };
  const first = [0, 1, 2, 3, 4, 5, 6, 7].map((seed) => {
    const at = starts(seed);
    for (let i = 1; i < at.length; i++) assert.ok(at[i]! - at[i - 1]! > 2.95 && at[i]! - at[i - 1]! < 6.05);
    return at[2]!;
  });
  assert.ok(new Set(first.map((t) => t.toFixed(1))).size >= 7);
  assert.equal(blinkAt(0, 3), 0);
});

test('głowa skręca najwyżej o 60 stopni, a zmiana celu w pół obrotu nią nie szarpie', () => {
  const dt = 1 / 60;
  let g = ahead();
  const at = (degrees: number) => ({ x: Math.sin(degrees * Math.PI / 180) * 3, y: 0, z: Math.cos(degrees * Math.PI / 180) * 3 });
  let [speed, jolt] = [0, 0];
  for (let i = 0; i < 400; i++) {
    const before = g.yaw;
    g = follow(g, i < 90 ? at(100) : i < 100 ? at(-100) : i < 105 ? at(70) : i < 250 ? at(-120) : null, dt);
    const now = (g.yaw - before) / dt;
    jolt = Math.max(jolt, Math.abs(now - speed));
    speed = now;
    assert.ok(Math.abs(g.yaw) <= TURN && TURN <= (61 * Math.PI) / 180);
    assert.ok(Math.abs(g.eyeX) <= 1);
    if (i === 89) assert.ok(g.yaw > 0.98 && g.eyeX > 0.9, 'resztę skrętu robią oczy');
  }
  assert.ok(jolt < 3, `prędkość głowy skoczyła o ${jolt.toFixed(2)}`);
  assert.ok(Math.abs(g.yaw) < 0.01);
  assert.equal(follow(g, at(50), 0), g);
  // Tuż za plecami, na granicy lewego i prawego ramienia, głowa stoi prosto.
  assert.ok(Math.abs(follow(ahead(), at(179), 5).yaw) < 0.01);
});

test('dwóch rywali w podobnej odległości nie kręci głową w kółko, a ważna osoba ma pierwszeństwo', () => {
  let watch = { at: -1, since: 0 };
  let changes = 0;
  for (let i = 0; i < 600; i++) {
    const next = choose(watch, [Infinity, 3 + Math.sin(i) * 0.3, 3 - Math.sin(i) * 0.3], -1, 1 / 60);
    if (next.at !== watch.at) changes++;
    watch = next;
  }
  assert.equal(changes, 1);
  assert.equal(choose(watch, [Infinity, 3, 3, 9], 3, 1 / 60).at, 3);
  assert.equal(choose({ at: 1, since: 9 }, [Infinity, 3, 1], -1, 1 / 60).at, 2);
  assert.equal(choose({ at: 1, since: 9 }, [Infinity, Infinity, Infinity], -1, 1 / 60).at, -1);
});

test('wszyscy patrzą na tego, kto oberwał, a schowany za murem nikogo nie przyciąga', () => {
  const figures = [0, 2, 7].map((general, i) => {
    const f = new Figure({ generals: [generalModel(GENERALS[general]!)], hats: [] }, 0, false);
    f.root.position.set([0, 2, -4][i]!, 0, 0);
    f.root.updateMatrixWorld(true);
    return f;
  });
  const glances = new Glances();
  glances.update(figures, 1 / 60);
  const [a, near, far] = figures as [Figure, Figure, Figure];
  assert.deepEqual(a.look, near.headAt());
  far.receiveHit(0, 1, 0, 1);
  glances.update(figures, 1 / 60);
  assert.deepEqual(a.look, far.headAt());
  assert.deepEqual(near.look, far.headAt());
  glances.reset();
  glances.update(figures, 1 / 60, { clear: () => false });
  assert.equal(a.look, null);
});

test('mina pojawia się i znika płynnie, a bez niej twarz jest taka jak w spoczynku', () => {
  const moods = Object.keys(MOODS) as Mood[];
  const none = mixMoods(calmFace());
  for (const mood of moods) {
    const full = mixMoods({ ...calmFace(), [mood]: 1 });
    const half = mixMoods({ ...calmFace(), [mood]: 0.5 });
    assert.notDeepEqual(full, none);
    for (const key of Object.keys(none) as (keyof typeof none)[]) assert.ok(Math.abs(half[key]! - (none[key]! + full[key]!) / 2) < 0.35);
  }
  // Oczy, brwi i usta nie mogą dołożyć siatek do rysowania.
  const f = new Figure({ generals: [generalModel(GENERALS[0]!)], hats: [] }, 0, false);
  let meshes = 0;
  f.root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) meshes++; });
  assert.equal(meshes, 12);
});

const KINDS = ['swing', 'throw', 'heave', 'shove', 'reach', 'lift'] as const;
const REST: Pose = { loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 1 / 60 };
const person = (general: number, armed = false): Figure => new Figure({ generals: [generalModel(GENERALS[general]!)], hats: [] }, 0, armed);
/** Miejsce w układzie modelu, tak jak w `hands`. Tułów jest przy tym prosty. */
const spot = (f: Figure, o: THREE.Object3D) => {
  f.root.updateMatrixWorld(true);
  return o.getWorldPosition(new THREE.Vector3()).applyMatrix4(f.load.parent!.matrixWorld.clone().invert());
};

test('uderzenie wypada w ticku zdarzenia, z zebraniem się i bez niego', () => {
  for (const kind of KINDS) {
    const blow = actPose({ kind, since: 0 })!;
    assert.equal(blow.weight, 1, kind);
    // Gra, która nie ostrzega, pokazuje to samo uderzenie w tej samej chwili.
    for (const lead of [0.05, 0.15, 0.4]) {
      assert.deepEqual(actPose({ kind, since: 0, lead }), blow);
      assert.equal(actPose({ kind, since: -lead - 0.001, lead }), null);
      const gather = actPose({ kind, since: -lead * 0.45, lead })!;
      assert.ok(gather.weight > 0.99, 'przed uderzeniem ręka zdąży się zebrać');
      assert.ok(Math.hypot(...gather.hand.map((n, i) => n - blow.hand[i]!)) > 0.1);
      const near = actPose({ kind, since: -0.001, lead })!;
      assert.ok(Math.hypot(...near.hand.map((n, i) => n - blow.hand[i]!)) < 0.1);
    }
    assert.ok(actPose({ kind, since: actLength(kind) - 0.005 })!.weight < 0.02, 'powrót kończy się bez skoku');
    assert.equal(actPose({ kind, since: actLength(kind) }), null);
  }
});

test('dłonie i przedramiona nie wchodzą w brzuch, a łokieć się zgina', () => {
  const thin = GENERALS.reduce((best, g, i) => (g.girth < GENERALS[best]!.girth ? i : best), 0);
  const fat = GENERALS.reduce((best, g, i) => (g.girth > GENERALS[best]!.girth ? i : best), 0);
  for (const general of new Set([0, 2, 7, thin, fat, GENERALS.findIndex((g) => g.build === 'pear')])) for (const kind of KINDS) {
    const f = person(general);
    let bent = 0;
    for (let since = -0.3; since < 0.4; since += 0.01) {
      f.pose({ ...REST, act: { kind, since, lead: 0.3 } });
      for (const palm of f.palms) {
        const wrist = spot(f, palm.parent!);
        const elbow = spot(f, palm.parent!.parent!);
        const shoulder = spot(f, palm.parent!.parent!.parent!);
        bent = Math.max(bent, elbow.clone().sub(shoulder).angleTo(wrist.clone().sub(elbow)));
        for (let k = 0; k <= 1; k += 0.25) {
          const at = elbow.clone().lerp(wrist, k);
          if (at.y < 1.3) assert.ok(Math.hypot(at.x, at.z) > bodyRadius(GENERALS[general]!, at.y) * GENERALS[general]!.girth, `${GENERALS[general]!.name}, ${kind}, ${since.toFixed(2)} s`);
        }
      }
    }
    assert.ok(bent > 0.5, kind);
  }
});

test('ręka ma stałą długość, a za daleki cel tylko wskazuje', () => {
  const length = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((n, i) => n - b[i]!));
  const from = [0.4, 1.23, 0] as const;
  for (const to of [[0.3, 1, 0.5], [0.6, 1.9, 0.1], [0.2, 0.8, 0.6], [0.3, 1.2, 4]] as const) {
    const { elbow, hand } = elbowAt(from, to, 0.45, 0.43, [1, -0.35, -0.25]);
    assert.ok(Math.abs(length(from, elbow) - 0.45) < 1e-6 && Math.abs(length(elbow, hand) - 0.43) < 1e-6);
    if (to[2] < 1) assert.ok(length(hand, to) < 1e-6);
  }
});

test('niesiona rzecz leży między dłońmi, a puszczona znika', () => {
  for (const general of [0, 2, 7]) {
    const f = person(general);
    const carry = { y: 1.9, z: 0.3, half: 0.3 };
    for (let i = 0; i < 60; i++) f.pose({ ...REST, carry });
    const [right, left] = f.palms.map((palm) => spot(f, palm)) as [THREE.Vector3, THREE.Vector3];
    const middle = right.clone().add(left).multiplyScalar(0.5);
    assert.ok(f.load.visible && middle.distanceTo(f.load.position) < 0.06);
    assert.ok(left.x > 0.3 && right.x < -0.3);
    f.pose(REST);
    assert.ok(!f.load.visible);
  }
});

test('ręka zajęta przez minigrę i przez broń nie słucha czynności, a ogłuszony niczego nie robi', () => {
  const act: Act = { kind: 'swing', since: 0 };
  const turn = (f: Figure) => f.palms[0].parent!.parent!.parent!.quaternion.clone();
  const own = person(0);
  own.pose({ ...REST, holdRight: true });
  const before = turn(own);
  own.pose({ ...REST, holdRight: true, act, hands: cheer(0) });
  assert.ok(before.angleTo(turn(own)) < 1e-6);
  const free = person(0);
  free.pose({ ...REST, act });
  assert.ok(before.angleTo(turn(free)) > 0.3);
  const [out, plain] = [person(0), person(0)];
  out.pose({ ...REST, stunned: true, act });
  plain.pose({ ...REST, stunned: true });
  assert.ok(turn(out).angleTo(turn(plain)) < 1e-6);
});

test('odrzut zaczyna się ze strzałem i mija, a pięści przy ograniczonym ruchu stoją', () => {
  assert.ok(shotPose({ kind: 'shoot', since: 0.035 }).kick > 0.9);
  assert.equal(shotPose({ kind: 'shoot', since: 0 }).aim, 1);
  assert.deepEqual(shotPose({ kind: 'shoot', since: actLength('shoot') }), { aim: 0, kick: 0 });
  assert.deepEqual(cheer(0.1, true), cheer(0.4, true));
  assert.notDeepEqual(cheer(0.1), cheer(0.4));
});

test('łopata: ręce spadają dopiero razem z płatem i bez skoku przechodzą w powrót', () => {
  const far = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((n, i) => n - b[i]!));
  const top = shovelPose(SHOVEL_DROP, -1);
  assert.ok(top.hand[1] > 1.75 && top.body.lean! < -0.3, 'zebranie się widać, póki łopata wisi');
  assert.ok(far(shovelPose(SHOVEL_DROP + 0.001, -1).hand, top.hand) < 0.01);
  assert.ok(far(shovelPose(1, -1).hand, shovelPose(1, 0).hand) < 0.001);
  assert.ok(shovelPose(1, 0).body.lean! > 0.4);
  assert.ok(far(shovelPose(1, 0).hand, shovelPose(1, 0, 0).hand) < 0.05);
  // Jeden tick to najwyżej mały krok dłoni. Szybciej jest tylko w samym uderzeniu.
  for (let t = 0; t < SHOVEL_DROP; t += 1 / 27) assert.ok(far(shovelPose(t, -1).hand, shovelPose(Math.min(SHOVEL_DROP, t + 1 / 27), -1).hand) < 0.25);
});

test('trzonek trafia w obie dłonie, także u najgrubszego i w fartuchu', () => {
  for (const general of [0, 2, 7]) {
    const f = person(general);
    for (let t = 0; t <= 1; t += 0.05) {
      const heft = shovelPose(t, -1);
      f.pose({ ...REST, body: heft.body });
      const at = f.grip(0, new THREE.Vector3(...heft.hand));
      assert.ok(at.distanceTo(new THREE.Vector3(...heft.hand)) < 0.16, `${general} ${t.toFixed(2)} ${at.distanceTo(new THREE.Vector3(...heft.hand)).toFixed(2)}`);
      const along = new THREE.Vector3(0, 4 - 2.5 * Math.max(0, t - SHOVEL_DROP) * 4, 3).sub(at).normalize();
      const next = at.clone().addScaledVector(along, 0.2);
      assert.ok(f.grip(1, next).distanceTo(next) < 0.13, `lewa ${general} ${t.toFixed(2)}`);
    }
  }
});

test('cios w łeb wbija głowę i mija, a wyglądanie przy ograniczonym ruchu nie drży', () => {
  assert.ok(bonkPose(4).body.neck! < -0.25 && bonkPose(4).cross === 1);
  assert.ok(Math.abs(bonkPose(75).body.brim!) < 0.001);
  assert.equal(JSON.stringify(peekPose(90, 1, 0.1, true)), JSON.stringify(peekPose(90, 1, 0.7, true)));
  assert.notDeepEqual(peekPose(90, 1, 0.1), peekPose(90, 1, 0.7));
  const f = person(0);
  f.pose(REST);
  const high = f.headAt();
  f.root.updateMatrixWorld(true);
  const before = f.headAt().y;
  f.pose({ ...REST, body: bonkPose(4).body, cross: 1 });
  f.root.updateMatrixWorld(true);
  assert.ok(before - f.headAt().y > 0.2, String(high.y));
  f.pose(REST);
  f.root.updateMatrixWorld(true);
  assert.ok(Math.abs(f.headAt().y - before) < 0.01, 'następna poza nie pamięta ciosu');
});

const STRIKE = [-0.42, 1.42, 1.02] as const;
test('kij: w chwili kliknięcia gruby koniec jest przy granacie, a po ruchu wraca nad bark bez skoku', () => {
  const far = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((n, i) => n - b[i]!));
  for (const kind of ['hit', 'perfect', 'weak', 'tap', 'miss'] as Swing[]) {
    const swing = (since: number) => batPose(0, 0.3, { kind, since, at: STRIKE });
    const { hand, way } = swing(0);
    const long = far(STRIKE, hand);
    assert.ok(long > 0.5 && long < 1.05, `${kind} ${long.toFixed(2)}`);
    assert.ok(far(STRIKE, hand.map((n, i) => n + way[i]! * long)) < 0.01, kind);
    const end = kind === 'miss' ? 0.66 : SWING_TIME[kind];
    const rest = batPose(0, 0.3);
    assert.ok(far(swing(end - 0.001).hand, rest.hand) < 0.02 && far(swing(end - 0.001).way, rest.way) < 0.03, kind);
  }
});
test('pudło obraca o cały krąg w czasie blokady, a przy ograniczonym ruchu wcale', () => {
  const miss = (since: number, long: number, calm = false) => batPose(0, 0, { kind: 'miss', since, at: STRIKE, long }, calm);
  for (const long of [26 / 60, 40 / 60]) {
    assert.ok(Math.abs(miss(long, long).spin - Math.PI * 2) < 1e-9);
    assert.ok(miss(long / 2, long).spin > 2);
  }
  assert.equal(miss(0.2, 26 / 60, true).spin, 0);
});
test('obie dłonie trzymają kij u każdego, a stopy przy ugiętych kolanach zostają na ziemi', () => {
  for (const general of [0, 2, 7]) {
    const f = person(general);
    const stick = new THREE.Group();
    f.root.add(stick);
    const sole = () => { f.root.updateMatrixWorld(true); return f.root.worldToLocal(f.palms[1].getWorldPosition(new THREE.Vector3())); };
    for (const kind of ['hit', 'perfect', 'tap', 'miss'] as Swing[]) for (let t = 0; t < 0.6; t += 0.03) {
      const bat = batPose(0.5, t, { kind, since: t, at: STRIKE });
      f.pose({ ...REST, body: bat.body, legs: bat.legs });
      f.wield(stick, bat.way, bat.hand, bat.free);
      const off = sole().sub(stick.position);
      const along = new THREE.Vector3(...bat.way);
      const gap = off.clone().addScaledVector(along, -off.dot(along)).length();
      assert.ok(gap < 0.15, `${general} ${kind} ${t.toFixed(2)} ${gap.toFixed(2)}`);
    }
  }
  for (const sink of [0.03, 0.1, 0.13]) for (const { thigh, knee } of stance(sink, 0.12)) {
    const ankle = HIP - sink - THIGH * Math.cos(thigh) - (HIP - ANKLE - THIGH) * Math.cos(thigh + knee);
    assert.ok(Math.abs(ankle - ANKLE - 0.0105) < 0.002, String(ankle));
  }
  assert.ok(lobPose(0).hand[1] > 1.6);
});

test('skok: nogi są podkurczone dokładnie wtedy, gdy w zasadach szlaban przechodzi pod spodem', () => {
  const { air, low } = SZLABAN.jump;
  const knee = (t: number, pulled = 0) => leapPose(t, air, low, pulled).legs![0].knee;
  for (let t = low; t <= air - low; t++) assert.ok(knee(t) > 1.8, `${t}`);
  assert.equal(knee(0), 0);
  assert.equal(knee(air), 0);
  assert.equal(knee(air / 2, 1), 0);
  for (let t = 0; t <= air + 10; t++) assert.equal(leapPose(t, air, low, 0, true).body.cap, 0);
});

test('przysiad jest tak niski jak dawne zgniecenie całej postaci', () => {
  for (const general of [0, 2, 7]) {
    const f = person(general);
    const top = () => { f.root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(f.root).max.y; };
    f.pose({ ...REST });
    const tall = top();
    const { body, legs } = squatPose(1);
    f.pose({ ...REST, body, legs });
    assert.ok(top() < tall * 0.58, `${general} ${(top() / tall).toFixed(2)}`);
  }
});

test('korba: dłonie jadą po kole z rączką, a na dole obrotu generał przysiada', () => {
  const at = { y: 0.82, z: 0.69, r: 0.3 };
  for (let t = 0; t < 1; t += 0.05) for (const [x, y] of crankPose(t, at, 1).hands) assert.ok(Math.abs(Math.hypot(x, y - at.y) - at.r) < 1e-9);
  assert.ok(crankPose(0.5, at, 1).body.sink! > crankPose(0, at, 1).body.sink! + 0.15);
  for (const general of [0, 2, 7]) for (let t = 0; t < 1; t += 0.05) {
    const f = person(general);
    const { body, legs, hands } = crankPose(t, at, 1);
    f.pose({ ...REST, body, legs });
    for (const i of [0, 1] as const) {
      const want = f.root.localToWorld(new THREE.Vector3(...hands[i]));
      f.grip(i, want);
      f.root.updateMatrixWorld(true);
      const gap = f.palms[i].getWorldPosition(new THREE.Vector3()).distanceTo(want);
      assert.ok(gap < 0.15, `${general} ${t.toFixed(2)} ${i} ${gap.toFixed(2)}`);
    }
  }
});

test('radość: każdy rodzaj jest inny, a przy ograniczonym ruchu nikt nie skacze ani się nie kręci', () => {
  const seen = new Set(Array.from({ length: JOYS }, (_, i) => JSON.stringify(joyPose(i, 0.4))));
  assert.equal(seen.size, JOYS);
  for (let i = 0; i < JOYS; i++) for (const t of [0.1, 0.5, 1.3]) assert.deepEqual([joyPose(i, t, true).hop, joyPose(i, t, true).spin], [0, 0]);
});

test('poczta: każda zabawa z paczką zaczyna się i kończy bez skoku, a przy ograniczonym ruchu nic nie drży', () => {
  for (const kind of ['eat', 'drink', 'stash', 'hug'] as const) {
    for (const k of [0, 1]) assert.ok(Math.abs(treatPose(kind, k).body.lean ?? 0) < 1e-9, kind);
    for (let k = 0; k < 1; k += 0.02) assert.ok(Math.abs(treatPose(kind, k + 0.02).hands![0]!.y - treatPose(kind, k).hands![0]!.y) < 0.09, `${kind} ${k}`);
  }
  assert.ok(treatPose('eat', 1).size < 0.5);
  assert.ok(billPose(1).long === 1 && billPose(0).long < 0.2);
  for (const pose of [shooPose, blowPose, singedPose]) assert.deepEqual(pose(0.2, true).hands, pose(0.9, true).hands);
  const { legs } = lungePose(1);
  assert.ok(legs![1].thigh > legs![0].thigh + 0.5);
});

test('rozpacz kończy się na ziemi, a zatykanie uszu kuli mocniej w chwili huku', () => {
  assert.ok(despairPose(DESPAIR).legs![0].thigh < -1.3);
  for (let t = 0; t < DESPAIR; t += 0.02) assert.ok(Math.abs((despairPose(t + 0.02).body.sink ?? 0) - (despairPose(t).body.sink ?? 0)) < 0.03, String(t));
  assert.ok(plugPose(1, 0.05).body.sink! > plugPose(1).body.sink! + 0.05);
  assert.deepEqual(plugPose(0).body.sink, 0);
  assert.equal(plugPose(1, 0.1, true).body.cap, 0);
});
