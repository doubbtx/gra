import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from '../scripts/simulate-net.ts';
import type { MinigameKey } from '../src/campaign/data/minigames.ts';
import { RULES } from '../src/net/games.ts';
import { equip, SOUP_TICKS, type Kit } from '../src/net/kits.ts';
import { fingerprint } from '../src/net/rules.ts';

const KITS: Kit[] = [{ gear: true, soup: 0 }, { gear: false, soup: 1 }, { gear: true, soup: 2 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }, { gear: false, soup: 0 }];

/**
 * Sprawdza zakupy we wszystkich minigrach. Trwa to półtorej minuty, więc minigry są podzielone
 * na `PARTS` plików `kits-*.test.ts`, które Node puszcza równolegle. Nowa minigra trafia do któregoś sama.
 */
const PARTS = 4;
export function testKits(part: number): void {
  const keys = (Object.keys(RULES) as MinigameKey[]).filter((_, i) => i % PARTS === part);
  for (const key of keys) {
    const plain = RULES[key];
    const rules = equip(plain, KITS);

    test(`${key}: z zakupami każdy dalej widzi ten sam mecz co serwer`, () => {
      const { referee, guests, drifts } = play(rules);
      assert.equal(drifts, 0);
      for (const g of guests) assert.equal(fingerprint(g.round.state), fingerprint(referee.state));
    });

    test(`${key}: sprzęt zmienia przebieg meczu, a bez zakupów nic się nie zmienia`, () => {
      assert.equal(equip(plain, KITS.map(() => ({ gear: false, soup: 0 }))), plain);
      const run = (kits: Kit[]) => {
        const round = equip(plain, kits);
        const state = round.create(8, 4);
        const minds = kits.map((_, i) => round.createBot('hard', i));
        for (let tick = 0; tick < 5000; tick++) round.step(state, minds.map((mind, i) => round.think(mind, state, i)));
        return fingerprint(state);
      };
      assert.notEqual(run(KITS.map(() => ({ gear: true, soup: 0 }))), run([]));
    });

    test(`${key}: kto zjadł grochówkę, stoi trzy sekundy od startu`, () => {
      const state = rules.create(8, 3);
      const minds = KITS.map((_, i) => rules.createBot('hard', i));
      let stood = 0;
      for (let tick = 0; tick < 4000; tick++) {
        const before = rules.stuck!(state, 1);
        rules.step(state, minds.map((mind, i) => rules.think(mind, state, i)));
        if (before > rules.stuck!(state, 1)) stood++;
      }
      assert.equal(stood, SOUP_TICKS);
      assert.equal(rules.stuck!(state, 0), 0);
      assert.equal(rules.stuck!(state, 2), 0);
    });
  }
}
