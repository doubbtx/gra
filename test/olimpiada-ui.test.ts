import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { GENERALS, OWN, setOwn } from '../src/data/generals.ts';
import { Art, Figure } from '../src/ui/figure.ts';
import { randomOwn } from '../src/wardrobe/data/own.ts';
import { bendPole, GRIP, holdProp, POLE, propModel, SPORTS, suit } from '../src/olimpiada/ui/costumes.ts';
import { bikePose, divePose, fencePose, hammerPose, hammerSpin, horsePose, liftPose, lostPose, medalPose, ribbonPose, skiPose, sprintPose, swimPose, vaultPose, walkPose, type Move } from '../src/olimpiada/ui/poses.ts';

/** Każdy ruch w funkcji od 0 do 1. */
const MOVES: Record<string, (k: number, calm: boolean) => Move> = {
  sprint: (k, calm) => sprintPose(k, 1, 0, calm), trip: (k, calm) => sprintPose(k, 1, k, calm), walk: (k, calm) => walkPose(k, 1, calm),
  horse: (k, calm) => horsePose(k, -1, 0, calm), hurdle: (k, calm) => horsePose(0, k, k, calm),
  run: (k, calm) => vaultPose('run', k, calm), bend: (k, calm) => vaultPose('bend', k, calm), fly: (k, calm) => vaultPose('fly', k, calm), fall: (k, calm) => vaultPose('fall', k, calm), lie: (k, calm) => vaultPose('lie', k, calm),
  hammer: (k, calm) => hammerPose(k, -1, calm), thrown: (k, calm) => hammerPose(1, k * 3, calm), lift: (k, calm) => liftPose(k, 1 - 2 * k, 1, calm, k * 3), bike: (k, calm) => bikePose(k, 1, calm),
  crouch: (k, calm) => skiPose('crouch', k, 0, calm), jump: (k, calm) => skiPose('jump', k, 0, calm), skiFly: (k, calm) => skiPose('fly', k, 1 - 2 * k, calm), land: (k, calm) => skiPose('land', k, 0, calm), crash: (k, calm) => skiPose('crash', k, 0, calm),
  swim: (k, calm) => swimPose(k, 0, calm), choke: (k, calm) => swimPose(k, 1, calm), stand: (k, calm) => divePose('stand', k, calm), tuck: (k, calm) => divePose('tuck', k, calm), open: (k, calm) => divePose('open', k, calm),
  ribbon: (k, calm) => ribbonPose(1, k * 2, 0, calm), tangled: (k, calm) => ribbonPose(-1, k, k, calm),
  guard: (k, calm) => fencePose('guard', k, calm), left: (k, calm) => fencePose('left', k, calm), right: (k, calm) => fencePose('right', k, calm), hit: (k, calm) => fencePose('hit', k, calm),
  gold: (k, calm) => medalPose(1, k * 4, calm), silver: (k, calm) => medalPose(2, k * 4, calm), bronze: (k, calm) => medalPose(3, k, calm), lost: (k, calm) => lostPose(k * 4, calm),
};
const numbers = (it: unknown): number[] => (typeof it === 'number' ? [it] : it && typeof it === 'object' ? Object.values(it).flatMap(numbers) : []);

test('ruchy Olimpiady nie mają dziur ani szarpnięć', () => {
  for (const [name, at] of Object.entries(MOVES)) for (const calm of [false, true]) {
    let last: Move | null = null;
    for (let i = 0; i <= 400; i++) {
      const now = at(i / 400, calm);
      assert.ok(numbers(now).every(Number.isFinite), `${name}: liczby`);
      if (last) {
        const a: number[] = numbers(last.hands);
        const b: number[] = numbers(now.hands);
        // Cięcie i krok są szybkie, ale żadna dłoń nie przeskakuje.
        assert.ok(a.every((v, k) => Math.abs(v - b[k]!) < 0.2), `${name}: dłoń skacze przy ${i / 400}`);
      }
      last = now;
    }
  }
});

test('przy „mniej ruchu” nie ma podskoków ani przechyłów całego ciała', () => {
  for (const name of ['sprint', 'trip', 'walk', 'horse', 'run', 'hammer', 'swim', 'choke', 'ribbon', 'tangled', 'bronze', 'gold', 'lost']) {
    const first = MOVES[name]!(0, true);
    for (let i = 0; i <= 50; i++) {
      const now = MOVES[name]!(i / 50, true);
      assert.deepEqual([now.up, now.pitch, now.roll], [first.up, first.pitch, first.roll], name);
    }
  }
});

test('po rzucie kotłem robi jeszcze dwa obroty', () => {
  assert.equal(hammerSpin(-1), 0);
  assert.ok(Math.abs(hammerSpin(5) - 4 * Math.PI) < 1e-9);
});

test('strój to najwyżej trzy rysowania, zgina się z generałem i cały się zdejmuje', () => {
  setOwn({ ...randomOwn(() => 0.25), back: 'cape', girth: 1.12 });
  const art = new Art();
  for (const general of [0, 2, 7, 13, OWN]) {
    assert.ok(GENERALS[general]);
    const figure = new Figure(art, general, false);
    const count = () => { let n = 0; figure.root.traverse((it) => { if (it instanceof T.Mesh) n++; }); return n; };
    const bare = count();
    const hat = figure.root.getObjectByName('hat')!;
    for (const sport of SPORTS) {
      const on = suit(figure, general, sport, 15);
      assert.ok(count() > bare && count() - bare <= 3, `${sport}: ${count() - bare}`);
      figure.root.traverse((it) => { if (it instanceof T.SkinnedMesh) assert.ok(numbers([...(it.geometry.getAttribute('position').array as Float32Array)]).every(Number.isFinite)); });
      on.off();
      assert.equal(count(), bare, sport);
      assert.ok(hat.layers.isEnabled(0), `${sport}: czapka wraca na głowę`);
    }
  }
});

test('sprzęt to najwyżej dwa rysowania, a składak pięć', () => {
  for (const sport of SPORTS) {
    let n = 0;
    propModel(sport)?.traverse((it) => { if (it instanceof T.Mesh) n++; });
    assert.ok(n <= (sport === 'bike' ? 5 : 2), `${sport}: ${n}`);
  }
});

test('antena zgięta ma dalej tę samą długość i koniec w ziemi', () => {
  const pole = propModel('vault')!;
  const box = () => new T.Box3().setFromObject(pole, true);
  const straight = box();
  assert.ok(Math.abs(straight.max.y - POLE) < 0.1);
  bendPole(pole, 0.8);
  assert.ok(box().max.y < POLE * 0.7 && Math.abs(box().min.y) < 0.15);
  bendPole(pole, 0);
  assert.ok(Math.abs(box().max.y - straight.max.y) < 0.01);
});

test('sprzęt trafia w dłonie, także u generała obróconego i zmniejszonego', () => {
  const figure = new Figure(new Art(), 2, false);
  const scene = new T.Group();
  scene.position.set(3, 1, -2);
  scene.add(figure.root);
  figure.root.position.set(1, 0.4, 2);
  figure.root.rotation.y = 1.1;
  figure.root.scale.setScalar(0.7);
  const show = (move: Move) => figure.pose({ hands: move.hands, body: move.body, legs: move.legs, speed: 0, sideSpeed: 0, loaded: false, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 1 });
  const palm = () => figure.palms[0].getWorldPosition(new T.Vector3());
  for (const [sport, move, spot] of [['fence', fencePose('guard', 1), [0, 0, 0]], ['ribbon', ribbonPose(1, 1), [0, 0, 0]], ['vault', vaultPose('run', 0.3), [0, GRIP, 0]]] as const) {
    const prop = propModel(sport)!;
    scene.add(prop);
    show(move);
    holdProp(figure, sport, prop);
    prop.updateWorldMatrix(true, true);
    assert.ok(prop.localToWorld(new T.Vector3(...spot)).distanceTo(palm()) < 0.01, sport);
  }
  const bar = propModel('lift')!;
  scene.add(bar);
  show(liftPose(1, 0));
  holdProp(figure, 'lift', bar);
  bar.updateWorldMatrix(true, true);
  const local = bar.worldToLocal(palm());
  assert.ok(Math.hypot(local.y, local.z) < 0.02, 'gryf idzie przez dłoń');
});
