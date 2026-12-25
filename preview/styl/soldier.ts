import * as THREE from 'three';
import { group, put, type Kit } from './kit.ts';

export type Hat = 'garrison' | 'rogatywka' | 'chef' | 'beret' | 'helmet';
export type Soldier = {
  coat: string;
  accent: string;
  hat: Hat;
  hatColor: string;
  hair: string;
  moustache: 'handlebar' | 'walrus' | 'brush';
  wings?: boolean;
  apron?: boolean;
  stack: { hat: Hat; color: string; accent: string }[];
  armed: boolean;
  skin?: string;
};

const GOLD = '#d9a233';

export function hat(kit: Kit, kind: Hat, color: string, accent: string): THREE.Group {
  const g = group();
  // Srebrny wężyk generalski dookoła otoku
  const braid = (y: number, r: number) => {
    const points: [number, number, number][] = [];
    for (let i = 0; i <= 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      points.push([Math.sin(a) * r, y + (i % 2 ? 0.022 : -0.022), Math.cos(a) * r]);
    }
    return kit.path(points, 0.009, '#eef0f2', 'metal');
  };
  const visor = (tilt: number) => {
    const v = kit.slab((s) => {
      s.absarc(0, 0, 0.3, Math.PI * 1.08, Math.PI * 1.92, false);
      s.quadraticCurveTo(0, -0.02, -0.29, -0.08);
    }, 0.006, 0.012, '#17181c', 'gloss');
    v.scale.set(1.02, 1.42, 1);
    return put(v, 0, 0.015, 0.06, -Math.PI / 2 + tilt);
  };
  const eagle = (y: number, z: number, size = 1) => {
    const e = kit.slab((s) => {
      // Orzeł w koronie: skrzydła uniesione, ogon w dół
      const half = [[0.012, 0.062], [0.02, 0.045], [0.014, 0.024], [0.034, 0.02], [0.058, 0.056], [0.082, 0.05], [0.084, 0.012], [0.074, -0.024], [0.05, -0.03], [0.026, -0.016], [0.02, -0.04], [0.034, -0.07], [0.012, -0.08]] as const;
      s.moveTo(0, 0.054);
      for (const [x, y] of half) s.lineTo(x, y);
      for (const [x, y] of [...half].reverse()) s.lineTo(-x, y);
      s.closePath();
    }, 0.008, 0.004, '#f3f5f6', 'gloss');
    e.scale.setScalar(size);
    return put(e, 0, y, z, -0.18);
  };

  if (kind === 'garrison') {
    const crown = kit.lathe([[0.29, 0], [0.34, 0.05], [0.47, 0.13], [0.52, 0.19], [0.47, 0.235], [0.2, 0.25], [0, 0.25]], color, 'cloth', 44);
    crown.scale.z = 0.95;
    g.add(kit.tube(0.295, 0.29, 0.12, accent, 'cloth', 40).translateY(0.06), put(crown, 0, 0.11, -0.02, -0.2), braid(0.06, 0.302), visor(0.3), eagle(0.24, 0.43, 1.25));
    g.add(kit.path([[-0.29, 0.03, 0.1], [-0.2, 0.0, 0.25], [0, -0.01, 0.325], [0.2, 0.0, 0.25], [0.29, 0.03, 0.1]], 0.014, GOLD, 'metal'));
  } else if (kind === 'rogatywka') {
    const crown = kit.mesh(new THREE.CylinderGeometry(0.5, 0.3, 0.2, 4, 1), color);
    crown.geometry = crown.geometry.toNonIndexed();
    crown.geometry.computeVertexNormals();
    const seams = group();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      seams.add(kit.limb({ x: Math.sin(a) * 0.49, y: 0.1, z: Math.cos(a) * 0.49 }, { x: 0, y: 0.105, z: 0 }, 0.013, accent));
    }
    g.add(kit.tube(0.295, 0.29, 0.12, accent, 'cloth', 40).translateY(0.06), put(group(crown, seams), 0, 0.21, -0.02, -0.12), braid(0.06, 0.302), visor(0.3), eagle(0.2, 0.36, 1.2));
  } else if (kind === 'chef') {
    g.add(kit.tube(0.295, 0.28, 0.17, color, 'cloth', 40).translateY(0.08));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(put(kit.ball(0.19, '#f6f2ea', 'cloth'), Math.sin(a) * 0.21, 0.29, Math.cos(a) * 0.21));
    }
    g.add(put(kit.ball(0.27, '#f6f2ea', 'cloth', [1, 0.8, 1]), 0, 0.38, 0), eagle(0.09, 0.3));
  } else if (kind === 'beret') {
    const puff = kit.ball(0.39, color, 'cloth', [1, 0.36, 0.95]);
    g.add(put(puff, 0.09, 0.09, -0.02, 0, 0, -0.2), kit.ring(0.285, 0.025, '#24211f').translateZ(-0.02), eagle(0.09, 0.33));
  } else {
    g.add(kit.lathe([[0.35, 0], [0.345, 0.08], [0.29, 0.23], [0.15, 0.32], [0, 0.335]], color, 'metal', 40), kit.ring(0.35, 0.018, color, 'metal'));
  }
  return g;
}

/** Skrzydło husarskie: drewniana listwa z rzędem piór. */
function wing(kit: Kit, side: number): THREE.Group {
  const g = group();
  const spine: [number, number, number][] = [[0, 0, 0], [side * 0.12, 0.5, -0.08], [side * 0.1, 1.0, -0.05], [-side * 0.08, 1.36, 0.12], [-side * 0.2, 1.42, 0.3]];
  g.add(kit.path(spine, 0.028, '#8c2f2b', 'gloss'));
  const curve = new THREE.CatmullRomCurve3(spine.map((p) => new THREE.Vector3(...p)));
  for (let i = 2; i < 17; i++) {
    const p = curve.getPoint(i / 17);
    const feather = kit.ball(0.17, i % 2 ? '#f4f1ea' : '#d8d3c8', 'cloth', [1, 0.26, 0.12]);
    g.add(put(feather, p.x + side * 0.15, p.y, p.z - 0.05, 0, 0, side * (0.75 - i * 0.03)));
  }
  return g;
}

/** Generał ma około 1,9 metra bez czapki, stoi w punkcie (0, 0, 0) i patrzy w stronę +z. */
export function soldier(kit: Kit, who: Soldier): THREE.Group {
  const g = group();
  const skin = who.skin ?? '#e6a37e';
  const trousers = '#5d5a45';

  for (const s of [-1, 1]) {
    // Oficerki i bryczesy
    g.add(put(kit.ball(0.15, '#1f1b1a', 'gloss', [0.95, 0.72, 1.55]), s * 0.2, 0.1, 0.09));
    g.add(kit.tube(0.135, 0.12, 0.38, '#1f1b1a', 'gloss').translateX(s * 0.2).translateY(0.3));
    g.add(put(kit.ball(0.2, trousers, 'cloth', [1.05, 1.05, 1]), s * 0.23, 0.55, 0));
  }

  // Kurtka: gruszka z brzuchem do przodu i rozchylonym dołem
  const profile: [number, number][] = [[0.5, 0.46], [0.535, 0.56], [0.53, 0.7], [0.55, 0.86], [0.5, 1.06], [0.41, 1.26], [0.28, 1.4], [0.17, 1.46]];
  const coat = kit.lathe(profile, who.coat, 'cloth', 44);
  g.add(coat, kit.lathe([[0.5, 0.46], [0.42, 0.47], [0.3, 0.5]], who.coat));
  const radius = (y: number) => {
    for (let i = 1; i < profile.length; i++) {
      const [r1, y1] = profile[i - 1]!;
      const [r2, y2] = profile[i]!;
      if (y <= y2) return r1 + ((r2 - r1) * (y - y1)) / (y2 - y1);
    }
    return 0.2;
  };
  const onCoat = (o: THREE.Object3D, a: number, y: number, out = 0) => {
    const r = radius(y) + out;
    return put(o, Math.sin(a) * r, y, Math.cos(a) * r, 0, a);
  };

  // Pas z klamrą, guziki w dwóch rzędach, szarfa
  g.add(put(group(kit.mesh(new THREE.CylinderGeometry(0.55, 0.545, 0.1, 44, 1, true), '#3a2417', 'gloss')), 0, 0.72, 0));
  g.add(onCoat(kit.box(0.17, 0.13, 0.03, GOLD, 'metal'), 0, 0.72, 0.02));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.add(onCoat(kit.ball(0.028, GOLD, 'metal'), s * (0.2 + i * 0.03), 0.84 + i * 0.13, 0.01));
  const sash: [number, number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const y = 0.74 + i * 0.058;
    const a = 0.95 - i * 0.2;
    const r = radius(y) + 0.012;
    sash.push([Math.sin(a) * r, y, Math.cos(a) * r]);
  }
  const band = kit.path(sash, 0.035, who.accent);
  if (!who.apron) g.add(band);
  else {
    // Fartuch kucharza z plamami
    const apron = kit.mesh(new THREE.CylinderGeometry(0.515, 0.6, 0.72, 40, 1, true, -0.85, 1.7), '#e9e2d3');
    (apron.material as THREE.Material).side = THREE.DoubleSide;
    g.add(put(apron, 0, 0.77, 0.03));
    for (const [a, y, r] of [[0.3, 0.75, 0.05], [-0.35, 0.9, 0.035], [0.1, 0.58, 0.04]] as const) {
      g.add(put(kit.ball(r, '#8f3a24', 'cloth', [1, 1, 0.12]), Math.sin(a) * 0.585, y, 0.03 + Math.cos(a) * 0.585, 0, a));
    }
  }

  // Ordery po lewej stronie
  if (!who.apron) {
    for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
      const a = 0.42 + i * 0.17;
      const y = 1.17 - row * 0.15;
      g.add(onCoat(group(put(kit.box(0.06, 0.035, 0.02, '#f1efe9', 'cloth', 0.005), 0, 0.018, 0), put(kit.box(0.06, 0.035, 0.02, '#c8202f', 'cloth', 0.005), 0, -0.018, 0), put(kit.ball(0.032, row ? '#c9ced4' : GOLD, 'metal', [1, 1, 0.45]), 0, -0.062, 0)), a, y, 0.02));
    }
  }

  // Epolety z frędzlami
  for (const s of [-1, 1]) {
    const e = group(kit.tube(0.16, 0.17, 0.05, GOLD, 'metal'));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      e.add(put(kit.tube(0.014, 0.014, 0.09, GOLD, 'metal', 8), Math.sin(a) * 0.155, -0.05, Math.cos(a) * 0.155));
    }
    g.add(put(e, s * 0.41, 1.33, 0, 0, 0, s * -0.42));
  }

  // Ręce. Prawa trzyma broń, a pusta zwisa bezradnie.
  const arm = (s: number, elbow: THREE.Vector3Like, hand: THREE.Vector3Like) => {
    g.add(kit.limb({ x: s * 0.41, y: 1.22, z: 0 }, elbow, 0.115, who.coat), kit.limb(elbow, hand, 0.1, who.coat));
    const h = new THREE.Vector3().copy(hand);
    const cuff = new THREE.Vector3().copy(elbow).lerp(h, 0.82);
    g.add(kit.limb(cuff, h, 0.118, who.accent));
    const palm = kit.ball(0.115, '#f2ece0', 'cloth');
    g.add(put(palm, h.x, h.y, h.z).translateZ(0.07));
  };
  if (who.armed) {
    arm(-1, { x: -0.66, y: 0.98, z: 0.12 }, { x: -0.42, y: 1.0, z: 0.56 });
    g.add(put(blunderbuss(kit, true), -0.42, 1.04, 0.66));
  } else {
    arm(-1, { x: -0.72, y: 1.0, z: 0.02 }, { x: -0.74, y: 0.68, z: 0.22 });
    g.add(put(blunderbuss(kit, false), -0.74, 0.62, 0.32, 1.1));
  }
  arm(1, { x: 0.76, y: 0.98, z: 0.04 }, { x: 0.62, y: 0.76, z: 0.32 });

  // Kołnierz i głowa
  g.add(kit.tube(0.2, 0.24, 0.13, who.accent, 'cloth').translateY(1.47));
  const head = group(
    kit.ball(0.3, skin, 'skin', [1, 1.02, 0.96]),
    put(kit.ball(0.27, skin, 'skin', [1.16, 0.72, 1.04]), 0, -0.14, 0.03),
    put(kit.ball(0.105, '#d9694f', 'skin', [1.05, 0.95, 1.1]), 0, -0.03, 0.33),
  );
  for (const s of [-1, 1]) {
    head.add(put(kit.ball(0.07, skin, 'skin', [0.5, 1, 0.8]), s * 0.31, 0, 0));
    head.add(put(kit.ball(0.072, '#fbfaf5', 'gloss'), s * 0.115, 0.075, 0.235));
    head.add(put(kit.ball(0.034, '#1c1614', 'gloss'), s * 0.1, 0.06, 0.287));
    // Ciężkie powieki i nastroszone brwi
    const lid = kit.mesh(new THREE.SphereGeometry(0.08, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.34), skin, 'skin');
    head.add(put(lid, s * 0.115, 0.075, 0.237, 0.42, 0, s * -0.3));
    head.add(put(kit.limb({ x: 0, y: 0, z: 0 }, { x: s * 0.14, y: 0.05, z: -0.05 }, 0.026, who.hair), s * 0.045, 0.142, 0.3));
    head.add(put(kit.ball(0.07, '#df7d62', 'skin', [1, 0.7, 0.4]), s * 0.2, -0.07, 0.235, 0, s * 0.6));
    // Baki
    head.add(put(kit.ball(0.1, who.hair, 'cloth', [0.5, 1.3, 0.9]), s * 0.29, -0.06, 0.02));
  }
  const back = kit.ball(0.302, who.hair, 'cloth', [1.02, 0.85, 0.9]);
  head.add(put(back, 0, 0.02, -0.05));
  for (const s of [-1, 1]) {
    const m = kit.slab((p) => {
      p.moveTo(0, 0.03);
      if (who.moustache === 'handlebar') {
        p.bezierCurveTo(0.09, 0.06, 0.16, -0.03, 0.25, 0.09);
        p.bezierCurveTo(0.26, -0.07, 0.12, -0.13, 0, -0.045);
      } else if (who.moustache === 'walrus') {
        p.bezierCurveTo(0.1, 0.07, 0.2, 0, 0.21, -0.17);
        p.bezierCurveTo(0.14, -0.13, 0.05, -0.1, 0, -0.06);
      } else {
        p.bezierCurveTo(0.05, 0.05, 0.12, 0.04, 0.13, -0.05);
        p.lineTo(0, -0.05);
      }
    }, 0.03, 0.024, who.hair);
    m.scale.x = s;
    if (s < 0) (m.material as THREE.Material).side = THREE.DoubleSide;
    head.add(put(m, 0, -0.135, 0.315, -0.1, s * 0.32));
  }
  head.add(put(kit.ball(0.05, '#6e2a22', 'skin', [1.2, 0.55, 0.5]), 0, -0.225, 0.275));
  g.add(put(head, 0, 1.7, 0.02));

  // Czapka własna i stos zdobytych, coraz bardziej krzywy
  const pile = [{ hat: who.hat, color: who.hatColor, accent: who.accent }, ...who.stack];
  let y = 1.915;
  pile.forEach((h, i) => {
    const o = hat(kit, h.hat, h.color, h.accent);
    g.add(put(o, Math.sin(i * 1.9) * 0.05 * i * 0.6, y, Math.cos(i * 2.3) * 0.02 * i, -0.06 + Math.sin(i * 2.1) * 0.05, Math.sin(i * 3.7) * 0.35 * Math.min(1, i), Math.sin(i * 1.7) * 0.1));
    y += h.hat === 'chef' ? 0.4 : h.hat === 'garrison' || h.hat === 'rogatywka' ? 0.25 : 0.2;
  });

  if (who.wings) for (const s of [-1, 1]) g.add(put(wing(kit, s), s * 0.25, 0.85, -0.42));
  return g;
}

/** Garłacz. Lufa patrzy w +z. W wylocie widać, czy jest nabój. */
export function blunderbuss(kit: Kit, loaded: boolean): THREE.Group {
  const barrel = kit.lathe([[0.045, 0], [0.05, 0.05], [0.042, 0.3], [0.05, 0.44], [0.085, 0.55], [0.125, 0.62], [0.13, 0.645], [0.105, 0.64], [0.05, 0.5], [0, 0.48]], loaded ? '#8d8a86' : '#7b7873', 'metal', 30);
  barrel.rotation.x = Math.PI / 2;
  (barrel.material as THREE.Material).side = THREE.DoubleSide;
  const g = group(barrel);
  for (const z of [0.1, 0.3]) g.add(put(kit.tube(0.056, 0.056, 0.03, GOLD, 'metal'), 0, 0, z, Math.PI / 2));
  const stock = kit.slab((s) => {
    s.moveTo(0.34, 0.0);
    s.lineTo(-0.02, 0.02);
    s.quadraticCurveTo(-0.14, 0.0, -0.2, -0.17);
    s.quadraticCurveTo(-0.14, -0.21, -0.08, -0.18);
    s.quadraticCurveTo(-0.05, -0.07, 0.04, -0.06);
    s.lineTo(0.34, -0.045);
  }, 0.035, 0.018, '#7a4320', 'gloss');
  g.add(put(stock, 0, -0.02, 0, 0, -Math.PI / 2));
  g.add(put(kit.ring(0.045, 0.01, GOLD, 'metal'), 0, -0.1, 0.02, 0, Math.PI / 2));
  g.add(put(kit.slab((s) => {
    s.moveTo(0, 0);
    s.quadraticCurveTo(-0.06, 0.03, -0.05, 0.1);
    s.quadraticCurveTo(-0.01, 0.07, 0.03, 0);
  }, 0.015, 0.008, '#5f5c59', 'metal'), 0.03, 0.03, 0.0, 0, -Math.PI / 2));
  if (loaded) {
    const tip = kit.lathe([[0.075, 0], [0.075, 0.08], [0.055, 0.15], [0.02, 0.195], [0, 0.2]], '#e0a92e', 'metal', 26);
    g.add(put(tip, 0, 0, 0.55, Math.PI / 2));
  }
  return g;
}
