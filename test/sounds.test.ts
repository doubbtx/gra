import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MinigameKey } from '../src/campaign/data/minigames.ts';
import { RULES } from '../src/net/games.ts';
import type { State } from '../src/net/rules.ts';
import { trackOf } from '../src/trap-run/sim/build.ts';

// Starsze minigry wołają dźwięki w innej kolejności: najpierw stan, potem gracz.
const STATE_FIRST: MinigameKey[] = ['one-bullet', 'trap-run', 'swap', 'loop', 'rally', 'crew'];
/** Ostatnia rzecz, jaką dostają: skąd słychać (funkcja) albo kąt (liczba). */
const WITH_PAN: MinigameKey[] = ['swap', 'loop', 'parade', 'snipers'];

for (const key of Object.keys(RULES) as MinigameKey[]) {
  test(`${key}: żadne zdarzenie z partii nie wywraca dźwięków`, async () => {
    const { Sound } = (await import(key === 'one-bullet' ? '../src/ui/sound.ts' : `../src/${key}/ui/sound.ts`)) as { Sound: new () => { track?: unknown; onEvents(...all: unknown[]): void } };
    const rules = RULES[key];
    const sound = new Sound();
    const last = WITH_PAN.includes(key) ? () => 0 : 0;
    // Dwa ziarna, bo w Wojnie złomów grochówka jest na kafelkach tylko w części partii.
    for (const seed of key === 'scrap' ? [100, 177, 254] : [100]) {
      const state = rules.create(6, seed);
      const minds = Array.from({ length: 6 }, (_, i) => rules.createBot('normal', seed + i));
      for (let tick = 0; tick < 60 * 600 && state.phase !== 'over'; tick++) {
        rules.step(state, minds.map((mind, i) => rules.think(mind, state, i)));
        const { events } = state as State;
        // Tor pułapek co bieg ma inny tor i dźwięki dostają go osobno.
        if (key === 'trap-run') sound.track = trackOf(state.track);
        assert.doesNotThrow(() => (STATE_FIRST.includes(key) ? sound.onEvents(events, state, 0, last) : sound.onEvents(events, 0, state, last)), `${key}: ${events.map((e) => e.type).join(', ')}`);
      }
    }
  });
}
