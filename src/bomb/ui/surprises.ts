import type { Brush } from '../../game/board.ts';
import type { Screen } from '../../game/screen.ts';
import { group, bake, put, tube, limb } from '../../ui/kit.ts';
import { PointLight } from 'three';

export function surprises({ scene }: Screen) {
  const mug = group(
    put(tube(0.19, 0.15, 0.37, '#f8e6ba'), 0, 0, 0),
    put(tube(0.176, 0.176, 0.015, '#582611'), 0, 0.185, 0),
    put(tube(0.193, 0.19, 0.04, '#ba3021'), 0, 0.138, 0),
  );
  for (let k = 0; k < 8; k++) {
    const point = (j: number): [number, number, number] => [
      0.16 + 0.135 * Math.sin((j * Math.PI) / 8),
      0.11 * Math.cos((j * Math.PI) / 8),
      0,
    ];
    mug.add(limb(point(k), point(k + 1), 0.027, '#f8e6ba'));
  }
  const cups = Array.from({ length: 8 }, () => {
    const cup = bake(mug);
    scene.add(cup);
    return cup;
  });
  const light = new PointLight('#ff3511', 0, 12);
  scene.add(put(light, 0, 3, -2));
  const coffee = new Map<number, number>();
  const fast = new Map<number, number>();
  function stain(c: CanvasRenderingContext2D, left: number) {
    c.save();
    c.translate(720, 500);
    c.fillStyle = '#542508ce';
    for (let k = 0; k < 43; k++) {
      const a = k * 2.4,
        r = 1 + (k % 7) * 0.053;
      c.beginPath();
      c.ellipse(
        255 * Math.cos(a) * r,
        97 * Math.sin(a) * r - 48 * Math.cos(a) + Math.min(1, (360 - left) / 180) * (k % 9) * 3,
        5 + (k % 13),
        3 + (k % 8),
        a,
        0,
        7,
      );
      c.fill();
    }
    c.restore();
  }
  return {
    stain,
    begin(reset: boolean) {
      if (reset) {
        coffee.clear();
        fast.clear();
      }
      cups.forEach((c) => (c.visible = false));
    },
    rival({ ctx: c, label, box }: Brush, i: number, x: number, tick: number, wet: number, rush: number, done: boolean) {
      if (wet && !coffee.has(i)) coffee.set(i, tick);
      if (!wet) coffee.delete(i);
      if (!rush) fast.delete(i);
      if (rush && !fast.has(i)) fast.set(i, tick);
      const age = tick - (coffee.get(i) ?? -999);
      if (age < 32) {
        const u = age / 32,
          cup = cups[i]!;
        cup.visible = true;
        cup.position.set((x - 600) * 0.009 * u, 0.8 + 0.95 * u + 0.48 * 4 * u * (1 - u), 3 - 6.65 * u);
        cup.rotation.set(5 * u, 0, 2 * u);
      }
      if (age >= 30 && age < 66) {
        const t = (age - 30) / 36;
        c.save();
        c.globalAlpha = 1 - t;
        for (let j = 0; j < 21; j++) {
          c.fillStyle = j % 3 ? '#522309' : '#cd813e';
          c.beginPath();
          c.arc(x + 105 * t * Math.cos(j * 2.4), 165 - t * (135 + 70 * Math.sin(j * 2.4)) + 226 * t * t, 4 + (j % 6), 0, 7);
          c.fill();
        }
        c.restore();
      }
      if ((wet && age >= 30) || rush || done) {
        box(x + 31, 141, 49, 42, done ? '#126442' : rush ? '#af291e' : '#542508');
        label(done ? '✓' : rush ? '×2' : '☕', x + 55, 162, 25);
      }
      const a = tick - (fast.get(i) ?? -999);
      if (a < 28) {
        const t = a / 28;
        c.save();
        c.translate(215 + (x - 215) * t, 376 - 200 * t - 132 * Math.sin(t * Math.PI));
        c.rotate(t * 6.28);
        box(-36, -28, 72, 56, '#b52e19');
        label('×2', 0, 0, 34);
        c.restore();
      }
    },
    mine({ ctx: c, box, label }: Brush, tick: number, wet: number, rush: number, done: boolean, age: number) {
      light.intensity = !done && rush ? 9 + 8 * Math.sin(tick * 0.29) : 0;
      if (wet && !done) {
        box(83, 651, 261, 40, '#4e210ef5');
        label('Zalana instrukcja • ' + Math.ceil(wet / 60) + ' s', 213, 671, 18, '#ffde9e', 244);
      }
      if (!done && age >= 53) return;
      if (age > 180) return;
      c.save();
      c.globalAlpha = Math.min(1, Math.max(0, ((done ? 180 : 53) - age) / 24));
      for (let j = 0; j < (done ? 120 : 30); j++) {
        const t = (age - (j % 13)) / 60;
        if (t < 0) continue;
        c.save();
        c.translate(713 + Math.sin(j * 2.4) * (235 + (j % 7) * 43) * t, 490 - (330 + (j % 17) * 29) * t + 431 * t * t);
        c.rotate(t * ((j % 11) + 4));
        c.scale(1, Math.cos(j + t * 17));
        c.fillStyle = ['#ffd555', '#f26a48', '#96e9aa', '#fff4d5'][j % 4]!;
        c.fillRect(-6, -10, 12, 20);
        c.restore();
      }
      c.restore();
    },
  };
}
