import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUNS } from '../src/snipers/data/guns.ts';
import { RULES } from '../src/snipers/data/rules.ts';
import { flightOf, laneOf, slow } from '../src/snipers/sim/flight.ts';
import type { Bullet } from '../src/snipers/sim/types.ts';
import { extend, landed, reachOf, spotOf, startTracer, type Point } from '../src/snipers/ui/tracer.ts';

const PLAYERS = 8;
const LANE = laneOf(0, PLAYERS);

/** Rysuje jeden strzał klatka po klatce, po cztery na tick. Wylot lufy jest pod linią celowania, tak jak w lunecie. */
function shoot(gun: number, aim: { x: number; z: number }, { wind = 0, from = 1, until = 60 } = {}) {
  const { speed } = GUNS[gun]!;
  const muzzle: Point = { x: LANE + aim.x * 3.2, y: 3.2, z: RULES.eye + (aim.z - 0.03) * 3.2 };
  const b: Bullet = { id: 0, player: 0, gun, x: LANE, y: 0, z: RULES.eye, vx: aim.x * speed, vy: speed, vz: (aim.z + flightOf(gun).zero) * speed };
  const drawn: { at: number; spot: Point; real: number; mils: { x: number; z: number } }[] = [];
  let tracer: ReturnType<typeof startTracer> | null = null;
  for (let tick = 1; tick <= until; tick++) {
    const before = b.y;
    slow(b, GUNS[gun]!, wind);
    b.x += b.vx / 60;
    b.y += b.vy / 60;
    b.z += b.vz / 60;
    if (tick < from) continue;
    tracer ??= startTracer(b, PLAYERS, tick, muzzle);
    extend(tracer, b);
    for (let i = 0; i < 4; i++) {
      const at = tick - 1 + i / 4;
      const spot = spotOf(tracer, reachOf(tracer, at));
      drawn.push({ at, spot, real: before + ((b.y - before) * i) / 4, mils: { x: ((spot.x - LANE) / spot.y - aim.x) * 1000, z: ((spot.z - RULES.eye) / spot.y - aim.z) * 1000 } });
    }
  }
  return { tracer: tracer!, drawn, muzzle };
}

test('pocisk wychodzi z wylotu lufy, także przy celowaniu w bok', () => {
  for (const [gun] of GUNS.entries()) for (const x of [-0.3, 0, 0.17]) {
    const { drawn, muzzle } = shoot(gun, { x, z: 0.02 });
    const { spot } = drawn[0]!;
    assert.ok(Math.hypot(spot.x - muzzle.x, spot.y - muzzle.y, spot.z - muzzle.z) < 0.001, `broń ${gun}: ${JSON.stringify(spot)}`);
    // Do krzyża idzie prosto w górę. Dawniej wpadał z boku i się łamał.
    for (const { mils, at } of drawn.slice(0, 24)) assert.ok(Math.abs(mils.x) < 0.5, `broń ${gun}, tick ${at}: ${mils.x} w bok`);
  }
});

test('pocisk nie przeskakuje między klatkami', () => {
  for (const [gun] of GUNS.entries()) {
    const { drawn } = shoot(gun, { x: 0.1, z: 0.01 }, { wind: 5 });
    drawn.slice(1).forEach(({ mils, spot, at }, i) => {
      const last = drawn[i]!;
      assert.ok(spot.y >= last.spot.y, 'pocisk nie może się cofać');
      // Od lufy do krzyża jest 30 tysięcznych, więc nawet najszybszy krok to mały kawałek tej drogi.
      assert.ok(Math.hypot(mils.x - last.mils.x, mils.z - last.mils.z) < 5, `broń ${gun}, tick ${at}: skok o ${Math.hypot(mils.x - last.mils.x, mils.z - last.mils.z)}`);
    });
  }
});

test('zanim pocisk doleci do pierwszego celu, jest tam, gdzie w zasadach', () => {
  const near = RULES.rows[0].far * (1 - RULES.deep) - RULES.rows[0].spread;
  for (const [gun] of GUNS.entries()) {
    const { drawn } = shoot(gun, { x: 0, z: 0 });
    for (const { spot, real } of drawn) if (real >= near) assert.ok(Math.abs(spot.y - real) < 0.01, `broń ${gun}: ${spot.y} zamiast ${real}`);
  }
});

test('spóźniony cudzy pocisk też wychodzi z lufy i dogania swój', () => {
  const { drawn, muzzle } = shoot(0, { x: 0.05, z: 0 }, { from: 9 });
  assert.ok(Math.abs(drawn[0]!.spot.y - muzzle.y) < 0.001);
  const last = drawn.at(-1)!;
  assert.ok(Math.abs(last.spot.y - last.real) < 0.01);
});

test('smuga kończy się tam, gdzie pocisk uderzył', () => {
  const { tracer } = shoot(0, { x: 0, z: 0 }, { until: 12 });
  const end = tracer.path.at(-1)!;
  tracer.over = true;
  tracer.reach = reachOf(tracer, 200);
  assert.ok(Math.abs(tracer.reach - end.y) < 0.01);
  assert.ok(landed(tracer));
});
