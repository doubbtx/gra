import { flail, pair, squatPose, stance, type Stand } from '../../ui/moves.ts';

/**
 * Ruchy dwunastu sportów. Czyste funkcje: liczby na wejściu, poza na wyjściu.
 * Na razie są najprostsze z możliwych. Zlecenie: docs/ANIMACJE-OLIMPIADA.md. Nazwy, argumenty i typ `Move` zostają.
 */
export type Move = Stand & {
  /** O ile metrów cała postać jest nad podłożem. */
  up: number;
  /** Obrót całej postaci wokół środka ciała, w radianach: do przodu i na bok. */
  pitch: number;
  roll: number;
};
const move = (pose: Stand, up = 0, pitch = 0, roll = 0): Move => ({ ...pose, up, pitch, roll });
const wave = (phase: number) => Math.sin(phase * Math.PI * 2);

/** Sprint. `stride` to ułamek dwóch kroków, `speed` od 0 do 1, a `trip` od 0 do 1 to potknięcie. */
export function sprintPose(stride: number, speed: number, trip = 0, _calm = false): Move {
  const swing = wave(stride) * speed;
  return move({ hands: [{ x: -0.5, y: 1.2 + swing * 0.3, z: 0.3 + swing * 0.3 }, { x: 0.5, y: 1.2 - swing * 0.3, z: 0.3 - swing * 0.3 }], body: { lean: 0.2 * speed + 0.5 * trip } });
}
/** Chód sportowy: biodra na boki, łokcie wysoko, jedna noga zawsze na ziemi. `strain` od 0 do 1: zaraz zacznie biec i dostanie kartkę. */
export function walkPose(stride: number, strain: number, _calm = false): Move {
  const swing = wave(stride);
  return move({ hands: [{ x: -0.55, y: 1.35, z: 0.25 + swing * 0.25 }, { x: 0.55, y: 1.35, z: 0.25 - swing * 0.25 }], body: { roll: swing * 0.14, lean: 0.1 * strain } });
}
/** Generał w stroju konia. `air` od 0 do 1 to lot nad przeszkodą, a poza lotem -1. `hit` od 0 do 1: zawadził o drążek. */
export function horsePose(stride: number, air: number, hit = 0, _calm = false): Move {
  const up = air < 0 ? Math.abs(wave(stride)) * 0.12 : 4 * air * (1 - air) * 1.3;
  return move({ hands: pair(0.3, 1.15, 0.6), body: { lean: 0.15 + 0.4 * hit } }, up, air < 0 ? 0 : (air - 0.5) * 0.7);
}
/** Skok o tyczce. `k` od 0 do 1 to postęp etapu: bieg, zgięcie tyczki, lot nad poprzeczką, spadanie na materace, leżenie. */
export function vaultPose(stage: 'run' | 'bend' | 'fly' | 'fall' | 'lie', k: number, _calm = false): Move {
  if (stage === 'run') return move({ hands: [{ x: -0.5, y: 1.1, z: -0.1 }, { x: -0.3, y: 1.3, z: 0.5 }], body: { lean: 0.15 } });
  if (stage === 'bend') return move({ hands: [{ x: -0.2, y: 2, z: 0.4 }, { x: -0.1, y: 1.7, z: 0.5 }], body: {} }, 0, -1.2 * k);
  if (stage === 'fly') return move({ hands: pair(0.5, 1.9, 0.2), body: {} }, 0, -1.2 - 1.8 * k);
  const wild = flail(k);
  return move({ hands: pair(0.8, 1.6, 0), body: {}, legs: wild.legs }, 0, stage === 'lie' ? -Math.PI / 2 : -3);
}
/** Rzut kotłem na łańcuchu. `speed` od 0 do 1: im szybciej się kręci, tym mocniej się odchyla. `thrown` to sekundy od puszczenia, przed puszczeniem -1. */
export function hammerPose(speed: number, thrown: number, _calm = false): Move {
  return move({ hands: pair(0.1, 1.3, thrown < 0 ? 0.9 : 0.6), body: { lean: thrown < 0 ? -0.35 * speed : 0.3 } });
}
/** Ciężary. `height` od 0 (na ziemi) do 1 (nad głową), `tilt` od -1 do 1 to przechył sztangi, a `strain` od 0 do 1 wysiłek. */
export function liftPose(height: number, tilt: number, _strain = 0, _calm = false): Move {
  const sink = 0.4 * (1 - Math.min(1, height * 2));
  return move({ hands: [{ x: -0.65, y: 0.5 + 1.6 * height - tilt * 0.15, z: 0.4 }, { x: 0.65, y: 0.5 + 1.6 * height + tilt * 0.15, z: 0.4 }], body: { sink, lean: 0.5 * (1 - height), roll: tilt * 0.12 }, legs: stance(sink, 0, 0.3) }, 0, 0, tilt * 0.08);
}
/** Dziecięcy składak. `turn` to ułamek obrotu korby, `speed` od 0 do 1. Siedzi, kolana na boki. */
export function bikePose(turn: number, speed: number, _calm = false): Move {
  const side = wave(turn);
  return move({ hands: pair(0.35, 1.15, 0.65), body: { lean: 0.25 + 0.3 * speed, roll: side * 0.06 }, legs: stance(0.3 + side * 0.08, 0.1, 0.5) }, 0.35);
}
/** Skoki narciarskie. `k` od 0 do 1 to postęp etapu, a `tilt` od -1 do 1 przechył w locie. */
export function skiPose(stage: 'crouch' | 'jump' | 'fly' | 'land' | 'crash', k: number, tilt = 0, _calm = false): Move {
  if (stage === 'crouch') return move({ ...squatPose(0.8), hands: pair(0.45, 0.8, -0.4) });
  if (stage === 'jump') return move({ hands: pair(0.5, 0.9, -0.3), body: { lean: 0.3 } }, 0, 0.6 * k);
  if (stage === 'fly') return move({ hands: pair(0.55, 0.8, -0.2), body: {} }, 0, 1, tilt * 0.5);
  if (stage === 'land') return move({ hands: pair(0.95, 1.5, 0), body: { sink: 0.25 * (1 - k) }, legs: stance(0.25 * (1 - k), 0.3) });
  return move({ hands: pair(0.8, 1.6, 0), body: {}, legs: flail(k).legs }, 0, k * 9, k * 2);
}
/** Kraul. `stroke` to ułamek dwóch ruchów rękami, a `bad` od 0 do 1 to ruch nie w porę. Postać leży na wodzie, twarzą w dół. */
export function swimPose(stroke: number, bad = 0, _calm = false): Move {
  const arm = (k: number) => ({ x: 0.5, y: 1.4 + 0.7 * wave(k), z: 0.5 * wave(k + 0.25) });
  const [a, b] = [arm(stroke), arm(stroke + 0.5)];
  return move({ hands: [{ ...a, x: -a.x }, b], body: { roll: wave(stroke) * 0.2 + bad * 0.2 } }, 0, Math.PI / 2);
}
/** Skoki do wody: stanie na desce, kulka w saltach i wyprost. Salta kręci gra, więc `pitch` zostaje zerem. */
export function divePose(stage: 'stand' | 'tuck' | 'open', k: number, _calm = false): Move {
  if (stage === 'tuck') return move({ ...squatPose(k), hands: pair(0.3, 0.7, 0.55) });
  return move({ hands: pair(stage === 'open' ? 0.12 : 0.6, 1 + 1.1 * k, 0.1), body: {} });
}
/** Wstążka. `side` to strona ostatniego machnięcia: -1, 1 albo 0. `since` to sekundy od niego. `tangled` od 0 do 1: zaplątał się. */
export function ribbonPose(side: -1 | 0 | 1, since: number, tangled = 0, _calm = false): Move {
  const k = Math.max(0, 1 - since * 2.5) * side;
  return move({ hands: [{ x: -0.45 + k * 0.5, y: 1.9, z: 0.3 }, { x: 0.75, y: 1.5, z: 0 }], body: { roll: k * 0.2, twist: k * 0.5 - tangled } });
}
/** Szermierka w durszlaku. `since` to sekundy od początku ruchu. */
export function fencePose(stage: 'guard' | 'left' | 'right' | 'hit', since: number, _calm = false): Move {
  const k = stage === 'left' || stage === 'right' ? Math.max(0, 1 - since * 2) : 0;
  const side = stage === 'left' ? -1 : 1;
  return move({ hands: [{ x: -0.35 - side * 0.3 * k, y: 1.3, z: 0.6 + 0.4 * k }, { x: 0.5, y: 1.8, z: -0.4 }], body: { lean: stage === 'hit' ? -0.4 : 0.35 * k }, legs: stance(0.12 + 0.15 * k, 0.25 + 0.2 * k) });
}
