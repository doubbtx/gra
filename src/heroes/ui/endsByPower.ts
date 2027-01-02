import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import type { Effect } from '../../ui/effects.ts';
import { bake, ball, box, group, limb, put, tube } from '../../ui/kit.ts';
import { clamp, CROWN, ease, land, NECK, puddle, rand, RED, SCALE, spin, spray, squash, tip, topple, UP, WAIST, X, type After, type Scene } from './doll.ts';
import { spare } from './gore.ts';

// Dziewięć wykończeń, po jednym na moc. Dodatkowe rzeczy, których potrzebują, siedzą w `doll.extras` i giną razem z lalką.

export const POWER_ENDS = ['eyes', 'hammer', 'carpet', 'slices', 'inside', 'metal', 'neck', 'again', 'arm'] as const;
type PowerEnd = (typeof POWER_ENDS)[number];
type Beat = { at: number; sound: Effect; rate?: number; loud?: number };

/** Kiedy trafiają trzy ciosy z Cofnięcia. */
const PUNCHES = [0.16, 0.44, 0.72] as const;
/** Jak szybko, w metrach na sekundę, leci ktoś rzucony jak młot i jak daleko szuka ściany. */
export const HURL = { speed: 95, reach: 72 };

export const POWER_BEATS: Record<PowerEnd, readonly Beat[]> = {
  eyes: [{ at: 0.7, sound: 'gore_sizzle' }],
  hammer: [{ at: 0.02, sound: 'gore_spin' }, { at: 0.5, sound: 'gore_spin', rate: 1.25 }, { at: 0.93, sound: 'hero_swing_heavy' }],
  carpet: [{ at: 0.1, sound: 'gore_flat', loud: 0.7 }, { at: 0.18, sound: 'gore_carpet' }],
  slices: [{ at: 0.02, sound: 'hero_swing_heavy' }, { at: 0.3, sound: 'gore_drip', loud: 0.8 }, { at: 0.72, sound: 'gore_slices' }],
  inside: [{ at: 0.05, sound: 'gore_stretch' }, { at: 0.5, sound: 'gore_stretch', rate: 1.2 }, { at: 0.97, sound: 'gore_burst' }],
  metal: [{ at: 0.08, sound: 'gore_buttons' }, { at: 0.7, sound: 'gore_rain' }],
  neck: [{ at: 0.34, sound: 'gore_neck' }, { at: 0.86, sound: 'gore_snap', loud: 0.7 }],
  again: [...PUNCHES.map((at) => ({ at, sound: 'hero_heavy' as const })), { at: PUNCHES[1] + 0.02, sound: 'gore_snap' }, { at: PUNCHES[2] + 0.02, sound: 'gore_pop' }],
  arm: [{ at: 0.1, sound: 'gore_through' }, { at: 0.45, sound: 'gore_wave' }],
};

const glove = '#f7f1e4';
const TUBE = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);

/** Kładzie ofiarę na kierunku `way`, głową od bijącego. `up` równe 1 to zwykłe stanie przodem do niego, a 0 leżenie na plecach. */
function along(s: Scene, way: THREE.Vector3, up: number): void {
  const a = (up * Math.PI) / 2;
  const body = way.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a));
  const front = UP.clone().multiplyScalar(Math.cos(a)).addScaledVector(way, -Math.sin(a));
  s.holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(body, front), body, front));
}

/** Kiedy leci to, co odpadło: w górę i do tyłu, a pod ziemią znika. `now` to sekundy od oderwania. */
function away(part: THREE.Object3D, home: number, now: number, side: number, spins: number): void {
  if (now <= 0) return;
  part.position.set(side * now, home + now * 4.6 - now * now * 7.5, -now * 4);
  part.rotation.set(-now * spins, now * 2, side * now * 3);
  part.visible = now < 1.1;
}

/** Dziura po oczach: w kołnierzu jest ciemno i nikogo nie ma. */
const hollow = () => bake(group(put(ball(0.27, '#17131c', 'matte', [1, 0.3, 0.95], 2), 0, 0, 0), put(ball(0.19, '#3a2a28', 'matte', [1, 0.25, 0.95], 1), 0, 0.03, 0)), { shadows: false });
/** Zwinięty generał: z boku widać, że to rulon. */
function rug(uniform: string, trim: string): THREE.Object3D {
  const ends = [-1, 1].flatMap((side) => [[0.47, trim], [0.38, RED], [0.28, uniform], [0.18, trim], [0.09, RED]].map(([r, paint], i) => put(tube(r as number, r as number, 0.05, paint as string, 'matte', 14), side * (0.79 + i * 0.016), 0, 0, 0, 0, Math.PI / 2)));
  return bake(group(put(tube(0.5, 0.5, 1.58, uniform, 'matte', 14), 0, 0, 0, 0, 0, Math.PI / 2), ...[-0.5, 0.5].map((x) => put(tube(0.515, 0.515, 0.14, trim, 'matte', 14), x, 0, 0, 0, 0, Math.PI / 2)), ...ends));
}
const medal = (ribbon: string) => bake(group(put(box(0.1, 0.16, 0.03, ribbon), 0, 0.14, 0), put(box(0.04, 0.16, 0.035, '#fffdf6'), 0, 0.14, 0), put(ball(0.11, '#f2b92e', 'shiny', [1, 1, 0.35], 2), 0, 0, 0)));
const button = () => bake(ball(0.07, '#f2b92e', 'shiny', [1, 1, 0.5]));
/** Urwana ręka bijącego. Dłoń siedzi osobno, żeby mogła machać. */
function lostArm(sleeve: string, cuff: string, deep: number): { root: THREE.Group; hand: THREE.Object3D } {
  const root = bake(group(limb([0, 0, 1.15], [0, 0, -deep], 0.13, sleeve), put(ball(0.15, RED), 0, 0, 1.2), put(ball(0.07, '#fbf3df'), 0, 0, 1.32)));
  const hand = bake(group(limb([0, 0, 0], [0, 0.42, 0], 0.125, sleeve), limb([0, 0.4, 0], [0, 0.48, 0], 0.17, cuff), put(ball(0.2, glove, 'matte', [0.6, 1, 1]), 0, 0.68, 0), ...[-0.14, -0.05, 0.05, 0.14].map((z) => limb([0, 0.8, z], [0, 1, z * 1.5], 0.05, glove)), limb([0, 0.64, 0.16], [0, 0.76, 0.32], 0.055, glove)));
  hand.position.set(0, 0, -deep);
  root.add(hand);
  return { root, hand };
}

/** Lalka umie zapamiętać dorobioną rzecz pod nazwą, żeby powstała tylko raz. */
function extra<T extends THREE.Object3D>(s: Scene, name: string, make: () => T, parent: THREE.Object3D): T {
  let one = s.doll.extras.get(name);
  if (!one) {
    s.doll.extras.set(name, (one = make()));
    parent.add(one);
  }
  one.visible = true;
  return one as T;
}

/** Ile zostało po zwinięciu: rulon z głową na wierzchu. `thick` to promień rulonu w metrach. */
const THICK = 0.8;
function rolled(s: Scene): THREE.Object3D {
  const { doll } = s;
  const { uniform, trim } = GENERALS[doll.general]!;
  const roll = extra(s, 'rug', () => rug(uniform, trim), s.holder);
  doll.hips.visible = doll.torso.visible = doll.arm.visible = false;
  doll.head.scale.setScalar(1);
  doll.sever('neck');
  doll.root.position.y = THICK * 0.92 - NECK * SCALE;
  roll.position.set(0, 0, 0);
  roll.scale.set(1.75, THICK / 0.5, THICK / 0.5);
  return roll;
}

/** Guziki, medale i szczęka: lecą do ręki bijącego, krążą przy niej, a potem wracają. */
function scrap(s: Scene): THREE.Object3D[] {
  return Array.from({ length: 14 }, (_, i) => extra(s, `metal${i}`, () => {
    const one = i === 6 ? spare('jaw') : i % 3 ? button() : medal(['#c8202c', '#2f6fd0', '#3a9a5c'][(i / 3) % 3 | 0]!);
    one.scale.setScalar(i === 6 ? 1.7 : 1.9);
    return one;
  }, s.holder.parent!));
}

export const DURING_POWER: Record<PowerEnd, (s: Scene, t: number, hit: (at: number) => boolean) => void> = {
  eyes(s, t, hit) {
    const { doll } = s;
    s.hands({ reach: 1.25, up: -0.1, in: 0.4 }, { reach: 1.25, up: -0.1, in: 0.4 }, 0.1);
    tip(s, -0.12 + Math.sin(s.time / 26) * 0.05);
    const burning = t > 0.05 && t < 0.8;
    const width = () => 0.15 + Math.random() * 0.07;
    s.beams.slice(0, 2).forEach((beam, i) => {
      beam.visible = burning;
      const side = (i ? 0.22 : -0.22);
      beam.position.copy(s.killer.position).addScaledVector(s.r, side).addScaledVector(s.f, 0.5).y += 1.15;
      const end = s.holder.position.clone().addScaledVector(s.r, side).addScaledVector(s.f, -0.5);
      end.y += 1.2;
      beam.lookAt(end);
      beam.scale.set(width(), width(), beam.position.distanceTo(end));
    });
    // Światło przechodzi na wylot i wychodzi uszami.
    const out = ease(t, 0.26, 0.36) * (burning ? 1 : 0);
    for (const side of [-1, 1]) {
      const ray = extra(s, `ray${side}`, () => new THREE.Mesh(TUBE, new THREE.MeshBasicMaterial({ color: '#ffe9a8', fog: false })), s.holder);
      ray.visible = out > 0;
      ray.position.set(side * 0.55, 1.25, 0);
      ray.rotation.y = (side * Math.PI) / 2;
      ray.scale.set(width() * 1.3, width() * 1.3, 0.05 + out * (4 + Math.random()));
    }
    const swell = burning ? 1 + ease(t, 0.3, 0.78) * 0.22 + Math.random() * 0.05 : 1;
    doll.skull.scale.setScalar(swell);
    doll.hat.position.y = CROWN - NECK + (swell - 1) * 0.6;
    doll.kick(s.time, 0.7 * (1 - ease(t, 0.5, 0.8)));
    const brow = s.holder.position.clone().add(new THREE.Vector3(0, 1.3, 0));
    if (burning) s.stage.puff(brow.clone().add(new THREE.Vector3(rand(1), rand(1), rand(1))), Math.random() < 0.5 ? '#ffd353' : '#ff5a2e', 0.5, 5, 0.3);
    if (hit(0.8)) {
      s.stage.star(brow, 2);
      for (let i = 0; i < 16; i++) s.stage.puff(brow.clone().add(new THREE.Vector3(rand(1.2), rand(1.2), rand(1.2))), i % 2 ? '#4d4650' : '#8a828c', 0.9, 4, 0.9);
    }
    if (t >= 0.8) empty(s);
  },
  hammer(s, t, hit) {
    // Trzyma za buty i kręci się w miejscu, coraz szybciej, aż znowu patrzy tam, gdzie na początku.
    const way = s.f.clone().applyAxisAngle(UP, (t * t - 1) * Math.PI * 6);
    const up = 1 - ease(t, 0.03, 0.2);
    along(s, way, up);
    s.holder.position.copy(s.killer.position).addScaledVector(way, 2.9 - up * 0.4).y += 0.25 * (1 - up);
    s.killer.quaternion.setFromAxisAngle(UP, Math.atan2(way.x, way.z));
    s.hands({ reach: 1.35, up: 0.05, in: 0.16 }, { reach: 1.35, up: 0.05, in: 0.16 }, -0.28 * (1 - up));
    s.doll.kick(0, 0);
    s.doll.head.rotation.x = -0.5 * (1 - up);
    if (hit(0.06)) s.stage.star(s.killer.position.clone().addScaledVector(s.f, 1.4).add(new THREE.Vector3(0, -1, 0)), 1.5);
    if (t > 0.25) s.stage.puff(s.holder.position.clone().addScaledVector(way, 1.9), '#ffffff', 0.7, 2, 0.35);
  },
  carpet(s, t, hit) {
    const { doll } = s;
    const { uniform, trim } = GENERALS[doll.general]!;
    const start = s.killer.position.clone();
    const flat = ease(t, 0, 0.14);
    const k = ease(t, 0.16, 0.92);
    const floor = start.y < 4 ? 0.3 : start.y - 1;
    along(s, s.f, 1 - flat);
    s.holder.position.copy(start).addScaledVector(s.f, 2.5).y += (floor - start.y) * flat;
    s.doll.kick(s.time, 0.6 * (1 - flat));
    // Ciało robi się płaskie, a to, co już zwinięte, znika spod rulonu. Głowa zostaje cała.
    const size = [1 + flat * 0.3, Math.max(0.02, 1 - k), 1 - flat * 0.68] as const;
    doll.root.scale.set(SCALE * size[0], SCALE * size[1], SCALE * size[2]);
    doll.root.position.y = NECK * SCALE * (1 - size[1]) - 1.6;
    doll.head.scale.set(1 / size[0], 1 / size[1], 1 / size[2]);
    const roll = extra(s, 'rug', () => rug(uniform, trim), s.holder);
    const edge = k * NECK * SCALE;
    const thick = 0.2 + k * (THICK - 0.2);
    roll.visible = k > 0;
    roll.scale.set(1.75, thick / 0.5, thick / 0.5);
    roll.position.set(0, edge - 1.6, thick * 0.8);
    roll.rotation.x = edge / thick;
    // Sam bijący toczy się za nim jak kula.
    s.hands(null, null);
    s.killer.position.addScaledVector(s.f, edge - 0.5 - thick * 0.4).y += (floor + 1.3 - start.y) * flat;
    s.killer.quaternion.setFromAxisAngle(UP, Math.atan2(s.f.x, s.f.z)).multiply(spin.setFromAxisAngle(X, edge * 2.4 + flat * 3));
    if (hit(0.1)) spray(s, 0, 26, 12);
    if (k > 0 && k < 1) s.stage.bleed(s.holder.position.clone().addScaledVector(s.f, edge - 1.6), 2, 9);
    if (hit(0.4)) s.stage.gore.fling('boot', s.killer.position, s.f.clone().multiplyScalar(-4), 6);
  },
  slices(s, t, hit) {
    const { doll } = s;
    const rush = ease(t, 0, 0.1);
    s.hands(null, null, 0.1 * (1 - rush));
    s.killer.position.addScaledVector(s.f, rush * 6.2);
    tip(s, 0);
    doll.kick(0, 0);
    if (rush < 1) for (let i = 0; i < 5; i++) s.stage.puff(s.killer.position.clone().add(new THREE.Vector3(rand(1.4), rand(2.4), rand(1.4))), i % 2 ? '#ffe14d' : '#ffffff', 0.8, 2, 0.35);
    if (hit(0.06)) {
      doll.slice();
      s.stage.ring(s.holder.position, 5, '#ffffff');
    }
    // Jeszcze nie wie. Rozgląda się, a z niego kapie.
    doll.head.rotation.y = 0.6 * (ease(t, 0.2, 0.32) - 2 * ease(t, 0.38, 0.54) + ease(t, 0.58, 0.68));
    if (t > 0.3 && Math.random() < 0.25) spray(s, 0.9 - Math.random() * 1.6, 1, 1);
    spread(s, ease(t, 0.76, 1) * 0.3, 0);
    if (hit(0.78)) spray(s, 0.4, 20, 8);
  },
  inside(s, t, hit) {
    const { doll } = s;
    s.vanish();
    tip(s, 0);
    // W środku siedzi drugi generał i się rozpycha.
    const k = ease(t, 0, 0.94);
    const beat = Math.sin(s.time / 38) * 0.11 * (0.3 + t);
    const size = [1 + k * 1.15 + beat, 1 + k * 0.3 - beat * 0.7, 1 + k * 1.15 - beat] as const;
    doll.root.scale.set(SCALE * size[0], SCALE * size[1], SCALE * size[2]);
    doll.root.position.y = -1.6 * (1 + k * 0.3);
    doll.head.scale.set((1 + k * 0.35) / size[0], (1 + k * 0.35) / size[1], (1 + k * 0.35) / size[2]);
    doll.head.rotation.z = Math.sin(s.time / 47) * 0.3;
    doll.torso.rotation.y = Math.sin(s.time / 61) * 0.3;
    doll.kick(s.time, 0.5 * (1 - k));
    if (hit(0.01)) for (let i = 0; i < 14; i++) s.stage.puff(s.holder.position.clone().add(new THREE.Vector3(rand(2.6), rand(3), rand(2.6))), i % 2 ? '#a06af0' : '#ffffff', 0.8, 7, 0.5);
    if (t > 0.55) spray(s, rand(1.6), 1, 7);
  },
  metal(s, t, hit) {
    const { doll } = s;
    const pull = ease(t, 0.03, 0.14) - ease(t, 0.68, 0.74);
    const back = ease(t, 0.72, 0.9);
    s.hands({ reach: 1.15 + back * 0.5, up: 0.5, in: -0.1 }, null, -0.12 * pull + 0.25 * back, -0.3 * pull + 0.4 * back);
    tip(s, 0.34 * pull - 0.4 * back);
    doll.kick(s.time, 0.5);
    const chest = s.holder.position.clone().addScaledVector(s.f, -0.8);
    const palm = s.killer.position.clone().addScaledVector(s.f, 1.5).addScaledVector(s.r, 0.7).add(new THREE.Vector3(0, 1.75, 0));
    scrap(s).forEach((one, i) => {
      const go = 0.08 + i * 0.033;
      const home = 0.7 + i * 0.015;
      const from = chest.clone().addScaledVector(s.r, ((i % 3) - 1) * 0.42).add(new THREE.Vector3(0, i === 6 ? 1 : 0.55 - ((i * 7) % 5) * 0.24, 0));
      const a = i * 2.4 + s.time / 140;
      const near = palm.clone().addScaledVector(s.r, Math.cos(a) * 0.75).add(new THREE.Vector3(0, Math.sin(a * 1.3) * 0.6, 0)).addScaledVector(s.f, Math.sin(a) * 0.6);
      one.visible = t >= go && t < home + 0.055;
      one.position.copy(from).lerp(near, ease(t, go, go + 0.09)).lerp(from, clamp((t - home) / 0.05));
      one.rotation.set(s.time / 90 + i, s.time / 130 + i * 2, 0);
      if (hit(go)) s.stage.bleed(from, 3, 6);
      if (hit(home + 0.05)) {
        s.stage.bleed(from, 7, 11, s.killer.position);
        if (i % 4 === 0) s.stage.star(from, 1);
      }
    });
    doll.hole.visible = t > 0.8;
    // Bez sztucznej szczęki twarz się zapada.
    doll.skull.scale.y = 1 - 0.14 * ease(t, 0.28, 0.34);
  },
  neck(s, t, hit) {
    const { doll } = s;
    // Widać samą pelerynę i to, że ktoś wisi w powietrzu za gardło.
    s.body.visible = false;
    const up = ease(t, 0, 0.22);
    tip(s, 0);
    s.holder.position.y += up * 0.8;
    doll.kick(s.time, 1 - 0.95 * ease(t, 0.34, 0.6));
    doll.head.position.y = NECK - WAIST + up * 0.1;
    doll.head.rotation.set(-0.22 * up, Math.PI * 4 * ease(t, 0.34, 0.86), 0.55 * ease(t, 0.86, 0.93));
    if (hit(0.86)) {
      s.stage.star(s.holder.position.clone().add(new THREE.Vector3(0, 0.9, 0)), 1.6);
      spray(s, 0.8, 16, 7);
    }
  },
  again(s, t, hit) {
    const { doll } = s;
    const punch = Math.max(...PUNCHES.map((at) => ease(t, at - 0.07, at) * (1 - ease(t, at + 0.06, at + 0.15))));
    const knock = Math.max(...PUNCHES.map((at) => ease(t, at, at + 0.03) * (at === PUNCHES[2] ? 1 : 1 - ease(t, at + 0.08, at + 0.17))));
    s.hands({ reach: 0.9 + punch * 1.7, up: 0.3, in: 0.14 }, null, 0.25 * punch, 0.55 * punch - 0.4 * (1 - punch));
    tip(s, -0.75 * knock);
    s.holder.position.addScaledVector(s.f, knock * 0.9);
    doll.kick(s.time, 0.3);
    // Czas wraca, tylko to, co odpadło, już nie.
    lose(s, t);
    const face = s.holder.position.clone().add(new THREE.Vector3(0, 1, 0));
    PUNCHES.forEach((at, i) => {
      if (hit(at)) {
        s.stage.star(face, 2 + i * 0.4);
        s.stage.bleed(face, 14 + i * 20, 11 + i * 4, s.killer.position);
        if (i === 2) doll.sever('neck');
      }
      if (i < 2 && t > at + 0.07 && t < at + 0.17) for (const who of [s.holder.position, s.killer.position]) s.stage.puff(who.clone().add(new THREE.Vector3(rand(2.4), rand(3), rand(2.4))), Math.random() < 0.3 ? '#ffffff' : '#6a8cff', 0.8, 3, 0.35);
      if (i < 2 && hit(at + 0.08)) s.stage.ring(s.holder.position, 5, '#8fa8ff');
    });
  },
  arm(s, t, hit) {
    const { doll } = s;
    const stab = ease(t, 0, 0.13);
    s.hands(null, { reach: 0.8 + stab * 0.75, up: -0.12, in: 0.16 }, 0.3 * stab, -0.5 * stab);
    tip(s, 0.16 * stab);
    doll.hole.visible = t > 0.1;
    wave(s, stab, ease(t, 0.34, 0.46));
    // Ogląda się, kto mu macha zza pleców.
    doll.head.rotation.y = 2.3 * ease(t, 0.46, 0.6);
    doll.kick(s.time, 0.5 * (1 - ease(t, 0.3, 0.6)));
    if (hit(0.1)) {
      s.stage.bleed(s.holder.position.clone().addScaledVector(s.f, 1), 44, 18, s.killer.position);
      s.stage.star(s.holder.position.clone().addScaledVector(s.f, 1.3), 2);
    }
    if (t > 0.12) spray(s, -0.3, 1, 5);
  },
};

export const AFTER_POWER: Record<PowerEnd, (s: After, now: number, when: (at: number) => boolean) => void> = {
  eyes(s, now) {
    empty(s);
    s.doll.hat.position.y = 0.06 + Math.max(0, 0.5 - now * now * 9);
    s.doll.hat.rotation.z = 0.2 * clamp(now * 4);
    land(s, now, 0.1);
    // Mundur chwilę stoi sam, a potem siada jak ściągnięte pranie.
    const k = ease(now, 0.18, 0.5);
    tip(s, 0.25 * k);
    squash(s.doll, k * 0.82, 0.45);
    if (now < 1.2) s.stage.puff(s.holder.position.clone().add(new THREE.Vector3(rand(0.7), 0.9 - k * 1.8, rand(0.7))), Math.random() < 0.5 ? '#4d4650' : '#8a828c', 0.6, 1.5, 0.9);
  },
  hammer(s, now, when) {
    s.far ??= s.stage.wall(s.from, s.f, HURL.reach) ?? -1;
    const arrives = s.far / HURL.speed;
    const gone = s.far >= 0 && now >= arrives;
    along(s, s.f, 0);
    s.holder.rotateY(now * 11);
    s.holder.position.copy(s.from).addScaledVector(s.f, s.far >= 0 ? Math.min(s.far, now * HURL.speed) : now * 120);
    if (s.far < 0) {
      s.holder.position.y += now * 48;
      if (when(1.45)) {
        s.stage.star(s.holder.position, 13);
        s.stage.ring(s.holder.position, 20, '#ffffff');
      }
      return;
    }
    s.doll.root.visible = !gone;
    if (!gone) s.stage.puff(s.holder.position, '#ffffff', 0.6, 1, 0.35);
    if (!when(arrives)) return;
    // W ścianie zostaje dziura w jego kształcie.
    const spot = s.holder.position.clone();
    s.stage.gore.print(spot, s.f.clone().negate());
    s.stage.ring(spot, 9, '#fff6dc');
    s.stage.bleed(spot, 12, 13);
    for (let i = 0; i < 12; i++) {
      // Kurz tylko dookoła, żeby nie zasłonił dziury.
      const a = (i / 12) * Math.PI * 2;
      s.stage.puff(spot.clone().addScaledVector(s.r, Math.cos(a) * 3.4).add(new THREE.Vector3(0, Math.sin(a) * 3.4, 0)), i % 2 ? '#d8cfc4' : '#c9604a', 0.7, 3, 0.35);
    }
    for (const part of ['boot', 'jaw', 'bone'] as const) s.stage.gore.fling(part, spot, s.f.clone().multiplyScalar(-5), 5);
  },
  carpet(s, now) {
    const roll = rolled(s);
    // Toczy się jeszcze jeden pełny obrót, więc na końcu głowa znowu jest na górze i patrzy na sprawcę.
    const k = ease(now, 0, 0.85);
    const { position } = s.holder;
    if (!s.lying.at) {
      s.v.y -= 42 * s.dt;
      position.y = Math.max(THICK, position.y + s.v.y * s.dt);
      if (position.y <= THICK) {
        s.lying.at = now + 0.001;
        puddle(s, 4);
      }
    }
    position.x = s.from.x + s.f.x * k * Math.PI * 2 * THICK;
    position.z = s.from.z + s.f.z * k * Math.PI * 2 * THICK;
    along(s, s.f, 1);
    s.holder.rotateX(-k * Math.PI * 2);
    roll.rotation.x = 0;
    if (k > 0 && k < 0.98 && Math.random() < 0.5) s.stage.gore.stain(position.clone().setY(0), 0.9);
  },
  slices(s, now) {
    tip(s, 0);
    land(s, now, 0.1);
    spread(s, 0.3 + 0.7 * ease(now, 0, 0.3), now);
    if (now < 0.9) spray(s, rand(1.4), 1, 5);
    if (!s.lying.at || now < 0.6) return;
    const fall = ease(now, 0.6, 0.85);
    s.doll.hips.rotation.x = (-Math.PI / 2) * fall;
    s.doll.hips.position.y = 0.3 * fall;
  },
  inside(s, now, when) {
    const { doll } = s;
    const { uniform, trim } = GENERALS[doll.general]!;
    if (when(0)) {
      s.stage.bleed(s.from, 90, 26);
      s.stage.ring(s.from, 11, '#ffffff');
      s.stage.star(s.from, 3);
      s.stage.gore.burst(s.from, new THREE.Vector3(), uniform, trim, true);
      puddle(s, 7);
    }
    doll.hips.visible = doll.torso.visible = doll.arm.visible = doll.skull.visible = doll.hole.visible = false;
    doll.head.scale.setScalar(1.3);
    // Zostaje czapka i spada, kołysząc się jak liść.
    tip(s, 0);
    s.holder.position.copy(s.from).addScaledVector(s.f, 1.3 + now).y = Math.max(-2.1, s.from.y + 1.6 - now * now * 3.2);
    doll.hat.rotation.z = Math.sin(now * 7) * 0.5;
    doll.hat.position.x = Math.sin(now * 7) * 0.4;
  },
  metal(s, now, when) {
    s.doll.hole.visible = true;
    s.doll.skull.scale.y = 0.86;
    if (when(0)) {
      s.stage.bleed(s.holder.position, 40, 15, s.killer.position);
      s.stage.gore.fling('jaw', s.holder.position, s.f.clone().multiplyScalar(9), 4);
      for (let i = 0; i < 3; i++) s.stage.gore.fling('bone', s.holder.position, s.f.clone().multiplyScalar(8), 5);
    }
    for (const [name, one] of s.doll.extras) if (name.startsWith('metal')) one.visible = false;
    topple(s, now, 0.15);
  },
  neck(s, now) {
    s.doll.head.rotation.set(0.15, 0.4, 0.75 + Math.sin(now * 16) * 0.22 * Math.max(0, 1 - now));
    topple(s, now, 0.16);
  },
  again(s, now) {
    lose(s, 1 + now);
    if (now < 0.5) spray(s, 1, 2, 9);
    topple(s, now, 0.3);
  },
  arm(s, now) {
    s.doll.hole.visible = true;
    wave(s, 1, 1);
    s.doll.head.rotation.y = 2.3 * (1 - ease(now, 0.2, 0.4));
    // Pada na twarz, żeby ręka mogła dalej machać.
    topple(s, now, 0.3, 1);
  },
};

/** Pusty mundur: nie ma głowy, a w kołnierzu jest ciemno. */
function empty(s: Scene): void {
  const { doll } = s;
  doll.skull.visible = false;
  for (const [name, one] of doll.extras) if (name.startsWith('ray')) one.visible = false;
  extra(s, 'hollow', hollow, doll.top).position.set(0, NECK - WAIST, 0);
}

/** Co odpadło po kolejnych ciosach z Cofnięcia: czapka, ręka i głowa. `t` to czas wykończenia, po punktach większy od 1. */
function lose({ doll }: Scene, t: number): void {
  const [hat, arm, head] = PUNCHES.map((at) => t - at) as [number, number, number];
  if (head <= 0) away(doll.hat, CROWN - NECK, hat, 0.6, 9);
  else if (hat > 1.1) doll.hat.visible = false;
  away(doll.arm, 0.1, arm, -1.8, 7);
  away(doll.head, NECK - WAIST, head, 0.4, 11);
}

/** Cudza ręka na wylot. `in` mówi, jak głęboko weszła, a `up`, na ile dłoń już się podniosła. */
function wave(s: Scene, deep: number, up: number): void {
  const { doll } = s;
  const { uniform, trim } = GENERALS[s.general]!;
  const back = 0.62 * GENERALS[doll.general]!.girth + 0.42;
  const arm = extra(s, 'arm', () => {
    const { root, hand } = lostArm(uniform, trim, back);
    hand.name = 'hand';
    return root;
  }, doll.torso);
  arm.position.set(0, 0.98 - WAIST, (1 - deep) * 1.7);
  const hand = arm.getObjectByName('hand')!;
  hand.rotation.x = -Math.PI / 2 + up * (Math.PI / 2 + Math.sin(s.time / 80) * 0.55);
}

/** Plastry: każdy wyższy zsuwa się dalej, a po chwili spada na ziemię. */
function spread(s: Scene, slide: number, now: number): void {
  const { slabs } = s.doll;
  slabs.forEach(({ parts, high }, i) => {
    if (!i) return;
    const falls = Math.max(0, now - 0.08 - (slabs.length - i) * 0.05);
    const down = Math.min(high - 0.14, falls * falls * 15);
    const x = slide * i * 0.3 + Math.min(0.5, falls) * 0.9;
    for (const { part, home } of parts) {
      part.position.set(home.x + x, home.y - down, home.z + Math.min(0.5, falls) * (i % 2 ? 0.6 : -0.6));
      part.rotation.z = -Math.min(1, falls * 4) * 0.16 * (i % 2 ? 1 : -1);
    }
  });
}
