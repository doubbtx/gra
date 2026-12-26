import * as THREE from 'three';
import { photos } from '../../ui/figure.ts';
import { bake, ball, box, group, lathe, limb, put, slab, tube } from '../../ui/kit.ts';
import { UNITS } from '../../ui/yard.ts';
import { RULES } from '../data/rules.ts';
import { WEAPONS, type Weapon, type WeaponKey } from '../data/weapons.ts';

// Bronie i to, jak się nimi macha. Środek układu modelu to miejsce chwytu, a broń wystaje w stronę +z. Wymiary w metrach.

const STEEL = '#c3cad6';
const IRON = '#4d5261';
const WOOD = '#8a5a35';
const GILT = '#ffbf3a';

const MODELS: Record<WeaponKey, () => THREE.Group> = {
  pan: () => group(
    limb([0, 0, -0.12], [0, 0, 0.5], 0.05, '#2f2b36'), put(box(0.09, 0.05, 0.16, STEEL, 'shiny'), 0, 0, 0.52),
    put(tube(0.42, 0.34, 0.13, IRON, 'matte', 16), 0, 0, 0.96), put(tube(0.36, 0.36, 0.02, '#23212b', 'shiny', 16), 0, 0.07, 0.96),
    // Jajko sadzone nie zdążyło zejść.
    put(ball(0.17, '#fffaf0', 'matte', [1.1, 0.12, 0.9]), 0.05, 0.09, 0.98), put(ball(0.075, '#ffb52e', 'shiny', [1, 0.6, 1]), 0.07, 0.115, 0.97),
  ),
  sabre: () => group(
    limb([0, 0, -0.1], [0, 0, 0.14], 0.045, '#2f2b36'), limb([0, -0.05, -0.12], [0, -0.15, 0.03], 0.025, GILT, 'shiny'), limb([0, -0.15, 0.03], [0, -0.04, 0.17], 0.025, GILT, 'shiny'),
    put(tube(0.1, 0.1, 0.04, GILT, 'shiny', 10), 0, 0, 0.18, Math.PI / 2),
    put(slab((q) => q.moveTo(0.2, -0.045).quadraticCurveTo(0.8, -0.1, 1.28, 0.16).quadraticCurveTo(0.8, 0.04, 0.2, 0.055).closePath(), 0.03, 0.008, STEEL, 'shiny'), 0, 0, 0, 0, -Math.PI / 2, 0),
    limb([0, 0, -0.12], [0.03, -0.24, -0.2], 0.025, '#c32633'),
  ),
  halberd: () => group(
    limb([0, 0, -0.85], [0, 0, 1.72], 0.045, WOOD), put(tube(0.07, 0.07, 0.16, GILT, 'shiny', 8), 0, 0, 1.42, Math.PI / 2),
    put(tube(0.005, 0.075, 0.5, STEEL, 'shiny', 6), 0, 0, 1.94, Math.PI / 2),
    put(slab((q) => q.moveTo(1.44, 0.03).lineTo(1.4, 0.2).quadraticCurveTo(1.56, 0.5, 1.8, 0.34).lineTo(1.66, 0.03).closePath(), 0.035, 0.008, STEEL, 'shiny'), 0, 0, 0, 0, -Math.PI / 2, 0),
    put(slab((q) => q.moveTo(1.46, -0.03).lineTo(1.52, -0.32).lineTo(1.64, -0.03).closePath(), 0.035, 0.008, STEEL, 'shiny'), 0, 0, 0, 0, -Math.PI / 2, 0),
    limb([0, -0.05, 1.36], [0.05, -0.32, 1.26], 0.05, '#c32633'), limb([0, -0.05, 1.36], [-0.06, -0.27, 1.22], 0.045, '#f7eedf'),
  ),
  hammer: () => group(
    limb([0, 0, -0.35], [0, 0, 1.05], 0.055, WOOD), put(box(0.36, 0.72, 0.36, IRON), 0, 0, 1.12), put(box(0.42, 0.1, 0.42, STEEL, 'shiny'), 0, 0.36, 1.12), put(box(0.42, 0.1, 0.42, STEEL, 'shiny'), 0, -0.36, 1.12),
    put(box(0.4, 0.09, 0.4, GILT, 'shiny'), 0, 0, 1.12),
  ),
  champagne: () => group(
    put(lathe([[0.02, 0], [0.15, 0.01], [0.165, 0.1], [0.165, 0.42], [0.13, 0.58], [0.06, 0.72], [0.055, 0.92], [0.075, 0.93], [0.075, 0.99], [0.02, 1]], '#2f6b46', 'shiny', 12), 0, 0, -0.18, Math.PI / 2),
    put(tube(0.172, 0.172, 0.22, '#f7eedf', 'matte', 12), 0, 0, 0.08, Math.PI / 2), put(tube(0.176, 0.176, 0.05, '#c32633', 'matte', 12), 0, 0, 0.08, Math.PI / 2),
    put(tube(0.07, 0.085, 0.24, GILT, 'shiny', 10), 0, 0, 0.68, Math.PI / 2),
  ),
  lid: () => group(
    put(lathe([[0.6, -0.04], [0.64, -0.03], [0.6, 0.02], [0.42, 0.1], [0.2, 0.15], [0.01, 0.16]], STEEL, 'shiny', 18), 0, 0, 0.05, Math.PI / 2),
    put(tube(0.6, 0.6, 0.03, IRON, 'matte', 18), 0, 0, 0.02, Math.PI / 2),
    limb([-0.13, 0, 0.2], [-0.13, 0, 0.34], 0.035, IRON), limb([0.13, 0, 0.2], [0.13, 0, 0.34], 0.035, IRON), limb([-0.15, 0, 0.35], [0.15, 0, 0.35], 0.05, WOOD),
    // Wgniecenia po poprzednich balach.
    put(ball(0.09, IRON, 'matte', [1, 1, 0.3]), 0.32, 0.24, 0.15), put(ball(0.07, IRON, 'matte', [1, 1, 0.3]), -0.28, -0.3, 0.14),
  ),
};

/** Z drugiego końca sali broń ma być widać, więc w ręce jest grubsza niż na karcie. Długość zostaje, bo musi zgadzać się z zasięgiem. */
export const THICKER: Record<WeaponKey, number> = { pan: 1.25, sabre: 2.3, halberd: 1.8, hammer: 1.2, champagne: 1.6, lid: 1.15 };

const baked = new Map<WeaponKey, THREE.Group>();
export function weaponModel(weapon: number): THREE.Group {
  const { key } = WEAPONS[weapon]!;
  let model = baked.get(key);
  if (!model) baked.set(key, (model = bake(MODELS[key]())));
  return model.clone();
}

/** Zdjęcia broni na karty i do paska. */
export function weaponPhotos(): string[] {
  const length: Record<WeaponKey, number> = { pan: 1.4, sabre: 1.45, halberd: 2.5, hammer: 1.7, champagne: 1.05, lid: 1.95 };
  const middle: Record<WeaponKey, number> = { pan: 0.62, sabre: 0.55, halberd: 0.66, hammer: 0.55, champagne: 0.32, lid: 0.1 };
  return photos((shoot) => WEAPONS.map(({ key }, i) => {
    const model = weaponModel(i);
    model.position.z = -middle[key];
    const root = group(put(group(model), 0, 0, 0, key === 'lid' ? -0.2 : key === 'pan' ? 0.75 : 0, 0, key === 'pan' ? 0 : 0.12));
    root.rotation.set(0, key === 'lid' ? 0.5 : 1.25, 0);
    const tilt = group(root);
    tilt.rotation.z = key === 'lid' ? 0 : 0.5;
    return shoot(tilt, 240, 170, new THREE.Vector3(0, 0.6, length[key] * 2.15), new THREE.Vector3(0, 0, 0));
  }));
}

export function corkModel(): THREE.Group {
  return bake(group(put(tube(0.1, 0.12, 0.22, '#d9ab6c', 'matte', 9), 0, 0, 0, Math.PI / 2), put(ball(0.13, '#e6bd82', 'matte', [1, 1, 0.7]), 0, 0, 0.13), put(tube(0.125, 0.125, 0.04, GILT, 'shiny', 9), 0, 0, -0.03, Math.PI / 2)));
}

/** Chwyt broni w układzie tułowia: miejsce dłoni i kierunek. `yaw` dodatni to w lewo od generała, `pitch` dodatni to w górę. */
export type Hold = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number };
type Keyframe = readonly [at: number, hold: Hold];

const hold = (x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0): Hold => ({ x, y, z, yaw, pitch, roll });
/** Broń wyciągnięta przed siebie i odchylona o `yaw`, tak jak w szerokim zamachu. */
const swept = (yaw: number, out: number, pitch: number, roll = 0): Hold => hold(Math.sin(yaw * 0.8) * out, 1.08, Math.cos(yaw * 0.8) * out, yaw, pitch, roll);

const REST: Record<WeaponKey, Hold> = {
  pan: hold(-0.55, 1.0, 0.42, -0.2, 0.6, 0.5),
  sabre: hold(-0.55, 1.0, 0.42, 0.1, 0.95),
  halberd: hold(-0.62, 1.1, 0.32, 0, 1.3),
  hammer: hold(-0.5, 1.2, 0.3, 0.15, 2.3),
  champagne: hold(-0.52, 1.05, 0.45, 0.2, 1.1),
  lid: hold(-0.02, 1.02, 0.66),
};
/** Pokrywa po ciosie: opuszczona, więc widać, że nie zasłania. */
const LOWERED = hold(-0.62, 0.8, 0.25, -1.2, -0.3);
/** Obie ręce trzymają to, co ciężkie. Druga dłoń jest tyle dalej na drzewcu. */
export const SECOND_GRIP: Partial<Record<WeaponKey, number>> = { halberd: 0.42, hammer: 0.4 };

function play(t: number, frames: readonly Keyframe[]): Hold | null {
  if (t < frames[0]![0] || t > frames.at(-1)![0]) return null;
  const i = Math.max(1, frames.findIndex(([at]) => at >= t));
  const [from, a] = frames[i - 1]!;
  const [to, b] = frames[i]!;
  const k = (t - from) / Math.max(1e-6, to - from);
  const mix = (key: keyof Hold) => a[key] + (b[key] - a[key]) * k;
  return { x: mix('x'), y: mix('y'), z: mix('z'), yaw: mix('yaw'), pitch: mix('pitch'), roll: mix('roll') };
}

/** Koniec drzewca halabardy sięga w pchnięciu dokładnie tam, gdzie symulacja szuka trafionych. */
const THRUST = WEAPONS.find((w) => w.key === 'halberd')!.reach / UNITS - 2.1;

const MOVES: Record<WeaponKey, (t: number, w: Weapon, cut: number) => Hold | null> = {
  pan: (t, w) => play(t, [[-w.windup, REST.pan], [-3, swept(-2, 0.62, 0.2, 1.4)], [3, swept(0.9, 0.7, 0, 1.57)], [8, swept(1.35, 0.62, 0.1, 1.57)], [22, REST.pan]]),
  sabre: (t, w, cut) => cut
    ? play(t, [[-w.second, swept(-0.3, 0.68, 0.1)], [-w.second + 4, swept(1.3, 0.6, 0)], [-3, swept(1.5, 0.5, 0.6)], [3, swept(-1, 0.7, -0.05)], [8, swept(-1.5, 0.6, 0.1)], [20, REST.sabre]])
    : play(t, [[-w.windup, REST.sabre], [-3, swept(-1.6, 0.5, 0.6)], [3, swept(1, 0.7, -0.05)], [8, swept(1.4, 0.6, 0)], [20, REST.sabre]]),
  halberd: (t, w) => play(t, [[-w.windup, REST.halberd], [-4, hold(-0.35, 1.08, -0.25)], [0, hold(-0.1, 1.08, THRUST)], [7, hold(-0.1, 1.08, THRUST)], [24, REST.halberd]]),
  hammer: (t, w) => play(t, [[-w.windup, REST.hammer], [-9, hold(-0.2, 1.85, -0.1, 0, 2.7)], [-5, hold(-0.2, 1.95, 0, 0, 2.6)], [0, hold(-0.1, 0.78, 0.45, 0, -0.3)], [14, hold(-0.1, 0.78, 0.45, 0, -0.3)], [36, REST.hammer]]),
  champagne: (t, w) => {
    if (t < -7 && t >= -w.windup) {
      // Im dłużej się trzęsie, tym mocniej.
      const force = 0.08 + 0.2 * (1 + t / w.windup);
      return hold(-0.2, 1.2 + Math.sin(t * 1.25) * force, 0.55, 0.15, 1.2 + Math.cos(t * 1.25) * force * 2);
    }
    return play(t, [[-7, hold(-0.2, 1.25, 0.55, 0.15, 1.2)], [-2, hold(-0.05, 1.18, 0.6)], [0, hold(-0.05, 1.18, 0.6)], [4, hold(-0.1, 1.3, 0.3, 0, 0.6)], [22, REST.champagne]]);
  },
  lid: (t, w) => play(t, [[-w.windup, REST.lid], [-4, hold(-0.05, 1.02, 0.42)], [0, hold(0, 1.05, w.reach / UNITS - 0.15)], [6, hold(0, 1.05, w.reach / UNITS - 0.15)], [16, LOWERED]]),
};

/** Jak ciało trzyma teraz broń. `t` liczy ticki od uderzenia, więc zamach jest ujemny. */
export const holdOf = (weapon: Weapon, t: number, cut: number, tired: boolean): Hold => MOVES[weapon.key](t, weapon, cut) ?? (weapon.guard && tired ? LOWERED : REST[weapon.key]);

/** Plama na parkiecie w kształcie zasięgu broni: czyj brzuch jej dotyka, ten oberwie. Środek układu to bijący, a przód to +z. */
export function reachShape(weapon: Weapon): THREE.BufferGeometry {
  const m = (units: number) => units / UNITS;
  const shape = new THREE.Shape();
  if (weapon.shape === 'sweep') {
    const half = Math.acos(weapon.arc);
    const inner = m(RULES.bodyRadius);
    shape.absarc(0, 0, m(weapon.reach), Math.PI / 2 - half, Math.PI / 2 + half, false);
    shape.absarc(0, 0, inner, Math.PI / 2 + half, Math.PI / 2 - half, true);
  } else if (weapon.shape === 'slam') shape.absarc(0, m(weapon.reach), m(weapon.wide), 0, Math.PI * 2, false);
  else {
    const [near, far, wide] = [m(weapon.shape === 'shot' ? RULES.bodyRadius : weapon.near), m(weapon.reach), m(weapon.wide) * (weapon.shape === 'shot' ? 0.5 : 1)];
    shape.moveTo(-wide, near).lineTo(wide, near).lineTo(wide, far).lineTo(0, far + wide).lineTo(-wide, far).closePath();
  }
  // Kształt leży w płaszczyźnie xy, a przód jest w górę, więc kładzie się go tak, żeby góra stała się +z.
  return new THREE.ShapeGeometry(shape, 24).rotateX(Math.PI / 2);
}
