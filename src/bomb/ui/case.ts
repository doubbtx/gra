import * as THREE from 'three';
import { bake, ball, box, group, limb, path, put, tube } from '../../ui/kit.ts';
import { BOX, COLOR, LOOK } from '../data/look.ts';
import { TEXTS } from '../data/texts.ts';
import type { Bomb, Case, Part, Strip } from '../sim/types.ts';
import { drawSign } from './signs.ts';

/** W co można złapać myszą. */
export type Touch = { what: 'wire' | 'sign' | 'lever'; i: number } | { what: 'dial' | 'ok' | 'button' | 'crank' | 'body' };
/** To, co trzyma w rękach osoba przy tym komputerze. Symulacja dostaje tylko gotowe próby. */
export type Grip = {
  /** Który bok jest z przodu, liczony bez zawijania, i ile brakuje do pełnego boku, gdy ktoś ciągnie bombę. */
  turn: number;
  pull: number;
  page: number;
  dial: number;
  crank: number;
  levers: number;
  held: boolean;
  over: Touch | null;
  /** Która to bomba, żeby na nowej wszystko było od zera. */
  bomb: number;
};
type Now = { cut: number; pressed: number; answer: readonly number[]; time: number; dt: number; grip: Grip };
type Built = { root: THREE.Object3D; touch: { mesh: THREE.Mesh; it: Touch }[]; update?: (now: Now) => void };

const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const HIT = new THREE.MeshBasicMaterial({ visible: false });
const hit = (w: number, h: number, x: number, y: number, it: Touch, z = 0.08) => ({ mesh: put(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), HIT), x, y, z), it });

/** Płaski napis albo rysunek w świecie. */
export function decal(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, { round = 0, glow = false, px = 300 } = {}): THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial | THREE.MeshBasicMaterial> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * px);
  canvas.height = Math.round(h * px);
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  draw(ctx, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const geometry = round ? new THREE.CircleGeometry(round, 48) : new THREE.PlaneGeometry(w, h);
  return new THREE.Mesh(geometry, glow ? new THREE.MeshBasicMaterial({ map }) : new THREE.MeshLambertMaterial({ map }));
}
const words = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string = LOOK.ink, wide = 9999): void => {
  ctx.font = `900 ${size}px Rubik, system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + size * 0.05, wide);
};
const plate = (back: string, edge: string = LOOK.ink) => (ctx: CanvasRenderingContext2D, w: number, h: number): void => {
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);
};

/** Czerwony guzik zatwierdzający. */
function okButton(x: number, y: number): Built & { press: (down: number) => void } {
  const cap = new THREE.Group();
  cap.add(bake(put(tube(0.15, 0.17, 0.09, LOOK.red, 'shiny', 22), 0, 0, 0.05, Math.PI / 2), { vary: 0 }), put(decal(0.2, 0.2, (ctx, w, h) => {
    ctx.fillStyle = LOOK.red;
    ctx.fillRect(0, 0, w, h);
    words(ctx, TEXTS.ok, w / 2, h / 2, 34, LOOK.white);
  }, { round: 0.115 }), 0, 0, 0.1));
  const root = put(group(bake(put(tube(0.2, 0.2, 0.05, LOOK.gun, 'shiny', 24), 0, 0, 0.01, Math.PI / 2), { vary: 0 }), cap), x, y, 0);
  return { root, touch: [hit(0.4, 0.4, x, y, { what: 'ok' })], press: (down) => void (cap.position.z = -0.04 * down) };
}

function wiresPart(part: Extract<Part, { kind: 'wires' }>): Built {
  const n = part.wires.length;
  const gap = Math.min(0.19, 0.84 / n);
  const root = new THREE.Group();
  const blocks = group(put(box(0.17, 0.88, 0.14, LOOK.gun), -0.71, 0, 0.05), put(box(0.17, 0.88, 0.14, LOOK.gun), 0.71, 0, 0.05));
  const touch: Built['touch'] = [];
  const wires = part.wires.map((color, i) => {
    const y = ((n - 1) / 2 - i) * gap;
    const { color: paint, ring, rings } = COLOR[color]!;
    for (const x of [-0.65, 0.65]) blocks.add(put(tube(0.045, 0.045, 0.05, LOOK.brass, 'shiny', 10), x, y, 0.13, Math.PI / 2));
    const sag = 0.035 + ((i * 7) % 3) * 0.012;
    const r = Math.min(0.036, gap * 0.24);
    const line = (from: number, to: number, droop: number) => {
      const points = Array.from({ length: 7 }, (_, k) => {
        const x = from + ((to - from) * k) / 6;
        const u = x / 0.65;
        // Obie połówki opadają od zacisku ku środkowi.
        const fall = droop * (1 - Math.abs(u)) ** 1.4;
        return [x, y - sag * (1 - u * u) * (droop ? 0.4 : 1) - fall, 0.13 + 0.035 * (1 - u * u) + droop * 0.5 * (1 - Math.abs(u))] as const;
      });
      const wire = group(path(points, r, paint, 'shiny', 18));
      for (let k = 0; k < rings; k++) {
        const u = -0.86 + (1.72 * (k + 0.5)) / rings;
        const x = u * 0.65;
        if (x < Math.min(from, to) || x > Math.max(from, to)) continue;
        const at = points.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a));
        wire.add(put(tube(r * 1.12, r * 1.12, rings === 1 ? 0.16 : 0.035, ring, 'shiny', 10), rings === 1 ? 0.3 * Math.sign(from + to || 1) : x, rings === 1 ? y - sag * 0.75 : at[1], rings === 1 ? 0.16 : at[2], 0, 0, Math.PI / 2));
      }
      return wire;
    };
    const whole = bake(line(-0.65, 0.65, 0), { vary: 0 });
    const tip = (x: number) => ball(r * 0.9, LOOK.brass, 'shiny', [1, 1, 1], 1).translateX(x);
    const halves = bake(group(line(-0.65, -0.1, 0.17), line(0.65, 0.1, 0.17), put(tip(0), -0.09, y - 0.15, 0.2), put(tip(0), 0.09, y - 0.15, 0.2)), { vary: 0 });
    halves.visible = false;
    root.add(whole, halves);
    touch.push(hit(1.24, gap, 0, y - sag * 0.6, { what: 'wire', i }, 0.13));
    return { whole, halves };
  });
  root.add(bake(blocks, { vary: 0.02 }));
  return {
    root,
    touch,
    update: ({ cut }) => wires.forEach(({ whole, halves }, i) => ([whole.visible, halves.visible] = cut & (1 << i) ? [false, true] : [true, false])),
  };
}

function dialPart(): Built {
  const disc = new THREE.Group();
  disc.add(
    bake(group(put(tube(0.39, 0.42, 0.12, LOOK.ink, 'shiny', 40), 0, 0, 0.06, Math.PI / 2)), { vary: 0 }),
    put(decal(0.78, 0.78, (ctx, w, h) => {
      ctx.fillStyle = LOOK.cream;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        const a = (i * Math.PI) / 20;
        ctx.strokeStyle = LOOK.ink;
        ctx.lineWidth = i % 4 ? 2 : 5;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.sin(a) * w * 0.47, h / 2 - Math.cos(a) * h * 0.47);
        ctx.lineTo(w / 2 + Math.sin(a) * w * (i % 4 ? 0.445 : 0.43), h / 2 - Math.cos(a) * h * (i % 4 ? 0.445 : 0.43));
        ctx.stroke();
      }
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        ctx.save();
        ctx.translate(w / 2 + Math.sin(a) * w * 0.35, h / 2 - Math.cos(a) * h * 0.35);
        ctx.rotate(a);
        words(ctx, String(i), 0, 0, 40);
        ctx.restore();
      }
    }, { round: 0.385 }), 0, 0, 0.123),
    bake(group(put(tube(0.15, 0.17, 0.12, LOOK.gun, 'shiny', 20), 0, 0, 0.17, Math.PI / 2), put(box(0.06, 0.27, 0.07, LOOK.steel, 'shiny'), 0, 0, 0.25)), { vary: 0 }),
  );
  const window = decal(0.34, 0.34, () => {});
  const ctx = (window.material.map!.image as HTMLCanvasElement).getContext('2d')!;
  let shown = -1;
  const ok = okButton(0.56, -0.2);
  const root = group(put(disc, -0.3, -0.02, 0), bake(put(group(put(tube(0, 0.07, 0.1, LOOK.red, 'shiny', 3), 0, 0, 0)), -0.3, 0.425, 0.12, Math.PI, 0, 0), { vary: 0 }), put(window, 0.56, 0.24, 0.05), ok.root);
  return {
    root,
    touch: [hit(0.86, 0.9, -0.3, -0.02, { what: 'dial' }), ...ok.touch],
    update: ({ grip }) => {
      disc.rotation.z = (grip.dial * Math.PI) / 5;
      ok.press(grip.held && grip.over?.what === 'ok' ? 1 : 0);
      const n = ((Math.round(grip.dial) % 10) + 10) % 10;
      if (n === shown) return;
      shown = n;
      plate(LOOK.white)(ctx, 102, 102);
      words(ctx, String(n), 51, 51, 74);
      window.material.map!.needsUpdate = true;
    },
  };
}

function signsPart(part: Extract<Part, { kind: 'signs' }>): Built {
  const root = new THREE.Group();
  const lampOn = new THREE.MeshBasicMaterial({ color: LOOK.green });
  const lampOff = new THREE.MeshLambertMaterial({ color: LOOK.off });
  const keys = part.signs.map((sign, i) => {
    const x = (i - 1.5) * 0.405;
    const cap = put(group(bake(put(box(0.36, 0.36, 0.1, LOOK.steelDark, 'shiny'), 0, 0, 0.05), { vary: 0 }), put(decal(0.33, 0.33, (ctx, w, h) => {
      plate(LOOK.white)(ctx, w, h);
      drawSign(ctx, 'sign', sign, w / 2, h / 2, w * 0.72, LOOK.ink);
    }), 0, 0, 0.102)), x, -0.1, 0);
    const lamp = put(new THREE.Mesh<THREE.SphereGeometry, THREE.Material>(new THREE.SphereGeometry(0.05, 12, 8), lampOff), x, 0.24, 0.05);
    root.add(cap, lamp, put(bake(tube(0.07, 0.07, 0.03, LOOK.gun, 'shiny', 14), { vary: 0 }), x, 0.24, 0.02, Math.PI / 2));
    return { cap, lamp };
  });
  return {
    root,
    touch: part.signs.map((_, i) => hit(0.38, 0.42, (i - 1.5) * 0.405, -0.1, { what: 'sign', i })),
    update: ({ pressed, answer, grip }) =>
      keys.forEach(({ cap, lamp }, i) => {
        const on = answer.indexOf(i) < pressed;
        lamp.material = on ? lampOn : lampOff;
        cap.position.z = on ? -0.055 : grip.held && grip.over?.what === 'sign' && grip.over.i === i ? -0.05 : 0;
      }),
  };
}

/** Lampka w jednym z czterech kolorów, podpisana, bo sam kolor to za mało. */
const colorPlate = (color: number, on: boolean) => (ctx: CanvasRenderingContext2D, w: number, h: number): void => {
  plate(on ? COLOR[color]!.color : LOOK.off)(ctx, w, h);
  if (on) words(ctx, TEXTS.colors[color]!, w / 2, h / 2, h * 0.46, color === 0 || color === 1 ? LOOK.white : LOOK.ink, w - 24);
};

function buttonPart(part: Extract<Part, { kind: 'button' }>): Built {
  const cap = bake(group(put(tube(0.31, 0.34, 0.17, LOOK.red, 'shiny', 36), 0, 0, 0.12, Math.PI / 2), put(tube(0.25, 0.31, 0.05, '#e0574a', 'shiny', 36), 0, 0, 0.225, Math.PI / 2)), { vary: 0 });
  const off = decal(0.68, 0.24, colorPlate(part.light, false));
  const on = decal(0.68, 0.24, colorPlate(part.light, true), { glow: true });
  const root = group(put(cap, -0.42, 0, 0), bake(put(group(put(tube(0.4, 0.42, 0.06, LOOK.gold, 'shiny', 36), 0, 0, 0.02, Math.PI / 2)), -0.42, 0, 0), { vary: 0 }), put(decal(0.76, 0.3, (ctx, w, h) => {
    plate(LOOK.white, LOOK.red)(ctx, w, h);
    words(ctx, TEXTS.words[part.word]!, w / 2, h / 2, 46, LOOK.red, w - 28);
  }), 0.4, 0.2, 0.03), put(off, 0.4, -0.16, 0.03), put(on, 0.4, -0.16, 0.031));
  return {
    root,
    touch: [hit(0.84, 0.86, -0.42, 0, { what: 'button' }, 0.14)],
    update: ({ grip, dt }) => {
      const down = grip.held && grip.over?.what === 'button';
      cap.position.z += ((down ? -0.1 : 0) - cap.position.z) * (dt ? soft(dt, 30) : 1);
      on.visible = down;
    },
  };
}

function leversPart(part: Extract<Part, { kind: 'levers' }>): Built {
  const still = new THREE.Group();
  const glow = new THREE.Group();
  const sticks: THREE.Object3D[] = [];
  const plates: THREE.Object3D[] = [];
  const at = (i: number) => -0.62 + i * 0.3;
  part.lamps.forEach((lit, i) => {
    const x = at(i);
    still.add(put(box(0.09, 0.4, 0.05, LOOK.ink), x, -0.02, 0.01), put(tube(0.085, 0.085, 0.04, LOOK.gun, 'shiny', 16), x, 0.34, 0.02, Math.PI / 2));
    glow.add(put(ball(0.066, lit ? '#ffe36b' : LOOK.off, lit ? 'glow' : 'shiny', [1, 1, 0.7], 2), x, 0.34, 0.05));
    if (lit) glow.add(...[0, 1, 2, 3, 4, 5].map((k) => put(box(0.014, 0.04, 0.01, '#ffe36b', 'glow'), x + Math.sin(k * 1.047) * 0.115, 0.34 + Math.cos(k * 1.047) * 0.115, 0.05, 0, 0, -k * 1.047)));
    plates.push(put(decal(0.2, 0.17, (ctx, w, h) => {
      plate(LOOK.white)(ctx, w, h);
      if (part.stars[i]) drawSign(ctx, 'sign', 12, w / 2, h / 2, h * 0.74, LOOK.ink);
    }), x, -0.355, 0.03));
    sticks.push(put(group(bake(group(limb([0, 0, 0], [0, 0, 0.2], 0.026, LOOK.steel, 'shiny'), put(ball(0.07, LOOK.red, 'shiny', [1, 1, 1], 2), 0, 0, 0.23)), { vary: 0 })), x, -0.02, 0.03));
  });
  const ok = okButton(0.62, 0);
  return {
    root: group(bake(still, { vary: 0 }), bake(glow, { vary: 0, shadows: false }), ...plates, ...sticks, ok.root),
    touch: [...sticks.map((_, i) => hit(0.29, 0.86, at(i), 0, { what: 'lever', i }, 0.14)), ...ok.touch],
    update: ({ grip, dt }) => {
      ok.press(grip.held && grip.over?.what === 'ok' ? 1 : 0);
      sticks.forEach((stick, i) => (stick.rotation.x += ((grip.levers & (1 << i) ? -0.75 : 0.75) - stick.rotation.x) * (dt ? soft(dt, 22) : 1)));
    },
  };
}

function crankPart(part: Extract<Part, { kind: 'crank' }>): Built {
  const { color } = COLOR[part.knob]!;
  const arm = new THREE.Group();
  arm.add(bake(group(put(tube(0.1, 0.12, 0.14, LOOK.steel, 'shiny', 18), 0, 0, 0.12, Math.PI / 2), put(box(0.1, 0.36, 0.05, LOOK.steel, 'shiny'), 0, 0.15, 0.17), put(tube(0.07, 0.06, 0.24, color, 'shiny', 16), 0, 0.31, 0.3, Math.PI / 2), put(ball(0.082, color, 'shiny', [1, 1, 0.6], 2), 0, 0.31, 0.42)), { vary: 0 }));
  return {
    root: group(
      bake(put(tube(0.41, 0.43, 0.06, LOOK.gun, 'shiny', 40), -0.3, -0.01, 0.02, Math.PI / 2), { vary: 0 }),
      put(arm, -0.3, -0.01, 0),
      put(decal(0.56, 0.24, colorPlate(part.knob, true)), 0.5, 0.17, 0.03),
      // Strzałki w obie strony, żeby było widać, że wolno kręcić i tak, i tak.
      put(decal(0.56, 0.3, (ctx, w, h) => {
        plate(LOOK.white)(ctx, w, h);
        for (const side of [-1, 1]) {
          ctx.strokeStyle = ctx.fillStyle = LOOK.ink;
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.arc(w / 2 + side * w * 0.22, h * 0.56, h * 0.24, side > 0 ? Math.PI * 1.0 : Math.PI * 2, side > 0 ? Math.PI * 2 : Math.PI * 1.0, side < 0);
          ctx.stroke();
          const x = w / 2 + side * (w * 0.22 + h * 0.24);
          ctx.beginPath();
          ctx.moveTo(x - 15, h * 0.55);
          ctx.lineTo(x + 15, h * 0.55);
          ctx.lineTo(x, h * 0.8);
          ctx.fill();
        }
      }), 0.5, -0.17, 0.03),
    ),
    touch: [hit(0.94, 0.94, -0.3, -0.01, { what: 'crank' }, 0.2)],
    update: ({ grip }) => void (arm.rotation.z = -grip.crank),
  };
}

const PARTS = { wires: wiresPart, dial: dialPart, signs: signsPart, button: buttonPart, levers: leversPart, crank: crankPart } as { [K in Part['kind']]: (part: any) => Built };

/** Pasek pod klapką: tabliczka, baterie, naklejka albo kontrolka. */
function stripModel(strip: Strip, it: Case): THREE.Object3D {
  const { h } = BOX.strip;
  if (strip === 'plate')
    return decal(1.5, h, (ctx, w, tall) => {
      plate('#d9b765')(ctx, w, tall);
      for (const x of [22, w - 22]) {
        ctx.beginPath();
        ctx.arc(x, tall / 2, 7, 0, 7);
        ctx.fillStyle = LOOK.ink;
        ctx.fill();
      }
      words(ctx, TEXTS.model(it.model), w * 0.25, tall / 2, 46);
      words(ctx, TEXTS.serial(it.letters, it.digits), w * 0.7, tall / 2, 46);
    });
  if (strip === 'cells') {
    const root = group(put(box(1.5, h, 0.03, LOOK.back), 0, 0, -0.01));
    for (let i = 0; i < 4; i++) {
      const x = -0.55 + i * 0.367;
      root.add(put(box(0.34, 0.22, 0.02, '#1f2320'), x, 0, 0.01));
      if (i < it.cells) root.add(put(tube(0.085, 0.085, 0.22, LOOK.red, 'shiny', 14), x - 0.03, 0, 0.07, 0, 0, Math.PI / 2), put(tube(0.086, 0.086, 0.07, LOOK.brass, 'shiny', 14), x + 0.09, 0, 0.07, 0, 0, Math.PI / 2), put(tube(0.03, 0.03, 0.05, LOOK.steel, 'shiny', 10), x + 0.145, 0, 0.07, 0, 0, Math.PI / 2));
    }
    return bake(root, { vary: 0 });
  }
  if (strip === 'sticker')
    return put(decal(0.4, 0.4, (ctx, w, tall) => {
      ctx.fillStyle = LOOK.white;
      ctx.fillRect(0, 0, w, tall);
      ctx.strokeStyle = LOOK.red;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(w / 2, tall / 2, w / 2 - 6, 0, 7);
      ctx.stroke();
      drawSign(ctx, 'sticker', it.sticker, w / 2, tall / 2, w * 0.6, LOOK.red);
    }, { round: 0.2 }), 0, 0.015, 0.02, 0, 0, -0.14);
  return group(
    put(decal(0.86, 0.2, (ctx, w, tall) => {
      plate(LOOK.white)(ctx, w, tall);
      words(ctx, TEXTS.lamp, w / 2, tall / 2, 34);
    }), 0.16, 0, 0.01),
    bake(group(put(tube(0.12, 0.13, 0.05, LOOK.gun, 'shiny', 20), -0.48, 0, 0.02, Math.PI / 2), put(ball(0.09, it.lamp ? '#ff5b45' : LOOK.off, it.lamp ? 'glow' : 'shiny', [1, 1, 0.75], 2), -0.48, 0, 0.05), ...(it.lamp ? Array.from({ length: 8 }, (_, k) => put(box(0.018, 0.05, 0.01, '#ff5b45', 'glow'), -0.48 + Math.sin(k * 0.785) * 0.165, Math.cos(k * 0.785) * 0.165, 0.03, 0, 0, -k * 0.785)) : [])), { vary: 0, shadows: false }),
  );
}

/** Blaszana skrzynka bez klapek: rogi, nity, uchwyty i laski dynamitu na dachu. */
function shell(): THREE.Group {
  const { w, h, window, strip } = BOX;
  const root = new THREE.Group();
  const r = w / 2;
  root.add(put(box(w - 0.3, h - 0.08, w - 0.3, LOOK.back), 0, 0, 0), put(box(w, 0.09, w, LOOK.caseDark), 0, h / 2 - 0.045, 0), put(box(w, 0.09, w, LOOK.caseDark), 0, -h / 2 + 0.045, 0));
  for (let side = 0; side < 4; side++) {
    const face = new THREE.Group();
    const edge = (w - window.w) / 2;
    const top = window.y + window.h / 2;
    const low = window.y - window.h / 2;
    face.add(
      put(box(edge, h - 0.1, 0.16, LOOK.case), -r + edge / 2, 0, r - 0.08),
      put(box(edge, h - 0.1, 0.16, LOOK.case), r - edge / 2, 0, r - 0.08),
      put(box(w - 0.02, h / 2 - top, 0.16, LOOK.case), 0, (h / 2 + top) / 2, r - 0.081),
      put(box(w - 0.02, low + h / 2, 0.16, LOOK.case), 0, (low - h / 2) / 2, r - 0.081),
      put(box(window.w + 0.02, window.h + 0.02, 0.03, '#59645a'), 0, window.y, r - window.deep - 0.02),
      put(box(1.6, strip.h + 0.05, 0.03, LOOK.caseDark), 0, strip.y, r + 0.002),
    );
    for (const x of [-1, 1]) for (const y of [-0.66, -0.3, 0.68]) face.add(put(ball(0.035, LOOK.steel, 'shiny', [1, 1, 0.6]), x * (r - 0.085), y, r + 0.005));
    face.rotation.y = (side * Math.PI) / 2;
    root.add(face);
  }
  return bake(root, { vary: 0.03 });
}

/** Cała bomba. `sides` obraca się razem z obudową, a budzik na dachu zawsze patrzy na człowieka. */
export class BombModel {
  readonly root = new THREE.Group();
  private readonly turning = new THREE.Group();
  private readonly shells = shell();
  private sides: { built: Built | null; group: THREE.Group; inner: THREE.Group; hatch: ReturnType<typeof hatchModel>; shut: number }[] = [];
  private readonly clock = clockModel();
  private yaw = 0;
  private readonly ray = new THREE.Raycaster();
  private readonly body: THREE.Mesh;

  constructor() {
    this.body = new THREE.Mesh(new THREE.BoxGeometry(BOX.w, BOX.h, BOX.w), HIT);
    this.turning.add(this.shells, this.body);
    this.root.add(this.turning, put(this.clock.root, 0, BOX.h / 2, 0.42));
  }

  load({ box: it, sides, strips }: Bomb, solved: number, front: number): void {
    for (const { group: old } of this.sides) {
      this.turning.remove(old);
      old.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        const { map } = o.material as THREE.MeshLambertMaterial;
        if (map) {
          map.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    }
    const r = BOX.w / 2;
    const { window, strip } = BOX;
    this.sides = sides.map((part, side) => {
      const built = part ? PARTS[part.kind](part) : null;
      const face = new THREE.Group();
      const inner = put(new THREE.Group(), 0, window.y, r - window.deep);
      if (built) inner.add(built.root, ...built.touch.map(({ mesh }) => mesh));
      else
        inner.add(put(decal(1.2, 0.66, (ctx, w, h) => {
          plate(LOOK.cream)(ctx, w, h);
          words(ctx, TEXTS.empty[0], w / 2, h * 0.27, 54);
          words(ctx, TEXTS.empty[1], w / 2, h * 0.55, 54);
          words(ctx, TEXTS.emptySmall, w / 2, h * 0.83, 25, LOOK.redDark);
        }), 0, 0, 0.02, 0, 0, 0.05));
      const hatch = hatchModel();
      put(hatch.root, 0, window.y + window.h / 2, r - 0.04);
      face.add(inner, hatch.root, put(group(stripModel(strips[side]!, it)), 0, strip.y, r + 0.03));
      face.rotation.y = (side * Math.PI) / 2;
      this.turning.add(face);
      return { built, group: face, inner, hatch, shut: solved & (1 << side) ? 1 : 0 };
    });
    this.yaw = (-front * Math.PI) / 2;
  }

  /** Środek klapki z przodu, na ekranie liczy go kamera. */
  centre(what: 'dial' | 'crank'): THREE.Vector3 {
    return new THREE.Vector3(-0.3, BOX.window.y - (what === 'dial' ? 0.02 : 0.01), BOX.w / 2);
  }
  /** Miejsce kabla w świecie, dla obcążek. */
  wire(i: number, front: number): THREE.Vector3 | null {
    const side = this.sides[((front % 4) + 4) % 4];
    const found = side?.built?.touch.find(({ it }) => it.what === 'wire' && it.i === i);
    return found ? found.mesh.getWorldPosition(new THREE.Vector3()) : null;
  }

  pick(at: THREE.Vector2, camera: THREE.Camera, front: number): Touch | null {
    this.ray.setFromCamera(at, camera);
    const side = this.sides[((front % 4) + 4) % 4];
    if (side?.built && side.shut === 0) {
      const found = this.ray.intersectObjects(side.built.touch.map(({ mesh }) => mesh), false)[0];
      const it = found && side.built.touch.find(({ mesh }) => mesh === found.object)?.it;
      if (it) return it;
    }
    return this.ray.intersectObject(this.body, false).length ? { what: 'body' } : null;
  }

  update(now: Now, solved: number, seconds: number, front: number): void {
    const { dt, time } = now;
    const goal = (-(front + now.grip.pull) * Math.PI) / 2;
    this.yaw += (goal - this.yaw) * (dt ? soft(dt, now.grip.pull ? 40 : 13) : 1);
    this.turning.rotation.y = this.yaw;
    this.sides.forEach((side, i) => {
      const done = !!(solved & (1 << i));
      side.shut = done ? Math.min(1, side.shut + dt * 2.2) : 0;
      // Klapka chowa się w głąb, zjeżdża na nią żaluzja, a na końcu wyskakuje znaczek.
      side.inner.position.z = BOX.w / 2 - BOX.window.deep - Math.min(1, side.shut * 3) * 0.42;
      side.inner.visible = side.shut < 0.7;
      side.hatch.close(side.shut);
      side.built?.update?.(now);
    });
    this.clock.show(seconds, time);
  }
}

/** Żaluzja zjeżdżająca z góry na rozbrojoną klapkę. Zero to jej górny brzeg. */
function hatchModel(): { root: THREE.Group; close: (k: number) => void } {
  const { w, h } = BOX.window;
  const steel = group(put(box(w, h, 0.05, LOOK.steel, 'shiny'), 0, -h / 2, 0), put(box(w - 0.02, 0.07, 0.08, LOOK.gun, 'shiny'), 0, -h + 0.035, 0.01));
  for (let i = 0; i < 7; i++) steel.add(put(box(w - 0.02, 0.03, 0.03, LOOK.steelDark, 'shiny'), 0, -0.1 - i * 0.115, 0.03));
  const blind = bake(steel, { vary: 0 });
  const tick = put(decal(0.62, 0.62, (ctx, side) => {
    ctx.fillStyle = LOOK.green;
    ctx.fillRect(0, 0, side, side);
    ctx.lineCap = 'round';
    for (const [width, color] of [[52, LOOK.ink], [30, LOOK.white]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(side * 0.27, side * 0.52);
      ctx.lineTo(side * 0.44, side * 0.69);
      ctx.lineTo(side * 0.74, side * 0.32);
      ctx.stroke();
    }
    ctx.strokeStyle = LOOK.ink;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(side / 2, side / 2, side / 2 - 6, 0, 7);
    ctx.stroke();
  }, { round: 0.31 }), 0, -h / 2, 0.06);
  const root = group(blind, tick);
  return {
    root,
    close(k) {
      root.visible = k > 0.1;
      const down = Math.max(0.02, Math.min(1, (k - 0.1) / 0.5));
      blind.scale.y = down * down;
      const pop = Math.max(0, (k - 0.6) / 0.4);
      tick.visible = pop > 0;
      tick.scale.setScalar(pop < 0.6 ? (pop / 0.6) * 1.25 : 1.25 - ((pop - 0.6) / 0.4) * 0.25);
    },
  };
}

/** Budzik z dwoma dzwonkami i karteczkami zamiast tarczy, żeby cyfry było widać z daleka. */
function clockModel(): { root: THREE.Group; show: (seconds: number, time: number) => void } {
  const body = bake(
    group(
      put(box(1.02, 0.42, 0.34, LOOK.red), 0, 0.27, 0),
      put(box(0.92, 0.32, 0.02, LOOK.ink), 0, 0.27, 0.17),
      ...[-1, 1].flatMap((side) => [put(ball(0.15, LOOK.brass, 'shiny', [1, 0.78, 1], 2), side * 0.27, 0.56, 0), put(tube(0.02, 0.02, 0.12, LOOK.gun, 'shiny', 8), side * 0.27, 0.47, 0), put(tube(0.045, 0.06, 0.1, LOOK.gun, 'shiny', 10), side * 0.38, 0.03, 0)]),
      // Dynamit przywiązany z tyłu.
      ...[-1, 0, 1].map((i) => put(tube(0.115, 0.115, 1.5, '#c44a34', 'matte', 14), 0, 0.12, -0.42 + i * -0.24, 0, 0, Math.PI / 2)),
      ...[-0.45, 0.45].map((x) => put(box(0.1, 0.27, 0.78, LOOK.ink), x, 0.12, -0.66)),
      path([[0.72, 0.13, -0.66], [0.9, 0.3, -0.5], [0.7, 0.45, -0.2], [0.5, 0.3, -0.05]], 0.022, LOOK.gold, 'shiny'),
      path([[-0.72, 0.13, -0.42], [-0.9, 0.34, -0.3], [-0.68, 0.42, -0.1], [-0.5, 0.25, -0.05]], 0.022, '#2f6fd0', 'shiny'),
    ),
    { vary: 0 },
  );
  const hammer = put(group(bake(group(limb([0, 0, 0], [0, 0.16, 0], 0.016, LOOK.gun, 'shiny'), put(ball(0.045, LOOK.gun, 'shiny'), 0, 0.17, 0)), { vary: 0 })), 0, 0.47, 0);
  const face = put(decal(0.88, 0.29, () => {}, { px: 360 }), 0, 0.27, 0.185);
  const canvas = face.material.map!.image as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  let shown = -1;
  return {
    root: group(body, hammer, face),
    show(seconds, time) {
      const late = seconds <= 10 && seconds > 0;
      hammer.rotation.z = late ? Math.sin(time / 22) * 0.5 : 0;
      if (seconds === shown) return;
      shown = seconds;
      const { width: w, height: h } = canvas;
      ctx.fillStyle = LOOK.ink;
      ctx.fillRect(0, 0, w, h);
      const text = `${Math.floor(seconds / 60)}${String(seconds % 60).padStart(2, '0')}`;
      [...text].forEach((digit, i) => {
        const x = w * [0.19, 0.55, 0.82][i]!;
        ctx.fillStyle = late ? LOOK.red : LOOK.white;
        ctx.beginPath();
        ctx.roundRect(x - 36, 7, 72, h - 14, 9);
        ctx.fill();
        words(ctx, digit, x, h / 2, 84, late ? LOOK.white : LOOK.ink);
        ctx.fillStyle = '#241f2b55';
        ctx.fillRect(x - 36, h / 2 - 2, 72, 4);
      });
      ctx.fillStyle = LOOK.white;
      for (const y of [0.32, 0.68]) ctx.fillRect(w * 0.37 - 7, h * y - 7, 14, 14);
      face.material.map!.needsUpdate = true;
    },
  };
}

/** Obcążki. `jaw` rozchyla szczęki. */
export function pliersModel(): { root: THREE.Group; open: (wide: number) => void } {
  const half = (side: number) => {
    const g = new THREE.Group();
    g.add(bake(group(limb([0, 0, 0], [side * 0.05, 0.17, 0], 0.035, LOOK.steel, 'shiny'), limb([side * 0.05, 0.17, 0], [side * 0.005, 0.27, 0], 0.03, LOOK.steel, 'shiny'), limb([0, 0, 0], [side * -0.09, -0.2, 0], 0.036, LOOK.red, 'shiny'), limb([side * -0.09, -0.2, 0], [side * -0.1, -0.58, 0], 0.042, LOOK.red, 'shiny')), { vary: 0 }));
    return g;
  };
  const [a, b] = [half(1), half(-1)];
  const root = group(a, b, bake(put(tube(0.045, 0.045, 0.1, LOOK.gun, 'shiny', 14), 0, 0, 0, Math.PI / 2), { vary: 0 }));
  return { root, open: (wide) => ([a.rotation.z, b.rotation.z] = [-wide * 0.34, wide * 0.34]) };
}
