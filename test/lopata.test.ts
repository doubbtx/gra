import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_SKILLS } from '../src/lopata/data/bots.ts';
import { RULES } from '../src/lopata/data/rules.ts';
import { botInput, createBot } from '../src/lopata/sim/bots.ts';
import { createLopata, hasDecoy, IDLE_INPUT, isOut, placesOf, potOf, step } from '../src/lopata/sim/lopata.ts';
import { LOPATA } from '../src/lopata/sim/online.ts';
import type { GameEvent, Input, LopataState } from '../src/lopata/sim/types.ts';

const copy = <T>(it: T): T => JSON.parse(JSON.stringify(it)) as T;
const UP: Input = { ...IDLE_INPUT, up: true };
const hit = (aim: number): Input => ({ ...IDLE_INPUT, hit: true, aim });
const { peek, swing } = RULES;

function running(players = 4): LopataState {
  const state = createLopata(players, 7);
  while (state.phase !== 'play') step(state, []);
  return state;
}
/** Kilka ticków z tymi samymi rozkazami. Oddaje wszystko, co się stało. */
function run(state: LopataState, ticks: number, inputs: readonly Input[] = []): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    step(state, inputs);
    all.push(...state.events);
  }
  return all;
}

test('Łopata: ta sama partia dwa razy daje to samo i przeżywa JSON', () => {
  const play = (json: boolean) => {
    let state = createLopata(6, 21);
    const bots = state.players.map((_, i) => createBot(BOT_SKILLS.normal, i + 1));
    for (let i = 0; i < 5000; i++) {
      if (json && i % 700 === 0) state = copy(state);
      step(state, bots.map((b, id) => botInput(b, state, id)));
    }
    return JSON.stringify(state);
  };
  assert.equal(play(false), play(true));
});

test('Pula rośnie coraz szybciej, a punkty są dopiero po schowaniu', () => {
  const state = running();
  const p = state.players[0]!;
  run(state, peek.rise + 60, [UP]);
  const first = p.pot;
  run(state, 60, [UP]);
  assert.ok(p.pot - first > first, 'druga sekunda daje więcej niż pierwsza');
  assert.equal(p.points, 0);
  const pot = potOf(state, p);
  const events = run(state, peek.hide);
  assert.ok(events.some((e) => e.type === 'bank' && e.points === pot));
  assert.equal(p.points, pot);
  assert.equal(p.pot, 0);
});

test('Trafiony traci całą pulę na rzecz bijącego i chwilę siedzi w dziurze', () => {
  const state = running();
  run(state, 120, [UP]);
  const all = run(state, swing.fly + 1, [UP, hit(0)]);
  const bonk = all.find((e) => e.type === 'bonk');
  assert.ok(bonk?.type === 'bonk' && bonk.lost > 10);
  assert.equal(state.players[1]!.points, bonk.lost + swing.reward);
  assert.equal(state.players[0]!.points, 0);
  run(state, 30, [UP]);
  assert.equal(state.players[0]!.out, 0);
  run(state, RULES.stun, [UP]);
  assert.ok(isOut(state.players[0]!));
});

test('Kto ucieka przed łopatą z dużą pulą, gubi połowę, a zbiera ją bijący', () => {
  const state = running();
  run(state, 120, [UP]);
  run(state, 1, [UP, hit(0)]);
  run(state, swing.fly - peek.hide - 2, [UP]);
  const pot = potOf(state, state.players[0]!);
  const all = run(state, peek.hide + 3);
  const bank = all.find((e) => e.type === 'bank');
  assert.ok(bank?.type === 'bank' && bank.dropped > 3 && bank.points + bank.dropped >= pot);
  const scoop = all.find((e) => e.type === 'scoop');
  assert.ok(scoop?.type === 'scoop' && scoop.player === 1 && scoop.points === bank.dropped);
  assert.deepEqual(state.players.map((p) => p.points), [bank.points, bank.dropped, 0, 0]);
  assert.ok(!all.some((e) => e.type === 'miss'));
  assert.equal(state.players[1]!.openUntil - state.players[1]!.landAt, swing.scoop);
});

test('Mała pula nic nie gubi, a bijący stoi za pudło na widoku', () => {
  const state = running();
  run(state, 60, [UP]);
  run(state, 1, [UP, hit(0)]);
  run(state, 12, [UP]);
  const all = run(state, swing.fly - 11);
  const bank = all.find((e) => e.type === 'bank');
  assert.ok(bank?.type === 'bank' && bank.dropped === 0 && bank.points < swing.fat);
  const miss = all.find((e) => e.type === 'miss');
  assert.ok(miss?.type === 'miss' && miss.late >= 0, 'gra mówi, ile zabrakło');
  run(state, 10);
  assert.ok(isOut(state.players[1]!), 'nie może się schować');
  const revenge = run(state, swing.fly + 1, [hit(1)]);
  assert.ok(revenge.some((e) => e.type === 'bonk' && e.target === 1));
});

test('Gdy bijący sam oberwie w locie, zgubione punkty wracają', () => {
  const state = running();
  run(state, 110, [UP]);
  run(state, 12, [UP, IDLE_INPUT, hit(1)]);
  run(state, 1, [UP, hit(0), hit(1)]);
  const before = state.players[0]!.points;
  const all = run(state, swing.fly + 4);
  const bank = all.find((e) => e.type === 'bank' && e.player === 0);
  assert.ok(bank?.type === 'bank' && bank.dropped > 0);
  assert.ok(all.some((e) => e.type === 'bonk' && e.target === 1));
  assert.equal(state.players[0]!.points - before, bank.points + bank.dropped);
  assert.ok(state.spill.every((n) => !n));
});

test('Hełm na kiju: nabrany stoi dłużej, a właściciel dostaje punkty', () => {
  const state = running();
  state.players[0]!.nextDecoy = 0;
  run(state, 1, [{ ...IDLE_INPUT, decoy: true }]);
  assert.ok(hasDecoy(state, state.players[0]!));
  const all = run(state, swing.fly + 1, [IDLE_INPUT, hit(0)]);
  assert.ok(all.some((e) => e.type === 'fooled' && e.player === 1 && e.target === 0));
  assert.equal(state.players[0]!.points, RULES.decoy.reward);
  assert.equal(state.players[1]!.openUntil - state.tick, swing.fooled);
  run(state, 1, [{ ...IDLE_INPUT, decoy: true }]);
  assert.ok(!hasDecoy(state, state.players[0]!), 'następny dopiero po przerwie');
});

test('Dwie łopaty naraz: pierwsza zabiera pulę, a druga nie jest pudłem', () => {
  const state = running();
  run(state, 120, [UP]);
  run(state, 1, [UP, hit(0)]);
  run(state, 2, [UP]);
  const all = [...run(state, 1, [UP, IDLE_INPUT, hit(0)]), ...run(state, swing.fly + 2, [UP])];
  assert.equal(all.filter((e) => e.type === 'bonk').length, 1);
  assert.equal(all.filter((e) => e.type === 'miss').length, 0);
});

test('Garnek ratuje raz, a pula zostaje', () => {
  const state = running();
  state.players[0]!.helmet = true;
  run(state, 120, [UP]);
  const all = run(state, swing.fly + 1, [UP, hit(0)]);
  assert.ok(all.some((e) => e.type === 'helmet'));
  assert.ok(state.players[0]!.pot > 10 && !state.players[0]!.helmet);
});

test('W końcówce wszystko liczy się podwójnie, a gwizdek chowa pulę', () => {
  const state = running();
  state.phaseEndsAt = state.tick + 130;
  const all = run(state, 130, [UP]);
  const bank = all.find((e) => e.type === 'bank');
  assert.ok(bank?.type === 'bank' && bank.points % 2 === 0 && bank.points >= 20);
  assert.equal(state.phase, 'end');
});

test('Boty dogrywają partię w 3, 8 i 16 osób', () => {
  for (const players of [3, 8, 16]) {
    const state = createLopata(players, 50 + players);
    const bots = state.players.map((_, i) => createBot(BOT_SKILLS.normal, i + 9));
    while (state.phase !== 'over') {
      step(state, bots.map((b, id) => botInput(b, state, id)));
      assert.ok(state.tick < 200 * 60);
    }
    assert.equal(Math.min(...placesOf(state)), 1);
    assert.ok(state.players.every((p) => p.points > 20));
  }
});

test('Kto oberwał, mówi dopiero serwer', () => {
  const sure = running();
  run(sure, 150, [UP]);
  run(sure, 1, [UP, hit(0)]);
  const ahead = copy(sure);
  run(ahead, swing.fly, [UP]);
  assert.ok(ahead.players[0]!.stunUntil > 0);
  const shown = LOPATA.view!(ahead, sure);
  assert.equal(shown.players[0]!.stunUntil, 0);
  assert.ok(shown.players[0]!.pot > 10);
  assert.equal(shown.players[1]!.points, 0);
});
