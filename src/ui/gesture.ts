import * as T from 'three';
import { bodyParts, faceParts, hatMesh } from './model.ts';
import { group, bake, put, ball, tube, path, limb, slab } from './kit.ts';
import { GENERALS, type General } from '../data/generals.ts';
import { GESTURES, type Gesture, type Reaction } from '../online/reactions.ts';

type XYZ = [number, number, number];
const V = (...a: XYZ) => new T.Vector3(...a),
  Y = V(0, 1, 0),
  pi = Math.PI,
  { sin, cos } = Math;
const clip = (x: number) => Math.min(1, Math.max(0, x)),
  mix = (a: number, b: number, x: number) => a + (b - a) * x;
const ramp = (a: number, b: number, t: number) => {
  const u = clip((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const env = (t: number, a: number, b: number, c: number, d: number) => ramp(a, b, t) * (1 - ramp(c, d, t));

function arm(g: General, s: number) {
  const h = g.gloves || '#fff3dc';
  const parts = [0.116, 0.104, 0.125].map((r, i) => bake(tube(r, r, 1, i === 2 ? g.trim : g.uniform, 'matte', 10)));
  const elbow = bake(ball(0.122, g.uniform)),
    shoulder = bake(ball(0.124, g.uniform));
  const glove = group(
    put(ball(0.121, h, 'matte', [0.96, 1, 0.74]), 0, 0.024, 0),
    put(ball(0.065, h, 'matte', [0.84, 1.35, 0.93]), -s * 0.092, 0.048, 0.045, 0, 0, s * 0.43),
  );
  for (let i = 0; i < 4; i++)
    glove.add(put(ball(0.037, h, 'matte', [1, 2.1 - 0.22 * Math.abs(i - 1), 1.48]), (i - 1.5) * 0.052, 0.133 - 0.01 * Math.abs(i - 1), 0.002));
  const palm = bake(glove),
    salute = bake(
      group(
        ball(0.108, h, 'matte', [0.97, 1, 0.78]),
        ...[-1, 1].map((j) => put(ball(0.038, h, 'matte', [1, 3.04, 1.27]), j * 0.034 + 0.041, 0.135, 0.012)),
        ...[-1, 1].map((j) => put(ball(0.043, h, 'matte', [1.1, 1.29, 1.31]), j * 0.032 - 0.045, 0.062, 0.054)),
        put(ball(0.057, h, 'matte', [0.86, 1.33, 0.82]), 0.035, 0.04, 0.072, 0, 0, -0.96),
      ),
    ),
    node = group(...parts, shoulder, elbow, palm, salute);
  function span(m: T.Group, a: T.Vector3, b: T.Vector3) {
    const d = b.clone().sub(a);
    m.position.lerpVectors(a, b, 0.5);
    m.scale.y = d.length() + 0.01;
    m.quaternion.setFromUnitVectors(Y, d.normalize());
  }
  function pose(p: T.Vector3, w: T.Vector3, rot: XYZ, two: boolean) {
    const start = V(s * 0.425 * g.girth, 1.24, 0.03);
    shoulder.position.copy(start);
    elbow.position.copy(p);
    span(parts[0]!, start, p);
    span(parts[1]!, p, w);
    span(parts[2]!, p.clone().lerp(w, Math.max(0.5, 1 - 0.115 / w.distanceTo(p))), w);
    palm.position.copy(w);
    palm.rotation.set(...rot, 'ZXY');
    salute.visible = two;
    palm.visible = !two;
    salute.position.copy(w);
    salute.quaternion.copy(palm.quaternion);
  }
  return { node, pose, s };
}
// Model do gestów składamy dopiero przy pierwszej reakcji. Zwykła figurka pozostaje scalona.
function soldier(g: General) {
  const { torso, legs } = bodyParts(g),
    { head, eyes: features, mouth: oldMouth } = faceParts(g);
  const body = bake(torso),
    hat = hatMesh(g),
    f = g.girth,
    face = group();
  head.remove(oldMouth);
  const move = (m: T.Mesh) => {
    const p = m.position.clone();
    head.remove(m);
    m.position.set(0, 0, 0);
    const a = bake(m);
    a.position.copy(p);
    face.add(a);
    return a;
  };
  const mouth = group(ball(0.1, '#481c24', 'matte', [1, 1, 0.32]), put(ball(0.065, '#ee6d69', 'matte', [1, 0.47, 0.23]), 0, -0.052, 0.021));
  const lips = bake(mouth),
    teeth = bake(put(ball(0.08, '#fff8e9', 'matte', [1, 0.27, 0.15]), 0, 0.061, 0.024));
  lips.add(teeth);
  face.add(lips);
  const eyes = features.map(({ s, white, pupil, lid, brow, stache }) => {
    const arc = bake(
      path(
        [
          [-0.074, -0.012, 0],
          [0, 0.025, 0.013],
          [0.073, -0.012, 0],
        ],
        0.016,
        '#382223',
        'matte',
        10,
      ),
    );
    put(arc, s * 0.125, 0.058, 0.297, 0, s * 0.25);
    face.add(arc);
    return { s, white: move(white), pupil: move(pupil), lid: move(lid), brow: move(brow), stache: stache && move(stache), arc };
  });
  face.add(bake(head), hat);
  const arms = [arm(g, -1), arm(g, 1)];
  const upper = put(group(body, face, ...arms.map((a) => a.node)), 0, -0.62, 0),
    waist = group(upper),
    root = group(waist, ...legs);
  const accents = details();
  root.add(accents.root);
  function pose(index: Gesture, t: number) {
    let lean = 0,
      turn = 0,
      roll = 0,
      tilt = 0,
      look = 0,
      nod = 0,
      dy = 0.009 * sin(t * 4),
      jump = 0;
    let shut = 0,
      brow = 0,
      open = 0,
      grin = 0,
      up = 0,
      cap = 0,
      spin = 0,
      wobble = 0,
      flutter = 0,
      blink = 0;
    const e = (a: number, b: number, c: number, d: number) => env(t, a, b, c, d),
      wave = (at: number, len: number) => Math.sin(pi * clip((t - at) / len));
    const hands = arms.map(({ s }) => ({
      s,
      p: V(0.735 * s * f, 0.99, 0.085),
      w: V(0.645 * s * f, 0.791, 0.327),
      r: [0.65, s * 0.47, s * 2.88] as XYZ,
    }));
    const to = (i: number, m: number, p: XYZ, w: XYZ, r: XYZ) => {
      const a = hands[i]!;
      a.p.lerp(V(...p), m);
      a.w.lerp(V(...w), m);
      a.r = a.r.map((v, k) => mix(v, r[k]!, m)) as XYZ;
    };
    // Najpierw zamach, potem dwa palce do daszka.
    if (index === 0) {
      const a = e(0.14, 0.37, 1.25, 1.56),
        snap = wave(0.31, 0.17),
        pre = wave(0, 0.26),
        drop = wave(1.37, 0.32);
      lean = 0.09 * pre - 0.053 * a + 0.05 * drop;
      dy += 0.032 * a - 0.046 * pre;
      turn = -0.09 * a;
      tilt = -0.03 * a + 0.145 * wave(0.78, 0.32);
      look = -0.13 * a;
      brow = 0.5 * a;
      blink = wave(0.8, 0.16);
      for (const i of [0, 1]) {
        const s = hands[i]!.s;
        to(i, pre * 0.68 + drop * 0.68, [0.88 * s * f, 1.07, 0.08], [0.91 * s * f, 0.93, 0.35], [0.66, 0.35 * s, 2.35 * s]);
      }
      to(0, a, [-0.89 * f, 1.47 + 0.036 * snap, 0.145], [-0.508, 1.839 + 0.035 * snap, 0.255], [0.23, -0.27, -1.124]);
      to(1, a, [0.615 * f, 1, 0.04], [0.61 * f, 0.71, 0.13], [0.15, 0.85, 3.12]);
    } else if (index === 1) {
      // Śmiech w czterech nierównych falach.
      const a = e(0.12, 0.42, 1.56, 1.99),
        pre = wave(0, 0.28);
      const beat = wave(0.31, 0.32) + 0.86 * wave(0.64, 0.3) + wave(0.95, 0.29) + 0.85 * wave(1.24, 0.37);
      tilt = -0.36 * a + 0.18 * beat;
      nod = 0.08 * a * sin(9 * t);
      turn = 0.18 * a * sin(5 * t);
      lean = 0.2 * pre - 0.16 * a + 0.32 * beat;
      dy += 0.052 * a - 0.106 * beat;
      roll = 0.08 * a * cos(7 * t);
      shut = a;
      grin = a;
      open = 0.63 * a + 0.37 * beat;
      flutter = beat;
      wobble = 0.07 * beat;
      for (const i of [0, 1]) {
        const s = hands[i]!.s;
        to(i, a, [s * 0.68 * f, 1.02 + 0.075 * beat, 0.35], [s * 0.222, 1.01 + 0.12 * i + 0.05 * beat, 0.664 * f], [-0.1, s * 0.14, s * 1.35]);
      }
    } else if (index === 2) {
      // Dłonie dochodzą do siebie dokładnie w chwilach błysku.
      const a = e(0.04, 0.34, 1.54, 1.91);
      const clap = [0.48, 0.78, 1.08, 1.38].reduce((x, u) => Math.max(x, e(u - 0.14, u - 0.016, u + 0.024, u + 0.162)), 0);
      lean = 0.085 * a + 0.095 * clap;
      tilt = -0.11 * a + 0.09 * clap;
      dy += 0.02 * a - 0.03 * clap;
      turn = 0.11 * a;
      roll = 0.035 * a * sin(t * 6);
      grin = 0.9 * a;
      open = 0.49 * a;
      brow = 0.8 * a;
      blink = 0.72 * clap;
      for (const i of [0, 1]) {
        const s = hands[i]!.s;
        to(
          i,
          a,
          [s * (0.68 * f - 0.17 * clap), 1.11, 0.41 + 0.075 * clap],
          [s * (0.483 - 0.38 * clap), 1.31 + 0.053 * clap, 0.585 + 0.143 * clap],
          [-0.14, s * (-0.83 - 0.74 * clap), s * (0.2 - 0.18 * clap)],
        );
      }
    } else if (index === 3) {
      // Przeciągnięcie, ziewnięcie i opadająca głowa.
      const a = e(0.18, 0.84, 1.55, 2.21),
        droop = e(1.7, 2.04, 2.2, 2.58),
        m = e(0.31, 0.99, 1.52, 2.02);
      tilt = -0.39 * a + 0.31 * droop;
      nod = -0.155 * a + 0.16 * droop;
      turn = -0.13 * a;
      lean = -0.11 * a + 0.135 * droop;
      shut = e(0.22, 0.62, 2.04, 2.34);
      open = a;
      dy += 0.027 * a - 0.066 * droop;
      roll = -0.067 * a;
      look = 0.09 * droop;
      brow = -0.4 * a;
      to(1, m, [0.63 * f, 1.31, 0.408], [0.223, 1.47, 0.535], [-0.14, -0.38, 0.55]);
      to(0, a, [-0.926, 1.47, 0.016], [-1.1, 1.905, -0.01], [0.05, -0.36, 0.4 - 2 * pi]);
    } else {
      // Parabola czapki, jeden obrót, ugięcie kolan przy lądowaniu.
      const prep = e(0.02, 0.38, 0.43, 0.65),
        fling = e(0.4, 0.68, 0.8, 1.26),
        catching = wave(1.46, 0.32);

      const u = clip((t - 0.58) / 0.96);
      cap = 4 * u * (1 - u);
      spin = u * 2 * pi;
      wobble = 0.16 * wave(1.54, 0.18) - 0.06 * wave(1.72, 0.24);
      const lift = e(0.08, 0.38, 0.64, 0.97);
      dy += -0.133 * prep - 0.115 * catching;
      jump = 0.137 * wave(0.52, 0.46);
      lean = 0.18 * prep - 0.11 * fling + 0.16 * catching;
      tilt = 0.045 * prep - 0.4 * cap + 0.17 * catching;
      up = cap;
      shut = catching;
      open = 0.86 * cap;
      grin = cap;
      brow = cap;
      roll = 0.075 * prep - 0.06 * fling;
      look = -0.08 * cap;
      to(0, lift, [-0.88, 1.54, 0.09], [-0.46, 1.89, 0.216], [0.23, -0.88, -1.04]);
      for (const i of [0, 1]) {
        const s = hands[i]!.s;
        to(i, fling, [s * 0.75, 1.493, 0.19], [s * 0.895, 1.931, 0.23], [0.08, s * 0.22, s * (2 * pi - 0.43)]);
        to(i, catching, [s * 0.902, 1.071, 0.13], [s * 1.08, 0.76, 0.211], [0.5, s * 0.51, s * 2.82]);
      }
    }
    for (let i = 0; i < 2; i++) {
      const a = hands[i]!;
      arms[i]!.pose(a.p, a.w, a.r, index === 0 && i === 0 && t > 0.265 && t < 1.38);
    }
    waist.position.y = 0.62 + dy;
    waist.rotation.set(lean, turn, roll, 'YXZ');
    root.position.y = jump;
    root.rotation.y = 0;
    for (let i = 0; i < 2; i++) legs[i]!.rotation.x = jump * (i ? 2 : -2);
    face.position.set(0, 1.71, 0.02);
    face.rotation.set(tilt, look, nod, 'YXZ');
    hat.position.set(-0.11 * cap, 0.229 + 1.123 * cap + wobble * 0.36, -0.02 + 0.47 * cap);
    hat.rotation.set(-tilt * cap + 0.12 * cap - (g.hat === 'garrison' || g.hat === 'rogatywka' ? 0.104 : 0), spin, wobble + 0.28 * cap);
    for (const { s, white, pupil, lid, brow: b, stache, arc } of eyes) {
      const bLink = Math.max(blink, shut);
      white.visible = pupil.visible = lid.visible = bLink < 0.81;
      arc.visible = !white.visible;
      white.scale.y = pupil.scale.y = 1 - bLink * 0.86;
      arc.scale.y = 1 - 2 * (index === 3 ? shut : 0);
      pupil.position.y = 0.062 + 0.033 * up;
      b.position.y = 0.168 + 0.033 * brow - 0.033 * shut;
      b.rotation.z = s * (0.32 - 0.55 * grin - 0.5 * shut);
      lid.position.y = 0.128 + 0.026 * brow - 0.055 * bLink;
      if (stache) {
        stache.position.y = -0.135 + 0.035 * open + 0.012 * flutter;
        stache.rotation.z = s * (0.125 * grin + 0.11 * flutter);
      }
    }
    lips.position.set(0, -0.225, 0.275 + 0.022 * open);
    lips.scale.set(0.65 + 0.38 * open + 0.38 * grin, 0.27 + 0.72 * open, 0.89);
    teeth.visible = grin > 0.28;
    accents.pose(index, t);
  }
  return { root, pose };
}

/** Małe znaki w przestrzeni figurki. Nie wchodzą na sąsiednie miejsca. */
function details() {
  const star = bake(
    slab(
      (shape) => {
        for (let i = 0; i < 8; i++) {
          const angle = (i * pi) / 4,
            r = i % 2 ? 0.052 : 0.17;
          const x = sin(angle) * r,
            y = cos(angle) * r;
          if (i) shape.lineTo(x, y);
          else shape.moveTo(x, y);
        }
        shape.closePath();
      },
      0.012,
      0.003,
      '#ffe05c',
      'glow',
    ),
  );
  const rays = bake(
    group(
      ...[-1, 1].flatMap((s) =>
        [-1, 0, 1].map((j) => limb([s * 0.31, 1.36 + j * 0.07, 0.76], [s * 0.5, 1.36 + j * 0.16, 0.76], 0.02, '#ffd13c', 'glow')),
      ),
    ),
  );
  const z = bake(
    group(
      ...[
        [
          [-0.07, 0.08],
          [0.07, 0.08],
        ],
        [
          [0.07, 0.08],
          [-0.07, -0.08],
        ],
        [
          [-0.07, -0.08],
          [0.07, -0.08],
        ],
      ].map(([a, b]) => limb([a![0]!, a![1]!, 0], [b![0]!, b![1]!, 0], 0.024, '#bdefff', 'glow')),
    ),
  );
  const sleep = [z, z.clone(), z.clone()];
  const stars = Array.from({ length: 5 }, () => star.clone());
  const root = group(star, rays, ...stars, ...sleep);
  function pose(i: Gesture, t: number) {
    star.visible = i === 0 && t > 0.28 && t < 0.84;
    star.position.set(-0.65, 1.96, 0.41);
    star.scale.setScalar(Math.max(0, sin((pi * (t - 0.28)) / 0.56)));
    rays.visible = i === 2 && [0.48, 0.78, 1.08, 1.38].some((at) => t > at - 0.018 && t < at + 0.09);
    sleep.forEach((s, j) => {
      const u = (t - 0.65 - j * 0.36) / 1.04;
      s.visible = i === 3 && u > 0 && u < 1;
      s.position.set(0.5 + 0.32 * u, 1.94 + 0.42 * u + 0.1 * j, 0.32);
      s.scale.setScalar(Math.max(0, sin(pi * u)));
    });
    stars.forEach((s, j) => {
      const u = (t - 1.534) / 0.41,
        a = (j - 2) * 0.73;
      s.visible = i === 4 && u > 0 && u < 1;
      s.position.set((0.38 + 0.45 * u) * sin(a), 1.99 + (0.5 + 0.33 * u) * cos(a), 0.25);
      s.scale.setScalar(0.68 * (1 - clip(u)));
    });
  }
  return { root, pose };
}

/** Wspólny punkt obrotu z figurką w szeregu lub na podium. */
export class Performer {
  private actor?: ReturnType<typeof soldier>;
  private readonly idle: T.Object3D[];
  private readonly parent: T.Group;
  private readonly general: General;

  constructor(parent: T.Group, id: number) {
    this.parent = parent;
    this.general = GENERALS[id]!;
    this.idle = [...parent.children];
  }
  update(reaction: Reaction | undefined, now: number, calm: boolean): boolean {
    if (!reaction && !this.actor?.root.visible) return false;
    if (!this.actor) {
      this.actor = soldier(this.general);
      this.parent.add(this.actor.root);
    }
    this.actor.root.visible = !!reaction;
    this.idle.forEach((part) => (part.visible = !reaction));
    if (reaction) this.actor.pose(reaction.gesture, calm ? GESTURES[reaction.gesture].still : Math.max(0, (now - reaction.at) / 1000));
    return true;
  }
  dispose(): void {
    this.actor?.root.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    this.actor?.root.removeFromParent();
    this.actor = undefined;
  }
}
