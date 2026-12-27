import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, path, put, slab, tube, type Finish } from '../../ui/kit.ts';
import { BARREL, STOCK, TYPES } from '../data/parts.ts';
import { BODY, LOOK, SOCKETS, WAYS } from '../data/look.ts';
import type { Part } from '../sim/types.ts';

/** Bryły części, w centymetrach. Każda zaczyna się w (0, 0) złotym końcem, który wchodzi w korpus, i odchodzi w swoją stronę. */
type Spot = { x: number; y: number };
type Model = { mesh: THREE.Group; centre: Spot; long: number };

const { steel, iron, dark, brass, copper, wood, woodDark, red, white, green } = LOOK;
const QUARTER = Math.PI / 2;

/** Walec wzdłuż x, od `a` do `b`. */
const rod = (a: number, b: number, ra: number, rb: number, color: string, finish: Finish = 'shiny', sides = 14, y = 0): THREE.Mesh =>
  put(tube(a < b ? rb : ra, a < b ? ra : rb, Math.abs(b - a), color, finish, sides), (a + b) / 2, y, 0, 0, 0, a < b ? -QUARTER : -QUARTER);
/** Sprężyna wzdłuż y, od zera w górę. */
const coil = (r: number, long: number, turns: number, color: string): THREE.Mesh => {
  const steps = turns * 8;
  return path(Array.from({ length: steps + 1 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * r, 0.3 + (i / steps) * (long - 0.6), Math.sin((i / 8) * Math.PI * 2) * r] as const), 0.36, color, 'shiny', steps * 2);
};
/** Złoty koniec. Po nim widać, którą stroną część wchodzi w korpus. */
const plug = (stack: number, r = 2): THREE.Mesh => (stack % 2 ? put(tube(r, r, 1.6, brass, 'shiny', 14), 0, stack === 1 ? 0.8 : -0.8, 0) : rod(0, stack ? 1.6 : -1.6, r, r, brass));

const BARRELS = [
  () => group(rod(-1.6, -11, 1.8, 1.8, iron), rod(-9.6, -12, 2.3, 2.3, steel), rod(-12, -12.1, 1.1, 1.1, dark)),
  () => group(rod(-1.6, -24, 1.25, 1.1, iron), put(box(11, 2.6, 3.4, wood), -8.4, -1.5, 0), rod(-13.4, -14.6, 1.9, 1.9, steel), rod(-22.4, -24, 1.5, 1.5, steel), put(box(0.7, 1.6, 0.5, dark), -22.8, 2, 0)),
  () => group(rod(-1.6, -9, 1.8, 1.7, brass), rod(-9, -16, 1.7, 5.4, brass, 'shiny', 18), rod(-15.6, -16.6, 5.9, 5.9, copper, 'shiny', 18), rod(-16.6, -16.7, 4.8, 4.8, dark, 'matte', 18), rod(-5, -6.4, 2.2, 2.2, copper)),
  () => group(...[-1.7, 1.7].flatMap((y) => [rod(-1.6, -20, 1.6, 1.5, iron, 'shiny', 14, y), rod(-20, -20.1, 1, 1, dark, 'matte', 14, y)]), put(box(1.6, 7.2, 4, steel, 'shiny'), -17, 0, 0), put(box(1.6, 7.2, 4, steel, 'shiny'), -4.2, 0, 0)),
  () => group(rod(-1.6, -14, 3.8, 3.8, green, 'matte', 16), rod(-10.6, -12.2, 3.95, 3.95, red, 'matte', 16), rod(-14, -15, 4.3, 4.3, dark, 'matte', 16), rod(-15, -15.1, 3.4, 3.4, '#15181c', 'matte', 16)),
  () => group(...Array.from({ length: 9 }, (_, i) => rod(-1.8 - i * 2, -3 - i * 2, 2.5, 2.5, i % 2 ? '#7d8fa8' : '#93a5bd', 'matte')), rod(-1.6, -19.8, 2, 2, '#5f6f86', 'matte'), rod(-19.8, -24, 2.1, 3.5, '#3b4252', 'matte')),
];
const BARREL_LONG = [12, 24, 16.6, 20, 15, 24];
const MUZZLES = [
  () => group(rod(0, -3.2, 2.9, 2.9, steel, 'shiny', 6), rod(-3.2, -4, 2, 2, iron)),
  () => group(rod(0, -8, 3.1, 3.1, red, 'matte', 16), rod(-2, -5.6, 3.16, 3.16, white, 'matte', 16), rod(-8, -8.5, 2.7, 2.7, steel, 'shiny', 16), rod(0, -0.5, 2.9, 2.9, steel, 'shiny', 16)),
  () => group(rod(0, -2, 1.5, 1.5, steel), rod(-2, -5, 1.5, 4.6, steel, 'shiny', 16), rod(-5, -6, 4.6, 4.6, steel, 'shiny', 16), ...Array.from({ length: 7 }, (_, i) => put(ball(0.5, dark), -6, Math.sin(i * 0.9) * (i ? 2.8 : 0), Math.cos(i * 0.9) * (i ? 2.8 : 0)))),
];
const BOLTS = [
  () => group(put(box(13, 3.4, 4, steel, 'shiny'), 0, 3, 0), ...[-4.5, -3, -1.5].map((x) => put(box(0.5, 2.6, 4.2, iron), x, 3, 0)), limb([4, 3, 1.5], [6.4, 4.4, 4.4], 0.6, iron, 'shiny'), put(ball(1.25, dark, 'shiny'), 6.7, 4.6, 4.8)),
  () => group(rod(-4.4, 4.4, 3.5, 3.5, steel, 'shiny', 12, 4.8), rod(-4.6, -4.4, 2.4, 2.4, iron, 'shiny', 12, 4.8), rod(4.4, 5.6, 1.2, 1.2, iron, 'shiny', 10, 4.8), ...Array.from({ length: 6 }, (_, i) => rod(-4.7, 2, 0.85, 0.85, dark, 'matte', 8, 4.8 + Math.cos((i * Math.PI) / 3) * 2.3).translateX(Math.sin((i * Math.PI) / 3) * 0).translateZ(Math.sin((i * Math.PI) / 3) * 2.3))),
  () => group(put(box(8, 4.6, 6, wood), 0, 3.8, 0), put(box(8.8, 0.7, 6.8, woodDark), 0, 6.3, 0), put(ball(1, brass, 'shiny'), 0, 3.6, 3.2), put(ball(3, copper, 'shiny', [1, 0.72, 1]), 0, 6.7, 0), limb([0, 8.8, 0], [5.4, 9.4, 0], 0.4, iron, 'shiny'), limb([5.4, 9.4, 0], [5.4, 11, 0], 0.4, iron, 'shiny'), put(ball(1, red), 5.4, 11.4, 0)),
];
const BOLT_LONG = [4.7, 8.2, 8.6];
const SIGHTS = [
  () => group(put(box(4.6, 1, 2, iron), 0, 2, 0), put(box(0.8, 3.4, 0.8, iron), 0, 3.8, 0), put(ball(0.7, red), 0, 5.6, 0), ...[-1.8, 1.8].map((x) => put(box(0.6, 3, 1, dark), x, 3.6, 0))),
  () => group(...[-2.6, 2.6].map((x) => put(box(1, 2.6, 1.6, iron), x, 2.6, 0)), rod(-5, 5, 1.4, 1.4, dark, 'shiny', 14, 4.8), rod(-7.4, -5, 2.3, 2, dark, 'shiny', 14, 4.8), rod(5, 7, 1.7, 1.9, dark, 'shiny', 14, 4.8), rod(-7.5, -7.4, 1.8, 1.8, '#7cc4e8', 'shiny', 14, 4.8), put(tube(0.9, 0.9, 1.4, steel, 'shiny', 8), 0, 6.6, 0)),
  () => group(put(tube(0.8, 0.8, 1.4, iron, 'shiny', 8), 0, 2.2, 0), put(ball(3.4, steel, 'shiny', [1, 0.82, 1]), 0, 4.6, 0), put(tube(3.6, 3.6, 0.6, iron, 'shiny', 18), 0, 3.6, 0), limb([2.6, 3, 1.6], [5.4, 3.4, 2.4], 0.5, dark), put(ball(0.8, dark), 5.6, 3.4, 2.5)),
  () => group(put(tube(0.4, 0.4, 2, '#e8a13a', 'matte', 6), -0.7, 2.4, 0), put(tube(0.4, 0.4, 2, '#e8a13a', 'matte', 6), 0.7, 2.4, 0), put(ball(2.7, white, 'matte', [1.25, 0.95, 0.9]), 0, 5.2, 0), limb([-2, 6.2, 0], [-3.2, 8.6, 0], 1.2, white), put(ball(1.5, white), -3.4, 9, 0), ...[-0.5, 0.4, 1.2].map((x, i) => put(ball(0.75, red), -3.8 + x, 10.5 - Math.abs(i - 1) * 0.25, 0)), put(tube(0, 0.6, 1.7, '#f0a930', 'matte', 6), -5.4, 9, 0, 0, 0, QUARTER), put(ball(0.55, red), -4.5, 7.7, 0), put(ball(0.32, dark), -4, 9.4, 1.3), ...[0, 1, 2].map((i) => limb([2.4, 5.8, 0], [4.6 + i * 0.5, 9.2 - i * 1.7, 0], 0.7, ['#2f6b4a', '#24506e', '#b0402f'][i]!))),
];
const STOCKS = [
  () => group(slab((s) => void (s.moveTo(1.4, 1.8), s.lineTo(8, 1.4), s.quadraticCurveTo(12, 3.4, 18, 3), s.lineTo(17.6, -6.4), s.quadraticCurveTo(10, -3.4, 6, -3.2), s.lineTo(1.4, -1.8)), 2.6, 0.6, wood), put(box(1, 9.6, 4.2, dark), 18.4, -1.6, 0, 0, 0, 0.04)),
  () => group(slab((s) => void (s.moveTo(1.4, 1.8), s.lineTo(5.2, 1.8), s.quadraticCurveTo(6.6, 0.4, 6.4, -1.4), s.lineTo(9.6, -10.6), s.lineTo(4.4, -11.6), s.lineTo(1.6, -3)), 2.4, 0.7, dark), ...[0, 1, 2].map((i) => put(box(3.8, 0.7, 4, red), 5.4 + i * 0.8, -4.4 - i * 2.3, 0, 0, 0, 0.2))),
  () => group(put(lathe([[1.2, 1.4], [2.1, 2.4], [1.3, 3.6], [1.6, 6], [2.7, 8.4], [1.4, 10.6], [1.9, 11.6], [1.5, 13], [1.1, 17], [1.5, 18.2], [0, 18.3]], '#b9793f', 'matte', 12), 0, 0, 0, 0, 0, -QUARTER)),
  () => group(path([[1.4, 0, 0], [8, 0, 0], [12.4, -0.4, 0], [14.6, -3, 0], [13.6, -6.6, 0], [10.4, -7.4, 0], [8.4, -5.4, 0]], 1.35, '#8f3b2c', 'shiny', 24), put(ball(1.6, brass, 'shiny'), 8.4, -5.2, 0), rod(3, 4.6, 1.7, 1.7, brass)),
];
const STOCK_LONG = [18.6, 6.2, 18, 14.4];
const MAGAZINES = [
  () => group(put(box(4.6, 9.6, 3, iron, 'shiny'), 0, -6, 0), ...[-3.6, -5.6, -7.6].map((y) => put(box(4.8, 0.5, 3.2, dark), 0, y, 0)), put(box(5.4, 0.9, 3.8, dark), 0, -11, 0)),
  () => group(...Array.from({ length: 5 }, (_, i) => put(box(4.6, 3, 3, i % 2 ? '#5b4a35' : '#6b573e', 'shiny'), -i * i * 0.32, -2.4 - i * 2.2, 0, 0, 0, -i * 0.13)), put(box(5.2, 0.9, 3.6, dark), -6.2, -12.4, 0, 0, 0, -0.6)),
  () => group(put(tube(3.9, 3.9, 6.4, white, 'matte', 18), 0, -5, 0), put(tube(3.96, 3.96, 3, '#d0453a', 'matte', 18), 0, -5, 0), put(tube(4.1, 4.1, 0.6, steel, 'shiny', 18), 0, -1.9, 0), put(tube(4.1, 4.1, 0.6, steel, 'shiny', 18), 0, -8.3, 0), put(ball(1.5, '#f2a7a0', 'matte', [1.2, 0.8, 0.3]), 0, -5, 3.9)),
  () => group(put(lathe([[0, -11.4], [2.6, -11.2], [3.6, -9.6], [3.6, -5], [1.8, -2.8], [1.5, -1.6]], green, 'matte', 16), 0, 0, 0), put(tube(3.75, 3.75, 1, woodDark, 'matte', 16), 0, -8.6, 0), put(tube(3.75, 3.75, 1, woodDark, 'matte', 16), 0, -5.4, 0)),
];

const BUILDERS: Record<(typeof TYPES)[number]['key'], readonly (() => THREE.Object3D)[]> = {
  coil: [() => put(coil(1.6, 6.4, 5, steel), 0, 0, 0, 0, 0, QUARTER)],
  barrel: BARRELS,
  muzzle: MUZZLES,
  spring: [() => coil(1.5, 5, 4, copper)],
  bolt: BOLTS,
  sight: SIGHTS,
  stock: STOCKS,
  nut: [() => group(rod(0, 2, 1.1, 1.1, iron), rod(2, 4.6, 2.5, 2.5, steel, 'shiny', 6), put(box(0.3, 3, 0.7, dark), 4.6, 0, 0))],
  magazine: MAGAZINES,
};

const made = new Map<string, Model>();
export function modelOf({ type, variant }: Pick<Part, 'type' | 'variant'>): Model {
  const id = `${type}/${variant}`;
  const old = made.get(id);
  if (old) return old;
  const { key, stack, round } = TYPES[type]!;
  const mesh = bake(group(BUILDERS[key][variant]!(), ...(round ? [] : [plug(stack)])), { vary: 0.04 });
  const { min, max } = new THREE.Box3().setFromObject(mesh);
  const long = type === BARREL ? BARREL_LONG[variant]! : type === STOCK ? STOCK_LONG[variant]! : key === 'bolt' ? BOLT_LONG[variant]! : key === 'muzzle' ? 5 : key === 'magazine' ? 11 : key === 'sight' ? 6 : 5;
  const model: Model = { mesh, centre: { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2 }, long };
  made.set(id, model);
  return model;
}

/** Gdzie zaczyna się część z danej strony, gdy w broni siedzą już te z niższych pięter. Sprężyny chowają się w tym, co na nie wchodzi. */
export function seatOf(below: readonly Part[], stack: number, spread = 0): Spot {
  const socket = SOCKETS[stack]!;
  const way = WAYS[stack]!;
  let out = spread;
  for (const part of below) {
    const { key } = TYPES[part.type]!;
    if (key === 'coil' || key === 'spring') out += spread ? 6 + spread : 0;
    else out += modelOf(part).long + spread;
  }
  return { x: socket.x + way.x * out, y: socket.y + way.y * out };
}
/** Części z tej samej strony, które są niżej, od korpusu w górę. */
export const belowOf = (parts: readonly Part[], part: Part): Part[] =>
  parts.filter((other) => TYPES[other.type]!.stack === TYPES[part.type]!.stack && TYPES[other.type]!.level < TYPES[part.type]!.level).sort((a, b) => TYPES[a.type]!.level - TYPES[b.type]!.level);

let bodyMesh: THREE.Group | null = null;
/** Korpus: ten sam w każdej broni, z gniazdem z każdej strony. */
export function bodyModel(): THREE.Group {
  bodyMesh ??= bake(group(
    slab((s) => void (s.moveTo(-BODY.w + 1, -BODY.h + 0.6), s.lineTo(BODY.w - 2.4, -BODY.h + 0.6), s.lineTo(BODY.w - 0.6, -2), s.lineTo(BODY.w - 0.6, BODY.h - 0.6), s.lineTo(-BODY.w + 1, BODY.h - 0.6)), 3.4, 0.6, iron, 'shiny'),
    put(box(9, 2.6, 4.9, steel, 'shiny'), -1.2, 1.4, 0),
    put(ball(0.7, dark), 5, 2.4, 2.4), put(ball(0.7, dark), 5, -1.2, 2.4), put(ball(0.7, dark), -6, -2, 2.4),
    ...SOCKETS.map((at, stack) => (stack % 2 ? put(tube(2.7, 2.7, 1, brass, 'shiny', 14), at.x, at.y - Math.sign(at.y) * 0.4, 0) : put(tube(2.7, 2.7, 1, brass, 'shiny', 14), at.x - Math.sign(at.x) * 0.4, at.y, 0, 0, 0, QUARTER))),
    path([[1.4, -BODY.h, 0], [1.8, -7.6, 0], [5, -7.8, 0], [5.8, -BODY.h + 0.6, 0]], 0.42, dark, 'shiny', 14),
    limb([3.8, -4.4, 0], [3.2, -6.4, 0], 0.42, brass, 'shiny'),
  ), { vary: 0.04 });
  return bodyMesh.clone();
}

/** Cała broń z tego, co już siedzi. `spread` rozsuwa części, jak na rysunku. */
export function gunOf(parts: readonly Part[], spread = 0): { root: THREE.Group; spots: Spot[] } {
  const root = group(bodyModel());
  const spots = parts.map((part) => {
    const { mesh, centre } = modelOf(part);
    const at = seatOf(belowOf(parts, part), TYPES[part.type]!.stack, spread);
    root.add(put(mesh.clone(), at.x, at.y, 0));
    return { x: at.x + centre.x, y: at.y + centre.y };
  });
  return { root, spots };
}

let round: THREE.Group | null = null;
/** Nabój. Jeden na rundę. */
export function bulletModel(): THREE.Group {
  round ??= bake(group(
    put(lathe([[0, 0], [2, 0], [2, 0.7], [1.6, 1], [1.8, 1.4], [1.8, 6.6], [1.3, 7.6]], brass, 'shiny', 14), 0, -5, 0),
    put(lathe([[1.3, 0], [1.25, 1.2], [0.8, 3], [0, 4]], copper, 'shiny', 14), 0, 2.4, 0),
  ), { vary: 0.03 });
  return round.clone();
}

/** Zielona strzałka w dół, z ciemną obwódką. Jej czubek jest w punkcie zero, a widać ją zawsze, nawet przez części. */
export function arrowModel(): THREE.Group {
  const flat = (color: string, grow: number, order: number) => {
    const shape = new THREE.Shape(([[0, -grow * 1.5], [4.4 + grow * 1.7, 5 + grow * 0.7], [1.9 + grow, 5 + grow * 0.7], [1.9 + grow, 10 + grow], [-1.9 - grow, 10 + grow], [-1.9 - grow, 5 + grow * 0.7], [-4.4 - grow * 1.7, 5 + grow * 0.7]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true }));
    mesh.renderOrder = order;
    return mesh;
  };
  return group(flat('#241f2b', 0.7, 8), flat('#5fd84a', 0, 9));
}
