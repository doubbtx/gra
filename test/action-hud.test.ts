import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEnigma, step as advanceEnigma } from '../src/enigma/sim/enigma.ts';
import { firstSolver } from '../src/enigma/ui/hud.ts';
import { createDictation, taskOf } from '../src/dictation/sim/dictation.ts';
import { firstWriters } from '../src/dictation/ui/hud.ts';
import { RULES as SCAN } from '../src/smuggle/data/rules.ts';
import { createSmuggle } from '../src/smuggle/sim/smuggle.ts';
import { scanAction } from '../src/smuggle/ui/scan.ts';
import { createAssembly } from '../src/assembly/sim/assembly.ts';
import { armedRivals } from '../src/assembly/ui/hud.ts';
import { RULES as NAIL } from '../src/nail/data/rules.ts';
import { createNail, IDLE_INPUT, step } from '../src/nail/sim/nail.ts';
import { fistStatus } from '../src/nail/ui/hud.ts';

test('Enigma pokazuje autora skrócenia tylko przy realnej zmianie terminu', () => {
  const s = createEnigma(8, 11);
  while (s.phase !== 'crack') advanceEnigma(s, []);
  s.players[4]!.cracked = 1;
  assert.equal(firstSolver(s), -1);
  s.phaseEndsAt -= 60;
  s.players[0]!.cracked = 2;
  assert.equal(firstSolver(s), 4);
  for (const p of s.players) p.left = 0;
  assert.equal(firstSolver(s), -1);
  s.phase = 'reveal';
  assert.equal(firstSolver(s), -1);
});

test('Dyktando odróżnia pierwszy poprawny wpis, remis i odpowiedź tuż przed końcem', () => {
  for (const round of [0, 6]) {
    const s = createDictation(5, 11);
    s.phase = 'write';
    s.round = round;
    s.phaseEndsAt = s.phaseAt + taskOf(s).ticks;
    Object.assign(s.players[3]!, { doneAt: 200, gained: 6 });
    assert.deepEqual(firstWriters(s), []);
    s.phaseEndsAt = 200 + taskOf(s).rushTicks;
    assert.deepEqual(firstWriters(s), [3]);
    Object.assign(s.players[1]!, { doneAt: 202, gained: 4 });
    Object.assign(s.players[4]!, { doneAt: 200, gained: 6 });
    assert.deepEqual(firstWriters(s), [3, 4]);
    s.phase = 'reveal';
    assert.deepEqual(firstWriters(s), []);
  }
});

test('Przemyt wygasza kontrolę wcześniej niż kopnięcie, bez podpowiedzi po zużyciu', () => {
  const s = createSmuggle(5, 11);
  s.phase = 'scan';
  s.queue = [1, 0, 2, 3, 4];
  s.at = 0;
  s.kickAt = -1;
  s.players[0]!.checks = 2;
  s.phaseEndsAt = s.phaseAt + SCAN.scanTicks[0]!;
  assert.equal(scanAction(s, 0).fraction, 1);
  s.tick = s.phaseEndsAt - SCAN.leaveTicks - 1;
  assert.deepEqual(scanAction(s, 0), { action: 'check', tenths: 1, fraction: 1 / (SCAN.scanTicks[0]! - SCAN.leaveTicks) });
  s.tick++;
  assert.deepEqual(scanAction(s, 0), { action: 'leaving', tenths: 0, fraction: -1 });
  assert.deepEqual(scanAction(s, 1), { action: 'kick', tenths: 5, fraction: SCAN.leaveTicks / SCAN.scanTicks[0]! });
  s.kickAt = s.tick;
  assert.equal(scanAction(s, 1).action, 'kicked');
  s.players[0]!.checks = 0;
  assert.equal(scanAction(s, 0).action, 'empty');
});

test('Składanie broni ostrzega tylko przed żywymi rywalami z nabojem', () => {
  const s = createAssembly(5, 11);
  s.phase = 'build';
  for (const p of s.players) p.armedAt = 120;
  s.players[1]!.spentAt = 141;
  s.players[3]!.outAt = 142;
  assert.deepEqual(armedRivals(s, 0), [2, 4]);
  s.players[0]!.outAt = 143;
  assert.deepEqual(armedRivals(s, 0), []);
  s.phase = 'tally';
  assert.deepEqual(armedRivals(s, 2), []);
});

test('Gwóźdź pokazuje blokadę po pięści i powrót E osobno dla obu stron', () => {
  const s = createNail(8, 11);
  while (s.phase !== 'wait') step(s, []);
  assert.ok(fistStatus(s, 0).ready);
  step(s, [{ ...IDLE_INPUT, fist: true }]);
  assert.equal(fistStatus(s, 0).reason, 'numb');
  assert.equal(fistStatus(s, 1).reason, 'jolt');
  for (let elapsed = 0; elapsed <= NAIL.fist.lock; elapsed++) {
    assert.equal(fistStatus(s, 0).ready, elapsed >= NAIL.fist.lock);
    assert.equal(fistStatus(s, 1).ready, elapsed >= NAIL.fist.jolt);
    step(s, []);
  }
  s.players[0]!.fists = 0;
  assert.equal(fistStatus(s, 0).reason, 'empty');
  s.phase = 'go';
  assert.equal(fistStatus(s, 1).ready, false);
});
