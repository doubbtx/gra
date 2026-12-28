import type { Brush } from './board.ts';

/** Rysowane od chwili trafienia, także gdy przeglądarka ominęła kilka klatek. */
export function impact({ ctx: c }: Brush, x: number, y: number, age: number, size: number, fire = true) {
  if (age < 0 || age > 125) return;
  const t = age / 60;
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  function cloud(x: number, y: number, r: number, light: string, dark: string) {
    const g = c.createRadialGradient(x - r * 0.18, y - r * 0.22, 0, x, y, r);
    g.addColorStop(0, light);
    g.addColorStop(0.72, dark);
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  if (fire) {
    c.globalAlpha = Math.max(0, 1 - t * 0.5);
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4,
        r = (1 - Math.exp(-4 * t)) * (75 + (i % 5) * 35);
      cloud(Math.cos(a) * r, Math.sin(a) * r * 0.72 - 85 * t, 32 + 68 * t + 12 * (i % 4), '#706359', '#2c2424');
    }
  }
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = Math.max(0, 1 - t * 1.35);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      r = (1 - Math.exp(-6 * t)) * (42 + (i % 5) * 23);
    cloud(Math.cos(a) * r, Math.sin(a) * r * 0.75 - 45 * t, 47 + (i % 3) * 24, '#fff6a2', '#f54206');
  }
  c.globalAlpha = Math.max(0, 1 - t * 2);
  c.strokeStyle = '#ffcb6e';
  c.lineWidth = 7 * (1 - t * 0.7);
  c.beginPath();
  c.arc(0, 0, 490 * t, 0, 7);
  c.stroke();
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 76; i++) {
    const a = i * 2.4,
      v = 260 + ((i * 179) % 590),
      dx = Math.cos(a) * v,
      dy = Math.sin(a) * v - 280;
    c.globalAlpha = Math.max(0, 1 - t * (0.75 + (i % 6) * 0.17));
    c.save();
    c.translate(dx * t, dy * t + 510 * t * t);
    c.rotate(i % 4 ? Math.atan2(dy + 1020 * t, dx) : i + t * 13);
    c.fillStyle = i % 4 ? (i % 2 ? '#fff7b2' : '#ff9222') : '#372927';
    c.fillRect(0, 0, 10 + (i % 18), i % 4 ? 3 : 12);
    c.restore();
  }
  c.restore();
}
