import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import type { Effect } from '../../ui/effects.ts';
import { bake, ball, group, limb, put } from '../../ui/kit.ts';
import { END, ENDS, type EndKey } from '../data/ends.ts';
import { across, CROWN, ease, NECK, puddle, rand, RED, SCALE, snap, spray, squash, tip, topple, UP, WAIST, type After, type Scene } from './doll.ts';
import { AFTER_POWER, DURING_POWER, POWER_BEATS } from './endsByPower.ts';

// Jak wygląda każde wykończenie. Zasady znają tylko jego numer i czas. Te, które należą do mocy, są w endsByPower.ts.

/** Ile sekund trwa podbródkowy. Głowa leci dalej także po nim. */
const UPPER = ENDS[END.upper]!.ticks / 60;

/** Kiedy w czasie wykończenia coś trzaska, chrupie albo pęka, od 0 do 1. */
export const BEATS: Record<EndKey, readonly { at: number; sound: Effect; rate?: number; loud?: number }[]> = {
  gut: [{ at: 0.1, sound: 'gore_through' }, { at: 0.6, sound: 'gore_out' }],
  upper: [{ at: 0.2, sound: 'hero_heavy' }, { at: 0.25, sound: 'gore_pop' }],
  clap: [{ at: 0.3, sound: 'hero_clap' }, { at: 0.72, sound: 'gore_pop' }],
  slam: [{ at: 0, sound: 'gore_spin' }, { at: 0.95, sound: 'gore_flat' }],
  lift: [{ at: 0, sound: 'hero_swing_heavy' }, { at: 0.9, sound: 'gore_split' }],
  whiskers: [{ at: 0.35, sound: 'gore_moustache' }, { at: 0.85, sound: 'gore_rip' }],
  knee: [{ at: 0.55, sound: 'gore_snap' }],
  stomp: [{ at: 0.2, sound: 'gore_flat' }],
  wall: [{ at: 0.1, sound: 'hero_heavy' }, { at: 0.8, sound: 'gore_shape' }],
  pile: [{ at: 0.72, sound: 'gore_hammer' }, { at: 0.84, sound: 'gore_hammer' }, { at: 0.96, sound: 'gore_hammer' }],
  twins: [{ at: 0.1, sound: 'gore_stretch', loud: 0.7 }, { at: 0.8, sound: 'gore_split' }],
  rubber: [{ at: 0.1, sound: 'gore_stretch' }, { at: 0.85, sound: 'gore_rip' }],
  crush: [{ at: 0.3, sound: 'gore_press' }, { at: 0.95, sound: 'gore_burst' }],
  heart: [{ at: 0.1, sound: 'gore_through' }, { at: 0.35, sound: 'gore_heart' }, { at: 0.6, sound: 'gore_beat' }],
  ...POWER_BEATS,
};

/** Z tak bliska, żeby na ekranie byli tylko oni dwaj. */
const CLOSE = 0.66;
/** Skąd ofiara patrzy na własny koniec: w prawo od bijącego, do przodu i w górę od siebie, w metrach. */
const ANGLES: Partial<Record<EndKey, readonly [right: number, front: number, up: number]>> = {
  upper: [-6.4, -3.6, 1.9], slam: [6, -5, 3.4], lift: [6.4, -4.8, 3], knee: [3.6, 6.6, 1.6], stomp: [5, -5.4, 4], pile: [5, -4.4, 4], twins: [1.5, 7.6, 2.6], rubber: [2, 7.4, 2.2], crush: [8.4, 4, 1.8], heart: [6, -3.4, 2.2],
  eyes: [5.6, 4.6, 2], hammer: [8, 5.5, 4.4], carpet: [6, -4.8, 3.6], slices: [3.6, -6.8, 1.8], inside: [4.2, -9, 2.8], metal: [5.4, -5, 2], neck: [4, -6.2, 1.6], again: [5.6, 4.4, 2], arm: [4.6, 6, 2.2],
};
export function beside(key: EndKey, { x, y, z }: THREE.Vector3, f: THREE.Vector3, r: THREE.Vector3): THREE.Vector3 {
  const [right, front, up] = (ANGLES[key] ?? [6.4, -4.4, 1.9]).map((far) => far * CLOSE) as [number, number, number];
  const eye = new THREE.Vector3(x, Math.max(1.4, y), z).addScaledVector(r, right).addScaledVector(f, front);
  return eye.setY(eye.y + up);
}

const heart = () => bake(group(put(ball(0.17, '#d8202c', 'shiny', [0.9, 1.1, 0.8], 2), -0.07, 0, 0), put(ball(0.16, '#b5141f', 'shiny', [0.9, 1, 0.8], 2), 0.09, 0.03, 0), put(ball(0.13, '#d8202c', 'shiny'), 0.02, -0.13, 0), limb([-0.04, 0.12, 0], [-0.1, 0.3, 0.02], 0.05, '#7a1a5a'), limb([0.08, 0.12, 0], [0.16, 0.26, 0], 0.04, '#3f6fd0')));
const whiskers = (hair: string) => bake(group(...[-1, 1].flatMap((s) => [limb([0, 0, 0], [s * 0.22, -0.05, 0], 0.085, hair), limb([s * 0.2, -0.05, 0], [s * 0.36, 0.1, 0], 0.055, hair)]), put(ball(0.06, RED), 0, -0.05, 0)));

/** Ruch w czasie wykończenia. `t` idzie od 0 do 1, a `hit(x)` mówi, czy właśnie minęło `x`. */
export const DURING: Record<EndKey, (s: Scene, t: number, hit: (at: number) => boolean) => void> = {
  gut(s, t, hit) {
    const { doll } = s;
    const inside = ease(t, 0, 0.12);
    const out = ease(t, 0.72, 0.95);
    s.hands({ reach: 1.2 + inside * 2.9 - out * 3.1, up: -0.1, in: 0.1 }, null, 0.25 * inside, 0.5 * inside);
    doll.hole.visible = t > 0.1;
    if (hit(0.1)) {
      s.stage.bleed(s.holder.position.clone().addScaledVector(s.f, 1), 46, 20, s.killer.position);
      s.stage.star(s.holder.position.clone().addScaledVector(s.f, 1.4), 2.2);
      s.stage.gore.fling('sausages', s.holder.position, s.f.clone().multiplyScalar(13), 5);
    }
    if (hit(0.8)) spray(s, 0, 24, 12);
    // Zgina się na ręce, wisi, patrzy na dziurę, a potem z niej zjeżdża.
    tip(s, 0.42 * ease(t, 0.06, 0.3) - 0.5 * out);
    s.holder.position.addScaledVector(s.f, -0.5 * inside + out * 0.7);
    s.holder.position.y -= out * 0.5;
    doll.head.rotation.x = 0.55 * ease(t, 0.25, 0.45) - 0.9 * out;
    doll.kick(s.time, 0.5 * (1 - ease(t, 0.35, 0.7)));
    if (t > 0.12) spray(s, -0.3, 1, 5);
  },
  upper(s, t, hit) {
    const swing = ease(t, 0, 0.28);
    s.hands({ reach: 2.1, up: -0.9 + swing * 2.3, in: 0.12 }, null, 0.3 - swing * 0.6, -0.3);
    if (hit(0.2)) {
      s.doll.sever('neck');
      s.stage.star(s.holder.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 2.6);
      spray(s, 1.1, 40, 15);
    }
    beheaded(s, (t - 0.2) * UPPER);
  },
  clap(s, t, hit) {
    const open = 1 - ease(t, 0.12, 0.3);
    s.hands({ reach: 2.7, up: 0.38, in: 0.3 - open * 1.35 }, { reach: 2.7, up: 0.38, in: 0.3 - open * 1.35 }, 0.1);
    const flat = ease(t, 0.28, 0.4);
    const pulse = t > 0.4 && t < 0.72 ? Math.sin(t * 70) * 0.12 : 0;
    s.doll.skull.scale.set(1 - flat * 0.72, 1 + flat * 0.55 + pulse, 1 + flat * 0.45);
    s.doll.hat.position.y = CROWN - NECK + flat * 0.3;
    tip(s, 0);
    s.doll.kick(s.time, 0.35);
    if (hit(0.72)) pop(s);
    if (t >= 0.72) s.doll.skull.visible = false;
  },
  slam(s, t) {
    s.hands({ reach: 2, up: -0.35, in: 0.2 }, { reach: 2, up: -0.35, in: 0.2 });
    tip(s, Math.PI * ease(t, 0, 0.2));
    s.doll.kick(s.time, 0.9);
    plant(s);
    for (let i = 0; i < 2; i++) s.stage.puff(s.holder.position.clone().add(new THREE.Vector3(rand(2), 2, rand(2))), '#ffffff', 0.7, 2, 0.35);
  },
  lift(s, t) {
    s.hands({ reach: 1.9, up: 0.9, in: 0.15 }, { reach: 1.9, up: 0.9, in: 0.15 }, -0.15);
    tip(s, -0.1);
    s.holder.position.copy(s.killer.position).addScaledVector(s.f, 1.3).y += 0.6 + ease(t, 0, 0.2) * 1.5;
    s.doll.kick(s.time, 0.9);
    s.stage.puff(s.killer.position, '#ffffff', 0.8, 2, 0.4);
  },
  whiskers(s, t, hit) {
    const { doll } = s;
    const first = ease(t, 0.06, 0.34) - ease(t, 0.36, 0.5);
    const second = ease(t, 0.6, 0.85);
    s.hands({ reach: 2.4 - first * 0.7 - ease(t, 0.36, 0.5) * 0.3 * (1 - second) - second * 1.1, up: 0.3, in: 0.14 }, null, -first * 0.25 - second * 0.35);
    tip(s, 0.12);
    // Twarz rozciąga się jak guma, aż wąsy puszczą.
    doll.skull.scale.z = 1 + first * 0.9 + second * 0.4;
    doll.head.rotation.x = 0.25 * first + 0.3 * second;
    if (t > 0.35 && !doll.prop) s.killerFists[0]!.add((doll.prop = put(whiskers(GENERALS[doll.general]!.hair), 0, 0, 1.2)));
    if (hit(0.35)) spray(s, 1.1, 14, 8);
    if (hit(0.85)) {
      doll.sever('neck');
      spray(s, 1.1, 44, 15);
    }
    if (t > 0.85) doll.head.position.z = (t - 0.85) * 9;
    doll.kick(s.time, 0.4);
  },
  knee(s, t, hit) {
    const { doll } = s;
    const up = ease(t, 0, 0.3);
    const down = ease(t, 0.42, 0.55);
    const high = up - down;
    s.hands({ reach: 1.5, up: 1.3 * high - 0.15, in: -0.75 }, { reach: 1.5, up: 1.3 * high - 0.15, in: -0.75 }, -0.2 * high + 0.3 * down);
    s.holder.position.copy(s.killer.position).addScaledVector(s.f, 1.3);
    s.holder.position.y += 0.1 + high * 2.4;
    across(s, UP);
    // Środek ciała jest w pasie, więc obie połowy zginają się wokół kolana.
    s.holder.position.addScaledVector(s.r, 0.4);
    if (hit(0.55)) {
      doll.sever('waist');
      s.stage.star(s.holder.position, 2.4);
      s.stage.bleed(s.holder.position, 60, 18);
      for (const part of ['sausages', 'sausages', 'bone'] as const) s.stage.gore.fling(part, s.holder.position, new THREE.Vector3(0, 6, 0), 6);
    }
    snap(doll, ease(t, 0.5, 0.62) * 0.9, 0);
    if (t < 0.5) doll.kick(s.time, 0.6);
    else spray(s, 0, 2, 7);
  },
  stomp(s, t, hit) {
    s.hands(null, null, 0.2);
    const k = ease(t, 0, 0.3);
    s.holder.position.copy(s.killer.position).y = 0.15;
    s.killer.position.y = 1.75;
    tip(s, 0);
    squash(s.doll, k * 0.93, 0.8);
    if (hit(0.2)) {
      s.stage.ring(s.holder.position, 9, '#ffffff');
      spray(s, 0.2, 60, 20);
      puddle(s, 9);
      for (const part of ['boot', 'boot', 'jaw', 'eye'] as const) s.stage.gore.fling(part, s.holder.position, new THREE.Vector3(0, 8, 0), 4);
    }
  },
  wall(s, t, hit) {
    const push = ease(t, 0, 0.1);
    s.hands({ reach: 1.4 + push * 1.5, up: 0.35, in: 0.14 }, null, 0.3, 0.45);
    tip(s, -0.95 * ease(t, 0.05, 0.3));
    s.holder.position.y += 0.3 * push;
    // Na końcu głowa jest już po drugiej stronie.
    s.holder.position.addScaledVector(s.f, ease(t, 0.7, 0.82) * 1.5);
    s.doll.kick(s.time, 0.7);
    if (hit(0.1)) s.stage.star(s.holder.position.clone().add(new THREE.Vector3(0, 1, 0)), 1.8);
    if (hit(0.8)) {
      s.stage.ring(s.holder.position, 7, '#fff6dc');
      spray(s, 0.8, 36, 15);
      for (let i = 0; i < 12; i++) s.stage.puff(s.holder.position.clone().addScaledVector(s.f, 1), i % 2 ? '#d8cfc4' : '#c9604a', 0.9, 9, 0.7);
    }
  },
  pile(s, t, hit) {
    s.hands({ reach: 1.5, up: 1.2, in: 0.1 }, { reach: 1.5, up: 1.2, in: 0.1 }, 0.1);
    tip(s, 0);
    const beat = [0.72, 0.84, 0.96].filter((at) => t >= at).length;
    const grounded = s.holder.position.y < 3;
    if (grounded) s.holder.position.y = 1.6 - beat * 0.95;
    s.doll.kick(s.time, beat ? 0 : 0.6);
    squash(s.doll, Math.max(0, ...[0.72, 0.84, 0.96].map((at) => (t >= at ? 0.35 - (t - at) * 5 : 0))), 0.6);
    if (hit(0.72) || hit(0.84) || hit(0.96)) {
      const foot = s.holder.position.clone().setY(grounded ? 0.3 : s.holder.position.y - 1.5);
      s.stage.ring(foot, 8, '#fff6dc');
      s.stage.star(s.holder.position.clone().setY(s.holder.position.y + 1.7), 2);
      for (let i = 0; i < 9; i++) s.stage.puff(foot.clone().add(new THREE.Vector3(rand(3), 0, rand(3))), i % 2 ? '#8d7a68' : '#d8cfc4', 0.9, 10, 0.6);
      spray(s, 1.4, 12, 9);
    }
  },
  twins(s, t, hit) {
    const { doll } = s;
    s.hands({ reach: 1.3, up: 0.2, in: 0.1 }, { reach: 1.3, up: 0.2, in: 0.1 }, -0.1);
    across(s, s.f.clone().negate());
    const pull = ease(t, 0.1, 0.78);
    doll.root.scale.set(SCALE * (1 - pull * 0.3), SCALE * (1 + pull * 0.55), SCALE * (1 - pull * 0.3));
    doll.root.position.y = -1.6 * (1 + pull * 0.55);
    doll.kick(s.time, t < 0.8 ? 0.15 : 0.5);
    if (hit(0.8)) {
      doll.sever('waist');
      s.stage.bleed(s.holder.position, 80, 20);
      s.stage.star(s.holder.position, 2.6);
      for (const part of ['sausages', 'sausages', 'sausages', 'bone'] as const) s.stage.gore.fling(part, s.holder.position, new THREE.Vector3(0, 7, 0), 7);
    }
    if (t >= 0.8) snap(doll, 0, 0.25 + (t - 0.8) * 9);
  },
  rubber(s, t) {
    s.hands(null, null, -0.25 * t);
    tip(s, 0);
    const wide = 1 + ease(t, 0, 0.9) * 2.4 + Math.sin(s.time / 28) * 0.08 * t;
    s.doll.root.scale.set(SCALE * wide, SCALE * (1 - ease(t, 0, 0.9) * 0.35), SCALE * (1 - ease(t, 0, 0.9) * 0.5));
    s.doll.kick(s.time, 0.5);
    if (t > 0.5) spray(s, 0, 1, 6);
  },
  crush(s, t, hit) {
    const size = 2;
    const close = ease(t, 0, 0.3) * 0.3 + ease(t, 0.45, 0.55) * 0.3 + ease(t, 0.7, 0.78) * 0.15;
    const flick = ease(t, 0.9, 1);
    s.hands({ reach: 1.6 * size + flick, up: 0, in: 0.34 - flick * 0.3 }, t < 0.85 ? { reach: 1.6 * size, up: 0, in: 0.34 } : null, 0.2);
    tip(s, Math.sin(s.time / 40) * 0.08);
    // Puszka: coraz węższa, niższa i bardziej pogięta.
    s.doll.root.scale.set(SCALE * (1 - close * 0.85), SCALE * (1 - close * 0.55), SCALE * (1 - close * 0.3));
    s.doll.root.position.y = -1.6 * (1 - close * 0.55);
    s.doll.top.rotation.set(close * 0.5, close * 1.4, close * -0.5);
    s.doll.kick(s.time, 0.7 * (1 - close));
    if (hit(0.3) || hit(0.55) || hit(0.78)) spray(s, 0.3, 26, 13);
  },
  heart(s, t, hit) {
    const { doll } = s;
    const grab = ease(t, 0, 0.12);
    const back = ease(t, 0.3, 0.5);
    const pocket = ease(t, 0.72, 0.92);
    s.hands({ reach: 1.2 + grab * 1.6 - back * 1 - pocket * 0.9, up: 0.1 + back * 0.35 - pocket * 1.3, in: 0.12 }, null, 0.25 * grab - 0.3 * back);
    tip(s, 0.2 * grab - 0.15 * back);
    doll.hole.visible = t > 0.1;
    doll.head.rotation.x = 0.5 * ease(t, 0.4, 0.55) - 0.35 * ease(t, 0.62, 0.72);
    if (t > 0.3 && !doll.prop) s.killerFists[0]!.add((doll.prop = put(heart(), 0, 0.12, 1.16)));
    if (doll.prop) {
      const beat = 1.35 + Math.max(0, Math.sin(s.time / 75)) * 0.35;
      doll.prop.scale.setScalar(beat);
      doll.prop.visible = pocket < 0.9;
    }
    if (hit(0.1)) spray(s, 0.3, 24, 10);
    if (hit(0.4)) s.stage.bleed(s.holder.position, 30, 13);
    if (t > 0.3) spray(s, 0.2, 1, 6);
  },
  ...DURING_POWER,
};

/** To, co się zdarza z ofiarą już po punktach. `now` to sekundy od końca. */
export const AFTER: Record<EndKey, (s: After, now: number, when: (at: number) => boolean) => void> = {
  gut: (s, now) => topple(s, now, 0),
  upper(s, now) {
    beheaded(s, now + 0.8 * UPPER);
    topple(s, now, 0.95);
  },
  clap(s, now) {
    s.doll.skull.visible = false;
    s.doll.sever('neck');
    // Czapka spada na szyję i zostaje, trochę krzywo.
    const fall = Math.min(1, now / 0.25);
    s.doll.hat.position.y = Math.max(0.06, 0.8 - fall * fall * 0.74) + Math.max(0, Math.sin(Math.min(1, (now - 0.25) / 0.2) * Math.PI)) * 0.12 * Number(now > 0.25);
    s.doll.hat.rotation.set(0.1, 0, 0.18 * fall);
    if (now < 0.2) spray(s, 1.1, 3, 10);
    topple(s, now, 0.7);
  },
  slam(s, now) {
    if (!s.lying.at) {
      s.holder.position.y -= 75 * s.dt;
      if (plant(s)) {
        s.lying.at = now + 0.001;
        s.stage.ring(s.holder.position.clone().setY(0.3), 12, '#fff6dc');
        for (let i = 0; i < 16; i++) s.stage.puff(s.holder.position.clone().setY(0.4), i % 2 ? '#8d7a68' : '#d8cfc4', 1.2, 14, 0.8);
        s.stage.bleed(s.holder.position.clone().setY(0.6), 40, 16);
        puddle(s, 6);
      }
    }
    // Z jezdni wystają same nogi.
    s.doll.kick(s.time, now < 1 ? 0.9 * (1 - now) : 0);
  },
  lift(s, now, when) {
    const t = Math.min(1, now / 0.75);
    s.holder.position.y = s.from.y + (0.15 - s.from.y) * t * t;
    tip(s, (1 - t) * now * 9);
    s.doll.kick(s.time, t < 1 ? 1.1 : 0);
    if (when(0.75)) {
      s.stage.ring(s.holder.position, 12, '#fff6dc');
      s.stage.star(s.holder.position, 3);
      s.stage.bleed(s.holder.position.clone().setY(0.5), 70, 24);
      puddle(s, 9);
      for (const part of ['boot', 'jaw', 'sausages', 'eye'] as const) s.stage.gore.fling(part, s.holder.position, new THREE.Vector3(0, 9, 0), 7);
    }
    if (t >= 1) squash(s.doll, 0.93, 0.8);
  },
  whiskers(s, now) {
    const { head } = s.doll;
    // Głowa leci przez ramię bijącego.
    head.position.set(0, NECK - WAIST + now * 5 - now * now * 4.5, 1.35 + now * 9);
    head.rotation.x = now * 13;
    if (now < 0.9) spray(s, 1.1, 2, 9);
    topple(s, now, 0.6);
  },
  knee(s, now) {
    halves(s, now, 1, 0.9);
  },
  stomp(s) {
    squash(s.doll, 0.93, 0.8);
  },
  wall(s, now) {
    s.doll.kick(s.time, now < 1 ? 0.8 * (1 - now) : 0);
    if (Math.random() < 0.4) spray(s, 0.4, 1, 3);
  },
  pile(s, now) {
    if (!s.lying.at) {
      s.holder.position.y -= 75 * s.dt;
      if (s.holder.position.y < -1.3) s.lying.at = now + 0.001;
    }
    if (!s.lying.at) return;
    // Zostaje czapka na jezdni.
    s.holder.position.y = -1.32 + Math.abs(Math.sin(now * 9)) * Math.max(0, 0.3 - now * 0.5);
  },
  twins(s, now) {
    halves(s, now, 6.5, 0);
  },
  rubber(s, _now, when) {
    if (when(0)) {
      const { uniform, trim } = GENERALS[s.doll.general]!;
      s.stage.bleed(s.holder.position, 90, 28);
      s.stage.ring(s.holder.position, 12, '#ffffff');
      s.stage.gore.burst(s.holder.position, new THREE.Vector3(), uniform, trim, true);
    }
    s.doll.root.visible = false;
  },
  crush(s, now, when) {
    // Zgnieciona puszka leci za horyzont.
    s.holder.position.copy(s.from).addScaledVector(s.f, now * 130).y += now * 55;
    s.holder.rotateX(s.dt * 22);
    if (now < 0.6) s.stage.bleed(s.holder.position, 2, 5);
    if (when(1.45)) {
      s.stage.star(s.holder.position, 13);
      s.stage.ring(s.holder.position, 20, '#ffffff');
    }
  },
  heart: (s, now) => topple(s, now, 0.35),
  ...AFTER_POWER,
};

/** Głowa w górę i z powrotem, a ciało w tym czasie salutuje. `s` to sekundy od ciosu. */
function beheaded(s: Scene, now: number): void {
  const { doll } = s;
  tip(s, 0);
  doll.kick(s.time, 0.05);
  if (now <= 0) return;
  doll.head.position.set(0.2 * now, NECK - WAIST + now * 9 - now * now * 6.2, -0.35 * now);
  doll.head.rotation.set(-now * 9, now * 2, 0);
  doll.arm.visible = now < 0.45;
  doll.salute.visible = now >= 0.45;
  if (now < 1) spray(s, 1.1, 3, 11);
}

/** Dwie połowy lecą każda w swoją stronę. */
function halves(s: After, now: number, speed: number, bend: number): void {
  const fall = Math.max(0.5 - s.from.y, now * 2 - 21 * now * now);
  s.holder.position.copy(s.from).y += fall;
  snap(s.doll, bend + now * 2.2, 0.25 + now * speed);
  if (now < 0.8) s.stage.bleed(s.holder.position.clone().addScaledVector(s.r, rand(6) * now), 3, 8);
  if (!s.lying.at && s.holder.position.y <= 0.6) {
    s.lying.at = now;
    puddle(s, 6);
  }
}

/** Wbija głową w dół, aż zostaną same nogi. Zwraca, czy już dotknął jezdni. */
function plant(s: Scene): boolean {
  if (s.holder.position.y > 1.2) return false;
  s.holder.position.y = 0;
  return true;
}

/** Głowa pęka między dłońmi. */
function pop(s: Scene): void {
  const spot = s.holder.position.clone().add(new THREE.Vector3(0, 1.3, 0));
  s.doll.sever('neck');
  s.stage.bleed(spot, 70, 22);
  s.stage.star(spot, 3);
  s.stage.gore.teeth(spot, 7);
  for (const part of ['eye', 'eye', 'jaw'] as const) s.stage.gore.fling(part, spot, new THREE.Vector3(), 11);
}
