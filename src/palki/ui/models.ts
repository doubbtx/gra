import * as THREE from 'three';
import { bake, ball, box, group, limb, paintLast, part, put, sign, tube } from '../../ui/kit.ts';
import { dice } from '../../ui/yard.ts';
import { DECK, LOOK, type Rig } from '../data/look.ts';
import { RULES } from '../data/rules.ts';

/** Gdzie w poziomie jest hak. */
export const hookX = (rig: Rig, hook: number): number => (hook - (RULES.hooks - 1) / 2) * rig.step;
/** Jak wysoko jest rzecz po takiej części lotu. Rozpędza się jak prawdziwa. */
export const heightAt = (rig: Rig, part: number): number => rig.top - part * part * (rig.top - rig.floor);

/** Stojak: podest, tablica z pasami punktów i belka z magnesami. */
export function rigModel(rig: Rig, color: string, own: boolean): THREE.Group {
  const { half, rail } = rig;
  const g = group();
  g.add(put(box(half * 2 + 0.5, DECK - 0.06, 2.3, LOOK.navyDark), 0, (DECK - 0.06) / 2, 0.35), put(box(half * 2 + 0.56, 0.08, 2.36, LOOK.steel), 0, DECK - 0.04, 0.35));
  // Przód podestu w kolorze generała, żeby było widać, czyj jest.
  g.add(put(box(half * 2 + 0.3, DECK - 0.12, 0.04, color), 0, DECK / 2 - 0.02, 1.51));
  for (let i = 0; i < 9; i++) g.add(put(box(0.05, 0.012, 2.1, LOOK.steelDark), ((i - 4) * half) / 4.4, DECK + 0.004, 0.35));
  // Tablica: pasy tam, gdzie naprawdę zmieniają się punkty.
  const edges = [rig.top + 0.3, ...RULES.high.slice(0, -1).map(({ till }) => heightAt(rig, till)), DECK + 0.02];
  RULES.high.forEach(({ points }, i) => {
    const [up, down] = [edges[i]!, edges[i + 1]!];
    g.add(put(box(half * 2 - 0.1, up - down, 0.1, LOOK.bands[i]!), 0, (up + down) / 2, -0.55));
    if (i) g.add(put(box(half * 2 - 0.1, 0.05, 0.03, LOOK.bandEdge), 0, up, -0.49));
    if (own) for (const s of [-1, 1]) g.add(put(sign(0.5, 0.62, LOOK.bands[i]!, LOOK.navyDark, [[String(points), 0.86]], false), s * (half - 0.32), (up + down) / 2, -0.49));
  });
  for (let i = 0; i < RULES.hooks; i++) g.add(put(box(0.014, edges[0]! - DECK, 0.01, LOOK.bandEdge), hookX(rig, i), (edges[0]! + DECK) / 2, -0.495));
  // Słupy, belka i łuk nad nią.
  for (const s of [-1, 1]) {
    g.add(put(box(0.2, rail - 0.1, 0.24, LOOK.white), s * (half + 0.02), rail / 2, -0.45));
    for (let k = 0; k < Math.floor(rail / 0.62); k++) g.add(put(box(0.215, 0.3, 0.255, LOOK.navy), s * (half + 0.02), 0.45 + k * 0.62, -0.45));
    g.add(limb([s * (half + 0.02), rail - 0.35, -0.4], [s * (half - 0.1), rail, 0.72], 0.06, LOOK.steelDark));
  }
  // Belka nie rzuca cienia, bo zasłoniłby pałki, które mają się odcinać od tablicy.
  const beam = group(put(box(half * 2 + 0.3, 0.2, 0.26, LOOK.white, 'shiny'), 0, rail + 0.1, 0.72));
  const stripes = Math.round(half * 3.4);
  for (let i = 0; i < stripes; i++) beam.add(put(box(0.16, 0.205, 0.265, LOOK.navy, 'shiny'), (i - (stripes - 1) / 2) * ((half * 2) / stripes), rail + 0.1, 0.722));
  const arch = part(new THREE.TorusGeometry(half * 1.02, 0.07, 6, 26, Math.PI).scale(1, 0.24, 1), LOOK.steel, 'shiny');
  beam.add(put(arch, 0, rail + 0.16, 0.6));
  // Magnesy.
  for (let i = 0; i < RULES.hooks; i++) beam.add(put(box(own ? 0.3 : 0.22, 0.14, 0.24, LOOK.steelDark, 'shiny'), hookX(rig, i), rail - 0.06, 0.72), put(tube(0.075, 0.09, 0.07, LOOK.red, 'shiny', 10), hookX(rig, i), rail - 0.15, 0.72));
  return group(bake(g, { vary: 0.03 }), bake(beam, { vary: 0.03, shadows: false }));
}

/** Pałka żandarmerii środkiem w zerze. Wisi na metalowej skuwce. */
export function stickModel(gold = false): THREE.Group {
  const [body, ring] = gold ? [LOOK.gold, LOOK.red] : [LOOK.rubber, LOOK.white];
  return group(
    put(tube(0.072, 0.062, 0.5, body, 'shiny', 10), 0, 0.05, 0), put(ball(0.062, body, 'shiny'), 0, -0.2, 0), put(tube(0.05, 0.045, 0.24, gold ? LOOK.goldDark : LOOK.black, 'shiny', 8), 0, -0.22, 0),
    put(tube(0.085, 0.085, 0.045, ring, 'shiny', 10), 0, -0.1, 0), put(tube(0.078, 0.078, 0.05, ring, 'shiny', 10), 0, 0.16, 0), put(tube(0.08, 0.08, 0.06, LOOK.steel, 'shiny', 10), 0, 0.31, 0), put(ball(0.06, gold ? LOOK.goldDark : LOOK.black, 'shiny'), 0, -0.34, 0),
  );
}
/** Granat. Ten od kogoś, kto miał komplet, jest czerwony. */
export function grenadeModel(extra = false): THREE.Group {
  const [light, dark] = extra ? [LOOK.extra, LOOK.extraDark] : [LOOK.grenade, LOOK.grenadeDark];
  const g = group(put(ball(0.19, light, 'shiny', [1, 1.2, 1], 2), 0, -0.02, 0), put(tube(0.075, 0.09, 0.1, LOOK.steel, 'shiny', 8), 0, 0.24, 0), put(box(0.06, 0.3, 0.05, LOOK.steel, 'shiny'), 0.15, 0.13, 0, 0, 0, 0.32), put(part(new THREE.TorusGeometry(0.06, 0.014, 5, 12), LOOK.gold, 'shiny'), -0.12, 0.26, 0.03));
  for (const y of [-0.1, 0.03]) g.add(put(tube(0.197, 0.197, 0.03, dark, 'shiny', 14), 0, y, 0));
  for (let i = 0; i < 6; i++) g.add(put(box(0.03, 0.34, 0.03, dark, 'shiny'), Math.sin((i * Math.PI) / 3) * 0.185, -0.03, Math.cos((i * Math.PI) / 3) * 0.185));
  g.add(put(tube(0.05, 0.05, 0.06, LOOK.steel, 'shiny', 8), 0, 0.31, 0));
  return g;
}

/** Jeden palec w rękawicy, od nasady w górę. Kolor dostaje z sceny, bo wszystkie palce to jedna bryła. */
export const fingerModel = (): THREE.Group => group(limb([0, 0, 0], [0, 0.1, 0], 0.036, '#ffffff'));

/** Beczka na złapane. */
export function barrelModel(): THREE.Group {
  return bake(group(
    put(part(new THREE.CylinderGeometry(0.36, 0.32, 0.62, 14, 1, true), LOOK.barrel), 0, 0.31, 0), put(tube(0.31, 0.31, 0.04, LOOK.black, 'matte', 14), 0, 0.12, 0),
    ...[0.08, 0.34, 0.61].map((y) => put(part(new THREE.TorusGeometry(0.35, 0.025, 5, 18).rotateX(Math.PI / 2), LOOK.steelDark), 0, y, 0)),
  ), { vary: 0.04 });
}

/** Nyska żandarmerii z kogutem na dachu. */
function van(): THREE.Group {
  const g = group(
    put(box(3.6, 1.3, 1.7, LOOK.navy), 0, 1.15, 0), put(box(3.62, 0.3, 1.72, LOOK.white), 0, 1.05, 0), put(box(3, 0.62, 1.5, LOOK.navy), 0.1, 2.05, 0), put(box(2.9, 0.1, 1.56, LOOK.white), 0.1, 2.4, 0),
    put(box(0.5, 0.42, 1.52, LOOK.window), -1.25, 2, 0), put(box(0.24, 0.2, 0.5, LOOK.blue, 'glow'), 0, 2.55, 0), put(ball(0.13, LOOK.window, 'glow'), -1.8, 1, 0.55),
  );
  for (const x of [-0.5, 0.35, 1.15]) g.add(put(box(0.62, 0.4, 1.53, LOOK.windowOff, 'shiny'), x, 2.02, 0));
  for (const x of [-1.15, 1.15]) for (const z of [-0.75, 0.75]) g.add(put(tube(0.38, 0.38, 0.28, LOOK.black, 'matte', 14), x, 0.38, z, Math.PI / 2));
  return g;
}

/** Dziedziniec: gmach żandarmerii z oknami, dwie nyski, latarnie i bruk. */
export function yardModel(): { root: THREE.Group; beacons: THREE.Mesh[] } {
  const random = dice(41);
  const g = group();
  const back = -11;
  for (let x = -7; x < 7; x++) for (let y = 0; y < 5; y++) g.add(put(box(2.02, 2.02, 0.5, LOOK.wall[Math.floor(random() * 3)]!), x * 2 + 1, y * 2 + 1, back));
  g.add(put(box(28.6, 0.5, 1.1, LOOK.roof), 0, 10.2, back + 0.1), put(box(28.4, 0.25, 0.8, LOOK.white), 0, 9.8, back + 0.2), put(box(28.2, 0.5, 0.6, LOOK.wallDark), 0, 0.25, back + 0.12));
  for (let x = -6; x <= 6; x++) for (let y = 0; y < 3; y++) {
    // Nad stojakiem gracza jest szyld.
    if (y === 2 && Math.abs(x) < 2) continue;
    const lit = random() < 0.42;
    const at = [x * 2.05, 1.9 + y * 2.75] as const;
    g.add(put(box(1.06, 1.5, 0.1, LOOK.white), at[0], at[1], back + 0.26), put(box(0.86, 1.3, 0.12, lit ? LOOK.window : LOOK.windowOff, lit ? 'glow' : 'shiny'), at[0], at[1], back + 0.28), put(box(0.05, 1.3, 0.14, LOOK.white), at[0], at[1], back + 0.29), put(box(0.86, 0.05, 0.14, LOOK.white), at[0], at[1] + 0.2, back + 0.29));
    // Kraty na parterze.
    if (!y) for (const k of [-0.28, 0, 0.28]) g.add(put(box(0.04, 1.4, 0.05, LOOK.black), at[0] + k, at[1], back + 0.4));
  }
  const title = sign(5.4, 0.84, LOOK.navyDark, LOOK.white, [['ŻANDARMERIA', 0.66]], false);
  g.add(put(title, 0, 7.62, back + 0.7));
  for (const s of [-1, 1]) {
    g.add(put(van(), s * 6.9, 0, -7.6, 0, s * 0.35));
    g.add(put(tube(0.07, 0.1, 5.2, LOOK.black, 'matte', 8), s * 10.2, 2.6, -6), limb([s * 10.2, 5.2, -6], [s * 9.3, 5.5, -5.6], 0.05, LOOK.black), put(ball(0.24, LOOK.window, 'glow'), s * 9.25, 5.4, -5.6));
  }
  const floor = group(put(box(44, 0.1, 34, LOOK.ground[1]!), 0, -0.05, 0));
  for (let i = 0; i < 90; i++) floor.add(put(box(0.7 + random() * 0.9, 0.03, 0.5 + random() * 0.6, LOOK.ground[Math.floor(random() * 3)]!), (random() - 0.5) * 24, 0.004, 5 - random() * 15, 0, (random() - 0.5) * 0.2));
  const beacons = [-1, 1].map((s) => {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshBasicMaterial({ color: LOOK.blue }));
    lamp.position.set(s * 5.2, 9.3, back + 0.9);
    return lamp;
  });
  return { root: group(paintLast(bake(g, { vary: 0.04, shadows: false }), 2), paintLast(bake(floor, { vary: 0.05 })), ...beacons), beacons };
}

/** Schodek pod drugi i trzeci rząd cudzych stojaków. */
export const stepModel = (wide: number, high: number, deep: number): THREE.Group => {
  const g = group(put(box(wide, high, deep, LOOK.navyDark), 0, high / 2, 0), put(box(wide + 0.1, 0.1, deep + 0.1, LOOK.steelDark), 0, high - 0.05, 0));
  return bake(g, { vary: 0.04 });
};

/** Złoty znacznik pod hakiem, na którym stoi kursor: jasny słup na tablicy i strzałka na podeście. */
export function aimModel(rig: Rig): { root: THREE.Group; arrow: THREE.Mesh; beam: THREE.Mesh } {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.2);
  shape.lineTo(0.17, -0.07);
  shape.lineTo(-0.17, -0.07);
  const arrow = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: LOOK.gold }));
  arrow.position.set(0, DECK - 0.2, 1.56);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(rig.step * 0.94, rig.top + 0.3 - DECK), new THREE.MeshBasicMaterial({ color: LOOK.white, transparent: true, opacity: 0.3, depthWrite: false }));
  beam.position.set(0, (rig.top + 0.3 + DECK) / 2, -0.47);
  return { root: group(arrow, beam), arrow, beam };
}
