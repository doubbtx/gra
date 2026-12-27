import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TYPES } from '../src/assembly/data/parts.ts';
import { TEXTS } from '../src/assembly/data/texts.ts';
import { BULLET, createAssembly, fits, IDLE_INPUT, isWhole, step } from '../src/assembly/sim/assembly.ts';
import { adviceFor, stepsOf } from '../src/assembly/ui/guide.ts';

test('podpowiedź przy trzymanej części zgadza się z tym, czy naprawdę wejdzie', () => {
  let put = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const state = createAssembly(2, seed);
    const { bench } = state.players[0]!;
    // Wkłada części w losowej kolejności i za każdym razem sprawdza podpowiedź dla wszystkich pozostałych.
    for (let guard = 0; guard < 30 && !isWhole(state, bench); guard++) {
      const inside: number[] = [];
      state.parts.forEach((_, part) => {
        if (bench.on.includes(part)) return;
        bench.held = part;
        const { kind } = adviceFor(state, bench)!;
        assert.equal(kind === 'put' || kind === 'turn', fits(state, bench, part), `ziarno ${seed}, część ${part}: ${kind}`);
        assert.equal(kind === 'turn', fits(state, bench, part) && bench.turns[part] !== 0);
        if (kind !== 'off') assert.ok(!bench.on.some((i) => state.parts[i]!.type === state.parts[part]!.type));
        if (fits(state, bench, part)) inside.push(part);
      });
      bench.held = BULLET;
      assert.equal(adviceFor(state, bench)!.kind, 'first');
      // Lista pokazuje na złoto dokładnie te rodzaje, które mogą teraz wejść.
      const ready = stepsOf(state, bench).filter((s) => s.state === 'ready').map((s) => s.type);
      assert.deepEqual([...new Set(inside.map((i) => state.parts[i]!.type))].sort(), ready.sort());
      bench.on.push(inside[(seed + guard) % inside.length]!);
      put++;
    }
    assert.ok(stepsOf(state, bench).every((s) => s.state === 'done'));
    bench.held = BULLET;
    assert.deepEqual(adviceFor(state, bench), { kind: 'put', type: -1 });
    bench.held = -1;
    assert.equal(adviceFor(state, bench), null);
  }
  assert.ok(put >= 300);
  assert.equal(TEXTS.parts.length, TYPES.length);
  assert.equal(TEXTS.partsAcc.length, TYPES.length);
});

test('prawy przycisk odkłada część, także w połowie mocowania', () => {
  const state = createAssembly(2, 5);
  while (state.phase !== 'build') step(state, []);
  const { bench } = state.players[0]!;
  const part = state.parts.findIndex((_, i) => fits(state, bench, i));
  step(state, [{ ...IDLE_INPUT, pick: true, part }]);
  assert.equal(bench.held, part);
  step(state, [{ ...IDLE_INPUT, drop: true }]);
  assert.equal(bench.held, -1);
  bench.turns[part] = 0;
  step(state, [{ ...IDLE_INPUT, pick: true, part }]);
  step(state, [{ ...IDLE_INPUT, put: true, stack: TYPES[state.parts[part]!.type]!.stack }]);
  assert.equal(bench.work?.part, part);
  step(state, [{ ...IDLE_INPUT, drop: true }]);
  assert.equal(bench.work, null);
  assert.ok(!bench.on.includes(part));
});
