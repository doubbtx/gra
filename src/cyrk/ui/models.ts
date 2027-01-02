import * as THREE from 'three';
import { bake, ball, box, group, lathe, limb, paintLast, part, path, put, tube } from '../../ui/kit.ts';
import { dice, glow } from '../../ui/yard.ts';
import { LOOK, SIZE } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { margin } from '../sim/cyrk.ts';

const RAD = Math.PI / 180;
/** Miejsce na kole: kąt od głowy, zgodnie z zegarem. */
export const onWheel = (at: number, r: number, z = 0): [number, number, number] => [Math.sin(at * RAD) * r, Math.cos(at * RAD) * r, z];
const sector = (from: number, to: number, inner: number, outer: number, color: string) => part(new THREE.RingGeometry(inner, outer, Math.max(2, Math.ceil((to - from) / 4)), 1, (90 - to) * RAD, (to - from) * RAD), color);

/** Ile punktów jest za nóż w tym miejscu, bez podwajania. Pod szeregowym zero. */
function worthAt(at: number): number {
  const edge = margin(at).far;
  return edge < 0 ? 0 : (RULES.near.find(({ within }) => edge <= within)?.points ?? RULES.far);
}

/** Tarcza z desek. Pas, w który wbijają się noże, ma kolory punktów. */
export function boardModel(): THREE.Group {
  const r = SIZE.board;
  const g = group(put(tube(r, r, 0.22, LOOK.woodDark, 'matte', 48), 0, 0, -0.16, Math.PI / 2));
  const count = 9;
  const wide = (r * 2) / count;
  for (let i = 0; i < count; i++) {
    const x = -r + (i + 0.5) * wide;
    const edge = Math.abs(x) + wide * 0.35;
    g.add(put(box(wide - 0.03, Math.sqrt(Math.max(0.1, r * r - edge * edge)) * 2 - 0.06, 0.06, LOOK.plank[i % 4]!), x, 0, -0.045));
  }
  const rim = 28;
  for (let i = 0; i < rim; i++) g.add(put(sector((i * 360) / rim, ((i + 1) * 360) / rim, r - 0.13, r + 0.05, i % 2 ? LOOK.red : LOOK.cream), 0, 0, 0.012));
  const colors: Record<number, string> = { 5: LOOK.gold, 3: LOOK.orange, 2: LOOK.pale };
  let [from, points] = [0, worthAt(0.25)];
  for (let at = 0.5; at <= 360; at += 0.5) {
    const now = at < 360 ? worthAt(at + 0.25) : -1;
    if (now === points) continue;
    if (colors[points]) g.add(put(sector(from, at, SIZE.knife - 0.16, r - 0.16, colors[points]!), 0, 0, 0.008));
    [from, points] = [at, now];
  }
  const { jewels } = RULES;
  g.add(put(sector(jewels.at - jewels.half, jewels.at + jewels.half, SIZE.knife - 0.24, r - 0.16, LOOK.balloons[0]), 0, 0, 0.014));
  // Cienki okrąg pokazuje, dokąd sięga czubek noża.
  g.add(put(part(new THREE.TorusGeometry(SIZE.knife, 0.012, 4, 64), LOOK.woodDark), 0, 0, 0.012));
  return bake(g, { vary: 0.04 });
}

export type Victim = { root: THREE.Group; head: THREE.Group; open: THREE.Object3D; shut: THREE.Object3D; grin: THREE.Object3D; yell: THREE.Object3D; helmet: THREE.Group; apple: THREE.Group; /** Prawa i lewa źrenica, lewa to jego lewa. */ pupils: readonly [THREE.Group, THREE.Group]; /** Palce wystające z dziurawych butów, obracane wokół osi x. */ toes: readonly [THREE.Group, THREE.Group]; drool: THREE.Group; /** Usta otwarte pod jabłkiem i język, który się po nie wyciąga. */ hungry: THREE.Group; tongue: THREE.Group };

/** Szeregowy w podkoszulku i bokserkach, przypięty jak gwiazda. Na promieniu noża jest dokładnie tak szeroki jak w zasadach. */
export function victimModel(): Victim {
  const body = group();
  const z = 0.16;
  const [sx, sy] = [0.36, 0.72];
  // Korpus: podkoszulek, brzuch i bokserki.
  body.add(
    put(ball(0.5, LOOK.shirt, 'matte', [1, 1.15, 0.52], 2), 0, 0.42, z), put(ball(0.46, LOOK.shirt, 'matte', [1.05, 0.9, 0.62], 2), 0, 0.06, z + 0.02),
    put(ball(0.47, LOOK.shorts, 'matte', [1.02, 0.72, 0.62], 2), 0, -0.36, z), limb([0, 0.95, z], [0, 1.3, z], 0.15, LOOK.skin),
    ...[-1, 1].map((s) => limb([s * 0.2, 0.95, z + 0.05], [s * 0.24, 0.6, z + 0.14], 0.07, LOOK.shirt)),
  );
  for (const [x, y] of [[-0.22, -0.3], [0.18, -0.24], [0.02, -0.5], [0.3, -0.45], [-0.36, -0.48]] as const) body.add(...heart(x, y, z + 0.27 - Math.abs(x) * 0.14));
  for (const s of [-1, 1]) {
    const arm = (r: number) => onWheel(s * 72, r, z);
    const leg = (r: number) => onWheel(180 - s * 18, r, z);
    body.add(limb([s * sx, sy, z], arm(1.02), 0.165, LOOK.skin), limb(arm(1.02), arm(1.86), 0.165, LOOK.skin), put(ball(0.2, LOOK.skin, 'matte', [1, 1, 0.8]), ...arm(2.02)));
    // Zaciśnięte palce.
    for (const k of [-6, -2, 2, 6]) body.add(put(ball(0.07, LOOK.skin), ...onWheel(s * (72 + k), 2.13, z + 0.08)));
    body.add(limb([s * 0.2, -0.5, z], leg(0.98), 0.2, LOOK.shorts), limb(leg(1), leg(1.72), 0.155, LOOK.skin), limb(leg(1.6), leg(1.92), 0.2, LOOK.boots), put(ball(0.21, LOOK.boots, 'matte', [1, 1, 1.25]), ...onWheel(180 - s * 18, 2.02, z + 0.1)));
    // Paski, na których wisi.
    body.add(strap(s * 72, 1.84, 0.21), strap(180 - s * 18, 1.5, 0.2));
  }
  body.add(put(box(0.98, 0.13, 0.06, LOOK.strap), 0, -0.1, z + 0.3), put(box(0.2, 0.19, 0.04, LOOK.brass, 'shiny'), 0, -0.1, z + 0.34));

  const face = group(
    put(ball(0.4, LOOK.skin, 'matte', [1, 1.02, 0.85], 2), 0, 0, 0), ...[-1, 1].map((s) => put(ball(0.09, LOOK.nose, 'matte', [0.6, 1, 0.6]), s * 0.4, -0.02, 0)),
    put(ball(0.09, LOOK.nose, 'matte', [1, 0.9, 1]), 0, -0.01, 0.34),
  );
  const eyes = (wide: number) => bake(group(...[-1, 1].flatMap((s) => [put(ball(0.1, LOOK.white, 'matte', [1, 1.2 * wide, 0.5]), s * 0.14, 0.1, 0.28)])), { shadows: false });
  // Źrenice są osobno, bo każda może patrzeć na inny nóż.
  const pupil = (s: number) => put(bake(ball(0.045, LOOK.black, 'matte', [1, 1, 0.6]), { shadows: false }), s * EYE.x, EYE.y, EYE.z);
  const pupils = [pupil(-1), pupil(1)] as const;
  const open = group(eyes(1), ...pupils);
  const shut = bake(group(...[-1, 1].flatMap((s) => [limb([s * 0.06, 0.07, 0.33], [s * 0.22, 0.12, 0.29], 0.02, LOOK.black), limb([s * 0.06, 0.13, 0.33], [s * 0.22, 0.12, 0.29], 0.02, LOOK.black)])), { shadows: false });
  const grin = bake(group(put(box(0.24, 0.07, 0.04, LOOK.white), 0, -0.19, 0.3), ...[-0.06, 0, 0.06].map((x) => put(box(0.008, 0.07, 0.045, LOOK.black), x, -0.19, 0.302))), { shadows: false });
  const yell = bake(group(put(ball(0.11, LOOK.black, 'matte', [1, 1.15, 0.4]), 0, -0.2, 0.29), put(ball(0.06, LOOK.red, 'matte', [1, 0.6, 0.4]), 0, -0.26, 0.32)), { shadows: false });
  const helmet = bake(group(
    lathe([[0.45, 0.14], [0.46, 0.18], [0.41, 0.36], [0.24, 0.5], [0, 0.55]], LOOK.helmet, 'matte', 18), put(tube(0.455, 0.455, 0.05, LOOK.black, 'matte', 18), 0, 0.15, 0),
  ), { vary: 0.03 });
  const apple = appleModel();
  apple.position.set(0, SIZE.knife - HEAD, 0.36);
  const head = group(bake(face, { vary: 0.02 }), open, shut, grin, yell, helmet, apple);
  head.position.set(0, HEAD, z + 0.06);
  // Z buta wystają trzy palce. Są poniżej promienia noża, więc szerokość nogi się nie zmienia.
  const foot = (s: number) => {
    const toes = bake(group(...[-1, 0, 1].map((i) => limb([i * 0.085, 0, 0], [i * 0.1, -0.13 + 0.02 * Math.abs(i), 0.02], 0.052 - 0.004 * Math.abs(i), LOOK.skin))), { vary: 0.02, shadows: false });
    const at = put(group(toes), ...onWheel(180 - s * 18, 2.13, z + 0.16));
    at.rotation.z = s * 18 * RAD;
    return at;
  };
  const toes = [foot(-1), foot(1)] as const;
  const drool = bake(group(ball(0.06, '#a9dcff', 'shiny', [0.85, 1.3, 0.8]), put(part(new THREE.ConeGeometry(0.035, 0.09, 6), '#a9dcff', 'shiny'), 0, 0.09, 0)), { shadows: false });
  const tongue = bake(group(limb([0, 0, 0], [0, 0.07, 0.07], 0.05, '#ff6f78'), ball(0.05, '#ff6f78')), { shadows: false });
  const hungry = group(bake(ball(0.13, LOOK.black, 'matte', [1.15, 0.75, 0.4]), { shadows: false }), tongue);
  hungry.position.set(0, -0.23, 0.28);
  tongue.position.set(0, -0.03, 0.05);
  head.add(drool, hungry);
  return { root: group(bake(body, { vary: 0.03 }), head, ...toes), pupils, toes: [toes[0].children[0] as THREE.Group, toes[1].children[0] as THREE.Group], drool, hungry, tongue, head, open, shut, grin, yell, helmet, apple };
}
const HEAD = 1.62;
/** Gdzie źrenica jest w spoczynku, w układzie głowy. */
export const EYE = { x: 0.135, y: 0.085, z: 0.325 } as const;
function heart(x: number, y: number, z: number): THREE.Object3D[] {
  return [put(ball(0.045, LOOK.heart, 'matte', [1, 1, 0.5]), x - 0.03, y, z), put(ball(0.045, LOOK.heart, 'matte', [1, 1, 0.5]), x + 0.03, y, z), put(part(new THREE.ConeGeometry(0.07, 0.1, 4).scale(1, 1, 0.4), LOOK.heart), x, y - 0.055, z, Math.PI)];
}
function strap(at: number, r: number, half: number): THREE.Object3D {
  return put(group(put(box(half * 2 + 0.12, 0.14, 0.06, LOOK.strap), 0, 0, 0.3), ...[-1, 1].map((s) => put(box(0.06, 0.14, 0.3, LOOK.strap), s * (half + 0.03), 0, 0.15)), put(box(0.12, 0.17, 0.03, LOOK.brass, 'shiny'), 0, 0, 0.335)), ...onWheel(at, r), 0, 0, -at * RAD);
}
function appleModel(): THREE.Group {
  const r = Math.sin(RULES.apple.half * RAD) * SIZE.knife;
  return bake(group(put(ball(r, LOOK.apple, 'shiny', [1.05, 0.95, 1], 2), 0, 0, 0), limb([0, r * 0.8, 0], [0.02, r * 1.35, 0], 0.014, LOOK.woodDark), put(ball(0.05, LOOK.leaf, 'matte', [1.4, 0.5, 0.6]), 0.07, r * 1.2, 0)), { vary: 0.02 });
}

/** Nóż w układzie miejsca wbicia: czubek w zerze, a trzonek w górę. */
export function knifeModel(color: string, mine: boolean): THREE.Group {
  const blade = part(new THREE.ConeGeometry(0.062, 0.36, 4).rotateY(Math.PI / 4).scale(1, 1, 0.3), LOOK.steel, 'shiny');
  blade.rotation.x = Math.PI;
  return bake(group(
    put(blade, 0, 0.13, 0), put(box(0.17, 0.035, 0.06, LOOK.brass, 'shiny'), 0, 0.32, 0),
    limb([0, 0.37, 0], [0, 0.6, 0], 0.045, color, 'matte', 8), put(ball(mine ? 0.075 : 0.055, mine ? LOOK.gold : LOOK.brass, 'shiny'), 0, 0.68, 0),
    ...(mine ? [put(tube(0.056, 0.056, 0.05, LOOK.gold, 'shiny', 10), 0, 0.42, 0), put(tube(0.056, 0.056, 0.05, LOOK.gold, 'shiny', 10), 0, 0.56, 0)] : []),
  ), { vary: 0 });
}
/** Ten sam nóż w dłoni: trzyma się go za trzonek, ostrze idzie w górę. */
export function heldModel(color: string): THREE.Group {
  const held = knifeModel(color, false);
  held.rotation.x = Math.PI;
  held.position.y = 0.6;
  return group(held);
}
/** Palec wskazujący, który leci za nożem. Wisi w prawej dłoni i patrzy w +z. */
export const fingerModel = (glove: string): THREE.Group => bake(group(limb([0, 0, 0.08], [0, 0.015, 0.33], 0.042, glove)), { only: 'matte' });
export function balloonModel(color: string): THREE.Group {
  const r = Math.sin(RULES.balloons.half * RAD) * SIZE.knife * 1.1;
  return bake(group(put(ball(r, color, 'shiny', [1, 1.15, 1], 2), 0, 0, r + 0.06), put(ball(0.03, LOOK.white, 'glow', [1, 1.6, 0.4]), -r * 0.45, r * 0.5, r * 1.72), put(part(new THREE.ConeGeometry(0.03, 0.05, 5), color), 0, -r * 1.15, r + 0.06)), { vary: 0 });
}
/** Plaster na krzyż w miejscu, w które ktoś trafił. */
export function plasterModel(): THREE.Group {
  return bake(group(put(box(0.24, 0.08, 0.025, LOOK.plaster), 0, 0, 0, 0, 0, 0.78), put(box(0.24, 0.08, 0.03, LOOK.plaster), 0, 0, 0.004, 0, 0, -0.78)), { vary: 0.02 });
}

/** Kozioł, na którym wisi koło, i podest po obu stronach dla drugiego rzędu. */
export function standModel(): THREE.Group {
  const y = SIZE.hub;
  const g = group(put(tube(0.2, 0.2, 0.7, LOOK.steelDark, 'shiny', 12), 0, y, -0.6, Math.PI / 2));
  for (const s of [-1, 1]) g.add(limb([0, y + 0.1, -0.75], [s * 1.7, 0.1, -1.1], 0.13, LOOK.woodDark), put(box(0.7, 0.2, 1.3, LOOK.woodDark), s * 1.7, 0.1, -0.9));
  g.add(limb([-1.2, 1, -1], [1.2, 1, -1], 0.09, LOOK.woodDark), limb([0, y, -0.9], [0, 0.1, -2.2], 0.11, LOOK.woodDark));
  for (const s of [-1, 1]) {
    g.add(put(box(3.4, STEP - 0.08, 1.3, LOOK.redDark), s * 4.35, (STEP - 0.08) / 2, 0.62), put(box(3.5, 0.08, 1.4, LOOK.plank[0]), s * 4.35, STEP - 0.04, 0.62));
    for (let i = 0; i < 5; i++) g.add(put(part(starShape(0.17), LOOK.gold), s * 4.35 + (i - 2) * 0.68, STEP / 2, 1.275));
  }
  return bake(g, { vary: 0.05 });
}
/** Wysokość podestu. */
export const STEP = 0.95;
function starShape(r: number): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const [a, far] = [(i * Math.PI) / 5, i % 2 ? r * 0.45 : r];
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * far, Math.cos(a) * far);
  }
  return new THREE.ShapeGeometry(shape);
}

/** Złota strzałka pod kołem. Wszystko, co jest nad jej czubkiem, oberwie. */
export function aimModel(): { root: THREE.Group; arrow: THREE.Mesh; line: THREE.Mesh } {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.3);
  shape.lineTo(0.2, -0.06);
  shape.lineTo(0, 0.03);
  shape.lineTo(-0.2, -0.06);
  const arrow = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: LOOK.gold }));
  const back = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: LOOK.black }));
  back.scale.set(1.35, 1.35, 1);
  back.position.set(0, -0.045, -0.01);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(0.026, 0.78), new THREE.MeshBasicMaterial({ color: LOOK.white, transparent: true, opacity: 0.75, depthWrite: false }));
  line.position.set(0, 0.68, 0);
  const root = group(back, arrow, line);
  root.position.set(0, -SIZE.board - 0.32, 0.4);
  return { root, arrow, line };
}

/** Namiot: pasiaste ściany, arena z trocinami i ława szeregowych, którzy mają dziś wolne od noży. */
export function tentModel(): { root: THREE.Group; crowd: THREE.Group[]; lamps: THREE.Group } {
  const random = dice(77);
  const walls = group();
  const r = 15;
  const stripes = 44;
  for (let i = 0; i < stripes; i++) {
    const a = ((i + 0.5) / stripes) * Math.PI * 2;
    const wide = ((Math.PI * 2 * r) / stripes) * 1.03;
    const color = i % 2 ? LOOK.red : LOOK.cream;
    walls.add(put(box(wide, 8, 0.1, color), Math.sin(a) * r, 4, Math.cos(a) * r, 0, a));
    // Dach schodzi się do masztu.
    const roof = part(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.sin(a - Math.PI / stripes) * r, 8, Math.cos(a - Math.PI / stripes) * r), new THREE.Vector3(0, 13.5, 0), new THREE.Vector3(Math.sin(a + Math.PI / stripes) * r, 8, Math.cos(a + Math.PI / stripes) * r)]), i % 2 ? LOOK.redDark : LOOK.pale);
    roof.geometry.computeVertexNormals();
    roof.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
    roof.geometry.setIndex([0, 1, 2]);
    walls.add(roof);
    walls.add(put(box(wide * 0.94, 0.5, 0.04, i % 2 ? LOOK.gold : LOOK.redDark), Math.sin(a) * (r - 0.15), 7.75, Math.cos(a) * (r - 0.15), 0, a));
  }
  const floor = group(put(tube(r, r, 0.1, '#6d5138', 'matte', 40), 0, -0.06, 0), put(tube(7.2, 7.2, 0.1, LOOK.sand[0], 'matte', 48), 0, -0.02, 0));
  for (let i = 0; i < 46; i++) floor.add(put(ball(0.3 + random() * 0.6, LOOK.sand[i % 3]!, 'matte', [1.4, 0.06, 1], 1), (random() - 0.5) * 12, 0.03, (random() - 0.5) * 11));
  const curb = 40;
  for (let i = 0; i < curb; i++) {
    const a = (i / curb) * Math.PI * 2;
    if (Math.cos(a) > 0.55) continue;
    floor.add(put(box(1.16, 0.42, 0.42, i % 2 ? LOOK.ring : LOOK.gold), Math.sin(a) * 7.4, 0.21, Math.cos(a) * 7.4, 0, a));
  }
  // Trybuny: trzy rzędy hełmów.
  const crowd = [group(), group(), group()];
  for (let row = 0; row < 4; row++) {
    const far = 9 + row * 1.25;
    floor.add(put(part(new THREE.CylinderGeometry(far + 0.6, far + 0.6, 0.7 + row * 0.7, 40, 1, true, Math.PI * 0.55, Math.PI * 0.9), '#4a3426'), 0, (0.7 + row * 0.7) / 2, 0));
    for (let i = 0; i < 17 + row * 2; i++) {
      const a = Math.PI + (i / (16 + row * 2) - 0.5) * 2.3 + (random() - 0.5) * 0.04;
      const [x, y, z] = [Math.sin(a) * far, 1 + row * 0.72 + random() * 0.12, Math.cos(a) * far];
      const color = LOOK.crowd[Math.floor(random() * 4)]!;
      const who = group(put(ball(0.34, color, 'matte', [1, 1.1, 0.8], 1), 0, 0, 0), put(ball(0.24, LOOK.skin, 'matte', [1, 1, 1], 1), 0, 0.46, 0.02), put(ball(0.27, LOOK.helmet, 'matte', [1, 0.72, 1], 1), 0, 0.58, -0.02), ...[-1, 1].map((s) => put(ball(0.03, LOOK.black, 'matte', [1, 1, 1], 0), s * 0.08, 0.45, 0.24)));
      crowd[Math.floor(random() * 3)]!.add(put(who, x, y, z, 0, a + Math.PI));
    }
  }
  const lamps = group();
  const wires = group();
  for (let k = 0; k < 7; k++) {
    const a = Math.PI + (k / 6 - 0.5) * 2.5;
    const [x, z] = [Math.sin(a) * 13, Math.cos(a) * 13];
    wires.add(path([[0, 9.4, -2], [x * 0.5, 6.9, -2 + (z + 2) * 0.5], [x, 7.2, z]], 0.02, LOOK.black));
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      const spot: [number, number, number] = [x * t, 9.4 - Math.sin(Math.PI * t) * 1.5 - t * 2.2, -2 + (z + 2) * t];
      wires.add(put(ball(0.1, LOOK.bulbs[(i + k) % 3]!, 'glow'), ...spot));
      const halo = glow(LOOK.bulbs[(i + k) % 3]!, 0.9, 0.5);
      halo.position.set(...spot);
      lamps.add(halo);
    }
  }
  return { root: group(paintLast(bake(walls, { vary: 0.03, shadows: false })), paintLast(bake(floor, { vary: 0.05 })), bake(wires, { shadows: false })), crowd: crowd.map((g) => bake(g, { vary: 0.06, shadows: false })), lamps };
}
