import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAMPAIGN, DEFAULTS } from '../src/campaign/data/rules.ts';
import { applyResult, createCampaign, medals, nextArcade, ranking, resolve, shop } from '../src/campaign/sim/campaign.ts';
import { botOrders, createCampaignBot } from '../src/campaign/sim/bots.ts';
import { randomResult } from '../src/campaign/sim/minigame.ts';
import { bestOf, evening } from '../src/campaign/sim/evening.ts';
import type { CampaignState } from '../src/campaign/sim/types.ts';

function war(seed: number, players = 8): CampaignState {
  const state = createCampaign(players, seed);
  const bots = state.players.map((p) => createCampaignBot(seed + p.id));
  while (state.phase !== 'over') {
    shop(state, []);
    applyResult(state, randomResult(state, state.players.map(() => 1)));
    resolve(state, bots.map((bot, id) => botOrders(bot, state, id)));
  }
  return state;
}

test('podsumowanie: kolejność, średnia i wygrane zgadzają się z wojną i nic jej nie zmienia', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const state = war(seed, 5 + (seed % 12));
    const copy = structuredClone(state);
    const rows = evening(state);
    assert.deepEqual(state, copy);
    assert.deepEqual(rows.map((r) => r.player), ranking(state, medals(state)).map((r) => r.player));
    assert.equal(rows.reduce((n, r) => n + r.firsts, 0), state.log.flat().filter((p) => p === 1).length);
    rows.forEach((row, i) => {
      assert.equal(row.course.length, CAMPAIGN.rounds + 1);
      assert.equal(row.course.at(-1), i, 'linia kończy się przy swoim wierszu');
      assert.ok(row.average >= 1 && row.average <= state.players.length);
      assert.ok(row.earned >= CAMPAIGN.rounds * CAMPAIGN.leastIncome);
      assert.ok(row.rival && row.rival.player !== row.player && row.rival.times <= CAMPAIGN.rounds);
      if (row.climb) assert.ok(row.climb.from > row.climb.to);
    });
    // Po każdej rundzie na każdym miejscu stoi dokładnie jedna osoba.
    for (let i = 0; i <= CAMPAIGN.rounds; i++) assert.deepEqual(rows.map((r) => r.course[i]!).sort((a, b) => a - b), rows.map((_, id) => id));
  }
});

test('podsumowanie: zarobione to wszystko, co wpłynęło, razem z zadaniami', () => {
  const state = createCampaign(8, 5);
  const before = state.players.map((p) => p.money);
  applyResult(state, { places: [1, 2, 3, 4, 5, 6, 7, 8] });
  assert.deepEqual(state.players.map((p) => p.service.earned), state.players.map((p, id) => p.money - before[id]!));
});

test('podsumowanie: najczęściej pokonany rywal, a przy remisie ten, kto skończył wyżej', () => {
  const state = createCampaign(5, 2, undefined, { ...DEFAULTS, arcade: true, rounds: 5 });
  const rounds = [[1, 2, 3, 4, 5], [1, 3, 2, 4, 5], [5, 1, 2, 3, 4], [1, 2, 3, 4, 5], [2, 1, 3, 4, 5]];
  for (const places of rounds) {
    applyResult(state, { places });
    nextArcade(state);
  }
  assert.equal(state.phase, 'over');
  const rows = evening(state);
  const of = (player: number) => rows.find((r) => r.player === player)!;
  // Gracz 0 był wyżej od 2, 3 i 4 po cztery razy, a z nich najlepiej skończył 2.
  assert.deepEqual(of(0).rival, { player: 2, times: 4 });
  assert.equal(of(4).rival?.player, 0);
  assert.equal(of(0).average, 2);
  assert.equal(of(0).course.length, rounds.length);
  assert.deepEqual(bestOf(rows, 'firsts'), [0]);
});

test('podsumowanie: remis wyróżnia wszystkich najlepszych, a gdy wszyscy mają tyle samo, nikogo', () => {
  const state = createCampaign(5, 2, undefined, { ...DEFAULTS, arcade: true, rounds: 5 });
  for (const places of [[1, 1, 3, 4, 5], [2, 2, 1, 4, 5], [1, 1, 3, 4, 5], [1, 1, 3, 4, 5], [1, 1, 3, 4, 5]]) {
    applyResult(state, { places });
    nextArcade(state);
  }
  const rows = evening(state);
  assert.deepEqual(bestOf(rows, 'average').sort(), [0, 1]);
  assert.deepEqual(bestOf(rows, 'earned'), [], 'w samych minigrach nikt nie zarabia');
});
