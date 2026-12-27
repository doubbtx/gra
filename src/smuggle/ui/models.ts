import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, path, put, sign, slab, tube } from '../../ui/kit.ts';
import { BELT, DESK, HALL, LOOK, THING } from '../data/look.ts';
import { CASE } from '../data/rules.ts';
import { THINGS, type ThingKey } from '../data/things.ts';

function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

type Vec = [number, number, number];
/** Czego nie widać na prześwietleniu: papier, sznurek i napisy. */
const thin = <T extends THREE.Object3D>(object: T): T => {
  object.userData.thin = true;
  return object;
};
/** Kładzie toczoną rzecz na boku, dnem w lewo. Profil to pary: promień i odległość od środka, w decymetrach. */
const lying = (r: number, ...parts: THREE.Object3D[]): THREE.Group => put(group(...parts), 0, r, 0, 0, 0, -Math.PI / 2);
const FLAT = Math.PI / 2;

/** Bryły rzeczy z walizki. Wszystko w decymetrach, wzdłuż osi x, tak jak koła w `THINGS`. */
const BUILD: Record<ThingKey, () => THREE.Object3D> = {
  booze: () =>
    lying(
      0.45,
      lathe([[0, -1.45], [0.42, -1.45], [0.45, -1.38], [0.45, 0.1], [0.38, 0.35], [0.17, 0.68], [0.16, 1.12], [0.21, 1.14], [0.21, 1.24], [0, 1.24]], LOOK.bottle[0], 'shiny', 16),
      thin(put(tube(0.17, 0.15, 0.16, LOOK.wood, 'matte', 10), 0, 1.3, 0)),
      thin(put(tube(0.465, 0.465, 0.72, LOOK.paper, 'matte', 16), 0, -0.62, 0)),
      ...[-1.57, 0.5, 2.6].map((a) => thin(put(box(0.36, 0.13, 0.04, LOOK.red), Math.sin(a) * 0.455, -0.62, Math.cos(a) * 0.455, 0, a))),
    ),
  pan: () =>
    group(
      put(tube(1.15, 0.98, 0.3, THING.iron, 'shiny', 22), -0.7, 0.15, 0),
      put(tube(1.05, 1.05, 0.02, THING.ironDark, 'matte', 22), -0.7, 0.31, 0),
      limb([0.35, 0.22, 0], [1.75, 0.34, 0], 0.14, THING.ironDark),
      put(ball(0.17, THING.ironDark), 1.8, 0.35, 0),
    ),
  helmet: () =>
    group(
      put(ball(1.12, THING.army, 'shiny', [1, 0.86, 1]), 0, 0.12, 0),
      put(tube(1.12, 1.26, 0.14, THING.armyDark, 'matte', 22), 0, 0.1, 0),
      thin(put(box(0.34, 0.03, 0.34, LOOK.paper), 0.1, 1.09, 0, 0, 0.7)),
      ...[-1, 1].map((s) => put(tube(0.09, 0.09, 0.08, LOOK.brass, 'shiny', 8), 0, 0.7, s * 0.86, s * 1.1)),
    ),
  iron: () =>
    group(
      put(slab((s) => { s.moveTo(-1.2, -0.52); s.lineTo(0.35, -0.5); s.quadraticCurveTo(0.95, -0.3, 1.12, 0); s.quadraticCurveTo(0.95, 0.3, 0.35, 0.5); s.lineTo(-1.2, 0.52); s.closePath(); }, 0.16, 0.04, THING.steel, 'shiny'), 0, 0.12, 0, -FLAT),
      put(slab((s) => { s.moveTo(-1.05, -0.4); s.lineTo(0.3, -0.38); s.quadraticCurveTo(0.7, -0.2, 0.85, 0); s.quadraticCurveTo(0.7, 0.2, 0.3, 0.38); s.lineTo(-1.05, 0.4); s.closePath(); }, 0.34, 0.06, THING.blue), 0, 0.38, 0, -FLAT),
      path([[-0.75, 0.6, 0], [-0.7, 1.02, 0], [0.2, 1.05, 0], [0.35, 0.62, 0]], 0.13, LOOK.ink),
      put(tube(0.17, 0.17, 0.08, LOOK.red, 'matte', 12), 0.45, 0.66, 0),
    ),
  trumpet: () =>
    group(
      put(lathe([[0.55, 1.8], [0.5, 1.72], [0.22, 1.2], [0.12, 0.7], [0.1, 0.2]], LOOK.brass, 'shiny', 18), 0, 0.5, 0, 0, 0, -FLAT),
      path([[0.3, 0.5, 0], [-0.9, 0.5, 0], [-1.05, 0.5, 0.16], [-0.9, 0.5, 0.34], [0.6, 0.5, 0.34], [0.78, 0.5, 0.18], [0.6, 0.5, 0.02]], 0.1, LOOK.brass, 'shiny', 40),
      limb([-0.9, 0.5, 0], [-1.42, 0.5, 0], 0.07, LOOK.brass, 'shiny'),
      put(lathe([[0.06, 0], [0.15, 0.16], [0.12, 0.18]], LOOK.brass, 'shiny', 10), -1.36, 0.5, 0, 0, 0, FLAT),
      ...[-0.35, -0.05, 0.25].flatMap((x) => [put(tube(0.12, 0.12, 0.62, LOOK.brass, 'shiny', 10), x, 0.48, 0.17), put(tube(0.1, 0.1, 0.1, LOOK.paper, 'matte', 10), x, 0.86, 0.17)]),
    ),
  clock: () =>
    group(
      put(tube(0.6, 0.6, 0.4, LOOK.red, 'shiny', 22), 0, 0.2, 0),
      thin(put(tube(0.5, 0.5, 0.03, LOOK.paper, 'matte', 22), 0, 0.41, 0)),
      put(box(0.06, 0.03, 0.36, LOOK.ink), 0, 0.44, -0.15),
      put(box(0.28, 0.03, 0.06, LOOK.ink), 0.12, 0.44, 0),
      ...[-1, 1].map((s) => put(ball(0.22, LOOK.brass, 'shiny', [1, 1, 0.7]), s * 0.32, 0.22, -0.6, 0, s * 0.5)),
      ...[-1, 1].map((s) => put(ball(0.09, LOOK.brass, 'shiny'), s * 0.36, 0.12, 0.58)),
    ),
  pin: () =>
    lying(
      0.5,
      lathe([[0, -1.4], [0.3, -1.4], [0.4, -1.1], [0.5, -0.55], [0.44, -0.05], [0.26, 0.4], [0.19, 0.62], [0.25, 0.86], [0.29, 1.08], [0.24, 1.3], [0.1, 1.4], [0, 1.41]], LOOK.paper, 'shiny', 18),
      thin(put(tube(0.24, 0.265, 0.09, LOOK.red, 'matte', 18), 0, 0.46, 0)),
      thin(put(tube(0.215, 0.235, 0.07, LOOK.red, 'matte', 18), 0, 0.6, 0)),
    ),
  syrup: () =>
    lying(
      0.42,
      lathe([[0, -1.02], [0.39, -1.02], [0.42, -0.96], [0.42, 0.1], [0.36, 0.3], [0.2, 0.52], [0.2, 0.8], [0, 0.8]], THING.brown, 'shiny', 16),
      put(tube(0.235, 0.235, 0.24, LOOK.paper, 'matte', 12), 0, 0.92, 0),
      thin(put(tube(0.435, 0.435, 0.62, LOOK.paper, 'matte', 16), 0, -0.42, 0)),
      ...[-1.57, 0.5, 2.6].map((a) => thin(put(box(0.12, 0.34, 0.04, LOOK.red), Math.sin(a) * 0.425, -0.42, Math.cos(a) * 0.425, 0, a))),
      ...[-1.57, 0.5, 2.6].map((a) => thin(put(box(0.34, 0.12, 0.04, LOOK.red), Math.sin(a) * 0.425, -0.42, Math.cos(a) * 0.425, 0, a))),
    ),
  thermos: () =>
    lying(
      0.43,
      put(tube(0.43, 0.43, 2.2, THING.army, 'shiny', 16), 0, -0.33, 0),
      put(tube(0.44, 0.44, 0.12, THING.steel, 'shiny', 16), 0, 0.82, 0),
      put(tube(0.33, 0.4, 0.62, THING.steel, 'shiny', 16), 0, 1.18, 0),
      thin(put(tube(0.445, 0.445, 0.14, LOOK.red, 'matte', 16), 0, 0.2, 0)),
    ),
  doll: () =>
    lying(
      0.6,
      lathe([[0, -1.3], [0.4, -1.3], [0.58, -0.95], [0.63, -0.4], [0.55, 0.1], [0.42, 0.36], [0.46, 0.62], [0.38, 0.9], [0.2, 1.04], [0, 1.06]], LOOK.red, 'shiny', 18),
      thin(put(ball(0.32, THING.skin, 'matte', [0.5, 0.95, 0.95]), -0.3, 0.6, 0)),
      thin(put(ball(0.34, LOOK.brass, 'matte', [0.5, 1.25, 1]), -0.46, -0.45, 0)),
      ...[-1, 1].map((s) => thin(put(ball(0.05, LOOK.ink), -0.46, 0.64, s * 0.11))),
      thin(put(box(0.04, 0.04, 0.14, LOOK.red), -0.46, 0.48, 0)),
    ),
  duck: () =>
    group(
      put(ball(0.72, THING.duck, 'shiny', [1.02, 0.72, 0.9]), -0.2, 0.48, 0.1),
      put(ball(0.24, THING.duck, 'shiny', [1.5, 0.8, 0.9]), -0.86, 0.62, 0.22, 0, 0.3),
      put(ball(0.45, THING.duck, 'shiny'), 0.42, 0.98, -0.36),
      put(ball(0.2, THING.beak, 'shiny', [1.3, 0.5, 1]), 0.85, 0.96, -0.5, 0, 0.35),
      ...[-1, 1].map((s) => thin(put(ball(0.07, LOOK.ink), 0.62 + s * 0.08, 1.2, -0.42 + s * 0.2))),
    ),
  sausage: () =>
    group(
      path([[-1.5, 0.27, 0.42], [-1.25, 0.27, 0.26], [-0.7, 0.27, 0], [0, 0.27, -0.14], [0.7, 0.27, 0], [1.25, 0.27, 0.26], [1.5, 0.27, 0.42]], 0.26, THING.sausage, 'shiny', 30),
      ...[-1, 1].flatMap((s) => [put(ball(0.25, THING.sausage, 'shiny'), s * 1.48, 0.27, 0.4), thin(limb([s * 1.62, 0.27, 0.5], [s * 1.8, 0.2, 0.66], 0.05, LOOK.paper))]),
      ...[-0.9, -0.3, 0.3, 0.9].map((x) => thin(put(box(0.05, 0.03, 0.3, THING.sausageDark), x, 0.52, x * x * 0.17 - 0.13, 0, 0.5))),
    ),
  slippers: () =>
    group(
      ...[-1, 1].flatMap((s) => [
        put(ball(0.45, THING.sole, 'matte', [2.45, 0.3, 0.92]), 0, 0.12, s * 0.5),
        put(ball(0.46, THING.plaid, 'matte', [1.35, 0.85, 1]), 0.5, 0.28, s * 0.5),
        thin(put(box(0.09, 0.03, 0.8, LOOK.brass), 0.42, 0.67, s * 0.5)),
        thin(put(box(0.8, 0.03, 0.08, LOOK.brass), 0.5, 0.67, s * 0.5)),
        put(ball(0.13, LOOK.red), 0.5, 0.72, s * 0.5),
      ]),
    ),
  book: () =>
    group(
      put(box(2.4, 0.08, 1.8, LOOK.red), 0, 0.05, 0),
      put(box(2.28, 0.34, 1.68, LOOK.paper), 0.03, 0.25, 0),
      put(box(2.4, 0.08, 1.8, LOOK.red), 0, 0.45, 0),
      put(box(0.1, 0.46, 1.8, THING.cover), -1.17, 0.25, 0),
      thin(put(sign(1.9, 1.3, LOOK.red, LOOK.brass, [['REGULAMIN', 0.24], ['przewozu butelek', 0.13]], false), 0.06, 0.5, 0, -FLAT)),
    ),
  pickles: () =>
    lying(
      0.56,
      lathe([[0, -0.96], [0.5, -0.96], [0.56, -0.86], [0.56, 0.5], [0.46, 0.72], [0.46, 0.8], [0, 0.8]], THING.brine, 'shiny', 18),
      put(tube(0.5, 0.5, 0.24, LOOK.paper, 'matte', 18), 0, 0.92, 0),
      ...[0, 1.25, 2.5, 3.8, 5.0].map((a) => put(ball(0.17, THING.pickle, 'shiny', [0.9, 2.2, 0.6]), Math.sin(a) * 0.46, -0.2 + (a % 2) * 0.12, Math.cos(a) * 0.46, 0, a, 0.15)),
    ),
  carp: () =>
    group(
      put(ball(0.62, THING.carp, 'shiny', [1.9, 0.62, 1]), 0.25, 0.38, 0),
      put(ball(0.4, THING.carpDark, 'shiny', [1.15, 0.8, 0.95]), 1.2, 0.36, 0),
      put(slab((s) => { s.moveTo(0, 0); s.lineTo(-0.9, 0.52); s.lineTo(-0.66, 0); s.lineTo(-0.9, -0.52); s.closePath(); }, 0.1, 0.03, THING.carpDark), -0.95, 0.38, 0, -FLAT),
      put(slab((s) => { s.moveTo(-0.5, 0); s.quadraticCurveTo(0, 0.55, 0.5, 0.05); s.closePath(); }, 0.08, 0.02, THING.carpDark), 0.2, 0.5, -0.46, -FLAT),
      thin(put(ball(0.1, LOOK.paper, 'shiny'), 1.32, 0.66, 0.02)),
      thin(put(ball(0.055, LOOK.ink), 1.34, 0.74, 0.02)),
      ...[-0.5, -0.1, 0.3, 0.65].map((x) => thin(put(box(0.05, 0.02, 0.5 - Math.abs(x) * 0.2, THING.carpDark), x, 0.76 - Math.abs(x - 0.2) * 0.12, 0, 0, 0.3))),
    ),
  seat: () => {
    const ring: Vec[] = Array.from({ length: 17 }, (_, i) => [Math.cos((i / 8) * Math.PI) * 1.3, 0.2, Math.sin((i / 8) * Math.PI) * 1.1]);
    return group(put(path(ring, 0.33, THING.seat, 'shiny', 48), 0, 0, 0), ...[-1, 1].map((s) => put(tube(0.11, 0.11, 0.2, THING.steel, 'shiny', 10), -1.45, 0.42, s * 0.3)), put(box(0.16, 0.12, 0.9, THING.steel, 'shiny'), -1.5, 0.3, 0));
  },
};

const made = new Map<string, THREE.Group>();
const keep = (name: string, make: () => THREE.Group): THREE.Group => {
  const known = made.get(name) ?? make();
  made.set(name, known);
  return known.clone();
};
/** Rzecz w kolorach, do położenia na stole i w walizce. */
export const thingModel = (thing: number): THREE.Group => keep(`${thing}`, () => bake(BUILD[THINGS[thing]!.key](), { vary: 0.035 }));

const DENSE = { metal: 2.6, glass: 0.36, soft: 0.36, case: 0.09 } as const;
/** Farba, która mnoży to, co pod nią: im więcej materiału po drodze, tym ciemniej. Kanał zielony zaznacza znalezione butelki. */
const ink = (dense: number, mark: boolean): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { dense: { value: dense }, mark: { value: mark ? 1 : 0 } },
    vertexShader: 'varying vec3 vFace; void main() { vFace = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float dense; uniform float mark; varying vec3 vFace; void main() { float edge = 1.0 - abs(normalize(vFace).z); float d = dense * (0.55 + 1.5 * edge * edge); gl_FragColor = vec4(exp(-d), exp(-mark * (0.5 + d)), 1.0, 1.0); }',
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.ZeroFactor,
    toneMapped: false,
  });
const inks = new Map<string, THREE.ShaderMaterial>();
const inkOf = (stuff: keyof typeof DENSE, mark = false): THREE.ShaderMaterial => {
  const name = `${stuff}${mark}`;
  const known = inks.get(name) ?? ink(DENSE[stuff], mark);
  inks.set(name, known);
  return known;
};
function filmOf(source: THREE.Object3D, stuff: keyof typeof DENSE, mark = false): THREE.Group {
  const lost: THREE.Object3D[] = [];
  source.traverse((o) => o.userData.thin && lost.push(o));
  for (const o of lost) o.removeFromParent();
  const film = bake(source, { vary: 0, shadows: false, only: 'matte' });
  film.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = inkOf(stuff, mark);
  });
  return film;
}
/** Cień rzeczy na prześwietleniu. Wszystkie w jednym kolorze, więc po kolorze nic się nie pozna. */
export const thingFilm = (thing: number): THREE.Group => keep(`film${thing}`, () => filmOf(BUILD[THINGS[thing]!.key](), THINGS[thing]!.stuff, thing === 0));

const [W, D, TALL, WALL] = [CASE.w / 10, CASE.h / 10, 1.25, 0.22];
export type Case = { root: THREE.Group; lid: THREE.Group };

function shell(color: string, leather: string): THREE.Group {
  const corner = (sx: number, sz: number) => put(box(0.62, 0.5, 0.62, LOOK.wood), sx * (W / 2 + 0.02), 0.25, sz * (D / 2 + 0.02));
  return group(
    put(box(W + WALL * 2, 0.16, D + WALL * 2, leather), 0, 0.02, 0),
    ...[-1, 1].map((s) => put(box(W + WALL * 2, TALL, WALL, leather), 0, TALL / 2, s * (D / 2 + WALL / 2))),
    ...[-1, 1].map((s) => put(box(WALL, TALL, D, leather), s * (W / 2 + WALL / 2), TALL / 2, 0)),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => corner(sx, sz))),
    ...[-1, 1].map((s) => put(box(0.5, TALL + 0.02, 0.1, color), s * 1.75, TALL / 2, D / 2 + WALL + 0.02)),
    ...[-1, 1].map((s) => put(box(0.6, 0.36, 0.14, LOOK.brass, 'shiny'), s * 0.95, TALL - 0.2, D / 2 + WALL + 0.05)),
    path([[-0.75, 0.6, D / 2 + WALL], [-0.65, 0.6, D / 2 + WALL + 0.5], [0.65, 0.6, D / 2 + WALL + 0.5], [0.75, 0.6, D / 2 + WALL]], 0.13, LOOK.wood),
  );
}

/** Walizka właściciela w decymetrach. Wieko ma zawias z tyłu, więc po otwarciu z przodu widać, co jest w środku. */
export function caseModel(color: string, at: number): Case {
  const leather = LOOK.leather[at % LOOK.leather.length]!;
  const lining = put(box(W, 0.04, D, LOOK.lining), 0, 0.11, 0);
  const base = bake(group(shell(color, leather), lining), { vary: 0.03 });
  const deep = D / 2 + WALL;
  const lid = put(
    bake(
      group(
        put(box(W + WALL * 2, 0.7, D + WALL * 2, leather), 0, 0.35, deep),
        put(box(W - 0.1, 0.03, D - 0.1, LOOK.lining), 0, -0.01, deep),
        ...[-1, 1].map((s) => put(box(0.5, 0.72, D + WALL * 2 + 0.04, color), s * 1.75, 0.36, deep)),
        ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => put(box(0.62, 0.4, 0.62, LOOK.wood), sx * (W / 2 + 0.02), 0.52, deep + sz * (D / 2 + 0.02)))),
        // Naklejki z miejsc, w których go nie było.
        put(box(1.3, 0.03, 0.9, LOOK.paper), 0.15, 0.715, deep + 0.4, 0, 0.3),
        put(box(0.8, 0.04, 0.3, LOOK.red), 0.15, 0.72, deep + 0.4, 0, 0.3),
      ),
      { vary: 0.03 },
    ),
    0,
    TALL,
    -deep,
  );
  return { root: group(base, lid), lid };
}
/** Cień samej walizki: ścianki, okucia i rączka. */
export const caseFilm = (): THREE.Group => keep('film', () => filmOf(shell(LOOK.red, LOOK.wood), 'case'));

/** Rękawica bokserska na sprężynie, długa na jeden metr. Wystrzeliwuje w kontrolera, gdy w walizce nic nie ma. */
export function gloveModel(): THREE.Group {
  const coil: Vec[] = Array.from({ length: 61 }, (_, i) => [Math.cos(i * 0.9) * 0.07, (i / 60) * 0.78, Math.sin(i * 0.9) * 0.07]);
  return bake(group(path(coil, 0.013, THING.steel, 'shiny', 150), put(tube(0.1, 0.09, 0.09, LOOK.paper, 'matte', 12), 0, 0.8, 0), put(ball(0.17, LOOK.red, 'shiny', [1, 0.95, 0.9]), 0, 0.93, 0.01), put(ball(0.08, LOOK.red, 'shiny', [0.8, 1.2, 0.9]), 0.14, 0.88, 0.08)), { vary: 0.02 });
}

const SCREEN = `
uniform sampler2D film; uniform float slide; uniform float snow; uniform float found; uniform float left; uniform float time;
varying vec2 vAt;
float speck(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 at = vec2(vAt.x - slide, vAt.y);
  vec3 seen = at.x < 0.0 || at.x > 1.0 ? vec3(1.0) : texture2D(film, at).rgb;
  vec3 color = mix(vec3(0.02, 0.09, 0.08), vec3(0.74, 0.9, 0.66), pow(seen.r, 0.85));
  color = mix(color, mix(vec3(0.95, 0.12, 0.1), color, seen.g), found);
  float grain = speck(floor(vAt * vec2(300.0, 200.0)) + floor(time * 24.0));
  color += (grain - 0.5) * 0.05;
  color = mix(color, vec3(0.62, 0.72, 0.6) * (0.25 + grain), snow);
  color *= 0.95 + 0.05 * sin(vAt.y * 640.0);
  vec2 edge = abs(vAt - 0.5) * 2.0;
  color *= 1.0 - 0.28 * pow(max(edge.x, edge.y), 6.0);
  if (left >= 0.0 && vAt.y < 0.022) color = vAt.x < left ? vec3(1.0, 0.75, 0.23) : vec3(0.08, 0.14, 0.12);
  gl_FragColor = vec4(color, 1.0);
}`;
export type Screen = { root: THREE.Group; look: Record<'slide' | 'snow' | 'found' | 'left' | 'time', { value: number }> };
/** Monitor rentgena, ten sam w hali i na stole do pakowania. */
export function screenModel(film: THREE.Texture, w: number, h: number): Screen {
  const look = { slide: { value: 0 }, snow: { value: 0 }, found: { value: 0 }, left: { value: -1 }, time: { value: 0 } };
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { film: { value: film }, ...look }, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SCREEN, toneMapped: false }));
  glass.position.z = 0.02;
  const rim = w * 0.035;
  const frame = bake(
    group(
      put(box(w + rim * 2, h + rim * 2, rim * 2, LOOK.steelDark), 0, 0, -rim - 0.02),
      ...[-1, 1].map((s) => put(box(w + rim * 2.6, rim, rim * 1.6, LOOK.steel), 0, s * (h / 2 + rim / 2), 0)),
      ...[-1, 1].map((s) => put(box(rim, h + rim * 2, rim * 1.6, LOOK.steel), s * (w / 2 + rim / 2), 0, 0)),
      put(tube(rim * 0.3, rim * 0.3, rim * 0.4, LOOK.red, 'glow', 10), w / 2 - rim, -h / 2 - rim * 0.55, rim * 0.8, FLAT),
    ),
    { vary: 0.02 },
  );
  return { root: group(frame, glass), look };
}

/** Taśma na całą szerokość, a pośrodku maszyna, przez którą przejeżdżają walizki. */
export function beltModel(): { root: THREE.Group; slats: THREE.Group; machine: THREE.Group } {
  const long = 26;
  const body = group(
    put(box(long, 0.16, BELT.wide + 0.16, LOOK.steelDark), 0, BELT.top - 0.11, 0),
    put(box(long, 0.52, 0.06, LOOK.steel), 0, BELT.top - 0.42, BELT.wide / 2 + 0.05),
    put(box(long, 0.05, 0.1, LOOK.hazard[0]), 0, BELT.top - 0.15, BELT.wide / 2 + 0.09),
    ...[-1, 1].map((s) => put(box(long, 0.07, 0.07, LOOK.steel, 'shiny'), 0, BELT.top + 0.01, s * (BELT.wide / 2 + 0.05))),
    put(box(long, 0.02, BELT.wide, LOOK.rubber), 0, BELT.top - 0.02, 0),
  );
  for (let x = -long / 2 + 0.5; x < long / 2; x += 1.45) body.add(put(box(0.1, BELT.top - 0.1, 0.1, LOOK.steelDark), x, (BELT.top - 0.1) / 2, BELT.wide / 2 - 0.02));
  const slats = group();
  for (let x = -long / 2; x < long / 2; x += 0.39) slats.add(put(box(0.05, 0.012, BELT.wide - 0.04, LOOK.rubberLight), x, BELT.top - 0.006, 0));
  const half = HALL.machine / 2;
  const machine = group(
    put(box(HALL.machine, 0.34, BELT.wide + 0.44, LOOK.steel), 0, BELT.top + 0.72, 0),
    ...[-1, 1].map((s) => put(box(HALL.machine, 1.3, 0.12, LOOK.steel), 0, BELT.top + 0.1, s * (BELT.wide / 2 + 0.17))),
    put(box(HALL.machine + 0.06, 0.1, BELT.wide + 0.5, LOOK.hazard[0]), 0, BELT.top + 0.84, 0),
    put(sign(1.9, 0.5, LOOK.rail, LOOK.paper, [['ODPRAWA CELNA', 0.44], ['czynne, gdy ktoś jest', 0.24]]), 0, BELT.top + 0.29, BELT.wide / 2 + 0.25),
    put(tube(0.08, 0.1, 0.14, LOOK.red, 'glow', 10), half - 0.25, BELT.top + 0.96, 0.2),
  );
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) machine.add(put(box(0.03, 0.56, 0.14, LOOK.rubberLight), s * (half + 0.01), BELT.top + 0.29, (i - 3) * 0.155, 0, 0, 0.05 * ((i % 3) - 1)));
  const root = group(bake(body, { vary: 0.02 }));
  return { root, slats: bake(slats), machine: bake(machine, { vary: 0.03 }) };
}

/** Podest dla tych, którzy patrzą z tyłu. */
export const podiumModel = (w: number): THREE.Group => bake(group(put(box(w, HALL.step, 1.2, LOOK.dado), 0, HALL.step / 2, 0), put(box(w + 0.06, 0.09, 1.26, LOOK.rail), 0, HALL.step - 0.02, 0)), { vary: 0.03 });

/** Stół do pakowania widziany z góry: blat, a na nim to, co wyrzucił ktoś przed Tobą. */
export function deskModel(): THREE.Group {
  const random = dice(41);
  const top = group();
  for (let i = -9; i <= 9; i++) top.add(put(box(40, 0.3, 1.46, LOOK.table[(i + 9) % 3]!), random() * 0.4, -0.16, i * 1.5));
  const { heap, bottles } = DESK;
  const mat = group(put(box(heap.w, 0.02, heap.h, LOOK.felt), heap.x, 0, heap.y), put(box(bottles.w, 0.02, bottles.h, LOOK.felt), bottles.x, 0, bottles.y));
  return group(paintLast(bake(top, { vary: 0.06 })), bake(mat, { vary: 0.02 }));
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
  root.add(put(sign(1.5, 1.0, LOOK.paper, LOOK.red, [['BIMBER', 0.3], ['to nie jest', 0.17], ['pamiątka', 0.17]]), -4.3, 4.75, back + 0.09, 0, 0, 0.03));
  root.add(put(sign(1.5, 1.0, LOOK.paper, LOOK.ink, [['KACZKA', 0.26], ['to też', 0.17], ['bagaż', 0.17]]), 4.3, 4.75, back + 0.09, 0, 0, -0.03));
  return root;
}
