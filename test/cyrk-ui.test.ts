import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, type Object3D } from 'three';
import { SIZE } from '../src/cyrk/data/look.ts';
import { RULES } from '../src/cyrk/data/rules.ts';
import { victimModel } from '../src/cyrk/ui/models.ts';
import { type Act, dreadPose, DUST, GUILT, throwerPose, thrust } from '../src/cyrk/ui/poses.ts';

const idle: Act = { ready: 1, thrown: -1, dust: -1, guilt: -1, side: 0.5, seconds: 0 };
const numbers = (it: unknown): number[] => (typeof it === 'number' ? [it] : it && typeof it === 'object' ? Object.values(it).flatMap(numbers) : []);

test('Cyrk: w chwili kliknięcia ręka jest już w połowie rzutu, a przed następnym nożem wraca za ucho', () => {
  assert.ok(thrust(0) > 0.4);
  assert.ok(thrust(0.05) > 0.99, 'zanim nóż doleci, ręka jest wyprostowana');
  assert.equal(thrust(RULES.again / 60), 0);
  const [wait, go] = [throwerPose(idle), throwerPose({ ...idle, thrown: 0.1 })];
  assert.ok(wait.hands![0]!.y > 1.7 && wait.hands![0]!.z < 0.1);
  assert.ok(go.hands![0]!.z > 0.6 && go.point === 1 && wait.point === 0);
  assert.ok(wait.wink > 0.8 && go.wink < 0.1);
});

test('Cyrk: po prawej stronie koła rzuca się lewą ręką, w lustrzanym odbiciu', () => {
  for (const extra of [{}, { thrown: 0.1 }, { dust: 0.5 }, { guilt: 0.7 }]) {
    const [a, b] = [throwerPose({ ...idle, ...extra }), throwerPose({ ...idle, ...extra, side: -idle.side })];
    assert.deepEqual([b.hands![1]!.x, b.hands![1]!.y, b.hands![1]!.z], [-a.hands![0]!.x, a.hands![0]!.y, a.hands![0]!.z]);
    assert.deepEqual([b.hand, b.body.turn, b.wink], [1, -a.body.turn!, -a.wink]);
  }
});

test('Cyrk: następny rzut przerywa strzepywanie pyłu i udawanie niewiniątka', () => {
  for (const extra of [{ dust: 0.5 }, { guilt: 0.7 }]) {
    const [acting, cut, plain] = [throwerPose({ ...idle, ...extra }), throwerPose({ ...idle, ...extra, thrown: 0.1 }), throwerPose({ ...idle, thrown: 0.1 })];
    assert.notDeepEqual(acting.hands, throwerPose(idle).hands);
    assert.deepEqual(cut.hands, plain.hands);
  }
});

test('Cyrk: pozy nie mają dziur ani skoków, a bez ruchu ręka z nożem stoi', () => {
  const tracks = [(k: number) => ({ thrown: k * 0.5 }), (k: number) => ({ dust: k * DUST }), (k: number) => ({ guilt: k * GUILT }), (k: number) => ({ ready: k })];
  for (const calm of [false, true]) for (const track of tracks) for (let i = 0; i <= 100; i++) assert.ok(numbers(throwerPose({ ...idle, ...track(i / 100) }, calm)).every(Number.isFinite));
  for (const end of [{ dust: 0 }, { dust: DUST }, { guilt: 0 }, { guilt: GUILT }]) assert.deepEqual(throwerPose({ ...idle, ...end }).hands, throwerPose(idle).hands);
  assert.deepEqual(throwerPose(idle, true), throwerPose({ ...idle, seconds: 0.3 }, true));
});

test('Cyrk: szeregowy zezuje na nóż przy głowie, a dwa noże rozjeżdżają mu oczy', () => {
  const near = { since: -1, at: 0 };
  const one = dreadPose([{ at: 18, since: 60 }], near, false, 0);
  assert.ok(one.eyes[0][0] > 0.9 && one.eyes[1][0] > 0.9);
  const two = dreadPose([{ at: 18, since: 60 }, { at: -20, since: 60 }], near, false, 0);
  assert.ok(two.eyes[0][0] < -0.9 && two.eyes[1][0] > 0.9);
  assert.equal(one.drool, -1);
  assert.ok(dreadPose([], near, true, 0.4).drool >= 0);
});

test('Cyrk: palce podwija mocniej ta stopa, przy której wbił się nóż, i nie wystają poza deskę', () => {
  const { toes } = dreadPose([], { since: 12, at: 172 }, false, 0, true);
  assert.ok(toes[1] > 0.99 && toes[0] > 0.4 && toes[0] < 0.7);
  const victim = victimModel();
  victim.root.updateWorldMatrix(true, true);
  for (const foot of victim.toes as readonly Object3D[]) {
    const { min, max } = new Box3().setFromObject(foot);
    assert.ok(Math.hypot(Math.max(Math.abs(min.x), Math.abs(max.x)), min.y) < SIZE.board + 0.05);
    assert.ok(max.y < -SIZE.knife, 'palce są niżej niż czubki noży, więc nie poszerzają nogi');
  }
});
