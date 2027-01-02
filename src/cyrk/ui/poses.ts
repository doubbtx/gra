import { stance, type Stand } from '../../ui/moves.ts';

/** Ruchy przy kole. Czyste funkcje: sekundy na wejściu, poza na wyjściu. Kliknięcie to puszczenie noża, więc rzut zaczyna się od ręki, która już leci. */
type Spot = readonly [x: number, y: number, z: number];
const span = (v: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const between = (a: Spot, b: Spot, k: number): Spot => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/** Ile sekund trwa strzepywanie pyłu i udawanie niewiniątka. */
export const DUST = 0.95;
export const GUILT = 1.5;
/** Jak mocno trwa jeszcze rzut: od razu prawie cały, a potem ręka wraca za ucho. */
export const thrust = (since: number): number => (since < 0 ? 0 : (0.45 + 0.55 * span(since, 0, 0.05)) * (1 - span(since, 0.22, 0.42)));

export type Act = {
  /** Od 0 (ręce na biodrach, nie ma już noży) do 1 (nóż za uchem). */
  ready: number;
  /** Sekundy od rzutu, od wbicia w punkt i od trafienia w szeregowego. -1, gdy tego nie było. */
  thrown: number;
  dust: number;
  guilt: number;
  /** O ile radianów koło jest w bok od kierunku, w którym stoi. Dodatnie to jego lewa. */
  side: number;
  seconds: number;
};
export type Throw = Stand & { /** Kierunek ostrza noża w dłoni. */ way: Spot; /** Przymknięte oko: prawe na plusie, lewe na minusie. */ wink: number; point: number; /** Ręka z nożem: 0 to prawa. */ hand: 0 | 1 };

/** Kto stoi po prawej stronie koła, rzuca lewą ręką. Inaczej głowa zasłaniałaby nóż. */
export function throwerPose(act: Act, calm = false): Throw {
  if (act.side >= 0) return rightHanded(act, calm);
  const pose = rightHanded({ ...act, side: -act.side }, calm);
  const [right, left] = pose.hands!;
  const { twist, turn, tilt, ...body } = pose.body!;
  const flip = (at: { x: number; y: number; z: number } | null | undefined) => at && { ...at, x: -at.x };
  return { ...pose, hands: [flip(left)!, flip(right)!], body: { ...body, twist: -twist!, turn: -turn!, tilt: -tilt! }, legs: pose.legs && [pose.legs[1], pose.legs[0]], way: [-pose.way[0], pose.way[1], pose.way[2]], wink: -pose.wink, hand: 1 };
}
function rightHanded({ ready, thrown, dust, guilt, side, seconds }: Act, calm: boolean): Throw {
  // Waży nóż: dwa podrzuty i chwila spokoju.
  const beat = (seconds % 2.1) / 2.1;
  const heft = calm ? 0 : Math.abs(Math.sin(beat * Math.PI * 4)) * (1 - span(beat, 0.45, 0.5)) * ready;
  const go = thrust(thrown);
  const [sx, cz] = [Math.sin(side), Math.cos(side)];
  let right = between([-0.66, 0.9, 0.16], [-0.56, 1.78 + 0.14 * heft, -0.04], ready);
  // Druga ręka celuje w koło, a przy rzucie odjeżdża do tyłu.
  let left = between([0.66, 0.9, 0.16], [0.36 + sx * 0.5, 1.45, 0.16 + cz * 0.5], ready);
  right = between(right, [-0.36 + sx * 0.62, 1.6, cz * 0.8], go);
  left = between(left, [0.78, 1.12, -0.28], go);
  const body = { twist: mix(-0.3 * ready, 0.08, go), lean: mix(0.02 + 0.03 * ready, 0.24, go), turn: 0, nod: mix(0.05 * ready, -0.14, go), tilt: 0.14 * ready * (1 - go), neck: 0, roll: 0, sink: mix(0.02, 0.13, go) };

  const brush = dust < 0 ? 0 : span(dust, 0.16, 0.28) * (1 - span(dust, DUST - 0.18, DUST)) * (1 - go);
  if (brush) {
    // Trzy krótkie strzepnięcia z prawego ramienia i broda do góry.
    const flick = Math.sin(dust * 24);
    left = between(left, [-0.34 - 0.2 * flick, 1.54 + 0.1 * Math.abs(flick), 0.34], brush);
    Object.assign(body, { turn: -0.5 * brush, nod: mix(body.nod, -0.24, brush), neck: 0.06 * brush, lean: mix(body.lean, -0.08, brush) });
  }
  const sorry = guilt < 0 ? 0 : span(guilt, 0.1, 0.26) * (1 - span(guilt, GUILT - 0.25, GUILT)) * (1 - go);
  if (sorry) {
    const rock = calm ? 0 : Math.sin(guilt * 8);
    right = between(right, [-0.5, 0.96, -0.4], sorry);
    left = between(left, [0.5, 0.96, -0.4], sorry);
    Object.assign(body, { twist: body.twist * (1 - sorry), turn: -0.55 * sorry, nod: mix(body.nod, -0.55, sorry), neck: 0.07 * sorry, lean: mix(body.lean, -0.07 + 0.04 * rock, sorry), tilt: body.tilt * (1 - sorry) + 0.08 * rock * sorry });
  }
  return {
    hands: [{ x: right[0], y: right[1], z: right[2] }, { x: left[0], y: left[1], z: left[2] }], body, legs: stance(body.sink, 0.05 * ready + 0.2 * go, 0.25),
    way: [-0.12, 0.95, -0.3 + 0.3 * heft], wink: ready * 0.9 * (1 - go) * (1 - sorry) * (1 - brush), point: thrown >= 0 && thrown < 0.3 ? 1 : 0, hand: 0,
  };
}

export type Dread = { /** Źrenice: prawa i lewa, przesunięcie od -1 do 1. */ eyes: readonly [readonly [number, number], readonly [number, number]]; /** Podwinięcie palców, prawa i lewa noga. */ toes: readonly [number, number]; /** Gdzie jest kropla śliny, od 0 do 1. -1, gdy jej nie ma. */ drool: number; /** Jak wysoko sięga język, od 0 do 1. */ lick: number; /** O ile razy szerzej stoją oczy. */ bulge: number };
/** Szeregowy na kole. `beside` to noże wbite blisko głowy: kąt od -180 do 180 i od ilu ticków siedzą. `near` to chwila od ostatniego noża blisko ciała. */
export function dreadPose(beside: readonly { at: number; since: number }[], near: { since: number; at: number }, apple: boolean, seconds: number, calm = false): Dread {
  const pull = (s: number) => {
    const one = beside.filter((k) => k.at * s > 0).sort((a, b) => Math.abs(a.at) - Math.abs(b.at))[0];
    return one ? { to: s, k: span(one.since, 0, 7) } : null;
  };
  // Jeden nóż to zwykły zez w bok. Dwa noże po obu stronach rozjeżdżają oczy.
  const [a, b] = [pull(-1), pull(1)];
  const eye = (own: typeof a, other: typeof a, inner: number): readonly [number, number] => {
    const at = own ?? other;
    if (at) return [at.to * at.k, 0.1 * at.k];
    if (apple) return [inner * 0.1, -0.5];
    return calm ? [0, 0] : [Math.sign(Math.sin(seconds * 1.3)) * 0.3, 0];
  };
  const fright = near.since < 0 ? 0 : span(near.since, 0, 4) * (1 - span(near.since, 34, 58));
  const wiggle = calm ? 0 : 0.14 * Math.sin(seconds * 5);
  // Bliższa stopa podwija się cała, druga ze strachu połowę.
  const toe = (s: number) => mix(wiggle * s, 1, fright * (Math.sign(near.at) === s ? 1 : 0.55));
  return { eyes: [eye(a, b, 1), eye(b, a, -1)], toes: [toe(-1), toe(1)], drool: apple ? (calm ? 0.35 : (seconds % 1.5) / 1.5) : -1, lick: apple ? (calm ? 0.6 : 0.5 + 0.5 * Math.sin(seconds * 7)) : 0, bulge: apple ? 1.5 : 1 };
}
