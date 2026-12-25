// Szkic mapy państewek. Pokazuje styl, nie jest jeszcze częścią gry.
import { GENERALS } from '../src/data/generals.ts';
import { drawGeneral, drawHat } from '../src/ui/drawGeneral.ts';
import { C } from '../src/ui/palette.ts';

type P = { x: number; y: number };
type Province = { site: P; shape: Path2D; land: boolean; owner: number; near: number[] };

const W = 1600;
const H = 900;

function noise(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function clip(poly: P[], a: P, b: P): P[] {
  const side = (p: P) => (p.x - (a.x + b.x) / 2) * (b.x - a.x) + (p.y - (a.y + b.y) / 2) * (b.y - a.y);
  const out: P[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp <= 0 !== sq <= 0) {
      const t = sp / (sp - sq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  });
  return out;
}

/** Rozedrgana krawędź. Obie prowincje po bokach liczą ją tak samo, więc granice się pokrywają. */
function wobble(a: P, b: P, depth: number): P[] {
  const key = Math.round(a.x + b.x) * 0.37 + Math.round(a.y + b.y) * 0.91;
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (depth === 0 || length < 14) return [a];
  const forward = a.x < b.x || (a.x === b.x && a.y < b.y) ? 1 : -1;
  const push = (noise(key) - 0.5) * length * 0.28 * forward;
  const mid = {
    x: (a.x + b.x) / 2 - ((b.y - a.y) / length) * push,
    y: (a.y + b.y) / 2 + ((b.x - a.x) / length) * push,
  };
  return [...wobble(a, mid, depth - 1), ...wobble(mid, b, depth - 1)];
}

function buildProvinces(): Province[] {
  const sites: P[] = [];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 9; col++) {
      const n = row * 9 + col;
      sites.push({
        x: (col + 0.5 + (row % 2 ? 0.25 : -0.25) + (noise(n) - 0.5) * 0.55) * (W / 9),
        y: (row + 0.5 + (noise(n + 90) - 0.5) * 0.5) * (H / 6),
      });
    }
  }
  const provinces = sites.map((site, i): Province => {
    let poly: P[] = [{ x: -60, y: -60 }, { x: W + 60, y: -60 }, { x: W + 60, y: H + 60 }, { x: -60, y: H + 60 }];
    for (const other of sites) if (other !== site) poly = clip(poly, site, other);
    const shape = new Path2D();
    poly.flatMap((p, k) => wobble(p, poly[(k + 1) % poly.length]!, 4)).forEach((p, k) => (k ? shape.lineTo(p.x, p.y) : shape.moveTo(p.x, p.y)));
    shape.closePath();
    const dx = (site.x - W / 2) / 690;
    const dy = (site.y - H / 2 - 20) / 350;
    const near = sites
      .map((o, k) => ({ k, d: Math.hypot(o.x - site.x, o.y - site.y) }))
      .filter((o) => o.k !== i && o.d < 235)
      .map((o) => o.k);
    const col = i % 9;
    const row = Math.floor(i / 9);
    const inside = col > 0 && col < 8 && row > 0 && row < 5;
    return { site, shape, land: inside && dx * dx + dy * dy < 1.02 + (noise(i + 40) - 0.5) * 0.3, owner: -1, near };
  });

  // Państwa rosną po kolei od swoich stolic.
  const land = provinces.map((p, i) => (p.land ? i : -1)).filter((i) => i >= 0);
  const capitals = [land[0]!];
  while (capitals.length < 8) {
    capitals.push(land.reduce((best, i) => {
      const gap = (k: number) => Math.min(...capitals.map((c) => Math.hypot(provinces[c]!.site.x - provinces[k]!.site.x, (provinces[c]!.site.y - provinces[k]!.site.y) * 1.3)));
      return gap(i) > gap(best) ? i : best;
    }));
  }
  capitals.forEach((c, owner) => (provinces[c]!.owner = owner));
  for (let round = 0; round < 5; round++) {
    for (let owner = 0; owner < 8; owner++) {
      const free = provinces.findIndex((p) => p.land && p.owner < 0 && p.near.some((n) => provinces[n]!.owner === owner));
      if (free >= 0) provinces[free]!.owner = owner;
    }
  }
  return Object.assign(provinces, { capitals });
}

function tint(hex: string, light: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(v + (255 - v) * light);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

export function drawMap(ctx: CanvasRenderingContext2D): void {
  const provinces = buildProvinces();
  const capitals = (provinces as unknown as { capitals: number[] }).capitals;
  const land = provinces.filter((p) => p.land);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.fillStyle = C.water;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = C.waterLight;
  ctx.lineWidth = 4;
  for (let i = 0; i < 70; i++) {
    const x = noise(i + 200) * W;
    const y = noise(i + 300) * H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 9, y - 9, x + 18, y);
    ctx.quadraticCurveTo(x + 27, y + 9, x + 36, y);
    ctx.stroke();
  }

  // Brzeg: płycizna, gruby tusz i boczna ściana lądu, jak w kartonowej układance.
  for (const [width, color, dy] of [[62, '#7fd0ea', 8], [14, C.ink, 20], [12, '#b0713f', 14], [14, C.ink, 0]] as const) {
    ctx.save();
    ctx.translate(0, dy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    for (const p of land) {
      ctx.stroke(p.shape);
      ctx.fill(p.shape);
    }
    ctx.restore();
  }

  for (const p of land) {
    const general = GENERALS[p.owner]!;
    ctx.save();
    ctx.clip(p.shape);
    ctx.fillStyle = tint(general.uniform, 0.32);
    ctx.fillRect(p.site.x - 200, p.site.y - 200, 400, 400);
    ctx.strokeStyle = tint(general.uniform, 0.08);
    ctx.lineWidth = 20;
    ctx.stroke(p.shape);
    ctx.restore();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3.4;
    ctx.stroke(p.shape);
  }

  const items: { y: number; draw: () => void }[] = [];
  provinces.forEach((p, i) => {
    if (!p.land) return;
    const { x, y } = p.site;
    const general = GENERALS[p.owner]!;
    if (capitals.includes(i)) {
      items.push({ y, draw: () => castle(ctx, x - 26, y + 8, general.uniform) });
      items.push({
        y: y + 30,
        draw: () => {
          ctx.save();
          ctx.translate(x + 38, y + 36);
          shadow(ctx, 0, 2, 26);
          drawGeneral(ctx, general, {
            aimX: 0.2, aimY: 0.5, loaded: true, hideGun: true, walk: 0, sway: 0.12,
            hats: [2, 5, 0, 7, 3].slice(0, (p.owner * 2) % 4).map((n) => GENERALS[n]!),
          });
          ctx.restore();
        },
      });
      return;
    }
    items.push({
      y: y + 10,
      draw: () => {
        // Kapelusz na drągu mówi, czyja to prowincja, także bez rozróżniania kolorów.
        shadow(ctx, x, y + 20, 15);
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(x, y + 20);
        ctx.lineTo(x, y - 14);
        ctx.stroke();
        ctx.strokeStyle = '#c98a4b';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.save();
        ctx.translate(x, y - 12);
        ctx.rotate(0.08);
        drawHat(ctx, general);
        ctx.restore();
      },
    });
    const kind = Math.floor(noise(i + 7) * 3);
    for (let k = 0; k < 3; k++) {
      const ox = x + (k - 1) * 30 + (k === 1 ? 0 : (k - 1) * 14);
      const oy = y + (k === 1 ? 46 : 26 + noise(i + k) * 10);
      items.push({ y: oy, draw: () => (kind === 0 ? tree(ctx, ox, oy) : kind === 1 ? hill(ctx, ox, oy) : house(ctx, ox, oy, k)) });
    }
  });
  items.sort((a, b) => a.y - b.y);
  for (const item of items) item.draw();

  // Rozkaz ataku
  const from = provinces[capitals[0]!]!;
  const targetIndex = from.near.find((n) => provinces[n]!.land && provinces[n]!.owner !== 0) ??
    provinces.findIndex((p, i) => p.land && p.owner !== 0 && p.near.some((n) => provinces[n]!.owner === 0 && i !== n));
  const target = provinces[targetIndex]!;
  const base = provinces[target.near.find((n) => provinces[n]!.owner === 0)!]!;
  const gap = Math.hypot(target.site.x - base.site.x, target.site.y - base.site.y);
  const toward = (d: number) => ({
    x: base.site.x + ((target.site.x - base.site.x) / gap) * d,
    y: base.site.y + ((target.site.y - base.site.y) / gap) * d + 26,
  });
  arrow(ctx, toward(48), toward(gap - 22));

  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.roundRect(24, 22, 304, 92, 16);
  ctx.fill();
  ctx.fillStyle = C.gold;
  ctx.font = '700 32px Corben';
  ctx.fillText('Runda 3 z 8', 46, 66);
  ctx.fillStyle = '#ffffff';
  ctx.font = '500 19px Rubik';
  ctx.fillText('Klopsik wybiera, co zająć', 46, 95);
}

function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = C.shadow;
  ctx.beginPath();
  ctx.ellipse(x + 4, y, r, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
}

function inked(ctx: CanvasRenderingContext2D, fill: string, draw: () => void, width = 2.8): void {
  ctx.beginPath();
  draw();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = width;
  ctx.stroke();
}

function castle(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  shadow(ctx, x, y + 24, 46);
  for (const side of [-1, 1]) {
    inked(ctx, C.stone, () => ctx.rect(x + side * 30 - 11, y - 28, 22, 50));
    inked(ctx, color, () => {
      ctx.moveTo(x + side * 30 - 16, y - 27);
      ctx.lineTo(x + side * 30, y - 60);
      ctx.lineTo(x + side * 30 + 16, y - 27);
      ctx.closePath();
    });
  }
  inked(ctx, C.stone, () => {
    ctx.moveTo(x - 22, y + 24);
    ctx.lineTo(x - 22, y - 16);
    for (let i = 0; i < 5; i++) {
      const left = x - 22 + i * 8.8;
      const top = i % 2 ? y - 16 : y - 25;
      ctx.lineTo(left, top);
      ctx.lineTo(left + 8.8, top);
    }
    ctx.lineTo(x + 22, y + 24);
    ctx.closePath();
  });
  inked(ctx, C.ink, () => {
    ctx.moveTo(x - 8, y + 24);
    ctx.lineTo(x - 8, y + 8);
    ctx.arc(x, y + 8, 8, Math.PI, 0);
    ctx.lineTo(x + 8, y + 24);
    ctx.closePath();
  }, 1);
}

function tree(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  shadow(ctx, x, y, 14);
  inked(ctx, '#8b5a34', () => ctx.rect(x - 3, y - 12, 6, 12), 2.2);
  inked(ctx, C.hedge, () => ctx.arc(x, y - 22, 13, 0, Math.PI * 2));
  ctx.fillStyle = C.hedgeLight;
  ctx.beginPath();
  ctx.arc(x - 4, y - 26, 5, 0, Math.PI * 2);
  ctx.fill();
}

function hill(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  inked(ctx, '#a08aa8', () => {
    ctx.moveTo(x - 24, y);
    ctx.lineTo(x - 2, y - 38);
    ctx.lineTo(x + 24, y);
    ctx.closePath();
  });
  inked(ctx, '#ffffff', () => {
    ctx.moveTo(x - 11, y - 22);
    ctx.lineTo(x - 2, y - 38);
    ctx.lineTo(x + 9, y - 22);
    ctx.lineTo(x + 2, y - 17);
    ctx.lineTo(x - 4, y - 23);
    ctx.closePath();
  }, 2.2);
}

function house(ctx: CanvasRenderingContext2D, x: number, y: number, k: number): void {
  shadow(ctx, x, y, 14);
  inked(ctx, C.stone, () => ctx.rect(x - 10, y - 14, 20, 14), 2.4);
  inked(ctx, k % 2 ? '#e4573d' : '#e88b3a', () => {
    ctx.moveTo(x - 14, y - 13);
    ctx.lineTo(x, y - 27);
    ctx.lineTo(x + 14, y - 13);
    ctx.closePath();
  }, 2.4);
}

function arrow(ctx: CanvasRenderingContext2D, a: P, b: P): void {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = (b.x - a.x) / d;
  const ny = (b.y - a.y) / d;
  const bend = { x: (a.x + b.x) / 2 + ny * 46, y: (a.y + b.y) / 2 - nx * 46 };
  const ex = b.x - bend.x;
  const ey = b.y - bend.y;
  const el = Math.hypot(ex, ey);
  const ux = ex / el;
  const uy = ey / el;
  inked(ctx, C.gold, () => {
    ctx.moveTo(a.x - ny * 9, a.y + nx * 9);
    ctx.quadraticCurveTo(bend.x - ny * 13, bend.y + nx * 13, b.x - ux * 34 - uy * 13, b.y - uy * 34 + ux * 13);
    ctx.lineTo(b.x - ux * 36 - uy * 30, b.y - uy * 36 + ux * 30);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(b.x - ux * 36 + uy * 30, b.y - uy * 36 - ux * 30);
    ctx.lineTo(b.x - ux * 34 + uy * 13, b.y - uy * 34 - ux * 13);
    ctx.quadraticCurveTo(bend.x + ny * 13, bend.y - nx * 13, a.x + ny * 9, a.y - nx * 9);
    ctx.closePath();
  }, 4);
}
