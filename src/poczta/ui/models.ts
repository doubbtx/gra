import * as THREE from 'three';
import { gooseModel } from '../../nail/ui/models.ts';
import { bake, ball, box, group, limb, paintLast, path, put, sign, slab, tube } from '../../ui/kit.ts';
import { dice } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import type { Kind } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import type { Pack } from '../sim/types.ts';

/** Wysokość taśmy i odstęp między rzędami. */
export const TOP = 0.78;
export const LANE = 1.3;
export const LONG = 17;
const SIZE = { w: 1, h: 0.56, d: 0.8 };

export type Face = Exclude<Kind, 'bomb'> | 'dynamite' | 'stick' | 'clock' | 'plain' | 'fake';
/** Co widać na zamkniętej paczce. */
export const faceOf = (pack: Pack): Face => (pack.fake >= 0 ? 'fake' : pack.plain ? 'plain' : pack.kind === 'bomb' ? (['dynamite', 'stick', 'clock'] as const)[pack.look]! : pack.kind);

const heart = (size: number, color: string) => slab((s) => {
  s.moveTo(0, -size);
  s.bezierCurveTo(-size * 1.5, 0, -size * 1.05, size * 1.05, 0, size * 0.45);
  s.bezierCurveTo(size * 1.05, size * 1.05, size * 1.5, 0, 0, -size);
}, 0.03, 0.008, color);
const carton = (color: string = LOOK.card, band: string = LOOK.tape) => [
  put(box(SIZE.w, SIZE.h, SIZE.d, color), 0, SIZE.h / 2, 0), put(box(0.17, 0.012, SIZE.d + 0.012, band), 0, SIZE.h + 0.002, 0), put(box(0.17, 0.2, 0.012, band), 0, SIZE.h - 0.1, SIZE.d / 2 + 0.002),
];
/** Dwa otwarte skrzydła wieka, między którymi coś wystaje. */
const ajar = () => [-1, 1].map((s) => put(box(SIZE.w * 0.48, 0.03, SIZE.d, LOOK.cardDark), s * SIZE.w * 0.66, SIZE.h + 0.12, 0, 0, 0, s * 0.72));
const parcel = () => [
  put(box(SIZE.w, SIZE.h, SIZE.d, LOOK.kraft), 0, SIZE.h / 2, 0),
  put(box(0.05, 0.02, SIZE.d + 0.03, LOOK.string), -0.28, SIZE.h + 0.004, 0), put(box(SIZE.w + 0.03, 0.02, 0.05, LOOK.string), 0, SIZE.h + 0.004, -0.2),
  put(box(0.05, SIZE.h, 0.02, LOOK.string), -0.28, SIZE.h / 2, SIZE.d / 2 + 0.008),
];
const flat = <T extends THREE.Object3D>(it: T, x: number, z: number, turn = 0) => put(it, x, SIZE.h + 0.02, z, -Math.PI / 2, 0, turn);

const FACES: Record<Face, () => THREE.Object3D[]> = {
  sausage: () => [...carton(), ...ajar(),
    // Wianek zwisa przez brzeg pudła, ogniwo za ogniwem, żeby z daleka nie udawał prostych lasek dynamitu.
    ...([[-0.3, 0.7, -0.05, 0.9], [-0.1, 0.86, 0.06, 0.25], [0.14, 0.86, 0.16, -0.3], [0.32, 0.72, 0.32, -1], [0.38, 0.47, 0.47, -1.45], [0.36, 0.2, 0.5, -1.65]] as const).map(([x, y, z, turn], i) => put(ball(0.125, i % 2 ? LOOK.sausage : LOOK.sausageDark, 'matte', [1.35, 0.85, 0.85], 2), x, y, z, 0, 0, turn))],
  dynamite: () => [...carton(), ...ajar(),
    ...[-0.21, 0, 0.21].flatMap((x, i) => [limb([x, 0.3, 0], [x * 1.25, 1.02 - Math.abs(i - 1) * 0.06, 0.06], 0.092, LOOK.dynamite, 'matte', 10)]),
    put(box(0.68, 0.09, 0.25, LOOK.ink), 0, 0.77, 0.04), path([[0, 1, 0.06], [0.05, 1.18, 0.1], [0.2, 1.24, 0.12], [0.3, 1.14, 0.16]], 0.025, LOOK.fuse)],
  bottle: () => [...carton(), ...ajar(), put(tube(0.17, 0.19, 0.5, LOOK.glass, 'shiny', 12), 0, 0.55, 0), put(tube(0.07, 0.16, 0.2, LOOK.glass, 'shiny', 12), 0, 0.89, 0), put(tube(0.075, 0.075, 0.2, LOOK.glass, 'shiny', 10), 0, 1.06, 0), put(tube(0.07, 0.06, 0.13, LOOK.cork), 0, 1.2, 0),
    put(ball(0.2, '#8a6232', 'matte', [1, 0.06, 0.55]), 0.24, 0.02, SIZE.d / 2 - 0.02), put(box(0.2, 0.34, 0.012, '#8a6232'), 0.22, 0.17, SIZE.d / 2 + 0.004)],
  stick: () => [...carton(), ...ajar(), put(tube(0.075, 0.075, 0.7, LOOK.wood, 'matte', 10), 0, 0.72, 0), put(tube(0.105, 0.105, 0.11, LOOK.steelDark, 'shiny', 10), 0, 1.11, 0), put(ball(0.045, LOOK.white), 0.11, 0.98, 0.1), limb([0, 1.1, 0.08], [0.11, 0.98, 0.1], 0.012, LOOK.white)],
  mum: () => [...parcel(), flat(heart(0.19, LOOK.heart), 0.16, 0.06), put(ball(0.07, LOOK.string, 'matte', [1.5, 0.7, 0.8]), -0.35, SIZE.h + 0.05, -0.2), put(ball(0.07, LOOK.string, 'matte', [1.5, 0.7, 0.8]), -0.21, SIZE.h + 0.05, -0.2)],
  fake: () => [...parcel(), flat(heart(0.19, LOOK.heartFake), 0.17, 0.1, 0.55), put(ball(0.07, LOOK.string, 'matte', [1.5, 0.7, 0.8]), -0.35, SIZE.h + 0.05, -0.2), put(ball(0.07, LOOK.string, 'matte', [1.5, 0.7, 0.8]), -0.21, SIZE.h + 0.05, -0.2)],
  clock: () => [...parcel(), ...[-0.13, 0.17].map((x) => put(ball(0.12, LOOK.gold, 'shiny', [1, 0.8, 1]), 0.16 + x, SIZE.h + 0.08, 0.02)), limb([0.17, SIZE.h, 0.02], [0.18, SIZE.h + 0.2, 0.02], 0.02, LOOK.steel), put(ball(0.045, LOOK.steel, 'shiny'), 0.18, SIZE.h + 0.22, 0.02),
    path([[0.4, SIZE.h - 0.02, 0.2], [0.5, SIZE.h + 0.12, 0.3], [0.52, SIZE.h - 0.2, 0.36]], 0.022, LOOK.red)],
  cash: () => [...carton(), ...ajar(), ...[-0.24, -0.05, 0.14, 0.3].flatMap((x, i) => [put(box(0.34, 0.42, 0.02, i % 2 ? LOOK.note : LOOK.noteDark), x, 0.72 + (i % 2) * 0.07, 0.02 + i * 0.05, -0.15, 0.1, (i - 1.5) * 0.22), put(tube(0.07, 0.07, 0.025, LOOK.paper, 'matte', 10), x, 0.76 + (i % 2) * 0.07, 0.03 + i * 0.05, Math.PI / 2 - 0.15)])],
  goose: () => [...carton(), ...ajar(), ...[-0.25, 0, 0.24].map((x, i) => put(ball(0.13, LOOK.feather, 'matte', [0.45, 1.5, 0.3]), x, SIZE.h + 0.16, 0.05 - i * 0.07, 0, 0, (i - 1) * -0.5)), put(tube(0.02, 0.1, 0.3, LOOK.beak, 'matte', 8), 0.3, 0.3, SIZE.d / 2 + 0.12, Math.PI / 2)],
  bill: () => [...carton(), ...ajar(), put(box(0.62, 0.46, 0.03, LOOK.envelope), 0, 0.75, 0.05, -0.2, 0, 0.1), put(box(0.62, 0.07, 0.034, LOOK.stripe), 0, 0.9, 0.02, -0.2, 0, 0.1), put(box(0.3, 0.11, 0.034, '#b9c9e4'), 0.06, 0.72, 0.058, -0.2, 0, 0.1)],
  plain: () => [...carton()],
};

const CONTENT: Record<Kind, () => THREE.Object3D> = {
  sausage: () => bake(group(...[0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2;
    return put(ball(0.15, i % 2 ? LOOK.sausage : LOOK.sausageDark, 'matte', [0.8, 0.8, 1.5]), Math.sin(a) * 0.32, 0.38 + Math.cos(a) * 0.3, 0, 0, Math.PI / 2, a);
  }))),
  mum: () => bake(group(put(tube(0.27, 0.27, 0.46, LOOK.jam, 'shiny', 14), 0, 0.25, 0), put(tube(0.28, 0.28, 0.07, LOOK.paper, 'matte', 14), 0, 0.52, 0), put(ball(0.34, LOOK.white, 'matte', [1, 0.18, 1]), 0, 0.57, 0), put(heart(0.15, LOOK.heart), 0, 0.24, 0.27))),
  bottle: () => bake(group(put(tube(0.2, 0.2, 0.5, LOOK.glass, 'shiny', 12), 0, 0.25, 0), put(tube(0.07, 0.2, 0.18, LOOK.glass, 'shiny', 12), 0, 0.59, 0), put(tube(0.07, 0.07, 0.2, LOOK.glass, 'shiny', 10), 0, 0.76, 0), put(tube(0.07, 0.06, 0.1, LOOK.cork), 0, 0.9, 0), put(box(0.26, 0.24, 0.02, LOOK.paper), 0, 0.26, 0.19))),
  cash: () => bake(group(...[0, 1, 2, 3].map((i) => put(box(0.72, 0.1, 0.4, i % 2 ? LOOK.note : LOOK.noteDark), (i % 2) * 0.05, 0.05 + i * 0.11, 0, 0, (i - 1.5) * 0.12)), put(box(0.16, 0.5, 0.44, LOOK.paper), 0, 0.23, 0))),
  bomb: () => bake(group(put(ball(0.35, LOOK.bomb, 'shiny'), 0, 0.35, 0), put(tube(0.12, 0.12, 0.12, LOOK.steelDark, 'shiny', 10), 0, 0.7, 0), path([[0, 0.74, 0], [0.04, 0.9, 0], [0.18, 0.96, 0], [0.28, 0.88, 0.05]], 0.03, LOOK.fuse))),
  goose: () => put(gooseModel(), 0, 0.15, 0),
  bill: () => group(put(sign(0.74, 0.86, LOOK.paper, LOOK.red, [[TEXTS.bill, 0.17]]), 0, 0.44, 0, -0.15)),
};

export type Box = { root: THREE.Group; body: THREE.Group; closed: Partial<Record<Face, THREE.Object3D>>; open: THREE.Group; inside: Partial<Record<Kind, THREE.Object3D>>; plate: THREE.Mesh };

/** Wzory paczek i zawartości, z których składa się każda paczka na taśmie. */
export class Boxes {
  private readonly faces = new Map<Face, THREE.Group>();
  private readonly insides = new Map<Kind, THREE.Object3D>();
  private readonly tray = bake(group(put(box(SIZE.w, 0.3, SIZE.d, LOOK.card), 0, 0.15, 0), ...[-1, 1].map((s) => put(box(SIZE.w * 0.5, 0.03, SIZE.d, LOOK.cardDark), s * 0.72, 0.28, 0, 0, 0, s * -0.25))), { vary: 0.03 });
  private readonly plates = { good: paintPlate(LOOK.green), bad: paintPlate(LOOK.red) };
  private readonly frame = new THREE.PlaneGeometry(1.3, 1.16).rotateX(-Math.PI / 2);

  private face(face: Face): THREE.Group {
    if (!this.faces.has(face)) this.faces.set(face, bake(group(...FACES[face]()), { vary: 0.03 }));
    return this.faces.get(face)!;
  }
  private inside(kind: Kind): THREE.Object3D {
    if (!this.insides.has(kind)) this.insides.set(kind, CONTENT[kind]());
    return this.insides.get(kind)!;
  }

  make(): Box {
    const open = group(this.tray.clone());
    const plate = new THREE.Mesh(this.frame, this.plates.good);
    plate.position.y = 0.02;
    const body = group(open);
    return { root: group(body, plate), body, closed: {}, open, inside: {}, plate };
  }
  /** Ustawia, co widać: zamkniętą paczkę albo jej zawartość. */
  show(it: Box, face: Face, kind: Kind, opened: boolean, good: boolean): void {
    for (const other of Object.values(it.closed)) other.visible = false;
    for (const other of Object.values(it.inside)) other.visible = false;
    it.open.visible = it.plate.visible = opened;
    if (opened) {
      if (!it.inside[kind]) it.open.add((it.inside[kind] = put(this.inside(kind).clone(), 0, 0.26, 0)));
      it.inside[kind]!.visible = true;
      it.plate.material = good ? this.plates.good : this.plates.bad;
    } else {
      if (!it.closed[face]) it.body.add((it.closed[face] = this.face(face).clone()));
      it.closed[face]!.visible = true;
    }
  }
}
const paintPlate = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false });

/** To, co generał trzyma po wyjęciu z paczki. Rachunek wisi od góry i rozwija się przez `scale.y`. */
export const HELD: Partial<Record<Kind, () => THREE.Object3D>> = {
  sausage: () => bake(group(...[-1, 0, 1].map((i) => put(ball(0.115, i ? LOOK.sausage : LOOK.sausageDark, 'matte', [0.85, 0.85, 1.5]), 0, 0.05 * Math.abs(i), i * 0.24, -0.3 * i)))),
  bottle: () => bake(group(put(tube(0.13, 0.13, 0.34, LOOK.glass, 'shiny', 12), 0, 0, 0), put(tube(0.05, 0.13, 0.12, LOOK.glass, 'shiny', 12), 0, 0.23, 0), put(tube(0.05, 0.05, 0.14, LOOK.glass, 'shiny', 10), 0, 0.35, 0), put(box(0.17, 0.16, 0.02, LOOK.paper), 0, 0, 0.125))),
  cash: () => { const it = CONTENT.cash(); it.scale.setScalar(0.62); return group(it); },
  mum: () => { const it = CONTENT.mum(); it.scale.setScalar(0.62); it.position.y = -0.18; return group(it); },
  bill: () => bake(group(
    put(box(0.56, 1, 0.014, LOOK.paper), 0, -0.5, 0), put(box(0.56, 0.09, 0.018, LOOK.red), 0, -0.06, 0),
    ...Array.from({ length: 9 }, (_, i) => put(box(i % 3 ? 0.4 : 0.26, 0.018, 0.018, LOOK.steelDark), i % 3 ? 0 : 0.07, -0.16 - i * 0.09, 0)), put(tube(0.045, 0.045, 0.56, LOOK.paper, 'matte', 10), 0, -1, 0.03, 0, 0, Math.PI / 2),
  ), { vary: 0 }),
};
/** Spuchnięta dłoń i serduszko, które generał liże. */
export const sorePalm = () => bake(group(put(ball(0.19, LOOK.red, 'shiny', [1, 1, 1]), 0, 0, 0), ...[-0.12, 0, 0.12].map((x) => put(ball(0.075, LOOK.red, 'shiny'), x, 0.15, 0.03))), { vary: 0 });
export const stickerModel = () => bake(group(put(heart(0.17, LOOK.heartFake), 0, 0, 0)), { vary: 0 });

/** Łapa na kiju: kij ma długość 1 wzdłuż +z, a rękawica siedzi na końcu osobno, żeby się nie rozciągała. */
export function armModel(color: string): { root: THREE.Group; pole: THREE.Group; glove: THREE.Group } {
  const pole = bake(group(put(tube(0.075, 0.095, 1, color, 'matte', 9), 0, 0, 0.5, Math.PI / 2)));
  const glove = bake(group(
    put(tube(0.16, 0.13, 0.13, color, 'matte', 12), 0, 0, -0.16, Math.PI / 2), put(ball(0.2, LOOK.glove, 'matte', [1.15, 0.7, 1]), 0, 0, 0.02),
    ...[-0.16, -0.055, 0.055, 0.16].map((x) => limb([x, 0, 0.1], [x * 1.25, -0.1, 0.33], 0.055, LOOK.glove)), limb([-0.15, -0.02, 0], [-0.28, -0.08, 0.16], 0.055, LOOK.glove),
  ), { vary: 0 });
  glove.scale.setScalar(1.25);
  return { root: group(pole, glove), pole, glove };
}

/** Bramka prześwietlarki nad taśmą. Zielona kurtyna światła jest osobno, bo mruga przy każdej paczce. */
export function gateModel(deep: number): { root: THREE.Group; light: THREE.Mesh } {
  const tall = 1.75;
  const body = bake(group(
    ...[-1, 1].flatMap((s) => [put(box(0.62, TOP + tall, 0.3, LOOK.hood), 0, (TOP + tall) / 2, s * (deep / 2 + 0.3)), put(box(0.66, 0.1, 0.34, LOOK.gold), 0, TOP + 0.5, s * (deep / 2 + 0.3))]),
    put(box(0.5, 0.2, deep + 0.9, LOOK.hood), 0, TOP + tall, 0), ...[-1, 1].map((s) => put(box(0.05, 0.12, deep + 0.9, LOOK.scan, 'glow'), s * 0.25, TOP + tall - 0.02, 0)),
  ), { vary: 0.02 });
  const light = new THREE.Mesh(new THREE.PlaneGeometry(deep, tall).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: LOOK.scan, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
  light.position.y = TOP + tall / 2;
  return { root: group(body, light), light };
}

/** Rama taśmy z rolkami i dwie budki, z których wyjeżdżają paczki. */
export function beltModel(deep: number): THREE.Group {
  const g = group(
    put(box(LONG + 2, TOP - 0.1, deep + 0.1, LOOK.sideDark), 0, (TOP - 0.1) / 2 - 0.04, 0),
    ...[-1, 1].flatMap((s) => [put(box(LONG + 2, 0.3, 0.16, LOOK.side), 0, TOP - 0.06, s * (deep / 2 + 0.1)), put(box(LONG + 2, 0.05, 0.18, LOOK.steel), 0, TOP + 0.1, s * (deep / 2 + 0.1))]),
  );
  for (let x = -LONG / 2; x <= LONG / 2; x += 1.7) g.add(put(tube(0.1, 0.1, 0.06, LOOK.steel, 'shiny', 10), x, TOP - 0.06, deep / 2 + 0.2, Math.PI / 2));
  for (const s of [-1, 1]) {
    const x = s * (LONG / 2 + 0.75);
    g.add(
      put(box(1.9, 0.16, deep + 0.7, LOOK.hood), x, TOP + 1.5, 0), ...[-1, 1].map((e) => put(box(1.9, 1.5, 0.14, LOOK.hood), x, TOP + 0.75, e * (deep / 2 + 0.28))),
      put(box(0.1, 1.5, deep + 0.5, LOOK.ink), x + s * 0.6, TOP + 0.75, 0),
      ...Array.from({ length: Math.round(deep / 0.36) }, (_, i) => put(box(0.03, 0.55, 0.33, i % 2 ? '#3a3d45' : '#4a4e58'), x - s * 0.92, TOP + 1.2, -deep / 2 + 0.18 + i * 0.36)),
    );
  }
  return bake(g, { vary: 0.03 });
}

/** Sala: posadzka, ściana z regałami i tablica. Ławy unoszą drugi rząd. */
export function roomModel(deep: number, back: number | null): THREE.Group {
  const random = dice(41);
  const root = new THREE.Group();
  const floor = group();
  for (let x = -6; x <= 6; x++) for (let z = -5; z <= 4; z++) floor.add(put(box(2.94, 0.1, 2.94, LOOK.floor), x * 3, -0.11, z * 3 + 1));
  root.add(paintLast(bake(group(put(box(40, 0.05, 32, LOOK.seam), 0, -0.16, 0), floor), { vary: 0.05 })));
  const wall = (back ?? -deep / 2 - 1.4) - 2.3;
  root.add(bake(group(
    put(box(40, 9, 0.3, LOOK.wall), 0, 4.5, wall - 0.7), put(box(40, 1.3, 0.36, LOOK.dado), 0, 0.65, wall - 0.7), ...[-10.5, -3.5, 3.5, 10.5].map((x) => put(box(0.4, 9, 0.42, LOOK.beam), x, 4.5, wall - 0.55)),
  ), { vary: 0.02 }));
  const stuff = group();
  for (const x of [-12, -7, 7, 12]) {
    stuff.add(...[-1.9, 1.9].map((at) => put(box(0.12, 4.6, 1, LOOK.iron), x + at, 2.3, wall)), ...[0.3, 1.75, 3.2].map((y) => put(box(3.9, 0.1, 1.1, LOOK.shelf), x, y, wall)));
    for (const y of [0.35, 1.8, 3.25]) for (let at = -1.45; at < 1.7; at += 0.74) {
      if (random() < 0.12) continue;
      const h = 0.4 + random() * 0.6;
      const ink = random();
      stuff.add(put(box(0.5 + random() * 0.18, h, 0.7, ink < 0.45 ? LOOK.card : ink < 0.75 ? LOOK.kraft : LOOK.paper), x + at, y + h / 2, wall, 0, (random() - 0.5) * 0.24));
    }
  }
  if (back !== null) stuff.add(put(box(19, 0.9, 2, LOOK.sideDark), 0, 0.45, back), put(box(19.1, 0.1, 2.1, LOOK.side), 0, 0.88, back));
  root.add(bake(stuff, { vary: 0.05 }));
  root.add(put(sign(5.4, 1.5, LOOK.red, LOOK.paper, [[TEXTS.board, 0.56], [TEXTS.boardSmall, 0.24]]), 0, 4.2, wall - 0.45));
  return root;
}

/** Podpis na burcie taśmy. */
export const labelModel = (text: string, back: string, front: string): THREE.Mesh => sign(3.6, 0.62, back, front, [[text, 0.66]], false);

/** Żeberka taśmy, które się przesuwają. */
export function ribs(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = LOOK.belt;
  ctx.fillRect(0, 0, 64, 16);
  ctx.fillStyle = LOOK.rib;
  ctx.fillRect(0, 0, 9, 16);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
