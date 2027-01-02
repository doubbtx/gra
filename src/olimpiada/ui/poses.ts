import type { Mood } from '../../ui/face.ts';
import { flail, HIP, pair, stance, type Body, type Hands, type Legs, type Limb, type Stand } from '../../ui/moves.ts';

/**
 * Ruchy dwunastu sportów. Czyste funkcje: liczby na wejściu, poza na wyjściu. Opis żartów: docs/ANIMACJE-OLIMPIADA.md.
 * Minę do ruchu daje `faceOf`, a to, dokąd patrzy szpada i kijek ze wstążką, `fenceWay` i `ribbonWay`.
 */
export type Move = Stand & {
  /** O ile metrów cała postać jest nad podłożem. */
  up: number;
  /** Obrót całej postaci wokół środka ciała, w radianach: do przodu i na bok. */
  pitch: number;
  roll: number;
};
type Spot = readonly [x: number, y: number, z: number];
const move = (pose: Stand, up = 0, pitch = 0, roll = 0): Move => ({ ...pose, up, pitch, roll });
const TAU = Math.PI * 2;
const wave = (phase: number) => Math.sin(phase * TAU);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Łagodne przejście od 0 do 1 między chwilami `a` i `b`. */
const span = (v: number, a: number, b: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const two = (right: Spot, left: Spot): Hands => [{ x: right[0], y: right[1], z: right[2] }, { x: left[0], y: left[1], z: left[2] }];
/** Jedna stopa `lift` metrów nad ziemią i `z` przed biodrem. Wyżej niż 46 cm kolano już się nie złoży. */
const foot = (sink: number, z: number, lift = 0, out = 0, wide = 0, fore = 0): Limb => ({ ...stance(Math.min(0.46, sink + lift), z, out)[1], wide, fore });
const both = (one: (s: number, i: number) => Limb): Legs => [one(-1, 0), one(1, 1)];
/** Noga w kroku: pół cyklu stoi i odpycha ziemię do tyłu, pół leci do przodu. */
function stepped(phase: number, sink: number, long: number, high: number, out = 0): Limb {
  const p = phase - Math.floor(phase);
  // Brzuch zasłania pół kroku, więc cała noga wychodzi jeszcze spod niego w przód i w tył.
  const reach = long * 0.9;
  if (p < 0.5) return foot(sink, long * (1 - 4 * p), 0, out, 0, reach * (1 - 4 * p));
  const k = (p - 0.5) * 2;
  return foot(sink, long * (2 * k - 1), high * Math.sin(k * Math.PI), out, 0, reach * (2 * k - 1));
}
/** Dłoń w miejscu liczonym od podeszew, przeliczona na pochylony tułów, bo ręce chodzą razem z nim. */
function fixed(x: number, y: number, z: number, lean: number, sink: number): Spot {
  const [dy, c, s] = [y - HIP + sink, Math.cos(lean), Math.sin(lean)];
  return [x, HIP + dy * c + z * s, -dy * s + z * c];
}

/** Sprint. `stride` to ułamek dwóch kroków, `speed` od 0 do 1, a `trip` od 0 do 1 to potknięcie. */
export function sprintPose(stride: number, speed: number, trip = 0, calm = false): Move {
  const swing = wave(stride) * speed * (1 - trip);
  const wild = trip > 0 ? flail(stride * 0.5) : null;
  const [lean, sink] = [0.05 + 0.24 * speed + 0.35 * trip, 0.07 + 0.05 * speed];
  // Pięści chodzą od biodra aż pod brodę.
  const pump = (s: number): Spot => [s * (0.5 - 0.1 * s * swing), 1.14 - s * swing * 0.34, 0.16 - s * swing * 0.46];
  return move({
    hands: two(pump(-1), pump(1)).map((hand, i) => wild && hand ? { x: mix(hand.x, wild.hands[i]![0], trip), y: mix(hand.y, 1.75 + 0.2 * wave(stride * 2 + i / 2), trip), z: mix(hand.z, 0.55, trip) } : hand) as unknown as Hands,
    body: { lean, twist: swing * 0.24, roll: calm ? 0 : swing * 0.07, nod: -0.55 * lean - 0.25 * trip, turn: -swing * 0.2, sink },
    legs: both((_, i) => stepped(stride + i * 0.5, sink, 0.06 + 0.2 * speed, 0.05 + 0.29 * speed + 0.1 * trip)),
  }, calm ? 0 : Math.abs(wave(stride)) * 0.1 * speed, calm ? 0 : trip * 0.3);
}

/** Chód sportowy: biodra na boki, łokcie wysoko, jedna noga zawsze na ziemi. `strain` od 0 do 1: zaraz zacznie biec i dostanie kartkę. */
export function walkPose(stride: number, strain: number, calm = false): Move {
  const swing = wave(stride);
  const shake = calm ? 0 : strain * strain;
  const [buzz, rattle] = [wave(stride * 11) * shake, wave(stride * 13 + 0.3) * shake];
  const roll = swing * (0.2 + 0.08 * strain);
  return move({
    hands: two([-0.6 + rattle * 0.05, 1.28 + swing * 0.1 + buzz * 0.06, 0.2 + swing * 0.36], [0.6 + buzz * 0.05, 1.28 - swing * 0.1 + rattle * 0.06, 0.2 - swing * 0.36]),
    // Dzwon kiwa się pod spodem, a głowa zostaje prosto i patrzy w metę.
    body: { roll: roll + buzz * 0.045, twist: swing * 0.3, lean: 0.03 + 0.14 * strain + rattle * 0.035, tilt: -roll * 0.95 + rattle * 0.06, turn: -swing * 0.3, nod: -0.1 - 0.1 * strain, neck: 0.03 + 0.05 * strain, sink: 0.03 },
    legs: both((_, i) => stepped(stride + i * 0.5, 0.03, 0.17 + 0.03 * strain, 0.07 + 0.05 * strain)),
  });
}

/** Generał w stroju konia. `air` od 0 do 1 to lot nad przeszkodą, a poza lotem -1. `hit` od 0 do 1: zawadził o drążek. */
export function horsePose(stride: number, air: number, hit = 0, calm = false): Move {
  const flying = air >= 0;
  const beat = wave(stride);
  // Dwa stuknięcia kokosów na cykl, po jednym na kopyto.
  const clap = flying ? 1 : Math.abs(wave(stride));
  const gap = 0.24 + 0.2 * clap;
  const tuck = flying ? span(air, 0, 0.2) * (1 - span(air, 0.78, 1)) : 0;
  const sink = flying ? 0.05 : 0.09 + 0.05 * Math.abs(beat);
  const hands = two([-gap - 0.5 * hit, 1.36 + beat * 0.09 + 0.3 * hit, 0.5], [gap + 0.5 * hit, 1.36 - beat * 0.09 + 0.3 * hit, 0.5]);
  return move({
    hands: flying ? pair(0.3 + 0.5 * hit, 1.5 + 0.2 * tuck, 0.46) : hands,
    body: { lean: 0.06 + (calm ? 0 : beat * 0.07) + 0.28 * hit, nod: flying ? -0.2 : -beat * 0.08, neck: 0.1 * tuck, sink, tilt: hit * 0.3 },
    // Galop: jedna noga prowadzi, druga goni ją o ćwierć kroku.
    legs: flying ? both((s) => foot(sink, 0.02 + 0.1 * tuck, 0.36 * tuck, 0.25, 0.03 * s * s, 0.08 * tuck)) : both((_, i) => stepped(stride + i * 0.28, sink, 0.22, 0.2)),
  }, flying ? 4 * air * (1 - air) * 1.3 : calm ? 0 : Math.abs(beat) * 0.12, calm ? 0 : flying ? -0.5 + 0.78 * air + 0.12 * hit : beat * 0.05, calm ? 0 : hit * 0.14);
}

/** O tyle niżej jest środek ciała kogoś, kto leży, niż kogoś, kto stoi. */
const LOW = 0.35;
/** Jaką część spadania zajmuje wiszenie w powietrzu. Przez ten czas nogi wiosłują, a on się rozgląda. */
export const HANG = 0.34;
/** Skok o tyczce. `k` od 0 do 1 to postęp etapu: bieg, zgięcie tyczki, lot nad poprzeczką, spadanie na materace, leżenie. */
export function vaultPose(stage: 'run' | 'bend' | 'fly' | 'fall' | 'lie', k: number, calm = false): Move {
  const deep = calm ? -1.5 : -2.9;
  if (stage === 'run') {
    const stride = k * 6;
    const beat = wave(stride);
    return move({
      hands: two([-0.62, 0.98 + beat * 0.03, -0.12], [-0.34, 1.22 + beat * 0.03, 0.56]),
      body: { lean: 0.14, twist: -0.3, turn: 0.3, nod: -0.15, sink: 0.08, roll: calm ? 0 : beat * 0.05 }, legs: both((_, i) => stepped(stride + i * 0.5, 0.08, 0.22, 0.26)),
    }, calm ? 0 : Math.abs(beat) * 0.07);
  }
  if (stage === 'bend') {
    const lift = span(k, 0.1, 0.9);
    return move({
      hands: two([-0.16, 1.5 + 0.48 * span(k, 0, 0.2), 0.42], [-0.1, 1.3 + 0.36 * span(k, 0, 0.2), 0.56]),
      body: { lean: 0.25 * lift, nod: 0.25 * lift, neck: 0.06, sink: 0.03 },
      // Najpierw idzie kolano, potem obie nogi pod brodę.
      legs: [foot(0.03, 0.12 + 0.12 * lift, 0.34 * span(k, 0, 0.35), 0.2, 0, 0.14 * lift), foot(0.03, mix(-0.2, 0.24, lift), 0.34 * lift, 0.2, 0, 0.14 * lift)],
    }, 0, -1.2 * k);
  }
  if (stage === 'fly') {
    const open = span(k, 0.1, 0.55);
    return move({
      hands: two([mix(-0.16, -0.62, span(k, 0.45, 1)), mix(1.98, 1.72, k), 0.34], [mix(-0.1, 0.72, span(k, 0.3, 0.9)), mix(1.66, 1.8, k), mix(0.56, 0.2, k)]),
      body: { lean: 0.25 * (1 - open) - 0.16 * open, nod: 0.25 - 0.5 * k, neck: 0.06 },
      legs: both((_, i) => foot(0.03 + 0.01 * i, 0.24 * (1 - open), 0.34 * (1 - open) + 0.1 * span(k, 0.6, 1) * i, 0.2, 0, 0.14 * (1 - open))),
    }, 0, mix(-1.2, deep, span(k, 0, 0.85)));
  }
  if (stage === 'fall') {
    // Chwila zawieszenia: patrzy w lewo, w prawo, a potem już wie.
    const hang = 1 - span(k, HANG * 0.9, HANG * 1.25);
    const wild = flail(calm ? 0.1 : Math.max(0, k - HANG) * 1.6);
    const paddle = wave(k * 7);
    const look = k < HANG * 0.45 ? 1 : -1;
    return move({
      hands: [0, 1].map((i) => ({ x: (i ? 1 : -1) * mix(0.95, 0.72, hang), y: mix(wild.hands[i]![1] + 0.35, 1.15 + (i ? paddle : -paddle) * 0.12, hang), z: mix(0.25, 0.5, hang) })) as unknown as Hands,
      body: { turn: calm ? 0 : look * 0.75 * hang * span(k, 0.03, 0.08), nod: mix(-0.35, 0.2, hang), neck: 0.12 * hang + 0.04 },
      legs: hang > 0.5 ? both((s) => foot(0.05, 0.1 * paddle * s, 0.14 + 0.1 * paddle * s, 0.2)) : wild.legs,
    }, 0, mix(deep, calm ? -1.5 : -2.1, span(k, HANG, 1)));
  }
  // Leży jak placek, tylko jedna noga jeszcze drga.
  const twitch = calm ? 0 : Math.max(0, 1 - k * 1.4) * wave(k * 5);
  return move({ hands: pair(1.0, 1.45, 0.05), body: { nod: -0.1, tilt: 0.25, squash: 0.1 * (1 - span(k, 0, 0.2)) }, legs: both((_, i) => ({ thigh: -0.12 - (i ? 0.35 * Math.abs(twitch) : 0), knee: 0.15, ankle: 0.3, out: 0.55, wide: 0.08 })) }, -LOW, -Math.PI / 2);
}

/** O ile radianów generał sam kręci się jeszcze po puszczeniu kotła: dwa obroty, coraz wolniej. Gra dodaje to do jego obrotu. */
export const hammerSpin = (thrown: number): number => (thrown < 0 ? 0 : 2 * TAU * (1 - (1 - clamp(thrown / 1.3)) ** 2));
/** Rzut kotłem na łańcuchu. `speed` od 0 do 1: im szybciej się kręci, tym mocniej się odchyla. `thrown` to sekundy od puszczenia, przed puszczeniem -1. */
export function hammerPose(speed: number, thrown: number, calm = false): Move {
  if (thrown < 0) {
    // Do połowy on kręci kotłem. Potem kocioł nim: ręce wyciągnięte, pięty w powietrzu, czapka ledwo się trzyma.
    const dragged = span(speed, 0.5, 1);
    const sink = 0.1 + 0.12 * speed * (1 - dragged);
    const lean = -0.42 * span(speed, 0, 0.6) * (1 - dragged) + 0.34 * dragged;
    return move({
      hands: two([-0.11, 1.12 + 0.2 * dragged, 0.84 + 0.1 * dragged], [0.11, 1.12 + 0.2 * dragged, 0.84 + 0.1 * dragged]),
      body: { lean, nod: -0.5 * lean, neck: 0.16 * dragged, sink, cap: calm ? 0 : 0.08 * dragged },
      legs: both((_, i) => foot(sink, mix(0.1, i ? -0.3 : -0.16, dragged), (i ? 0.2 : 0.02) * dragged, 0.45 * (1 - dragged), 0.1)),
    }, 0, calm ? 0 : 0.1 * dragged);
  }
  // Kocioł już leci, a on jeszcze nie przestał. Na końcu szuka ziemi.
  const turning = 1 - span(thrown, 0.9, 1.4);
  const drunk = calm ? 0 : Math.sin(thrown * 5.2) * 0.2 * (1 - turning) * (1 - span(thrown, 2.4, 3.2));
  return move({
    hands: pair(mix(0.62, 1.0, turning), mix(1.0, 1.45, turning), mix(0.4, 0.1, turning)),
    body: { lean: 0.1 * turning, roll: drunk, tilt: -drunk * 1.4, neck: 0.05 * turning, sink: 0.06 },
    legs: [foot(0.06, 0, 0, 0.3, 0.08), foot(0.06, -0.12 * turning, 0.24 * turning, 0.3, 0.1)],
  });
}

/**
 * Ciężary. `height` od 0 (na ziemi) do 1 (nad głową), `tilt` od -1 do 1 to przechył sztangi, a `strain` od 0 do 1 wysiłek.
 * `seconds` to dowolny zegar: bez niego kolana nie drżą i nie ma dreptania.
 */
export function liftPose(height: number, tilt: number, strain = 0, calm = false, seconds = 0): Move {
  const h = clamp(height);
  const shake = calm ? 0 : strain * Math.sin(seconds * 47);
  const quake = calm ? 0 : strain * Math.sin(seconds * 38 + 1);
  // Przysiad przy ziemi i drugi, gdy wchodzi pod sztangę.
  const under = span(h, 0.42, 0.56) * (1 - span(h, 0.62, 0.95));
  const sink = 0.2 * (1 - span(h, 0, 0.36)) + 0.2 * under + 0.03 * strain + 0.012 * shake;
  const lean = 0.56 * (1 - span(h, 0.05, 0.42)) - 0.16 * under;
  const bar = [0.58 + 1.44 * h, mix(mix(0.76, 0.62, span(h, 0.25, 0.55)), 0.08, span(h, 0.55, 0.95))] as const;
  const hand = (s: number): Spot => fixed(s * 0.66, bar[0] + s * tilt * 0.14 + quake * 0.012, bar[1], lean, sink);
  // Przy przechyle drobi nogami na tę stronę, na którą leci sztanga.
  const patter = calm ? 0 : span(Math.abs(tilt), 0.25, 0.6) * Math.sin(seconds * 21);
  return move({
    hands: two(hand(-1), hand(1)),
    body: { sink, lean, roll: -tilt * 0.15 + shake * 0.012, nod: -0.35 * lean - 0.12 * strain, tilt: tilt * 0.2 + quake * 0.03, neck: -0.07 * strain * (1 - 0.5 * h), squash: 0.05 * strain * span(h, 0.5, 1) },
    legs: both((s) => { const one = foot(sink, 0.03 * s * h, 0.11 * Math.max(0, patter * s), 0.5 + 0.13 * shake * s, 0.08 + 0.05 * Math.abs(tilt)); return { ...one, knee: one.knee + 0.06 * quake * s }; }),
  }, 0, 0, -tilt * 0.07);
}

/** Gdzie generał siedzi na składaku i gdzie kręcą się pedały, w metrach od ziemi i od siodełka. Z tych samych liczb powstaje model. */
export const BIKE = { saddle: 0.5, bars: [0.4, 1.06, 0.86], pedals: { y: 0.27, z: 0.3, r: 0.12, x: 0.34 }, wheel: 0.27, front: 0.84, back: -0.5 } as const;
/** Dziecięcy składak. `turn` to ułamek obrotu korby, `speed` od 0 do 1. Siedzi, kolana na boki. */
export function bikePose(turn: number, speed: number, calm = false): Move {
  const up = 0.06;
  const side = wave(turn);
  const lean = 0.1 + 0.2 * speed;
  const { bars, pedals } = BIKE;
  return move({
    hands: two(fixed(-bars[0], bars[1] - up, bars[2], lean, 0), fixed(bars[0], bars[1] - up, bars[2], lean, 0)),
    body: { lean, roll: calm ? 0 : side * (0.05 + 0.08 * speed), tilt: calm ? 0 : -side * 0.1 * speed, nod: -0.5 * lean, neck: -0.04 * speed },
    legs: both((s) => {
      const a = turn * TAU + (s > 0 ? 0 : Math.PI);
      const fore = 0.16;
      return foot(0, pedals.z + pedals.r * Math.sin(a) - 0.09 - fore, pedals.y + pedals.r * Math.cos(a) + 0.02 - up, 0.5, 0.15, fore);
    }),
  }, up);
}

/** Skoki narciarskie. `k` od 0 do 1 to postęp etapu, a `tilt` od -1 do 1 przechył w locie. */
export function skiPose(stage: 'crouch' | 'jump' | 'fly' | 'land' | 'crash', k: number, tilt = 0, calm = false): Move {
  const crouch = { sink: 0.19, lean: 0.56 };
  if (stage === 'crouch') return move({
    hands: pair(0.5, 1.2, -0.52), body: { ...crouch, nod: -0.55, roll: calm ? 0 : wave(k * 3) * 0.03 }, legs: both(() => foot(crouch.sink, 0.06, 0, 0.15)),
  });
  if (stage === 'jump') {
    const go = span(k, 0, 0.7);
    return move({ hands: pair(0.55, mix(1.2, 0.72, go), mix(-0.52, -0.34, go)), body: { sink: 0.19 * (1 - go), lean: 0.56 * (1 - go), nod: -0.55 * (1 - 0.3 * go), neck: 0.1 * go, squash: -0.07 * Math.sin(Math.PI * clamp(k)) }, legs: both(() => { const one = foot(0.19 * (1 - go), 0.06 * (1 - go), 0, 0.15); return { ...one, ankle: one.ankle - 0.75 * go * k }; }) }, 0, 0.75 * k);
  }
  // Kłoda: prosty jak deska, ręce przy bokach, broda do przodu. Przechył poprawia dłońmi.
  if (stage === 'fly') return move({
    hands: two([-0.62 - 0.35 * Math.max(0, tilt), 0.72 + 0.5 * Math.max(0, tilt), -0.18], [0.62 + 0.35 * Math.max(0, -tilt), 0.72 + 0.5 * Math.max(0, -tilt), -0.18]),
    body: { lean: 0.08, nod: -0.6, neck: 0.12, tilt: -tilt * 0.3 }, legs: both(() => ({ thigh: 0, knee: 0, ankle: -0.78, out: 0.16, wide: 0.02 })),
  }, 0, 1, tilt * 0.5);
  if (stage === 'land') {
    // Telemark: jedno kolano w przód, drugie pod siebie, ręce jak na krzyżu. Potem dumnie się prostuje.
    const rise = span(k, 0.45, 1);
    const sink = 0.06 + 0.13 * (1 - rise) * span(k, -0.25, 0.1);
    const balance = calm ? 0 : wave(k * 2.5) * 0.12 * (1 - rise);
    return move({
      hands: two([-1.02, 1.42 - balance * 1.5, 0.04], [1.02, 1.42 + balance * 1.5, 0.04]), body: { sink, lean: 0.06 - 0.12 * rise, roll: balance, tilt: -balance, nod: -0.14 * rise, neck: 0.08 * rise },
      legs: [foot(sink, -0.26 * (1 - 0.7 * rise), 0, 0.1, 0, -0.16 * (1 - rise)), foot(sink, 0.27 * (1 - 0.7 * rise), 0, 0.1, 0, 0.18 * (1 - rise))],
    });
  }
  const wild = flail(calm ? 0.1 : k * 1.3);
  return move({ hands: two([-0.95, wild.hands[0][1] + 0.3, 0.2], [0.95, wild.hands[1][1] + 0.3, 0.2]), body: { nod: 0.3, twist: calm ? 0 : wave(k * 2) * 0.4 }, legs: wild.legs }, -LOW * clamp(k * 1.5), calm ? mix(0.9, Math.PI / 2, span(k, 0, 0.4)) : k * 9, calm ? 0 : k * 2);
}

/** Kraul. `stroke` to ułamek dwóch ruchów rękami, a `bad` od 0 do 1 to ruch nie w porę. Postać leży na wodzie brzuchem na kaczce, a woda sięga jej do połowy kaczki. */
export function swimPose(stroke: number, bad = 0, calm = false): Move {
  // Kaczka trzyma brzuch na wodzie prawie poziomo, więc on leży na niej jak banan: nogi i głowa sterczą do góry.
  const [ahead, high] = [Math.sin(0.37), Math.cos(0.37)];
  const arm = (k: number, s: number) => {
    const [go, dip] = [0.66 * Math.cos(k * TAU), (0.52 - 0.2 * bad) * Math.sin(k * TAU) - 0.2 * bad];
    return { x: s * (0.5 + 0.35 * bad), y: 1.3 + go * ahead - dip * high, z: 0.14 + go * high + dip * ahead };
  };
  const side = wave(stroke);
  const kick = (i: number) => wave(stroke * 3 + i / 2);
  return move({
    hands: [arm(stroke, -1), arm(stroke + 0.5 - 0.25 * bad, 1)] as Hands,
    body: { lean: -0.15, nod: -0.42 - 0.2 * bad, turn: side * 0.4 * (1 - bad), neck: 0.08 + 0.05 * bad, tilt: bad * 0.35 },
    legs: both((_, i) => ({ thigh: 1.32 + 0.24 * kick(i) + 0.15 * bad, knee: 0.2 + 0.3 * Math.max(0, kick(i)) + 0.5 * bad, ankle: 0.7, out: 0.12 + 0.35 * bad, fore: -0.14 })),
  }, 0, 0.52, calm ? 0 : side * 0.16 + bad * 0.2);
}

/** Skoki do wody: stanie na desce, kulka w saltach i wyprost. Salta kręci gra, więc `pitch` zostaje zerem. */
export function divePose(stage: 'stand' | 'tuck' | 'open', k: number, calm = false): Move {
  if (stage === 'stand') {
    // Wciąga brzuch, staje na palcach i unosi ręce. Kolana wiedzą swoje.
    const t = clamp(k);
    const knock = calm ? 0 : wave(t * 9) * 0.05 * (1 - t);
    return move({
      hands: pair(mix(0.72, 0.2, t), mix(1.05, 2.02, t), mix(0.25, 0.14, t)), body: { squash: -0.08 * t, neck: 0.08 * t, nod: 0.28 * (1 - t) - 0.1 * t, sink: 0.05 * (1 - t) },
      legs: both((s) => foot(0.05 * (1 - t), 0, 0, -0.25 * (1 - t) + knock * 3 * s, knock * s - 0.03)),
    });
  }
  if (stage === 'tuck') {
    const t = span(k, 0, 1);
    return move({ hands: pair(mix(0.3, 0.42, t), mix(1.5, 0.62, t), mix(0.3, 0.7, t)), body: { lean: 0.5 * t, nod: 0.55 * t, neck: -0.08 * t, squash: 0.08 * t }, legs: both(() => foot(0.02, 0.2 * t, 0.4 * t, 0.35 * t, 0.05 * t, 0.2 * t)) });
  }
  const t = span(k, 0, 0.6);
  return move({ hands: pair(mix(0.42, 0.13, t), mix(0.9, 2.05, t), mix(0.6, 0.12, t)), body: { lean: 0.4 * (1 - t), nod: 0.5 * (1 - t) + 0.12 * t, squash: -0.1 * t }, legs: both(() => ({ ...foot(0.02, 0.2 * (1 - t), 0.4 * (1 - t), 0.35 * (1 - t), -0.06 * t), ...(t > 0.9 ? { ankle: 0.7 } : {}) })) });
}

/** Ile trwa machnięcie wstążką. Wychodzi od razu, a wraca powoli. */
const SWEEP = 0.16;
/** Gdzie jest ręka: od -1 do 1. Zaczyna po przeciwnej stronie, mija środek i zostaje z boku. */
const sweep = (side: number, since: number) => (side ? side * (-1 + 2 * (1 - (1 - clamp(since / SWEEP)) ** 3)) * (1 - 0.75 * span(since, 0.35, 1.1)) : 0);
/** Dokąd celuje kijek ze wstążką, w układzie generała. */
export function ribbonWay(side: -1 | 0 | 1, since: number, tangled = 0, tall: -1 | 0 | 1 = 0): Spot {
  const at = sweep(side, since);
  return [at * 0.9, mix(tall ? 0.3 + 0.8 * sweep(tall, since) : 0.8 - 0.35 * Math.abs(at), -0.2, tangled), 0.55];
}
/** Wstążka. `side` to strona ostatniego machnięcia: -1, 1 albo 0, a `tall` to samo w dół i w górę. `since` to sekundy od niego. `tangled` od 0 do 1: zaplątał się. */
export function ribbonPose(side: -1 | 0 | 1, since: number, tangled = 0, calm = false, tall: -1 | 0 | 1 = 0): Move {
  const at = sweep(side, since);
  // W górę wspina się na palce, a w dół przysiada.
  const rise = sweep(tall, since) * (1 - clamp(tangled));
  const dip = 0.16 * Math.max(0, -rise);
  const t = clamp(tangled);
  const sway = calm ? 0 : Math.sin(since * 2.4) * 0.05 * (1 - t);
  const free = 1 - t;
  // Stoi na nodze po tej stronie, na którą macha, a druga idzie do góry jak u łabędzia.
  const up = side > 0 ? 0 : 1;
  const high = free * (side ? 0.45 + 0.55 * span(since, 0, 0.14) * (1 - span(since, 0.7, 1.3)) : 0.45);
  const hop = calm ? 0 : t * Math.abs(Math.sin(since * 9)) * 0.06;
  return move({
    hands: two([mix(-0.28 + at * 0.52, -0.5, t), mix(1.95 - 0.28 * Math.abs(at) + (tall ? 0.34 * rise - 0.3 : 0), 0.95, t), mix(0.42, 0.3, t)], [mix(0.92 - 0.15 * at, 0.5, t), mix(1.62 + 0.16 * at + sway, 0.95, t), mix(-0.1, 0.3, t)]),
    body: { lean: 0.3 * high, twist: -at * 0.35 * free, roll: -at * 0.16 * free + sway, nod: -0.28 * high + 0.25 * t, turn: at * 0.3 * free, tilt: at * 0.24 * free, neck: 0.08 * free - 0.03 * t, sink: 0.02 + dip, squash: -0.03 * t },
    legs: both((_, i) => (i === up && high > 0.02 ? { thigh: 1.25 * high, knee: 0.75 * high, ankle: 0.8 * high, out: 0.35 * high, wide: 0.06 * high } : foot(0.02 + dip, 0, 0, free * 0.45, -0.06 * t))),
  }, hop + (calm ? 0 : 0.14 * Math.max(0, rise)));
}

/** Dokąd celuje szpada, w układzie generała. Cięcie mija czoło rywala łukiem. */
export function fenceWay(stage: 'guard' | 'left' | 'right' | 'hit', since: number): Spot {
  if (stage === 'hit') return [-0.5, 0.9, -0.1];
  if (stage === 'guard') return [0.12, 0.34, 0.95];
  const side = stage === 'left' ? 1 : -1;
  const cut = 1 - (1 - clamp(since / 0.14)) ** 3;
  const home = span(since, 0.28, 0.55);
  return [mix(side * mix(0.95, -0.1, cut), 0.12, home), mix(mix(0.75, 0.12, cut), 0.34, home), 0.95];
}
/** Szermierka w durszlaku. `since` to sekundy od początku ruchu. */
export function fencePose(stage: 'guard' | 'left' | 'right' | 'hit', since: number, calm = false): Move {
  // Lewa ręka z tyłu w górze, jak na obrazku w podręczniku.
  const back: Spot = [0.62, 1.86, -0.28];
  if (stage === 'hit') {
    const daze = 1 - span(since, 0.5, 1.1);
    const snap = span(since, -0.05, 0.07) * daze;
    const wobble = calm ? 0 : Math.sin(since * 16) * 0.16 * daze;
    return move({
      hands: two([-0.72 - 0.15 * snap, 1.3 + 0.35 * snap, 0.32], [mix(back[0], 0.9, snap), mix(back[1], 1.55, snap), mix(back[2], 0.25, snap)]),
      body: { lean: -0.38 * snap, nod: -0.25 * snap, tilt: wobble, roll: wobble * 0.5, neck: -0.09 * snap, sink: 0.1 }, legs: [foot(0.1, -0.22, 0, 0.3), foot(0.1, 0.16 + 0.1 * snap, 0.17 * snap, 0.2)],
    });
  }
  if (stage === 'guard') {
    const bob = calm ? 0 : Math.sin(since * 6.5);
    const sink = 0.13 + 0.025 * bob;
    return move({ hands: two([-0.34, 1.24 + 0.03 * bob, 0.68], back), body: { sink, twist: 0.28, turn: -0.28, lean: 0.06 }, legs: [foot(sink, 0.17, 0, 0.15, 0, 0.08), foot(sink, -0.2, 0, 0.7)] });
  }
  // Wypad jest gotowy od razu, a powrót trwa.
  const k = span(since, -0.06, 0.09) * (1 - span(since, 0.28, 0.55));
  const side = stage === 'left' ? 1 : -1;
  const cut = 1 - (1 - clamp(since / 0.14)) ** 3;
  const sink = 0.13 + 0.15 * k;
  return move({
    hands: two([mix(-0.34, -0.3 + side * mix(0.4, -0.06, cut), k), mix(1.24, 1.42, k), mix(0.68, 0.98, k)], [back[0] + 0.15 * k, back[1] - 0.42 * k, back[2] - 0.12 * k]),
    body: { sink, lean: 0.06 + 0.34 * k, twist: 0.28 * (1 + 0.5 * k), turn: -0.28, nod: -0.2 * k, roll: -side * 0.06 * k }, legs: [foot(sink, 0.17 + 0.13 * k, 0, 0.15, 0, 0.08 + 0.14 * k), foot(sink, -0.2 - 0.13 * k, 0, 0.7, 0, -0.08 * k)],
  });
}

/** Podium. Złoto całuje medal i go podnosi, srebro bije brawo i zerka na złoto, a brąz naprawdę się cieszy. */
export function medalPose(place: 1 | 2 | 3, seconds: number, calm = false): Move {
  if (place === 1) {
    const t = seconds % 3.2;
    const kiss = span(t, 0.1, 0.45) * (1 - span(t, 1.1, 1.4));
    const show = span(t, 1.2, 1.6) * (1 - span(t, 2.8, 3.2));
    return move({
      hands: two([mix(mix(-0.35, -0.06, kiss), -0.45, show), mix(mix(1.2, 1.6, kiss), 2.05, show), mix(mix(0.6, 0.46, kiss), 0.25, show)], [mix(0.72, 0.6, show), 0.86, 0.1]),
      body: { nod: 0.16 * kiss - 0.22 * show, tilt: 0.16 * kiss, lean: -0.1 * show, neck: 0.03 + 0.08 * show + 0.03 * kiss, sink: 0.01 }, legs: stance(0.01, 0, 0.3),
    });
  }
  if (place === 2) {
    // Klaszcze o pół tonu za wolno, a co chwilę uśmiech mu schodzi i patrzy w bok.
    const t = seconds % 3.6;
    const glance = span(t, 1.7, 1.95) * (1 - span(t, 3.1, 3.4));
    const clap = Math.abs(Math.sin(seconds * 4.2)) * (1 - glance);
    return move({ hands: pair(0.09 + 0.2 * clap, 1.18 - 0.1 * glance, 0.66), body: { turn: -0.75 * glance, tilt: -0.1 * glance, nod: 0.08 + 0.1 * glance, neck: -0.05 * glance, lean: 0.05 + 0.08 * glance, sink: 0.02 }, legs: stance(0.02, 0, 0.1) });
  }
  const jump = calm ? 0 : Math.abs(Math.sin(seconds * 6));
  const sway = Math.sin(seconds * 6);
  return move({
    hands: two([-0.62, 1.95 + (calm ? 0 : sway * 0.1), 0.15], [0.62, 1.95 - (calm ? 0 : sway * 0.1), 0.15]), body: { nod: -0.25, neck: 0.1, roll: calm ? 0 : sway * 0.12, squash: calm ? 0 : 0.1 * (1 - jump) - 0.05, sink: 0.05 },
    legs: both(() => foot(0.05, 0.05 * jump, 0.18 * jump, 0.45)),
  }, jump * 0.34);
}

/** Reszta stawki: zwieszone ręce, kopnięcie niewidzialnego kamyka i machnięcie ręką na to wszystko. */
export function lostPose(seconds: number, calm = false): Move {
  const t = seconds % 4;
  const kick = span(t, 0.9, 1.05) * (1 - span(t, 1.2, 1.5));
  const back = span(t, 0.6, 0.85) * (1 - span(t, 0.9, 1.02));
  const wave2 = span(t, 2.3, 2.55) * (1 - span(t, 2.95, 3.3));
  const shake = calm ? 0 : Math.sin(seconds * 5) * 0.2 * span(t, 1.5, 1.7) * (1 - span(t, 2.1, 2.3));
  const body: Body = { lean: 0.2 - 0.08 * wave2, nod: 0.28 - 0.12 * wave2, turn: shake + 0.5 * wave2, neck: -0.07, sink: 0.05 };
  return move({
    hands: two([mix(-0.6, -0.72, wave2), mix(0.66, 1.5 - 0.35 * span(t, 2.6, 2.9), wave2), mix(0.3, 0.55, wave2)], [0.6, 0.66, 0.3]), body,
    legs: [foot(0.05, 0.36 * kick - 0.2 * back, 0.14 * kick + 0.08 * back, 0.1, 0, 0.16 * kick), foot(0.05, 0, 0, 0.15)],
  });
}

export type Look = { mood?: { kind: Mood; power?: number }; cross?: number };
/** Mina do ruchu. Wynik wkleja się do `Figure.pose`. `strain`, `bad`, `trip`, `hit` i `tangled` to te same liczby, które idą do pozy. */
export function faceOf(what: { sport: string; stage?: string; k?: number; force?: number; place?: 1 | 2 | 3 | 0 }): Look {
  const { sport, stage, k = 0, force = 0, place } = what;
  const mood = (kind: Mood, power = 1): Look => ({ mood: { kind, power } });
  if (place !== undefined) return place === 1 || place === 3 ? mood('joy') : mood('tired', place ? 0.35 : 1);
  if (sport === 'fence' && stage === 'hit') return { ...mood('hurt', 1 - span(k, 0.4, 1)), cross: 1 - span(k, 0.7, 1.1) };
  if (sport === 'vault') return stage === 'fall' ? mood('fear', k < HANG * 0.45 ? 0.3 : 1) : stage === 'lie' ? mood('hurt', 0.8) : mood('anger', 0.6);
  if (sport === 'ski') return stage === 'crash' ? mood('hurt') : stage === 'fly' ? mood('fear', 0.5) : stage === 'land' ? mood('joy', span(k, 0.5, 1)) : mood('anger', 0.5);
  if (sport === 'dive') return stage === 'stand' ? mood('fear', 0.7) : {};
  if (sport === 'ribbon') return force > 0.4 ? mood('fear', force) : mood('joy', 0.5);
  // Ciężary i kocioł: zaciśnięte zęby i twarz jak burak. Chód: powaga do samego końca.
  if (sport === 'lift' || sport === 'hammer') return mood('anger', force);
  if (sport === 'walk') return mood('anger', 0.25 + 0.75 * force);
  return force > 0.3 ? mood('fear', force) : mood('anger', 0.35);
}
