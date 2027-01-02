import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, part, put, sign, tube } from '../../ui/kit.ts';
import { LOOK } from '../data/look.ts';
import { LANE } from './road.ts';

const { dark, red, white, gold, steel, iron, wood, army, train, rust, brass } = LOOK;
const only = (root: THREE.Object3D, grounded = false): THREE.Mesh => bake(root, { only: 'matte', grounded }).children[0] as THREE.Mesh;
/** Sama bryła, do sklejania w duże kawałki okolicy i do rysowania wielu naraz. */
const solid = (root: THREE.Object3D, grounded = false): THREE.BufferGeometry => only(root, grounded).geometry as THREE.BufferGeometry;

/** Wysokość pokładu drezyny i osi wajchy nad szynami. */
export const DECK = 0.62;
export const PIVOT = 1.05;
/** Pół długości wajchy, od osi do rączki. */
export const ARM = 0.88;

/** Drezyna: pokład, wajcha i osie. Przód patrzy w +Z. */
export function carModel(): { body: THREE.Group; lever: THREE.Group; axles: THREE.Group[] } {
  const planks = [-0.6, -0.3, 0, 0.3, 0.6].map((x, i) => put(box(0.28, 0.1, 3, wood[i % 3]!), x, DECK - 0.05, 0));
  const body = bake(group(
    ...planks, put(box(1.62, 0.16, 0.16, iron), 0, DECK - 0.16, 0.95), put(box(1.62, 0.16, 0.16, iron), 0, DECK - 0.16, -0.95), ...[-1, 1].map((s) => put(box(0.14, 0.18, 3.1, rust), s * 0.72, DECK - 0.17, 0)),
    limb([-0.34, DECK, 0], [0, PIVOT, 0], 0.07, red), limb([0.34, DECK, 0], [0, PIVOT, 0], 0.07, red), limb([0, DECK, 0.4], [0, PIVOT - 0.05, 0], 0.05, red), limb([0, DECK, -0.4], [0, PIVOT - 0.05, 0], 0.05, red), put(tube(0.11, 0.11, 0.34, brass, 'shiny', 10), 0, PIVOT, 0, 0, 0, Math.PI / 2),
    ...[-1, 1].map((s) => put(box(1.3, 0.18, 0.12, gold), 0, DECK - 0.1, s * 1.53)), put(ball(0.13, '#fff3c0', 'glow'), 0.5, DECK + 0.1, 1.5), put(tube(0.15, 0.15, 0.1, dark, 'matte', 10), 0.5, DECK + 0.1, 1.43, Math.PI / 2),
    put(box(0.34, 0.26, 0.44, army[0]), -0.55, DECK + 0.13, 1.1), put(box(0.36, 0.05, 0.46, army[1]), -0.55, DECK + 0.28, 1.1),
  ));
  const lever = bake(group(limb([0, 0, -ARM], [0, 0, ARM], 0.06, steel, 'shiny'), ...[-1, 1].map((s) => limb([-0.44, 0.02, s * ARM], [0.44, 0.02, s * ARM], 0.055, wood[1]))));
  lever.position.set(0, PIVOT + 0.1, 0);
  const axles = [0.95, -0.95].map((z) => {
    const axle = bake(group(limb([-0.7, 0, 0], [0.7, 0, 0], 0.05, iron), ...[-1, 1].flatMap((s) => [put(tube(0.33, 0.33, 0.12, dark, 'matte', 14), s * 0.72, 0, 0, 0, 0, Math.PI / 2), put(tube(0.38, 0.38, 0.04, steel, 'shiny', 14), s * 0.66, 0, 0, 0, 0, Math.PI / 2), put(box(0.14, 0.5, 0.09, red), s * 0.74, 0, 0), put(box(0.14, 0.09, 0.5, red), s * 0.74, 0, 0)])));
    axle.position.set(0, 0.36, z);
    return axle;
  });
  return { body, lever, axles };
}

/** Szeregowy na drugim końcu wajchy. Jedzie tyłem, więc widzi pociąg przez cały czas. */
export function privateModel(): THREE.Group {
  return bake(group(
    ...[-1, 1].flatMap((s) => [limb([s * 0.17, 0.12, 0], [s * 0.15, 0.62, 0], 0.13, army[1]), put(ball(0.16, dark, 'matte', [0.9, 0.6, 1.4], 1), s * 0.18, 0.09, 0.06)]),
    put(ball(0.42, army[0], 'matte', [0.95, 1.1, 0.8], 2), 0, 0.98, 0), put(tube(0.39, 0.39, 0.1, '#6b4b34', 'matte', 14), 0, 0.82, 0), put(box(0.14, 0.12, 0.05, brass), 0, 0.82, 0.38),
    put(ball(0.3, LOOK.skin, 'matte', [1, 1.05, 0.95], 2), 0, 1.58, 0), put(ball(0.08, '#e8956f'), 0, 1.55, 0.3),
    lathe([[0.4, 1.66], [0.42, 1.68], [0.37, 1.84], [0.21, 1.98], [0, 2.02]], army[2]!, 'matte', 16), put(tube(0.415, 0.415, 0.04, iron, 'matte', 16), 0, 1.67, 0),
    // Oczy jak spodki i otwarte usta.
    ...[-1, 1].flatMap((s) => [put(ball(0.1, '#ffffff', 'matte', [1, 1.2, 0.6], 1), s * 0.12, 1.63, 0.24), put(ball(0.038, dark), s * 0.11, 1.62, 0.31)]), put(ball(0.085, '#5a1f22', 'matte', [1, 1.3, 0.5], 1), 0, 1.4, 0.26),
  ), { vary: 0.02 });
}
/** Ręka szeregowego o długości 1, od barku w dół osi Z. */
export const sleeveGeometry = (): THREE.BufferGeometry => solid(group(limb([0, 0, 0], [0, 0, 0.86], 0.1, army[0]), put(ball(0.11, LOOK.skin), 0, 0, 0.95)));

/** Wysokość półki nad pługiem, na której stoją złapani. */
export const LEDGE = 3.05;
/** Pociąg pancerny na wszystkich torach naraz. Początek układu to czubek pługa, a przód patrzy w +Z. */
export function trainModel(lanes: number): { root: THREE.Group; eyes: THREE.Object3D; chimney: THREE.Vector3 } {
  const half = (lanes * LANE) / 2 + 0.9;
  const root = group();
  // Pług: blacha, czerwona paszcza na całą szerokość i zęby.
  root.add(put(box(half * 2, 1.5, 0.3, train[0]!), 0, 2.1, -1.1, 0.42), put(box(half * 2, 1.35, 0.34, LOOK.mouth), 0, 0.95, -0.55, 0.5), put(box(half * 2, 0.16, 1.9, train[2]!), 0, LEDGE - 0.08, -2.2), put(box(half * 2, 0.22, 0.3, gold), 0, LEDGE - 0.1, -1.3), put(box(half * 2, 2.9, 0.4, train[1]!), 0, 1.6, -3));
  const teeth = Math.round((half * 2) / 0.9);
  for (let i = 0; i < teeth; i++) {
    const x = -half + ((i + 0.5) * half * 2) / teeth;
    const wide = (half / teeth) * 1.02;
    const tooth = (up: number, long: number) => part(new THREE.ConeGeometry(wide, long, 4).rotateY(Math.PI / 4).scale(1, up, 0.5), white);
    root.add(put(tooth(-1, 0.85), x, 1.42, -0.52, 0.5), put(tooth(1, 0.7), x, 0.48, -0.05, 0.5));
  }
  // Kolce nad pługiem widać z drezyny, gdy pociąg siedzi na karku. Za nimi pomost z węglem dla zgarniętych.
  for (let i = 0; i < teeth; i++) root.add(put(part(new THREE.ConeGeometry(half / teeth, 1.15, 4).rotateY(Math.PI / 4), white), -half + ((i + 0.5) * half * 2) / teeth, LEDGE + 0.42, -1.05, 0.62));
  root.add(put(box(half * 2, 0.2, 6.4, dark), 0, LEDGE - 0.75, -6.2), put(box(half * 2, 0.7, 0.16, train[2]!), 0, LEDGE - 0.4, -3.15), put(box(half * 2, 0.5, 0.2, gold), 0, LEDGE - 0.45, -9.3));
  for (let x = -half + 0.6; x < half; x += 1.2) root.add(put(box(1.06, 0.08, 5.9, wood[Math.round(x * 3 + 90) % 3]!), x, LEDGE - 0.62, -6.2));
  for (let i = 0; i < lanes; i++) {
    const x = (i - (lanes - 1) / 2) * LANE + 1.5;
    root.add(put(ball(0.85, LOOK.coal, 'matte', [1.25, 0.75, 1.1], 1), x, LEDGE - 0.45, -5), put(ball(0.5, '#3a3642', 'matte', [1, 0.8, 1], 1), x - 0.75, LEDGE - 0.5, -5.7), put(ball(0.34, '#3a3642', 'matte', [1, 0.9, 1], 1), x + 0.3, LEDGE + 0.1, -4.7), put(box(0.9, 0.7, 0.7, army[i % 3]!), x - 1.9, LEDGE - 0.25, -7.4, 0, i * 0.7));
  }
  for (let x = -half + 1.2; x < half; x += 2.4) root.add(put(ball(0.1, steel), x, 2.55, -0.78), limb([x, 0.9, -2.9], [x, 2.9, -2.9], 0.07, train[2]!));
  // Kocioł stoi dalej, żeby kamera zmieściła się nad pługiem.
  root.add(
    put(tube(2.3, 2.3, 9, train[0]!, 'matte', 22), 0, 3.5, -17, Math.PI / 2), put(tube(2.34, 2.34, 0.5, brass, 'matte', 22), 0, 3.5, -13.5, Math.PI / 2), put(tube(2.34, 2.34, 0.5, brass, 'matte', 22), 0, 3.5, -17.5, Math.PI / 2), put(tube(2, 2.15, 0.3, dark, 'matte', 22), 0, 3.5, -12.4, Math.PI / 2),
    put(tube(0.95, 0.6, 2.6, dark, 'matte', 14), 0, 6.8, -14.2), put(tube(1.05, 1.05, 0.3, red, 'matte', 14), 0, 8.1, -14.2), put(ball(0.8, brass, 'matte', [1, 0.9, 1], 2), 0, 5.9, -17.4), put(box(5.6, 5, 4, train[2]!), 0, 4, -23.5), put(box(6.2, 0.35, 5, dark), 0, 6.7, -23.4), put(box(half * 1.5, 1.1, 22, train[1]!), 0, 1.1, -14.5),
  );
  for (const s of [-1, 1]) {
    for (const z of [-11, -14, -17, -20]) root.add(put(tube(1.15, 1.15, 0.4, dark, 'matte', 18), s * 2.9, 1.2, z, 0, 0, Math.PI / 2), put(tube(0.85, 0.85, 0.46, red, 'matte', 14), s * 2.9, 1.2, z, 0, 0, Math.PI / 2));
    // Wieżyczki z działkami po bokach, zawsze w złą stronę.
    const x = s * Math.min(half * 0.62, 11);
    root.add(put(tube(1.3, 1.5, 1.5, train[2]!, 'matte', 12), x, 2.5, -9), put(ball(1.25, train[0]!, 'matte', [1, 0.6, 1], 2), x, 3.3, -9), limb([x, 3.5, -8.5], [x + s * 1.2, 4.4, -6.6], 0.16, iron));
    // Nozdrza.
    root.add(put(ball(0.22, dark, 'matte', [1, 0.7, 0.4], 1), s * 0.5, 4.3, -12.15));
  }
  // Oczy na kotle: duże, złe i świecące.
  const eyes = bake(group(...[-1, 1].flatMap((s) => [put(ball(0.72, '#fff3c0', 'glow', [1, 1, 0.4], 2), s * 1.02, 4.15, -12.15), put(ball(0.3, red, 'glow', [1, 1.1, 0.5], 1), s * 0.88, 4.05, -11.95), put(box(1.5, 0.34, 0.3, dark), s * 1.05, 4.85, -12.0, 0, 0, s * 0.38)])), { shadows: false });
  const body = bake(root);
  return { root: group(body, eyes), eyes, chimney: new THREE.Vector3(0, 8.4, -14.2) };
}

/** Tabliczka z ograniczeniem przed zakrętem. */
export function limitModel(sharp: boolean, way: number): THREE.Group {
  const plate = sign(2.4, 1.5, sharp ? red : gold, sharp ? white : LOOK.ink, [[way > 0 ? '↱' : '↰', 0.5], [sharp ? 'HAMUJ' : 'ZWOLNIJ', 0.2]]);
  plate.position.set(0, 3.1, -0.1);
  plate.rotation.y = Math.PI;
  return group(only(group(limb([-0.8, -0.4, 0], [-0.8, 3.4, 0], 0.08, dark), limb([0.8, -0.4, 0], [0.8, 3.4, 0], 0.08, dark))), plate);
}
/** Brama na starcie. */
export function gateModel(half: number, text: string): THREE.Group {
  const beams = group(put(box(half * 2, 0.34, 0.34, dark), 0, 7.9, 0), put(box(half * 2, 0.24, 0.24, dark), 0, 6, 0));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) beams.add(put(box(0.7, 1.16, 0.7, i % 2 ? white : red), s * half, 0.5 + i * 1.16, 0));
    beams.add(put(ball(0.5, gold), s * half, 8.7, 0));
  }
  const plate = sign(Math.min(half * 1.5, 14), 1.7, red, white, [[text, 0.5]]);
  plate.position.set(0, 6.95, -0.24);
  plate.rotation.y = Math.PI;
  return group(only(beams), plate);
}

/** Łopata, która przestawia zwrotnice. */
export const shovelGeometry = (): THREE.BufferGeometry => solid(group(limb([0, -0.55, 0], [0, 0.6, 0], 0.05, wood[0]), put(box(0.34, 0.07, 0.08, wood[1]), 0, 0.66, 0), put(box(0.44, 0.55, 0.06, steel), 0, -0.8, 0)));
export const coalGeometry = (): THREE.BufferGeometry => solid(group(ball(0.34, LOOK.coal, 'matte', [1, 0.85, 0.95], 1), put(ball(0.2, '#3a3642', 'matte', [1, 1, 1], 1), 0.2, 0.12, 0.1)));
/** Strzałka leżąca na torze, patrzy w +Z. */
export function arrowGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape([[-0.24, -0.8], [0.24, -0.8], [0.24, 0.1], [0.62, 0.1], [0, 0.85], [-0.62, 0.1], [-0.24, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).rotateY(Math.PI);
}
/** Kura w biegu, dziobem w +Z. */
export const henGeometry = (): THREE.BufferGeometry => solid(group(put(ball(0.26, white, 'matte', [0.85, 0.9, 1.15], 1), 0, 0.36, 0), put(ball(0.15, white, 'matte', [1, 1.2, 1], 1), 0, 0.66, 0.24), put(ball(0.07, red, 'matte', [0.5, 1, 1.3], 1), 0, 0.82, 0.24), put(tube(0, 0.05, 0.14, gold, 'matte', 5), 0, 0.64, 0.42, Math.PI / 2), put(box(0.1, 0.26, 0.2, white), 0, 0.52, -0.28, -0.5), ...[-1, 1].flatMap((s) => [limb([s * 0.09, 0.2, 0], [s * 0.1, 0.02, 0.03], 0.02, gold), put(ball(0.024, dark), s * 0.11, 0.7, 0.33)])));
/** Krowa, głową w +Z. */
export const cowGeometry = (): THREE.BufferGeometry => solid(group(
  put(box(0.95, 0.85, 1.75, white), 0, 1.15, 0), put(ball(0.5, white, 'matte', [0.95, 0.85, 0.8], 2), 0, 1.15, 0.85), put(ball(0.5, white, 'matte', [0.95, 0.9, 0.7], 2), 0, 1.15, -0.85), put(ball(0.42, dark, 'matte', [0.4, 0.9, 1], 1), 0.36, 1.3, 0.25), put(ball(0.36, dark, 'matte', [0.5, 0.9, 1], 1), -0.34, 1.2, -0.4), put(ball(0.34, dark, 'matte', [1.1, 0.4, 1], 1), 0.1, 1.55, -0.55),
  put(box(0.46, 0.5, 0.66, white), 0, 1.62, 1.35, 0.25), put(box(0.48, 0.3, 0.3, LOOK.flesh), 0, 1.45, 1.66, 0.25), put(box(0.2, 0.3, 0.3, dark), 0.16, 1.76, 1.3, 0.25), ...[-1, 1].flatMap((s) => [limb([s * 0.2, 1.88, 1.22], [s * 0.36, 2.1, 1.24], 0.05, '#efe2b8'), put(ball(0.13, LOOK.flesh, 'matte', [1.5, 0.5, 0.8], 1), s * 0.38, 1.78, 1.16), put(ball(0.07, '#ffffff'), s * 0.17, 1.72, 1.66), put(ball(0.035, dark), s * 0.18, 1.72, 1.72), ...[0.6, -0.62].map((z) => limb([s * 0.32, 0.85, z], [s * 0.32, 0.12, z], 0.12, z > 0 ? white : dark))]),
  put(ball(0.2, LOOK.flesh, 'matte', [1, 0.7, 1.1], 1), 0, 0.72, -0.5), limb([0, 1.45, -1.18], [0.06, 0.8, -1.34], 0.035, white), put(ball(0.09, dark), 0.06, 0.74, -1.34),
));
/** Kopka siana na torze. */
export const hayGeometry = (): THREE.BufferGeometry => solid(group(put(ball(1, LOOK.hay[0], 'matte', [1, 0.85, 1.1], 1), 0, 0.35, 0), put(ball(0.6, LOOK.hay[1], 'matte', [1, 0.7, 1], 1), 0.5, 0.3, 0.5), put(ball(0.55, LOOK.hay[1], 'matte', [1, 0.7, 1], 1), -0.5, 0.3, -0.5)));

/** Rzeczy przy torach. Każda to jedna bryła, którą sklejamy w kawałki po kilkadziesiąt metrów. */
export const PROPS = {
  pine: () => solid(group(put(tube(0.16, 0.24, 1.3, wood[1], 'matte', 6), 0, 0.55, 0), put(tube(0, 1.75, 2.6, LOOK.leaf[0], 'matte', 7), 0, 2.3, 0), put(tube(0, 1.35, 2.2, LOOK.leaf[1], 'matte', 7), 0, 3.7, 0, 0, 0.5), put(tube(0, 0.95, 1.9, LOOK.leaf[1], 'matte', 7), 0, 5, 0))),
  oak: () => solid(group(put(tube(0.2, 0.3, 1.8, wood[1], 'matte', 6), 0, 0.8, 0), put(ball(1.5, LOOK.leaf[2], 'matte', [1, 0.85, 1], 1), 0, 2.9, 0), put(ball(1.05, LOOK.leaf[3], 'matte', [1, 0.9, 1], 1), 0.9, 2.5, 0.5), put(ball(0.95, LOOK.leaf[1], 'matte', [1, 0.9, 1], 1), -0.85, 2.6, -0.4))),
  bush: () => solid(group(put(ball(0.7, LOOK.leaf[1], 'matte', [1.2, 0.7, 1], 1), 0, 0.3, 0), put(ball(0.5, LOOK.leaf[3], 'matte', [1, 0.8, 1], 1), 0.6, 0.25, 0.3))),
  stone: () => solid(group(put(ball(0.95, LOOK.rock[0], 'matte', [1, 0.85, 0.9], 1), 0, 0.5, 0, 0.3, 0.5, 0.2), put(ball(0.55, LOOK.rock[1], 'matte', [1, 0.8, 1], 1), 0.62, 0.3, 0.3, 0, 1, 0), put(ball(0.4, LOOK.rock[2], 'matte', [1, 0.9, 1], 1), -0.6, 0.25, 0.35)), true),
  stack: () => solid(group(put(ball(1.2, LOOK.hay[0], 'matte', [1, 1.15, 1], 1), 0, 1, 0), put(tube(0.05, 0.05, 1, wood[1], 'matte', 5), 0, 2.6, 0))),
  house: () => house('#f0dcb4', '#b0503a'),
  house2: () => house('#d9e0d2', '#7b5646'),
  house3: () => house('#efc39b', '#8a4a3c'),
  /** Słup telegraficzny z poprzeczkami. */
  pole: () => solid(group(put(tube(0.1, 0.15, 6.4, wood[1], 'matte', 6), 0, 3, 0), ...[5.2, 5.8].flatMap((y) => [put(box(1.7, 0.12, 0.12, wood[2]), 0, y, 0), ...[-0.7, -0.35, 0.35, 0.7].map((x) => put(tube(0.05, 0.06, 0.18, white, 'matte', 6), x, y + 0.14, 0))]))),
  /** Strzałki na zewnętrznej zakrętu. Pokazują w lewo, patrząc od strony +Z. */
  arrow: () => solid(group(put(box(2, 1.05, 0.12, red), 0, 1.5, 0), limb([-0.7, -3, 0], [-0.7, 1.2, 0], 0.08, dark), limb([0.7, -3, 0], [0.7, 1.2, 0], 0.08, dark), ...[-0.55, 0.15].flatMap((x) => [put(box(0.62, 0.2, 0.06, white), x + 0.18, 1.69, 0.08, 0, 0, 0.75), put(box(0.62, 0.2, 0.06, white), x + 0.18, 1.31, 0.08, 0, 0, -0.75)]))),
  tie: () => solid(put(box(2.1, 0.14, 0.3, LOOK.tie), 0, 0.05, 0)),
  rail: () => solid(group(...[-1, 1].map((s) => put(box(0.11, 0.2, 1, steel), s * 0.66, 0.2, 0)))),
  /** Wajcha zwrotnicy z przeciwwagą. */
  post: () => solid(group(put(box(0.5, 0.2, 0.7, dark), 0, 0.1, 0), limb([0, 0.1, 0], [0, 2.05, 0], 0.06, dark), limb([0, 0.25, 0], [0.45, 0.75, 0], 0.05, steel), put(ball(0.15, red), 0.5, 0.8, 0))),
} satisfies Record<string, () => THREE.BufferGeometry>;
export type PropKey = keyof typeof PROPS;
function house(wall: string, roof: string): THREE.BufferGeometry {
  const root = group(put(box(6, 5.4, 7, wall), 0, 2.5, 0), put(part(new THREE.CylinderGeometry(4.1, 4.1, 7.6, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI), roof), 0, 6.9, 0), put(box(0.7, 1.6, 0.7, '#8d6a5c'), 1.5, 8.6, 1.5));
  for (const s of [-1, 1]) for (const z of [-2.2, 0, 2.2]) for (const y of [1.6, 4]) root.add(put(box(0.1, 1.15, 0.95, z || y > 2 ? '#6c97ad' : '#6a4630'), s * 3.02, z || y > 2 ? y : 1.1, z), put(box(0.16, 0.14, 1.2, white), s * 3.04, (z || y > 2 ? y : 1.1) - 0.65, z));
  return solid(root);
}
