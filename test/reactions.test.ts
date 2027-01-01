import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../src/net/room.ts';
import { Relay } from '../server/reactions.ts';
import { Reactions, GESTURES, isGesture, type Signal } from '../src/online/reactions.ts';

test('osiem jednoczesnych reakcji, bez echa, powtórek i zmian gotowości', () => {
  const room = new Room('ABCDEF', 0, () => 0.5);
  const relay = new Relay();
  const heard = Array.from({ length: 8 }, () => [] as Signal[]);
  for (const [id, list] of heard.entries()) {
    const send = () => {};
    relay.listeners.set(send, (m) => list.push(m));
    room.join(id, '', String(id), send, false);
  }
  for (const stage of ['lobby', 'result'] as const) {
    room.stage = stage;
    const at = stage === 'lobby' ? 0 : 5000;
    for (const [i, seat] of room.seats.entries()) {
      seat.ready = i % 2 === 0;
      for (const bad of [-1, 5, '2', 1.2, null, {}, NaN]) relay.receive(room, seat, seat.send, bad, at);
      relay.receive(room, seat, () => {}, 4, at);
      relay.receive(room, seat, seat.send, i % 5, at);
      relay.receive(room, seat, seat.send, 0, at + 100);
    }
    for (const [i, list] of heard.entries()) {
      assert.deepEqual(
        list.splice(0),
        room.seats.flatMap((_, player) => (i === player ? [] : [{ t: 'reaction', player, gesture: player % 5 }])),
      );
      assert.equal(room.seats[i]!.ready, i % 2 === 0);
    }
    assert.equal(room.stage, stage);
  }
  const first = room.seats[0]!;
  for (const stage of ['match', 'draw', 'load', 'orders', 'over'] as const) {
    room.stage = stage;
    relay.receive(room, first, first.send, 0, 10000);
  }
  assert.equal(heard.flat().length, 0);
});

test('gest wygasa bez kolejki i nie wraca po zmianie ekranu', () => {
  const sent: number[] = [];
  const track = new Reactions((g) => sent.push(g));
  for (const [gesture, spec] of GESTURES.entries()) {
    assert.ok(isGesture(gesture));
    track.start(3, gesture, 0, true);
    track.start(3, gesture, 10, true);
    assert.equal(track.current(3, spec.still * 1000)?.gesture, gesture);
    assert.equal(track.current(3, spec.seconds * 1000), undefined);
    track.clear();
    assert.equal(track.current(3, 10), undefined);
  }
  assert.deepEqual(sent, [0, 1, 2, 3, 4]);
});

test('pięć gestów działa w całym składzie i u własnego generała bez wąsów', async () => {
  const { Group, Box3 } = await import('three');
  const { GENERALS, setOwn } = await import('../src/data/generals.ts');
  const { Performer } = await import('../src/ui/gesture.ts');
  setOwn({ ...GENERALS[0]!, nose: 'red', face: 'glasses', moustache: 'none', hat: 'propeller' });
  try {
    for (const id of GENERALS.keys()) {
      const idle = new Group();
      const root = new Group().add(idle);
      const actor = new Performer(root, id);
      for (const [gesture, spec] of GESTURES.entries()) {
        assert.ok(isGesture(gesture));
        for (const t of [0, 0.39, spec.still, 1.24, 1.65]) {
          actor.update({ gesture, at: 0 }, t * 1000, false);
          assert.equal(idle.visible, false);
          const box = new Box3().setFromObject(root);
          assert.ok(!box.isEmpty() && box.max.y < 4.5 && box.min.y > -0.3);
        }
        actor.update({ gesture, at: 0 }, 250, true);
        const first = new Box3().setFromObject(root);
        actor.update({ gesture, at: 0 }, 1700, true);
        assert.ok(first.equals(new Box3().setFromObject(root)));
      }
      actor.update(undefined, 4000, false);
      assert.ok(idle.visible);
      actor.dispose();
      assert.deepEqual(root.children, [idle]);
    }
  } finally {
    setOwn(null);
  }
});
