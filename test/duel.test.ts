import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chase, Duel } from '../src/ui/duel.ts';

const cast = [0, 1, 2];
const fighter = (hp: number, by = -1, byAt = -999) => ({ hp, by, byAt });

test('Duel wie, kto mnie bije, ile to kosztowało i kogo biję ja', () => {
  const duel = new Duel();
  duel.watch([fighter(100), fighter(100), fighter(100)], 0, 10, 0);
  assert.equal(duel.losses(cast), '');
  duel.watch([fighter(90, 1, 11), fighter(100), fighter(80, 0, 11)], 0, 11, 16);
  duel.watch([fighter(76, 1, 12), fighter(100), fighter(80, 0, 11)], 0, 12, 32);
  assert.ok(duel.strikes(1, 40));
  assert.ok(!duel.strikes(2, 40));
  assert.ok(duel.fights(2, 40));
  assert.match(duel.losses(cast), /−24/);
  // Ogień długo po ostatnim ciosie nie jest już niczyją winą.
  duel.watch([fighter(70, 1, 12), fighter(100), fighter(80, 0, 11)], 0, 400, 9000);
  assert.ok(!duel.strikes(1, 9000));
  assert.match(duel.losses(cast), /−6<\/b><\/p>/);
  duel.reset();
  assert.equal(duel.losses(cast), '');
});

test('„Ile zabrakło” mówi o najbliższym przed Tobą, a prowadzącemu o zapasie', () => {
  assert.match(chase([0, 1, 2], [9, 7, 4], cast, 2), /Brakuje 3 pkt/);
  assert.match(chase([0, 1, 2], [9, 7, 4], cast, 0), /^Prowadzisz\. .*2 pkt mniej/);
  assert.match(chase([0, 1, 2], [9, 9, 4], cast, 1), /tyle samo/);
  // Przy remisie przed Tobą chodzi o tego, kto stoi tuż nad Tobą w tabeli.
  assert.notEqual(chase([0, 1, 2], [9, 9, 4], cast, 2), chase([1, 0, 2], [9, 9, 4], cast, 2));
});
