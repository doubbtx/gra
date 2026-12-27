import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, path, put, sign, tube } from '../../ui/kit.ts';
import { BELT, LOOK, TUNNEL } from '../data/look.ts';

function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export type Case = { root: THREE.Group; lid: THREE.Group; items: THREE.Object3D[]; glove: THREE.Object3D };

/** Skarpety, każda z innej pary. */
export function socksModel(): THREE.Group {
  const heap = group();
  const random = dice(5);
  for (let i = 0; i < 7; i++) {
    const color = LOOK.socks[i % LOOK.socks.length]!;
    const sock = group(put(box(0.1, 0.24, 0.09, color), 0, 0.12, 0), put(box(0.1, 0.09, 0.2, color), 0, 0.03, 0.06), put(box(0.115, 0.05, 0.1, LOOK.paper), 0, 0.23, 0), put(box(0.1, 0.05, 0.05, LOOK.paper), 0, 0.03, 0.15));
    heap.add(put(sock, (i - 3) * 0.11, 0.05 + random() * 0.08, (i % 2) * 0.12 - 0.06, random() * 0.5 - 0.3, random() * 2 - 1, random() * 0.9 - 0.45));
  }
  return bake(heap, { vary: 0.04 });
}

const bottle = (color: string, full: boolean): THREE.Group =>
  group(
    put(tube(0.085, 0.09, 0.3, color, 'shiny', 10), 0, 0.15, 0),
    put(tube(0.032, 0.08, 0.09, color, 'shiny', 10), 0, 0.345, 0),
    put(tube(0.032, 0.032, 0.1, color, 'shiny', 8), 0, 0.43, 0),
    ...(full ? [put(tube(0.04, 0.036, 0.06, LOOK.wood, 'matte', 8), 0, 0.5, 0)] : []),
    put(tube(0.093, 0.093, 0.13, LOOK.paper, 'matte', 10), 0, 0.16, 0),
    put(box(0.07, 0.05, 0.01, LOOK.red), 0, 0.16, 0.093),
  );

/** Trzy butelki z zakładu, którego nie ma w rejestrze. */
export function boozeModel(): THREE.Group {
  return bake(group(put(bottle(LOOK.bottle[0], true), -0.24, 0, 0, 0, 0.2, 0.08), put(bottle(LOOK.bottle[1], true), 0.01, 0.03, 0.03), put(bottle(LOOK.bottle[2], true), 0.26, 0, -0.01, 0, -0.3, -0.1)), { vary: 0.03 });
}

/** Rękawica bokserska na sprężynie. */
export function gloveModel(): THREE.Group {
  const coil: [number, number, number][] = [];
  for (let i = 0; i <= 26; i++) coil.push([Math.cos(i * 1.15) * 0.09, i * 0.022, Math.sin(i * 1.15) * 0.09]);
  return bake(
    group(
      path(coil, 0.018, LOOK.steel, 'shiny', 70),
      put(tube(0.13, 0.12, 0.13, LOOK.paper, 'matte', 12), 0, 0.63, 0),
      put(ball(0.22, LOOK.red, 'shiny', [1, 0.95, 0.9]), 0, 0.84, 0.02),
      put(ball(0.1, LOOK.red, 'shiny', [0.8, 1.2, 0.9]), 0.19, 0.78, 0.1),
    ),
    { vary: 0.02 },
  );
}

/** Podpucha: rękawica, a obok jedna pusta butelka, żeby brzęczało. */
export function trapModel(): THREE.Group {
  return group(gloveModel(), bake(group(put(bottle(LOOK.bottle[0], false), -0.3, 0.05, 0.04, 0, 0, 1.2))));
}

/** Walizka właściciela. Wieko ma zawias z tyłu, więc po otwarciu z przodu widać, co jest w środku. */
export function caseModel(color: string, at: number): Case {
  const leather = LOOK.leather[at % LOOK.leather.length]!;
  const [w, d] = [0.98, 0.62];
  const corners = (y: number, z: number) => [-1, 1].flatMap((sx) => [-1, 1].map((sz) => put(box(0.12, 0.13, 0.12, LOOK.wood), sx * (w / 2 - 0.045), y, z + sz * (d / 2 - 0.045))));
  const base = bake(
    group(
      put(box(w, 0.05, d, leather), 0, 0.025, 0),
      ...[-1, 1].map((s) => put(box(w, 0.24, 0.05, leather), 0, 0.12, s * (d / 2 - 0.025))),
      ...[-1, 1].map((s) => put(box(0.05, 0.24, d, leather), s * (w / 2 - 0.025), 0.12, 0)),
      put(box(w - 0.1, 0.02, d - 0.1, LOOK.lining), 0, 0.07, 0),
      ...[-0.28, 0.28].map((x) => put(box(0.09, 0.245, d + 0.02, color), x, 0.12, 0)),
      ...corners(0.065, 0),
      put(box(0.1, 0.07, 0.03, LOOK.brass, 'shiny'), -0.14, 0.2, d / 2 + 0.01),
      put(box(0.1, 0.07, 0.03, LOOK.brass, 'shiny'), 0.14, 0.2, d / 2 + 0.01),
      path([[-0.12, 0.09, d / 2], [-0.1, 0.09, d / 2 + 0.09], [0.1, 0.09, d / 2 + 0.09], [0.12, 0.09, d / 2]], 0.022, LOOK.wood),
    ),
    { vary: 0.03 },
  );
  const lid = put(
    bake(
      group(
        put(box(w, 0.13, d, leather), 0, 0.065, d / 2),
        put(box(w - 0.12, 0.012, d - 0.12, LOOK.lining), 0, -0.004, d / 2),
        ...[-0.28, 0.28].map((x) => put(box(0.09, 0.14, d + 0.02, color), x, 0.066, d / 2)),
        ...corners(0.075, d / 2),
        // Naklejki z miejsc, w których go nie było.
        put(box(0.2, 0.012, 0.14, LOOK.paper), 0.02, 0.132, d / 2 + 0.06, 0, 0.3),
        put(box(0.12, 0.014, 0.05, LOOK.red), 0.02, 0.134, d / 2 + 0.06, 0, 0.3),
      ),
      { vary: 0.03 },
    ),
    0,
    0.24,
    -d / 2,
  );
  const [socks, booze, trap] = [socksModel(), boozeModel(), trapModel()];
  const items = [socks, booze, trap].map((item) => {
    item.position.y = 0.08;
    item.visible = false;
    return item;
  });
  return { root: group(base, lid, ...items), lid, items, glove: trap.children[0]! };
}

/** Burek z ochrony granic. Chustka mówi, czyj jest dzisiaj. */
export function dogModel(scarf: string): { root: THREE.Group; tail: THREE.Object3D; legs: THREE.Object3D[]; head: THREE.Object3D } {
  const body = bake(
    group(
      put(ball(0.2, LOOK.dog, 'matte', [0.85, 0.85, 1.6]), 0, 0.42, 0),
      put(ball(0.19, LOOK.dog, 'matte', [0.95, 1, 0.9]), 0, 0.46, 0.22),
      put(ball(0.12, LOOK.dogDark, 'matte', [1.2, 0.6, 1.2]), 0, 0.55, -0.1),
      put(tube(0.13, 0.17, 0.1, scarf, 'matte', 10), 0, 0.58, 0.29, 0.6),
    ),
    { vary: 0.04 },
  );
  const head = put(
    bake(
      group(
        put(ball(0.17, LOOK.dog), 0, 0.06, 0),
        put(box(0.14, 0.11, 0.2, LOOK.dog), 0, 0.01, 0.17),
        put(ball(0.045, LOOK.ink, 'shiny'), 0, 0.05, 0.28),
        ...[-1, 1].map((s) => put(box(0.05, 0.2, 0.11, LOOK.dogDark), s * 0.17, 0.06, -0.02, 0.15, 0, s * 0.3)),
        ...[-1, 1].map((s) => put(ball(0.026, LOOK.ink, 'shiny'), s * 0.075, 0.1, 0.145)),
      ),
      { vary: 0.03 },
    ),
    0,
    0.68,
    0.38,
  );
  const legs = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => put(bake(group(limb([0, 0, 0], [0, -0.28, 0], 0.05, sz > 0 ? LOOK.dog : LOOK.dogDark), put(box(0.1, 0.06, 0.14, LOOK.paper), 0, -0.31, 0.02))), sx * 0.11, 0.34, sz * 0.2)));
  const tail = put(bake(group(limb([0, 0, 0], [0, 0.22, -0.12], 0.035, LOOK.dogDark))), 0, 0.5, -0.3);
  return { root: group(body, head, tail, ...legs), tail, legs, head };
}

/** Taśma na całą szerokość i tunel, z którego wyjeżdżają walizki. */
export function beltModel(half: number): { root: THREE.Group; slats: THREE.Group } {
  const from = -half - TUNNEL;
  const to = half + 5;
  const long = to - from;
  const middle = (from + to) / 2;
  const body = group(
    put(box(long, 0.16, BELT.wide + 0.16, LOOK.steelDark), middle, BELT.top - 0.11, 0),
    put(box(long, 0.52, 0.06, LOOK.steel), middle, BELT.top - 0.42, BELT.wide / 2 + 0.05),
    put(box(long, 0.05, 0.1, LOOK.hazard[0]), middle, BELT.top - 0.15, BELT.wide / 2 + 0.09),
    ...[-1, 1].map((s) => put(box(long, 0.07, 0.07, LOOK.steel, 'shiny'), middle, BELT.top + 0.01, s * (BELT.wide / 2 + 0.05))),
    put(box(long, 0.02, BELT.wide, LOOK.rubber), middle, BELT.top - 0.02, 0),
  );
  for (let x = from + 0.4; x < to; x += 1.45) body.add(put(box(0.1, BELT.top - 0.1, 0.1, LOOK.steelDark), x, (BELT.top - 0.1) / 2, BELT.wide / 2 - 0.02));
  const slats = group();
  for (let x = from; x < to; x += 0.39) slats.add(put(box(0.05, 0.012, BELT.wide - 0.04, LOOK.rubberLight), x, BELT.top - 0.006, 0));
  const tunnel = group(
    put(box(1.7, 1.5, BELT.wide + 0.5, LOOK.steel), from + 0.5, BELT.top + 0.62, -0.02),
    put(box(1.76, 0.16, BELT.wide + 0.56, LOOK.hazard[0]), from + 0.5, BELT.top + 1.42, -0.02),
    put(box(0.02, 0.86, BELT.wide - 0.06, LOOK.ink), from + 1.36, BELT.top + 0.42, 0),
    put(box(0.5, 0.3, 0.04, LOOK.ink), from + 0.5, BELT.top + 0.95, BELT.wide / 2 + 0.25),
    put(tube(0.09, 0.11, 0.16, LOOK.red, 'glow', 10), from + 0.5, BELT.top + 1.58, 0),
  );
  for (let i = 0; i < 6; i++) tunnel.add(put(box(0.03, 0.8, 0.14, LOOK.rubberLight), from + 1.39, BELT.top + 0.42, (i - 2.5) * 0.16, 0, 0, 0.05 * ((i % 3) - 1)));
  return { root: group(bake(body, { vary: 0.02 }), bake(tunnel, { vary: 0.03 })), slats: bake(slats) };
}

/** Hala odpraw na przejściu, którego nie ma na mapie. */
export function hallModel(): THREE.Group {
  const root = new THREE.Group();
  const random = dice(29);
  const back = -2.1;
  const wall = group(put(box(70, 16, 0.3, LOOK.wall), 0, 8, back - 0.2), put(box(70, 1.9, 0.08, LOOK.dado), 0, 0.95, back), put(box(70, 0.09, 0.12, LOOK.rail), 0, 1.92, back + 0.03), put(box(70, 0.2, 0.14, LOOK.rail), 0, 0.1, back + 0.05));
  root.add(paintLast(bake(wall, { vary: 0.02 })));
  const floor = group();
  for (let row = 0; row < 11; row++) for (let i = 0; i < 26; i++) floor.add(put(box(1.17, 0.08, 1.17, LOOK.floor[Math.floor(random() * 3)]!), (i - 12.5) * 1.2, -0.04, back + 0.6 + row * 1.2));
  floor.add(put(box(70, 0.05, 40, LOOK.floor[1]), 0, -0.11, 16));
  root.add(paintLast(bake(floor, { vary: 0.03 })));

  const things = group();
  // Okna, za którymi stoi kolejka maluchów z przyczepkami.
  for (const x of [-9.4, 9.4]) {
    things.add(put(box(3.2, 2.3, 0.1, LOOK.wood), x, 3.7, back), put(box(2.96, 2.06, 0.12, LOOK.glass, 'glow'), x, 3.7, back + 0.02), put(box(0.1, 2.06, 0.16, LOOK.wood), x, 3.7, back + 0.04), put(box(3.4, 0.1, 0.34, LOOK.wood), x, 2.52, back + 0.12));
    for (let i = 0; i < 3; i++) things.add(put(box(0.6, 0.24, 0.02, LOOK.socks[i]!), x - 0.9 + i * 0.85, 2.92, back + 0.09), put(box(0.34, 0.18, 0.02, LOOK.socks[i]!), x - 0.92 + i * 0.85, 3.1, back + 0.09));
  }
  // Skonfiskowane rzeczy na szafie: walizki i jeden bardzo podejrzany gęsior.
  for (const s of [-1, 1]) {
    things.add(put(box(1.5, 2.1, 0.6, LOOK.steelDark), s * 6.5, 1.05, back + 0.35), put(box(0.03, 1.9, 0.02, LOOK.ink), s * 6.5, 1.05, back + 0.66));
    for (let i = 0; i < 3; i++) things.add(put(box(1.1 - i * 0.16, 0.26, 0.44, LOOK.leather[i]!), s * 6.5 + random() * 0.2 - 0.1, 2.24 + i * 0.27, back + 0.36, 0, random() * 0.3 - 0.15));
  }
  root.add(bake(things, { vary: 0.04 }));
  root.add(put(sign(3.4, 0.86, LOOK.rail, LOOK.paper, [['ODPRAWA CELNA', 0.42], ['czynne, gdy ktoś jest', 0.2]]), 0, 3.5, back + 0.1));
  root.add(put(sign(1.5, 1.0, LOOK.paper, LOOK.red, [['BIMBER', 0.3], ['to nie jest', 0.17], ['pamiątka', 0.17]]), -3.3, 3.45, back + 0.09, 0, 0, 0.03));
  root.add(put(sign(1.5, 1.0, LOOK.paper, LOOK.ink, [['PSA', 0.3], ['nie karmić', 0.17], ['dowodami', 0.17]]), 3.3, 3.45, back + 0.09, 0, 0, -0.03));
  return root;
}
