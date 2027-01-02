import * as THREE from 'three';
import { GENERALS, type Back, type General } from '../../data/generals.ts';
import type { Figure } from '../../ui/figure.ts';
import { bake, ball, box, group, lathe, limb, part, path, put, skinFor, slab, tube, type Finish } from '../../ui/kit.ts';
import { bodyRadius } from '../../ui/model.ts';
import { armPoints, JOINT, SHOULDER } from '../../ui/rig.ts';
import { BIKE } from './poses.ts';

/**
 * Stroje i sprzęt na dwanaście sportów. Strój leży na mundurze i zgina się w tych samych stawach co generał, więc
 * skarpety idą za nogą, a czepek za głową. Cały strój to najwyżej dwa rysowania: część matowa i błyszcząca.
 */
export const SPORTS = ['sprint', 'walk', 'horse', 'vault', 'hammer', 'lift', 'bike', 'ski', 'swim', 'dive', 'ribbon', 'fence'] as const;
export type SportKey = (typeof SPORTS)[number];

export type Suit = {
  /** To, co jest na generale. Zdejmuje się to przez `off`. */
  off(): void;
  /** Rzecz, którą trzyma albo na której jedzie. Gra stawia ją na scenie obok generała, w jego układzie: od podeszew, przodem do +z. */
  prop: THREE.Object3D | null;
};

type Parts = THREE.Object3D[];
/** Części stroju według tego, co je nosi. Miejsca są w układzie modelu, od podeszew, w pozie spoczynkowej. */
type Outfit = { body: Parts; head?: Parts; thighs?: (s: number) => Parts; shins?: (s: number) => Parts; upperArms?: (s: number) => Parts; hands?: (s: number) => Parts; /** Własna czapka zostaje na głowie. */ hat?: boolean };
type Spot = readonly [x: number, y: number, z: number];

const INK = '#2b2430';
const CREAM = '#fdf6ea';
const GOLD = '#f2c14a';
const CARD = '#c99a5b';
const CARD_DARK = '#9c6f3a';
const STEEL = '#aeb6c2';
/** O ile plecak, peleryna albo skrzydła wystają za plecy. Numer musi wisieć przed nimi. */
const BEHIND: Record<Back, number> = { none: 0.07, wings: 0.16, cape: 0.32, pack: 0.5, radio: 0.34, guitar: 0.3, rug: 0.42, jet: 0.36 };

/** Te plecy mają szelki także z przodu. */
const HARNESS: readonly Back[] = ['pack', 'radio', 'jet', 'guitar', 'rug'];

/** Cyfra albo liczba z belek, żeby nie dokładać tekstur. */
const BEAMS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
function digits(n: number, h: number, color: string, depth = 0.02): THREE.Group {
  const text = String(n);
  const [w, t] = [h * 0.5, h * 0.19];
  const step = w + t * 1.5;
  const beam: Record<string, [x: number, y: number, flat: boolean]> = { a: [0, 0.5, true], b: [0.5, 0.25, false], c: [0.5, -0.25, false], d: [0, -0.5, true], e: [-0.5, -0.25, false], f: [-0.5, 0.25, false], g: [0, 0, true] };
  return group(...[...text].flatMap((digit, i) => [...BEAMS[Number(digit)]!].map((key) => {
    const [x, y, flat] = beam[key]!;
    return put(flat ? box(w + t, t, depth, color) : box(t, h * 0.5 + t, depth, color), (i - (text.length - 1) / 2) * step + x * w, y * h, 0);
  })));
}

/** Krawcowa: wszystko, co leży na brzuchu danego generała. */
function tailor(g: General) {
  const fat = g.girth;
  const front = g.front ?? 'sash';
  /** Dokąd sięga mundur z szarfą, orderami, fartuchem i paskiem. Strój leży dopiero na tym, żeby nic nie przebijało. */
  const cover = (y: number) => {
    const bare = bodyRadius(g, Math.min(1.46, Math.max(0.46, y)));
    const extra = front === 'ammo' ? 0.085 : HARNESS.includes(g.back ?? 'none') ? 0.07 : front === 'plain' ? 0.02 : 0.06;
    const dressed = bare + (y > 0.76 && y < 1.36 ? extra : y > 0.62 && y < 0.84 ? 0.045 : 0.01);
    // Fartuch kończy się na piersi, a nad nim materiał schodzi do szyi bez schodka.
    return front === 'apron' && y < 1.4 ? Math.max(dressed, 0.645 - Math.max(0, y - 1.1) * 1.1) : dressed;
  };
  const r = (y: number, out = 0) => (cover(y) + out - 0.03) * fat;
  /** Materiał wokół tułowia od `from` do `to`, z podwiniętym brzegiem, żeby od dołu nie było widać pustki. */
  const shell = (from: number, to: number, out: number, color: string, finish?: Finish, flare = 0) => {
    const rows = Math.max(2, Math.ceil((to - from) / 0.08));
    const ring = Array.from({ length: rows + 1 }, (_, i) => { const t = i / rows; const y = from + (to - from) * t; return [r(y, out) + flare * (1 - t), y] as const; });
    return lathe([[r(from, -0.02), from + 0.01], ...ring, [r(to, -0.02), to]], color, finish, 24);
  };
  /** Materiał wokół tułowia, którego brzegi biegną falą albo na ukos. `tint` maluje pola, a `puff` je wypycha jak pierze. */
  const drape = (bottom: (a: number) => number, top: (a: number) => number, out: number, tint: (column: number, row: number) => string, around: number, rows: number, fine = 1, puff = 0) => {
    const fields = new Map<string, number[]>();
    const spot = (i: number, j: number) => {
      const a = (i / (around * fine)) * Math.PI * 2;
      const k = j / (rows * fine);
      const y = bottom(a) + (top(a) - bottom(a)) * k;
      const edge = (n: number) => { const t = ((n % fine) / fine) * 2 - 1; return n % fine ? 1 - t * t : 0; };
      const far = r(y, out) + puff * Math.sqrt(edge(i) * edge(j));
      return [Math.sin(a) * far, y, Math.cos(a) * far];
    };
    for (let i = 0; i < around * fine; i++) for (let j = 0; j < rows * fine; j++) {
      const [a, b, c, d] = [spot(i, j), spot(i + 1, j), spot(i + 1, j + 1), spot(i, j + 1)];
      const color = tint(Math.floor(i / fine), Math.floor(j / fine));
      const at = fields.get(color) ?? [];
      fields.set(color, at);
      // Druga strona materiału, bo brzeg widać też od środka.
      at.push(...a, ...b, ...c, ...a, ...c, ...d, ...(puff ? [] : [...a, ...c, ...b, ...a, ...d, ...c]));
    }
    return [...fields].map(([color, at]) => {
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      return part(shape, color);
    });
  };
  /** Rzecz na brzuchu pod kątem `a` od przodu. */
  const on = <T extends THREE.Object3D>(it: T, a: number, y: number, out: number, tilt = 0): T => {
    it.rotation.order = 'YXZ';
    return put(it, Math.sin(a) * r(y, out), y, Math.cos(a) * r(y, out), tilt, a);
  };
  /** Ramiączka od przodu przez barki na plecy. */
  const straps = (from: number, width: number, color: string, sides: readonly number[] = [-1, 1]) => sides.map((s) => path([
    [s * 0.24 * fat, from, r(from, 0.02) * 0.9], [s * 0.25 * fat, 1.3, r(1.3, 0.05) * 0.86], [s * 0.25 * fat, 1.45, 0.05], [s * 0.25 * fat, 1.45, -0.08], [s * 0.25 * fat, 1.3, -r(1.3, 0.05) * 0.86], [s * 0.24 * fat, from, -r(from, 0.02) * 0.9],
  ], width, color, 'matte', 18));
  /** Numer startowy na kartce z agrafkami. */
  const bib = (n: number, a: number, y: number, out: number, color: string, size = 0.34) => on(group(box(size * 1.35, size, 0.02, CREAM), put(box(size * 1.35, size * 0.13, 0.024, color), 0, size * 0.44, 0), put(digits(n, size * 0.52, INK), 0, -size * 0.07, 0.015), ...[-1, 1].map((s) => put(ball(0.016, STEEL, 'shiny'), s * size * 0.6, size * 0.42, 0.02))), a, y, out, -0.16);
  const hip = (s: number) => s * 0.2 * fat;
  /** Nogawka: część na udzie. */
  const trouserLeg = (s: number, color: string, down = 0.4) => [put(tube(0.235, 0.225, 0.62 - down, color, 'matte', 12), hip(s), (0.62 + down) / 2, 0)];
  const palm = (s: number): Spot => { const [x, y, z] = armPoints(s, fat).hand; return [x, y, z + 0.08]; };
  return { fat, r, shell, drape, on, straps, bib, hip, trouserLeg, palm };
}

/** Drugi kolor pasów: kremowy, a przy jasnym mundurze obszycie. */
const beside = (g: General) => (new THREE.Color(g.uniform).getHSL({ h: 0, s: 0, l: 0 }).l > 0.72 ? g.trim : CREAM);
/** Opaska wokół czoła. */
const headband = (color: string, y = 1.885, width = 0.085) => lathe([[0.3, y - width / 2], [0.35, y - width / 2], [0.35, y + width / 2], [0.3, y + width / 2]], color, 'matte', 18);
/** Powiększa części wokół jednego punktu. */
const grown = (times: number, [x, y, z]: Spot, ...parts: Parts) => {
  const it = put(group(...parts), x * (1 - times), y * (1 - times), z * (1 - times));
  it.scale.setScalar(times);
  return it;
};
/** Dwa szkła na gumce. */
const goggles = (glass: string, rim: string, size: number) => [
  ...[-1, 1].flatMap((s) => [put(ball(0.13 * size, rim, 'matte', [1.1, 0.85, 0.6], 2), s * 0.125, 1.785, 0.285, 0, s * 0.3), put(ball(0.098 * size, glass, 'shiny', [1.1, 0.85, 0.6], 2), s * 0.13, 1.785, 0.325, 0, s * 0.3)]),
  lathe([[0.335, 1.765], [0.352, 1.77], [0.352, 1.81], [0.335, 1.815]], rim, 'matte', 18),
];
const cuffs = (s: number, x: number, colors: readonly [string, string]) => [
  put(tube(0.178, 0.165, 0.27, colors[0], 'matte', 12), x, 0.3, 0), ...[0.39, 0.33].map((y) => put(tube(0.186, 0.184, 0.032, colors[1], 'matte', 12), x, y, 0)), put(ball(0.03, colors[1]), x + s * 0.18, 0.42, 0),
];

const OUTFITS: Record<SportKey, (g: General, seat: number) => Outfit> = {
  /** Za mała koszulka kończy się nad brzuchem. */
  sprint: (g, seat) => {
    const t = tailor(g);
    return {
      body: [t.shell(1.03, 1.33, 0.055, CREAM), t.shell(1.03, 1.075, 0.064, '#d8303c'), ...t.straps(1.28, 0.075, CREAM), t.on(digits(seat + 1, 0.19, '#d8303c', 0.03), 0, 1.19, 0.075, -0.38), t.on(digits(seat + 1, 0.19, '#d8303c', 0.03), Math.PI, 1.19, BEHIND[g.back ?? 'none'], g.back === 'cape' ? 0 : -0.38),
        t.shell(0.44, 0.66, 0.05, '#2f5fa8'), t.shell(0.63, 0.67, 0.06, CREAM), ...[-1, 1].map((s) => t.on(box(0.07, 0.21, 0.02, CREAM), s * Math.PI / 2, 0.55, 0.055))],
      thighs: (s) => t.trouserLeg(s, '#2f5fa8', 0.38),
      head: [headband('#d8303c'), lathe([[0.34, 1.871], [0.356, 1.871], [0.356, 1.899], [0.34, 1.899]], CREAM, 'matte', 18), ...[-1, 1].map((s) => limb([0.03 * s, 1.88, -0.34], [0.09 * s, 1.72, -0.42], 0.035, '#d8303c'))],
    };
  },
  walk: (g, seat) => {
    const t = tailor(g);
    return {
      body: [t.bib(seat + 1, Math.PI, 1.08, BEHIND[g.back ?? 'none'] + 0.02, '#3fae6a', 0.44), t.bib(seat + 1, 0, 1.12, 0.07, '#3fae6a', 0.28), t.shell(0.44, 0.67, 0.05, CREAM), t.shell(0.63, 0.67, 0.06, '#3fae6a')],
      thighs: (s) => t.trouserLeg(s, CREAM, 0.44),
      shins: (s) => cuffs(s, t.hip(s), [CREAM, g.uniform]),
      // Daszek bez czapki, zielony jak u księgowej.
      head: [headband(CREAM, 1.9, 0.075), put(slab((p) => { p.absellipse(0, 0, 0.37, 0.33, 0, Math.PI); p.lineTo(-0.37, -0.04); p.lineTo(0.37, -0.04); }, 0.02, 0.008, '#3fae6a', 'shiny'), 0, 1.9, 0.24, Math.PI / 2 + 0.2)],
    };
  },
  /** Tekturowy koń na szelkach. W środku stoi generał na własnych nogach. */
  horse: (g) => {
    const t = tailor(g);
    const wide = t.r(0.86) + 0.09;
    const [front, back] = [wide + 0.14, -wide - 0.42];
    const side = (s: number) => [
      put(slab((p) => { p.moveTo(back, 0.52); p.quadraticCurveTo(back - 0.08, 1.06, back + 0.25, 1.06); p.lineTo(0, 0.98); p.lineTo(front - 0.05, 1.06); p.quadraticCurveTo(front + 0.06, 0.8, front, 0.52); p.lineTo(0, 0.6); }, 0.035, 0.012, CARD), s * wide, 0, 0, 0, -Math.PI / 2),
      // Derka w kolorach gracza.
      put(box(0.05, 0.36, 0.72, g.uniform), s * (wide + 0.025), 0.81, -0.1), put(box(0.055, 0.06, 0.74, g.trim), s * (wide + 0.028), 0.66, -0.1),
      ...[[-0.3, 0.95], [0.34, 0.78]].map(([z, y]) => put(ball(0.07, CARD_DARK, 'matte', [0.3, 0.8, 1.3], 1), s * (wide + 0.02), y!, back + 0.3 + z! * 0.5)),
    ];
    const neck = (color: string, thick: number, grow: number) => put(slab((p) => {
      const q = (x: number, y: number) => [x + Math.sign(x - 0.32) * grow, y + grow] as const;
      p.moveTo(...q(0, 0)); p.lineTo(...q(0.1, 0.55)); p.quadraticCurveTo(0.14, 0.86 + grow, 0.36, 0.9 + grow); p.lineTo(...q(0.5, 0.82)); p.lineTo(...q(0.84, 0.56)); p.quadraticCurveTo(0.92 + grow, 0.42, 0.76, 0.36); p.lineTo(0.5, 0.46); p.lineTo(0.42, 0);
    }, thick, 0.015, color), 0, 0.66, front - 0.1, 0, -Math.PI / 2);
    const mane = Array.from({ length: 7 }, (_, i) => put(ball(0.085, i % 2 ? '#e8dcc0' : '#cdbf9c', 'matte', [0.9, 1.5, 0.8], 1), 0, 0.84 + i * 0.115, front - 0.1 + i * 0.022, 0.5));
    return {
      hat: true,
      body: [
        ...side(-1), ...side(1), put(slab((p) => { p.moveTo(-wide, -0.25); p.lineTo(wide, -0.25); p.lineTo(wide, 0.1); p.quadraticCurveTo(wide * 0.5, 0.3, 0, 0.3); p.quadraticCurveTo(-wide * 0.5, 0.3, -wide, 0.1); }, 0.04, 0.01, CARD), 0, 0.78, front - 0.04), ...[[-0.6, 0.02, 0.13], [0.62, -0.06, 0.1]].map(([x, y, r]) => put(ball(r!, CREAM, 'matte', [1.2, 0.9, 0.12], 1), x! * wide, 0.78 + y!, front - 0.01)), // Zad z dwóch półkul i daszek na karku, sklejone taśmą.
        put(box(wide * 2, 0.44, 0.05, CARD), 0, 0.78, back + 0.03), ...[-1, 1].map((s) => put(ball(wide * 0.5, CARD, 'matte', [1, 0.95, 0.42], 2), s * wide * 0.5, 0.78, back)), put(box(wide * 2, 0.04, 0.34, CARD), 0, 1.03, back + 0.16), put(box(wide * 2.04, 0.05, 0.06, '#e8dcc0'), 0, 1.035, back + 0.3),
        grown(1.1, [0, 0.72, front - 0.05],
          neck(CARD, 0.24, 0), ...mane,
          ...[-1, 1].flatMap((s) => [put(ball(0.075, '#fffdf6', 'shiny', [0.45, 1, 1], 1), s * 0.14, 1.4, front + 0.34), put(ball(0.038, INK, 'shiny', [0.6, 1, 1]), s * 0.17, 1.39, front + 0.36), put(ball(0.03, CARD_DARK), s * 0.13, 1.16, front + 0.7), put(box(0.05, 0.19, 0.1, CARD_DARK), s * 0.09, 1.62, front + 0.24, 0.2, 0, s * -0.25),
            // Uzda ze sznurka i kokarda.
            limb([s * 0.14, 1.27, front + 0.55], [s * 0.15, 1.45, front + 0.2], 0.018, '#d8303c')]),
          put(tube(0.17, 0.17, 0.03, '#d8303c', 'matte', 12), 0, 1.16, front + 0.55, Math.PI / 2 - 0.5), limb([-0.13, 1.08, front + 0.72], [0.13, 1.08, front + 0.72], 0.016, INK),
          // Łata na czole.
          put(box(0.1, 0.4, 0.02, CREAM), 0, 1.36, front + 0.56, -0.95),
        ),
        // Ogon z mopa.
        ...[-2, -1, 0, 1, 2].map((i) => path([[0, 0.98, back - 0.22], [i * 0.05, 1.06, back - 0.42], [i * 0.08, 0.8, back - 0.56], [i * 0.1, 0.45, back - 0.52]], 0.045, i % 2 ? '#cdbf9c' : '#e8dcc0', 'matte', 8)), put(ball(0.07, '#d8303c'), 0, 1.02, back - 0.3),
        ...[-1, 1].map((s) => path([[s * wide, 1.02, front * 0.55], [s * 0.34 * t.fat, 1.4, 0.24], [s * 0.3 * t.fat, 1.48, 0], [s * 0.34 * t.fat, 1.4, -0.24], [s * wide, 1.02, -wide * 0.6]], 0.035, '#6b4a2b', 'matte', 16)),
      ],
      // W dłoniach połówki kokosa.
      hands: (s) => { const [x, y, z] = t.palm(s); return [put(lathe([[0, -0.15], [0.11, -0.11], [0.16, 0], [0.13, 0.005], [0.085, -0.07], [0, -0.09]], '#6b4427', 'matte', 12), x - s * 0.06, y, z + 0.08, 0, 0, s * 1.35), put(lathe([[0.128, -0.006], [0.14, 0.01], [0.15, 0.004]], CREAM, 'matte', 12), x - s * 0.06, y, z + 0.08, 0, 0, s * 1.35)]; },
    };
  },
  /** Jaskiniowiec: panterka na jedno ramię i postrzępiony dół. */
  vault: (g) => {
    const t = tailor(g);
    const [fur, spot] = ['#eab04a', '#4a2a1c'];
    // Ramiączko jest na lewym barku, a prawa pierś zostaje goła, to znaczy w mundurze.
    const top = (a: number) => 1.16 + 0.28 * Math.sin(a) - 0.06 * Math.cos(2 * a);
    const spots = Array.from({ length: 44 }, (_, i) => ({ a: i * 2.4, y: 0.52 + ((i * 11) % 23) * 0.037 })).filter(({ a, y }) => y < top(a) - 0.06).map(({ a, y }) =>
      t.on(group(ball(0.066, spot, 'matte', [1.2, 0.9, 0.25], 1), put(ball(0.034, '#c9812f', 'matte', [1.2, 0.9, 0.3], 1), 0.004, 0.004, 0.012)), a, y, 0.05, -0.1));
    return {
      hat: true,
      body: [
        ...t.drape((a) => 0.42 + 0.09 * Math.abs(((a / (Math.PI * 2)) * 14) % 2 - 1), top, 0.05, () => fur, 28, 8), ...spots,
        // Kość za paskiem.
        t.on(group(limb([-0.17, 0, 0], [0.17, 0, 0], 0.035, CREAM), ...[-1, 1].flatMap((s) => [-1, 1].map((e) => put(ball(0.05, CREAM), s * 0.19, e * 0.035, 0)))), -0.55, 0.86, 0.1)],
    };
  },
  hammer: (g) => {
    const t = tailor(g);
    const folds = 22;
    const blanket = ['#6d7450', '#59603f'];
    return {
      hat: true,
      body: [
        ...Array.from({ length: folds }, (_, i) => { const a = (i / folds) * Math.PI * 2; const wide = ((Math.PI * 2 * t.r(0.6, 0.12)) / folds) * 1.25; return put(group(put(box(wide, 0.4, 0.04, blanket[i % 2]!), 0, 0, 0), put(box(0.035, 0.4, 0.045, g.trim), 0, 0, 0), ...[-0.11, 0.05].map((y) => put(box(wide, 0.035, 0.046, g.uniform), 0, y, 0))), Math.sin(a) * t.r(0.55, 0.1), 0.53, Math.cos(a) * t.r(0.55, 0.1), 0.2, a, 0); }).map((it) => { it.rotation.order = 'YXZ'; it.rotation.x = -0.2; return it; }),
        t.shell(0.68, 0.8, 0.065, '#4a3626'), put(box(0.22, 0.16, 0.05, GOLD, 'shiny'), 0, 0.74, t.r(0.74, 0.07)),
        // Zamiast sakiewki wisi menażka.
        put(group(box(0.26, 0.24, 0.13, '#7d8894', 'shiny'), put(box(0.28, 0.05, 0.15, STEEL, 'shiny'), 0, 0.1, 0), put(box(0.05, 0.25, 0.14, '#4a3626'), 0.01, 0, 0.006)), 0, 0.5, t.r(0.5, 0.25)),
      ],
      hands: (s) => { const [x, y, z] = t.palm(s); return [put(ball(0.2, '#e8833a', 'matte', [0.95, 0.82, 1.2], 2), x, y, z + 0.06), put(ball(0.085, '#e8833a', 'matte', [0.8, 0.8, 1.3]), x - s * 0.18, y + 0.04, z + 0.05), put(tube(0.165, 0.175, 0.1, CREAM, 'matte', 12), x, y + 0.02, z - 0.13, Math.PI / 2), ...[[-0.07, 0], [0.07, 0.03], [0, 0.12]].map(([dx, dz]) => put(ball(0.035, CREAM, 'matte', [1, 0.4, 1]), x + dx!, y + 0.155, z + 0.05 + dz!))]; },
    };
  },
  lift: (g) => {
    const t = tailor(g);
    return {
      hat: true,
      body: [
        ...Array.from({ length: 7 }, (_, i) => t.shell(0.46 + i * 0.094, 0.46 + (i + 1) * 0.094, 0.05, i % 2 ? beside(g) : g.uniform)), ...t.straps(1.1, 0.07, beside(g)),
        t.shell(0.64, 0.86, 0.075, '#8a4f28'), ...[0.655, 0.845].map((y) => t.shell(y - 0.012, y + 0.012, 0.086, '#5b3218')),
        put(box(0.3, 0.25, 0.05, GOLD, 'shiny'), 0, 0.75, t.r(0.75, 0.085)), put(box(0.17, 0.12, 0.06, '#8a4f28'), 0, 0.75, t.r(0.75, 0.09)), ...[-1, 1].flatMap((s) => [0.5, 0.72].map((a) => t.on(ball(0.022, GOLD, 'shiny'), s * a, 0.75, 0.09))),
      ],
      thighs: (s) => t.trouserLeg(s, g.uniform, 0.42),
      // Talk sypie się z dłoni.
      hands: (s) => { const [x, y, z] = t.palm(s); return [put(ball(0.155, '#ffffff', 'matte', [1, 1, 1], 1), x, y, z), ...[[0.1, -0.1, 0.05], [-0.08, -0.13, 0.08], [0.02, -0.19, 0]].map(([dx, dy, dz], i) => put(ball(0.04 - i * 0.008, '#ffffff'), x + dx!, y + dy!, z + dz!))]; },
    };
  },
  bike: (g, seat) => {
    const t = tailor(g);
    const yellow = '#ffd02e';
    const rind = ['#3f8f3f', '#245f2c'];
    return {
      body: [t.shell(0.86, 1.36, 0.055, yellow), ...[0.88, 1.33].map((y) => t.shell(y - 0.022, y + 0.022, 0.064, INK)), t.on(digits(seat + 1, 0.2, INK, 0.03), 0, 1.1, 0.075, -0.3), t.on(digits(seat + 1, 0.2, INK, 0.03), Math.PI, 1.1, BEHIND[g.back ?? 'none'], g.back === 'cape' ? 0 : -0.3), t.shell(0.44, 0.67, 0.05, INK), ...[-1, 1].map((s) => t.on(box(0.06, 0.2, 0.02, yellow), s * Math.PI / 2, 0.56, 0.055))],
      thighs: (s) => t.trouserLeg(s, INK, 0.44),
      shins: (s) => cuffs(s, t.hip(s), [CREAM, yellow]),
      head: [
        ...Array.from({ length: 12 }, (_, i) => put(part(new THREE.SphereGeometry(0.385, 3, 7, (i / 12) * Math.PI * 2, Math.PI / 6, 0, Math.PI * 0.5), rind[i % 2]!, 'shiny'), 0, 1.86, 0.0)),
        // Biały i różowy brzeg, tam gdzie arbuz jest przekrojony.
        lathe([[0.3, 1.86], [0.385, 1.86], [0.375, 1.84], [0.3, 1.84]], CREAM, 'matte', 20), lathe([[0.27, 1.845], [0.355, 1.845], [0.34, 1.815], [0.27, 1.815]], '#ff5f6e', 'matte', 20), ...Array.from({ length: 9 }, (_, i) => put(ball(0.017, INK), Math.sin(i * 0.7) * 0.352, 1.83, Math.cos(i * 0.7) * 0.352)),
        put(tube(0.02, 0.03, 0.1, '#6b7a3a'), 0, 2.27, 0, 0.3), ...[-1, 1].map((s) => limb([s * 0.33, 1.83, 0.02], [s * 0.2, 1.47, 0.13], 0.018, INK)),
      ],
    };
  },
  ski: (g, seat) => {
    const t = tailor(g);
    return {
      body: [
        t.shell(0.46, 1.4, 0.05, g.uniform, 'shiny'), ...[-1, 1].flatMap((s) => [0.55, 0.7, 0.85, 1, 1.15, 1.28].map((y) => t.on(box(0.17, 0.17, 0.02, y * 20 % 2 > 1 ? CREAM : '#7fe0f0', 'shiny'), s * Math.PI / 2, y, 0.05, -0.12))),
        t.on(box(0.045, 0.34, 0.02, STEEL, 'shiny'), 0, 0.69, 0.06), t.bib(seat + 1, 0, 1.08, 0.08, '#2f5fa8', 0.34),
      ],
      thighs: (s) => [put(tube(0.225, 0.19, 0.2, g.uniform, 'shiny', 12), t.hip(s), 0.52, 0)],
      shins: (s) => [put(tube(0.178, 0.172, 0.24, g.uniform, 'shiny', 12), t.hip(s), 0.32, 0), put(tube(0.19, 0.2, 0.06, '#7fe0f0', 'shiny', 12), t.hip(s), 0.2, 0)],
      head: [
        lathe([[0.35, 1.87], [0.375, 1.87], [0.375, 1.96], [0.34, 1.97]], CREAM, 'matte', 18), ...[0, 1, 2, 3].map((i) => { const ring = [[0.345, 1.96], [0.3, 2.07], [0.22, 2.16], [0.11, 2.23], [0, 2.25]] as const; return lathe([ring[i]!, ring[i + 1]!], i % 2 ? CREAM : g.trim === CREAM ? g.uniform : '#d8303c', 'matte', 18); }),
        ...Array.from({ length: 8 }, (_, i) => put(ball(0.075, i % 2 ? CREAM : '#d8303c'), Math.sin(i * 0.785) * 0.07, 2.32 + (i % 3) * 0.035, Math.cos(i * 0.785) * 0.07)),
        ...goggles('#ffb02e', INK, 1.12), ...[-1, 1].map((s) => limb([s * 0.34, 1.9, 0], [s * 0.39, 1.6, 0.06], 0.035, CREAM)),
      ],
    };
  },
  /** Kaczka trzyma brzuch na wodzie. */
  swim: (g) => {
    const t = tailor(g);
    const ring = t.r(0.76) + 0.14;
    const duck = '#ffd02e';
    const flower = (color: string) => group(...Array.from({ length: 5 }, (_, i) => put(ball(0.038, color, 'matte', [1, 1, 0.5]), Math.sin(i * 1.257) * 0.048, Math.cos(i * 1.257) * 0.048, 0)), put(ball(0.026, GOLD), 0, 0, 0.015));
    const petals = [[0, 0.9], [1.1, 0.7], [2.2, 0.95], [3.2, 0.65], [4.2, 0.9], [5.3, 0.7], [0.5, 1.35], [2.6, 1.35], [4.7, 1.35]] as const;
    return {
      body: [
        put(part(new THREE.TorusGeometry(ring, 0.17, 10, 26), duck, 'shiny'), 0, 0.76, 0, Math.PI / 2), put(part(new THREE.TorusGeometry(ring + 0.005, 0.172, 6, 26, 0.5), CREAM, 'shiny'), 0, 0.76, 0, Math.PI / 2, 0, 0.3), put(part(new THREE.TorusGeometry(ring + 0.005, 0.172, 6, 26, 0.5), CREAM, 'shiny'), 0, 0.76, 0, Math.PI / 2, 0, 2.35),
        // Głowa kaczki patrzy przed siebie, a z tyłu jest kuper.
        limb([0, 0.82, ring + 0.02], [0, 1.02, ring + 0.16], 0.13, duck, 'shiny'), put(ball(0.21, duck, 'shiny', [1, 0.95, 1.05], 2), 0, 1.16, ring + 0.2), put(ball(0.11, '#ff8a2e', 'shiny', [1.25, 0.45, 1.3], 1), 0, 1.11, ring + 0.43), ...[-1, 1].flatMap((s) => [put(ball(0.05, '#fffdf6', 'shiny'), s * 0.11, 1.23, ring + 0.35), put(ball(0.026, INK, 'shiny'), s * 0.12, 1.235, ring + 0.39)]), put(part(new THREE.ConeGeometry(0.14, 0.32, 8), duck, 'shiny'), 0, 0.96, -ring - 0.16, -0.7),
        // Kąpielówki w kolorze gracza są pod kaczką.
        t.shell(0.44, 0.62, 0.04, g.trim),
      ],
      thighs: (s) => t.trouserLeg(s, g.trim, 0.46),
      head: [
        put(part(new THREE.SphereGeometry(0.368, 16, 7, 0, Math.PI * 2, 0, Math.PI * 0.53), '#f59ab8', 'shiny'), 0, 1.845, -0.005), lathe([[0.35, 1.8], [0.378, 1.805], [0.378, 1.835], [0.36, 1.84]], '#e0678f', 'matte', 18),
        ...petals.map(([a, up], i) => { const it = flower(i % 3 ? CREAM : '#7fd0f0'); const [flat, high] = [Math.cos(up) * 0.37, Math.sin(up) * 0.37]; it.rotation.order = 'YXZ'; return put(it, Math.sin(a) * flat, 1.845 + high, Math.cos(a) * flat, -up, a); }),
        ...goggles('#62c8e8', '#2f5fa8', 0.9),
      ],
    };
  },
  dive: (g) => {
    const t = tailor(g);
    return {
      hat: true,
      body: [...Array.from({ length: 9 }, (_, i) => t.shell(0.44 + i * 0.1, 0.44 + (i + 1) * 0.1, 0.05, i % 2 ? beside(g) : g.uniform)), ...t.straps(1.26, 0.085, g.uniform), ...[1.24, 1.12, 1].map((y) => t.on(ball(0.035, INK, 'shiny', [1, 1, 0.5]), 0, y, 0.06))],
      thighs: (s) => [put(tube(0.235, 0.23, 0.1, beside(g), 'matte', 12), t.hip(s), 0.54, 0), put(tube(0.23, 0.225, 0.1, g.uniform, 'matte', 12), t.hip(s), 0.44, 0), put(tube(0.226, 0.222, 0.05, beside(g), 'matte', 12), t.hip(s), 0.365, 0)],
      upperArms: (s) => {
        const [a, b] = [new THREE.Vector3(s * 0.41 * t.fat, SHOULDER, 0), new THREE.Vector3(...armPoints(s, t.fat).elbow)];
        const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
        return [[0.58, '#ff7a2e'], [0.92, '#ffb02e']].map(([k, color]) => { const it = part(new THREE.TorusGeometry(0.135, 0.082, 8, 14), color as string, 'shiny'); it.position.copy(a).lerp(b, k as number); it.quaternion.copy(turn); return it; });
      },
    };
  },
  ribbon: (g) => {
    const t = tailor(g);
    const layer = (y: number, out: number, color: string, folds: number, turn: number) => {
      const shape = new THREE.BufferGeometry();
      const at: number[] = [];
      const [inner, outer] = [t.r(0.75, 0.02), t.r(0.75, out)];
      const spot = (i: number, far: boolean): Spot => { const a = turn + (i / folds) * Math.PI * 2; const r = far ? outer * (i % 2 ? 1 : 0.95) : inner; return [Math.sin(a) * r, y + (far ? (i % 2 ? 0.05 : -0.06) : 0), Math.cos(a) * r]; };
      for (let i = 0; i < folds; i++) for (const up of [0.012, -0.012]) {
        const [a, b, c, d] = [spot(i, false), spot(i, true), spot(i + 1, true), spot(i + 1, false)].map(([x, h, z]) => [x, h + up, z]);
        at.push(...(up > 0 ? [...a!, ...b!, ...c!, ...a!, ...c!, ...d!] : [...a!, ...c!, ...b!, ...a!, ...d!, ...c!]));
      }
      shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      return part(shape, color);
    };
    return {
      body: [layer(0.71, 0.5, '#ffc6d8', 40, 0), layer(0.76, 0.44, '#ff9fc0', 40, 0.08), layer(0.81, 0.34, '#ffdbe7', 40, 0), t.shell(0.79, 0.87, 0.06, '#e0678f'), ...Array.from({ length: 8 }, (_, i) => t.on(ball(0.03, GOLD, 'shiny'), (i / 8) * Math.PI * 2, 0.83, 0.068)),
        // Kokarda z tyłu i gorset z dwóch tasiemek.
        ...[-1, 1].map((s) => t.on(ball(0.13, '#e0678f', 'matte', [1.3, 0.8, 0.4], 1), Math.PI + s * 0.24, 0.87, BEHIND[g.back ?? 'none'] + 0.02)), ...t.straps(0.86, 0.035, '#ff9fc0')],
      shins: (s) => [0.42, 0.33, 0.24].map((y, i) => put(tube(0.165, 0.165, 0.03, '#ff9fc0', 'matte', 12), t.hip(s), y, 0, 0.3 * (i % 2 ? 1 : -1))),
      head: [headband('#e0678f', 1.9, 0.06), ...Array.from({ length: 5 }, (_, i) => put(ball(0.024, GOLD, 'shiny'), Math.sin((i - 2) * 0.35) * 0.355, 1.9, Math.cos((i - 2) * 0.35) * 0.355)),
        put(ball(0.07, GOLD, 'shiny', [1, 1, 0.6]), 0.1, 1.96, 0.33), path([[0.1, 1.94, 0.33], [0.13, 2.2, 0.27], [0.19, 2.42, 0.12], [0.24, 2.48, -0.08]], 0.014, CREAM, 'matte', 10),
        ...Array.from({ length: 9 }, (_, i) => { const k = i / 8; return [-1, 1].map((s) => put(ball(0.115 - k * 0.045, i % 2 ? '#ffffff' : '#ffb3cc', 'matte', [0.9, 0.34, 0.2], 1), 0.11 + k * 0.12 + s * 0.075, 2.06 + 0.41 * Math.sin(k * 1.5), 0.3 - 0.36 * k * k, -k * 1.1, 0, s * -0.7)); }).flat()],
    };
  },
  /** Kołdra w łaty i durszlak. */
  fence: (g) => {
    const t = tailor(g);
    const patch = [g.uniform, CREAM, '#8fc4e8'];
    return {
      body: [
        ...t.drape(() => 0.44, () => 1.42, 0.03, (i, j) => patch[(i + j * 2) % 3]!, 12, 6, 4, 0.075),
        put(part(new THREE.TorusGeometry(0.27, 0.07, 7, 16), '#8fc4e8'), 0, 1.44, 0, Math.PI / 2),
        // Serce do trafiania.
        t.on(group(...[-1, 1].map((s) => put(ball(0.085, '#d8303c', 'matte', [1, 1, 0.4], 1), s * 0.06, 0.03, 0)), put(slab((p) => { p.moveTo(-0.14, 0.05); p.lineTo(0.14, 0.05); p.lineTo(0, -0.15); }, 0.05, 0.008, '#d8303c'), 0, -0.03, 0)), 0.36, 1.1, 0.12, -0.25),
      ],
      thighs: (s) => t.trouserLeg(s, CREAM, 0.44),
      shins: (s) => cuffs(s, t.hip(s), [CREAM, '#8fc4e8']),
      head: [put(group(
        put(part(new THREE.SphereGeometry(0.43, 18, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), STEEL, 'shiny'), 0, 0, 0), lathe([[0.4, 0], [0.47, 0.005], [0.47, 0.03], [0.42, 0.035]], '#dfe4ea', 'shiny', 20),
        ...[0.32, 0.62, 0.92, 1.2].flatMap((up, row) => Array.from({ length: [16, 14, 10, 6][row]! }, (_, i) => { const all = [16, 14, 10, 6][row]!; const a = ((i + (row % 2) / 2) / all) * Math.PI * 2; const hole = ball(0.032, INK, 'matte', [1, 1, 0.3], 0); hole.rotation.order = 'YXZ'; return put(hole, Math.sin(a) * Math.cos(up) * 0.428, Math.sin(up) * 0.428, Math.cos(a) * Math.cos(up) * 0.428, -up, a); })),
        ...[-1, 1].map((s) => put(part(new THREE.TorusGeometry(0.1, 0.022, 6, 12, Math.PI), STEEL, 'shiny'), s * 0.46, 0.02, 0, Math.PI / 2, 0, s * -Math.PI / 2)),
      ), 0, 1.87, 0, 0.1, 0, 0.06), ...[-1, 1].map((s) => limb([s * 0.38, 1.86, 0], [s * 0.19, 1.46, 0.14], 0.02, '#6b4a2b'))],
    };
  },
};

/** Peleryna leży na plecach, więc to, co pod nią, przylega do munduru. Numer, kaczka i koń są dalej i zostają na wierzchu. */
function underCape(parts: THREE.Object3D, g: General): void {
  const at = new THREE.Vector3();
  const back = new THREE.Matrix4();
  parts.updateMatrixWorld(true);
  parts.traverse((it) => {
    if (!(it instanceof THREE.Mesh)) return;
    const spots = it.geometry.getAttribute('position') as THREE.BufferAttribute;
    back.copy(it.matrixWorld).invert();
    for (let i = 0; i < spots.count; i++) {
      at.fromBufferAttribute(spots, i).applyMatrix4(it.matrixWorld);
      const far = Math.hypot(at.x, at.z);
      if (at.y < 0.36 || Math.abs(Math.atan2(at.x, at.z)) < 1.95) continue;
      const skin = bodyRadius(g, Math.max(0.46, Math.min(1.46, at.y))) * g.girth;
      if (far < skin || far > skin + 0.17) continue;
      at.x *= (skin - 0.02) / far;
      at.z *= (skin - 0.02) / far;
      at.applyMatrix4(back);
      spots.setXYZ(i, at.x, at.y, at.z);
    }
  });
}

/** Ubiera generała na jedną konkurencję. `seat` to numer gracza, na koszulkę. */
export function suit(figure: Figure, general: number, sport: SportKey, seat: number): Suit {
  const outfit = OUTFITS[sport](GENERALS[general]!, seat);
  const joints = new Map<THREE.Object3D, number>();
  const all = group(...outfit.body);
  if (GENERALS[general]!.back === 'cape') underCape(all, GENERALS[general]!);
  const wear = (parts: Parts | undefined, joint: number) => {
    if (!parts) return;
    const g = group(...parts);
    joints.set(g, joint);
    all.add(g);
  };
  wear(outfit.head, JOINT.head);
  for (const [i, s] of [-1, 1].entries()) {
    const [leg, arm] = [i ? JOINT.leftLeg : JOINT.rightLeg, i ? JOINT.leftArm : JOINT.rightArm];
    wear(outfit.thighs?.(s), leg);
    wear(outfit.shins?.(s), leg + 1);
    wear(outfit.upperArms?.(s), arm);
    wear(outfit.hands?.(s), arm + 2);
  }
  let skeleton: THREE.Skeleton | null = null;
  figure.root.traverse((it) => { if (it instanceof THREE.SkinnedMesh) skeleton ??= it.skeleton; });
  const worn = bake(all, { vary: 0.03, joints }).children.map((it) => {
    const mesh = it as THREE.Mesh;
    const skin = new THREE.SkinnedMesh(skinFor(mesh.geometry)!, mesh.material);
    skin.castShadow = skin.receiveShadow = true;
    // Strój powstał w pozie spoczynkowej, tej samej, w której powstał szkielet.
    skin.bind(skeleton!, new THREE.Matrix4());
    skin.frustumCulled = false;
    figure.root.add(skin);
    return skin;
  });
  // `pose` co klatkę włącza czapkę, więc chowa ją warstwa, a nie `visible`.
  const hat = figure.root.getObjectByName('hat');
  if (!outfit.hat) hat?.layers.set(31);
  return {
    off: () => {
      hat?.layers.set(0);
      for (const skin of worn) {
        skin.removeFromParent();
        skin.geometry.dispose();
      }
    },
    prop: propModel(sport),
  };
}

// ---------------------------------------------------------------- sprzęt

/** Długość anteny do skoku o tyczce. */
export const POLE = 4.2;
/** Antena z dachu. Początek układu to dolny koniec, a maszt idzie w górę. Zgina ją `bendPole`. */
function pole(): THREE.Object3D {
  const rungs = [0.9, 1.7, 2.4, 2.95, 3.4, 3.75, 4.05];
  const mast = Array.from({ length: 21 }, (_, i) => put(tube(0.042, 0.042, POLE / 21 + 0.004, i % 7 === 3 ? '#8d96a3' : STEEL, 'shiny', 7), 0, ((i + 0.5) * POLE) / 21, 0));
  return bake(group(
    ...mast, put(tube(0.07, 0.055, 0.14, INK, 'shiny', 8), 0, 0.07, 0),
    ...rungs.map((y, i) => limb([-0.62 + i * 0.062, y, 0], [0.62 - i * 0.062, y, 0], 0.018, STEEL, 'shiny', 5)), ...rungs.flatMap((y, i) => [-1, 1].map((s) => put(ball(0.032, '#d8303c', 'shiny'), s * (0.62 - i * 0.062), y, 0))),
    put(box(0.16, 0.11, 0.09, INK, 'shiny'), 0, 2.68, 0), path([[0.05, 2.66, 0.04], [0.16, 2.3, 0.1], [0.04, 2.05, 0.12], [0.1, 1.9, 0.08]], 0.014, INK, 'shiny', 10),
  ), { vary: 0.03 });
}
/**
 * Zgina antenę. `k` od 0 (prosta) do 1 (prawie pół koła). Dolny koniec zostaje w miejscu i dalej wychodzi prosto w górę, a
 * czubek ucieka do przodu, w +z.
 */
export function bendPole(prop: THREE.Object3D, k: number): void {
  const total = Math.max(0.0001, k) * 2.6;
  prop.traverse((it) => {
    if (!(it instanceof THREE.Mesh)) return;
    const at = it.geometry.getAttribute('position') as THREE.BufferAttribute;
    const rest = (it.userData.rest ??= (at.array as Float32Array).slice()) as Float32Array;
    const radius = POLE / total;
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [rest[i * 3]!, rest[i * 3 + 1]!, rest[i * 3 + 2]!];
      const a = (y / POLE) * total;
      at.setXYZ(i, x, Math.sin(a) * (radius - z), radius - Math.cos(a) * (radius - z));
    }
    at.needsUpdate = true;
    it.geometry.computeVertexNormals();
    it.geometry.computeBoundingSphere();
  });
}

/** Długość łańcucha od dłoni do środka kotła. */
export const CHAIN = 1.5;
/** Początek układu jest w dłoniach, łańcuch idzie w +z, a kocioł wisi na końcu dnem na zewnątrz. */
function kettle(): THREE.Object3D {
  const links = 9;
  const pot = group(
    lathe([[0, -0.3], [0.22, -0.28], [0.36, -0.14], [0.38, 0.06], [0.33, 0.2], [0.37, 0.24], [0.37, 0.28], [0.3, 0.27], [0.29, 0.17]], '#3b3d47', 'shiny', 16), put(tube(0.3, 0.3, 0.02, '#d98a2e', 'matte', 14), 0, 0.19, 0),
    ...[[0.1, 0.08], [-0.12, 0.02], [0.02, -0.14], [-0.05, 0.17]].map(([x, z]) => put(ball(0.045, '#9fc25a'), x!, 0.205, z!)), put(ball(0.07, '#c9603f', 'matte', [1.7, 0.7, 0.8]), 0.1, 0.22, -0.08, 0, 0.5),
    path([[-0.35, 0.2, 0], [-0.24, 0.46, 0], [0, 0.55, 0], [0.24, 0.46, 0], [0.35, 0.2, 0]], 0.026, STEEL, 'shiny', 12), ...Array.from({ length: 3 }, (_, i) => put(tube(0.03, 0.02, 0.1, '#3b3d47', 'shiny', 6), Math.sin(i * 2.09) * 0.22, -0.31, Math.cos(i * 2.09) * 0.22)),
  );
  return bake(group(
    put(part(new THREE.TorusGeometry(0.11, 0.028, 6, 14), '#8a4f28'), 0, 0, 0.02, Math.PI / 2),
    ...Array.from({ length: links }, (_, i) => put(part(new THREE.TorusGeometry(0.055, 0.018, 5, 9), STEEL, 'shiny'), 0, 0, 0.16 + i * 0.096, i % 2 ? Math.PI / 2 : 0, i % 2 ? 0 : Math.PI / 2)),
    put(pot, 0, 0, CHAIN + 0.05, -Math.PI / 2),
  ), { vary: 0.04 });
}

/** Sztanga wzdłuż osi x. Początek układu to środek gryfu, a promień koła to `TYRE`. */
export const TYRE = 0.5;
const barbell = () => bake(group(
  put(tube(0.04, 0.04, 2.9, STEEL, 'shiny', 10), 0, 0, 0, 0, 0, Math.PI / 2),
  ...[-1, 1].flatMap((s) => [
    ...[1.04, 1.3].flatMap((x, i) => {
      const r = TYRE - i * 0.07;
      return [put(lathe([[r * 0.58, -0.1], [r * 0.94, -0.105], [r, -0.06], [r, 0.06], [r * 0.94, 0.105], [r * 0.58, 0.1]], '#2f2d36', 'matte', 20), s * x, 0, 0, 0, 0, Math.PI / 2), put(tube(r * 0.6, r * 0.6, 0.13, i ? '#d8303c' : '#e8c23a', 'shiny', 14), s * x, 0, 0, 0, 0, Math.PI / 2), ...Array.from({ length: 12 }, (_, k) => put(box(0.19, 0.05, 0.075, '#211f28'), s * x, Math.sin(k * 0.524) * r, Math.cos(k * 0.524) * r, -k * 0.524)), ...Array.from({ length: 5 }, (_, k) => put(ball(0.03, STEEL, 'shiny'), s * (x + 0.07), Math.sin(k * 1.257) * r * 0.4, Math.cos(k * 1.257) * r * 0.4))];
    }),
    put(tube(0.07, 0.07, 0.1, GOLD, 'shiny', 10), s * 0.87, 0, 0, 0, 0, Math.PI / 2),
  ]),
), { vary: 0.04 });

/** Składak. Koła i korba to osobne części o nazwach `front`, `back` i `crank`: kręci nimi `holdProp`. */
function bike(): THREE.Object3D {
  const red = '#e2382f';
  const { wheel: r, pedals, saddle, front, back } = BIKE;
  const wheel = (name: string, z: number) => {
    const it = bake(group(
      put(part(new THREE.TorusGeometry(r - 0.035, 0.045, 7, 18), '#2f2d36'), 0, 0, 0, 0, Math.PI / 2), put(part(new THREE.TorusGeometry(r - 0.08, 0.014, 5, 16), CREAM), 0, 0, 0, 0, Math.PI / 2),
      ...Array.from({ length: 6 }, (_, i) => limb([0, 0, 0], [0, Math.sin(i * 1.047) * (r - 0.07), Math.cos(i * 1.047) * (r - 0.07)], 0.009, CREAM, 'matte', 4)), put(tube(0.04, 0.04, 0.12, GOLD, 'matte', 8), 0, 0, 0, 0, 0, Math.PI / 2), put(ball(0.045, '#ffd02e'), 0, r * 0.45, 0),
    ), { only: 'matte' });
    it.name = name;
    return put(it, 0, r, z);
  };
  const crank = bake(group(
    put(part(new THREE.TorusGeometry(0.08, 0.014, 5, 14), GOLD), 0.05, 0, 0, 0, Math.PI / 2), put(tube(0.03, 0.03, 0.3, GOLD, 'matte', 8), 0, 0, 0, 0, 0, Math.PI / 2),
    ...[-1, 1].flatMap((s) => [limb([s * 0.14, 0, 0], [s * 0.16, s * pedals.r, 0], 0.02, GOLD), put(box(0.3, 0.035, 0.14, INK), s * pedals.x, s * pedals.r, 0)]),
  ), { only: 'matte' });
  crank.name = 'crank';
  const [bx, by, bz] = BIKE.bars;
  const seat = saddle - 0.06;
  const fork = bz - 0.1;
  const frame = bake(group(
    limb([0, seat - 0.05, -0.05], [0, 0.6, fork], 0.045, red, 'shiny'), limb([0, pedals.y, pedals.z], [0, 0.55, fork], 0.04, red, 'shiny'), limb([0, pedals.y, pedals.z], [0, seat, -0.12], 0.04, red, 'shiny'), put(ball(0.06, GOLD, 'shiny'), 0, 0.5, 0.36),
    ...[-1, 1].flatMap((s) => [limb([s * 0.07, pedals.y, pedals.z], [s * 0.07, r, back], 0.022, red, 'shiny'), limb([s * 0.07, 0.56, fork], [s * 0.07, r, front], 0.022, red, 'shiny'), limb([s * 0.07, r, back], [s * 0.04, seat, -0.12], 0.02, red, 'shiny')]),
    limb([0, 0.52, fork], [0, by - 0.04, bz - 0.02], 0.034, STEEL, 'shiny'), limb([-bx, by, bz], [bx, by, bz], 0.026, STEEL, 'shiny'), ...[-1, 1].flatMap((s) => [limb([s * bx * 0.72, by, bz], [s * (bx + 0.1), by, bz - 0.01], 0.038, '#ff9fc0'), ...[-1, 0, 1].map((i) => limb([s * (bx + 0.1), by, bz], [s * (bx + 0.2), by - 0.15, bz - 0.05 + i * 0.05], 0.011, ['#ffd02e', CREAM, '#62c8e8'][i + 1]!, 'matte', 4))]),
    // Dzwonek, siodełko bananowe, lampka i chorągiewka na patyku.
    put(ball(0.07, GOLD, 'shiny', [1, 0.8, 1]), -0.17, by + 0.06, bz), put(ball(0.08, '#fff6cf', 'shiny', [1, 1, 0.7]), 0, by - 0.16, bz + 0.07), put(ball(0.2, '#3a3f4c', 'matte', [0.95, 0.32, 1.6], 2), 0, saddle - 0.05, -0.2),
    limb([0.05, r, back - 0.02], [0.14, 1.95, back - 0.42], 0.014, CREAM, 'matte', 5), put(slab((p) => { p.moveTo(0, 0.14); p.lineTo(-0.4, 0); p.lineTo(0, -0.14); }, 0.014, 0, '#ffd02e'), 0.135, 1.8, back - 0.4, 0, -Math.PI / 2),
    ...[-1, 1].map((s) => put(part(new THREE.TorusGeometry(r + 0.045, 0.022, 4, 12, 1.9).rotateZ(s > 0 ? 0.5 : 0.75), red, 'shiny'), 0, r, s > 0 ? front : back, 0, Math.PI / 2, 0)),
  ), { vary: 0.03 });
  return group(frame, wheel('front', front), wheel('back', back), put(crank, 0, pedals.y, pedals.z));
}

/** Narty ze sztachet. Stoją na podeszwach, czubkami do przodu. Gra prowadzi je razem z butami. */
const skis = () => bake(group(...[-1, 1].flatMap((s) => {
  const x = s * 0.22;
  const plank = s > 0 ? '#4f9a5a' : '#5da868';
  return [
    put(slab((p) => { p.moveTo(-0.1, -0.95); p.lineTo(0.1, -0.95); p.lineTo(0.1, 1.28); p.lineTo(0, 1.5); p.lineTo(-0.1, 1.28); }, 0.035, 0.006, plank), x, 0.02, 0.1, Math.PI / 2),
    // Poprzeczki po płocie i gwoździe, które ktoś zostawił.
    ...[-0.55, 0.98].map((z) => put(box(0.24, 0.05, 0.11, '#a8763f'), x, 0.055, z)), ...[-0.55, 0.98].flatMap((z) => [-0.06, 0.06].map((dx) => put(ball(0.016, STEEL, 'matte'), x + dx, 0.085, z))),
    put(part(new THREE.TorusGeometry(0.155, 0.022, 5, 12, Math.PI), '#e8dcc0'), x, 0.05, 0.16), put(box(0.24, 0.07, 0.06, '#6b4a2b'), x, 0.06, -0.1),
  ];
})), { vary: 0.06, only: 'matte' });

/** Szpada z anteny samochodowej. Początek układu jest w dłoni, ostrze idzie w górę, a `FOIL` to jego długość. */
export const FOIL = 1.35;
const foil = () => bake(group(
  put(tube(0.035, 0.04, 0.24, '#4a3626', 'matte', 8), 0, -0.02, 0), put(ball(0.05, GOLD, 'shiny'), 0, -0.16, 0),
  // Zamiast gardy jest pokrywka od słoika.
  put(tube(0.15, 0.16, 0.035, '#d8303c', 'shiny', 16), 0, 0.11, 0), put(tube(0.1, 0.1, 0.045, CREAM, 'shiny', 14), 0, 0.115, 0),
  ...[[0.13, 0.55, 0.024], [0.55, 0.9, 0.017], [0.9, 1.2, 0.012], [1.2, FOIL, 0.008]].map(([a, b, r]) => put(tube(r!, r!, b! - a!, '#dfe4ea', 'shiny', 7), 0, (a! + b!) / 2, 0)), put(ball(0.038, INK, 'shiny'), 0, FOIL, 0),
), { vary: 0.02 });

const KNOTS = 26;
const RIBBON = 3.2;
const STICK = 0.62;
type Trail = { mesh: THREE.Mesh; now: THREE.Vector3[]; old: THREE.Vector3[]; fresh: boolean };
const [tip, step, across, view] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
/** Kijek ze wstążką. Początek układu jest w dłoni, a kijek idzie w górę. Wstążka żyje dopiero dzięki `trailRibbon`. */
function ribbonStick(): THREE.Object3D {
  const stick = bake(group(limb([0, -0.06, 0], [0, STICK, 0], 0.02, CREAM), put(tube(0.032, 0.032, 0.2, '#e0678f', 'matte', 8), 0, 0, 0), put(ball(0.035, GOLD), 0, STICK, 0)), { only: 'matte' });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(KNOTS * 6), 3).setUsage(THREE.DynamicDrawUsage));
  const colors: number[] = [];
  const [a, b] = [new THREE.Color('#ff5f92'), new THREE.Color('#ffd0e0')];
  for (let i = 0; i < KNOTS; i++) for (let k = 0; k < 2; k++) colors.push(...(Math.floor(i / 2) % 2 ? a : b).toArray());
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(Array.from({ length: KNOTS - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const root = group(stick, mesh);
  root.userData.trail = { mesh, now: Array.from({ length: KNOTS }, () => new THREE.Vector3()), old: Array.from({ length: KNOTS }, () => new THREE.Vector3()), fresh: true } satisfies Trail;
  return root;
}
/** Wstążka idzie za czubkiem kijka. Wołać raz na klatkę, gdy kijek już stoi tam, gdzie ma być. `tangled` od 0 do 1 owija nią `body`, czyli `figure.root`, jak szynkę. */
export function trailRibbon(prop: THREE.Object3D, dt: number, body?: THREE.Object3D, tangled = 0): void {
  const trail = prop.userData.trail as Trail | undefined;
  if (!trail) return;
  const { mesh, now, old } = trail;
  const size = prop.getWorldScale(step).x;
  const long = (RIBBON * size) / (KNOTS - 1);
  prop.localToWorld(tip.set(0, STICK, 0));
  if (trail.fresh || tip.distanceTo(now[0]!) > 4 * size) now.forEach((p, i) => old[i]!.copy(p.set(tip.x, tip.y - i * long * 0.7, tip.z)));
  trail.fresh = false;
  now[0]!.copy(tip);
  const frames = Math.min(2, dt * 60);
  for (let i = 1; i < KNOTS; i++) {
    const p = now[i]!;
    step.copy(p).sub(old[i]!).multiplyScalar(0.94);
    old[i]!.copy(p);
    p.addScaledVector(step, Math.min(1, frames));
    p.y -= 0.0035 * size * frames;
  }
  for (let pass = 0; pass < 4; pass++) for (let i = 1; i < KNOTS; i++) {
    const d = step.copy(now[i]!).sub(now[i - 1]!).length() || 1;
    if (d > long) now[i]!.copy(now[i - 1]!).addScaledVector(step, long / d);
  }
  if (body && tangled > 0) for (let i = 1; i < KNOTS; i++) {
    const k = i / (KNOTS - 1);
    const a = 2.6 + k * 27;
    const wide = 0.84 - 0.34 * Math.max(0, k * 1.1 - 0.7);
    body.localToWorld(step.set(Math.sin(a) * wide, 0.5 + k * 0.86, Math.cos(a) * wide));
    // Zawija się od początku do końca, a nie cała naraz.
    now[i]!.lerp(step, Math.min(1, Math.max(0, tangled * 2 - k)));
    old[i]!.copy(now[i]!);
  }
  const at = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  view.copy(prop.matrixWorld).invert();
  for (let i = 0; i < KNOTS; i++) {
    const p = now[i]!;
    step.copy(now[Math.min(KNOTS - 1, i + 1)]!).sub(now[Math.max(0, i - 1)]!).normalize();
    // Szerokość leży w poprzek biegu wstążki i lekko się skręca.
    across.set(Math.sin(i * 0.5), 0.35, Math.cos(i * 0.5)).cross(step).normalize().multiplyScalar(0.075 * size);
    for (const s of [-1, 1]) {
      tip.copy(p).addScaledVector(across, s).applyMatrix4(view);
      at.setXYZ(i * 2 + (s > 0 ? 1 : 0), tip.x, tip.y, tip.z);
    }
  }
  at.needsUpdate = true;
}

const PROPS: Partial<Record<SportKey, () => THREE.Object3D>> = { vault: pole, hammer: kettle, lift: barbell, bike, ski: skis, ribbon: ribbonStick, fence: foil };
/** Sam sprzęt, bez generała: składak, sztanga, tyczka, kocioł na łańcuchu, narty, wstążka, szpada. Null, gdy sport nic nie ma. */
export function propModel(sport: SportKey): THREE.Object3D | null {
  return PROPS[sport]?.() ?? null;
}

const [one, other, aim, mid] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const facing = new THREE.Quaternion();
const AHEAD = new THREE.Vector3(0, 0, 1);
/** Gdzie prawa dłoń trzyma tyczkę, w metrach od dolnego końca. */
export const GRIP = POLE - 0.75;
export type Hold = {
  /** Składak: ułamek obrotu korby, ten sam co w `bikePose`. */
  turn?: number;
  /** Tyczka: zgięcie od 0 do 1. Bez niego niesie ją w biegu, czubkiem do przodu. */
  bend?: number;
  /** Szpada i wstążka: kierunek z `fenceWay` albo `ribbonWay`. */
  way?: readonly [number, number, number];
};
/**
 * Kładzie sprzęt w dłonie. Wołać po `figure.pose`, gdy postać już stoi tam, gdzie ma być. Sprzęt musi mieć tego samego
 * rodzica i tę samą skalę co `figure.root`. Tyczkę w locie i rzucony kocioł gra prowadzi sama.
 */
export function holdProp(figure: Figure, sport: SportKey, prop: THREE.Object3D, { turn = 0, bend, way }: Hold = {}): void {
  const { root } = figure;
  root.updateWorldMatrix(true, true);
  const home = root.parent ?? root;
  const palm = (i: 0 | 1, out: THREE.Vector3) => home.worldToLocal(figure.palms[i].getWorldPosition(out));
  prop.scale.copy(root.scale);
  prop.position.copy(root.position);
  prop.quaternion.copy(root.quaternion);
  if (sport === 'bike') {
    // `bikePose` unosi generała na siodełko, a rower zostaje na ziemi.
    prop.position.addScaledVector(aim.set(0, 1, 0).applyQuaternion(root.quaternion), -0.06 * root.scale.y);
    for (const name of ['front', 'back', 'crank']) prop.getObjectByName(name)!.rotation.x = turn * Math.PI * 2 * (name === 'crank' ? 1 : 2);
    return;
  }
  if (sport === 'ski') {
    // Narty idą za butami, a w locie tylko trochę zadzierają czubki.
    const tip = new THREE.Euler().setFromQuaternion(root.quaternion, 'YXZ');
    const flat = Math.abs(tip.x) < 1.3 ? 0.16 : 1;
    aim.set(0, 0, 0);
    root.traverse((it) => { if (it instanceof THREE.SkinnedMesh && !aim.lengthSq()) for (const leg of [JOINT.rightLeg, JOINT.leftLeg]) aim.add(home.worldToLocal(it.skeleton.bones[leg + 2]!.getWorldPosition(mid)).multiplyScalar(0.5)); });
    tip.x *= flat;
    prop.quaternion.setFromEuler(tip);
    // Kostka jest 9 cm nad nartą.
    prop.position.copy(aim).addScaledVector(mid.set(0, 1, 0).applyQuaternion(prop.quaternion), -0.095 * root.scale.y);
    return;
  }
  palm(0, one);
  palm(1, other);
  if (sport === 'lift') {
    prop.position.copy(one).add(other).multiplyScalar(0.5);
    // Sztanga trzyma się osi dłoni, a nie obraca wokół niej.
    prop.quaternion.premultiply(facing.setFromUnitVectors(aim.set(1, 0, 0).applyQuaternion(root.quaternion), mid.copy(other).sub(one).normalize()));
  } else if (sport === 'hammer') {
    prop.position.copy(one).add(other).multiplyScalar(0.5);
    home.worldToLocal(root.localToWorld(mid.set(0, 1.05, 0)));
    aim.copy(prop.position).sub(mid).normalize();
    // Wolny kocioł leży na trawie, a nie pod nią.
    aim.y = Math.max(aim.y, (root.position.y + 0.38 * root.scale.y - prop.position.y) / ((CHAIN + 0.05) * root.scale.y));
    prop.quaternion.setFromUnitVectors(AHEAD, aim.normalize());
  } else if (sport === 'vault') {
    bendPole(prop, bend ?? 0);
    if (bend === undefined) {
      prop.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, aim.copy(one).sub(other).normalize());
      mid.set(0, GRIP, 0);
    } else {
      const [a, far] = [Math.max(0.0001, bend) * 2.6, POLE / (Math.max(0.0001, bend) * 2.6)];
      const yaw = new THREE.Euler().setFromQuaternion(root.quaternion, 'YXZ').y;
      prop.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
      mid.set(0, Math.sin((a * GRIP) / POLE) * far, far - Math.cos((a * GRIP) / POLE) * far);
    }
    prop.position.copy(one).sub(mid.multiply(prop.scale).applyQuaternion(prop.quaternion));
  } else {
    aim.set(...(way ?? [0, 0.5, 0.9])).normalize().applyQuaternion(root.quaternion);
    prop.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, aim);
    prop.position.copy(one);
  }
}

/** Medal na podium. Złoty zwycięzca trzyma w prawej dłoni, bo go całuje, a srebrny i brązowy wiszą na piersi. */
export function giveMedal(figure: Figure, general: number, place: 1 | 2 | 3): { off(): void } {
  const color = ['#ffc933', '#d5dae2', '#c9783c'][place - 1]!;
  const disc = [put(tube(0.13, 0.13, 0.035, color, 'shiny', 16), 0, 0, 0, Math.PI / 2), put(digits(place, 0.13, INK), 0, 0, 0.02), put(part(new THREE.TorusGeometry(0.12, 0.016, 5, 16), color, 'shiny'), 0, 0, 0.018)];
  const t = tailor(GENERALS[general]!);
  const high = 1.02;
  const it = bake(group(...(place === 1
    ? [put(group(...disc), 0, 0.02, 0.15), ...[-1, 1].map((s) => path([[s * 0.03, 0.13, 0.14], [s * 0.1, 0.02, 0.1], [s * 0.07, -0.2, 0.08], [s * 0.03, -0.34, 0.1]], 0.028, s > 0 ? CREAM : '#d8303c', 'matte', 8))]
    : [t.on(group(...disc), 0, high, 0.1, -0.2), ...[-1, 1].map((s) => path([[s * 0.22, 1.47, 0], [s * 0.2, 1.38, t.r(1.38, 0.05)], [s * 0.11, 1.24, t.r(1.24, 0.05)], [s * 0.02, high + 0.12, t.r(high + 0.12, 0.07)]], 0.03, s > 0 ? CREAM : '#d8303c', 'matte', 10))])));
  if (place === 1) figure.palms[0].add(it);
  else figure.root.getObjectByName('hat')!.parent!.add(it);
  return { off: () => it.removeFromParent() };
}
