import { board } from '../../game/board.ts';
import { PLANES, clouds, cables, hidden, kitchen, dist } from '../sim/online.ts';
const colors = ['#cd3422', '#2584cb', '#e78429', '#834a99', '#af3767', '#198874', '#405aab', '#85604d'];
const ink = '#202638',
  paper = '#ffedc5';
export const openPlanes = board(
  'planes',
  PLANES,
  ({ ctx: c, box, label }, s, h) => {
    const me = s.players[h]!,
      { dx, dz, dy } = me;
    const horizon = 310 + dy * 460;
    const sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#468ec3');
    sky.addColorStop(1, '#ffefcc');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1200, 720);
    c.fillStyle = '#92aa69';
    c.fillRect(0, horizon, 1200, 720);
    function project(x: number, y: number, z: number) {
      const a = x - me.x,
        b = z - me.z,
        d = 62 + a * dx + b * dz;
      return { x: 600 + ((a * dz - b * dx) * 520) / d, y: horizon + ((me.y + 22 - dy * 62 - y) * 520) / d, d };
    }
    function oval(x: number, y: number, w: number, r: number, color: string) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, w, r, 0, 0, 7);
      c.fill();
    }
    function poly(color: string, ...pts: number[][]) {
      c.beginPath();
      for (const [x = 0, y = 0] of pts) c.lineTo(x, y);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    function line(x: number, y: number, a: number, b: number, color: string, w: number) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(a, b);
      c.stroke();
    }
    for (let i = -13; i <= 13; i++)
      for (let j = -13; j <= 13; j++) {
        const x = i * 90,
          z = j * 90,
          p = project(x, 0, z);
        if (p.d < 110 || p.x < -500 || p.x > 1700) continue;
        const field = [
          [-45, -45],
          [45, -45],
          [45, 45],
          [-45, 45],
        ].map(([a = 0, b = 0]) => {
          const t = project(x + a, 0, z + b);
          return [t.x, t.y];
        });
        poly(['#96ae60', '#c7b864', '#80a45f', '#afba75', '#94af70'][Math.abs(31 * i + j * 13) % 5]!, ...field);
        if ((i + j) % 3 === 0) {
          const u = 520 / p.d;
          for (let k = 0; k < 6; k++) oval(p.x + u * k * 6, p.y - u * (3 + (k % 3)), u * 5, u * (9 - (k % 3)), '#41654d');
        }
      }
    for (let i = 0; i < 100; i++) {
      const a = i * 0.06283,
        p = project(490 * Math.sin(a), 0, 490 * Math.cos(a));
      if (p.d > 25) oval(p.x, p.y, 2400 / p.d, 2400 / p.d, '#ffecab');
    }
    for (const t of [...cables, kitchen]) {
      if (t === kitchen && s.refill) continue;
      const a = project(t.x, t.y, t.z),
        b = project(t.x, 0, t.z);
      if (a.d < 20) continue;
      const k = 520 / a.d;
      line(a.x, a.y, b.x, b.y, ink, Math.max(1, k));
      oval(a.x, a.y, 14 * k, 18 * k, t === kitchen ? paper : '#ab4a32');
      oval(a.x - 4 * k, a.y - 5 * k, 4 * k, 8 * k, '#ffffff66');
      if (t === kitchen && !s.refill) label('MĄKA', a.x, a.y, 18, ink);
    }
    for (const t of clouds) {
      const a = project(t.x, t.y, t.z);
      if (a.d > 50)
        for (let i = -3; i <= 3; i++) oval(a.x + (i * 8500) / a.d, a.y + (Math.cos(i) * 7400) / a.d, 18500 / a.d, 15200 / a.d, '#fffdf4be');
    }
    for (const b of s.shots) {
      const a = project(b.x, b.y, b.z),
        t = project(b.x - b.dx, b.y - b.dy, b.z - b.dz);
      if (a.d > 10 && t.d > 10) line(a.x, a.y, t.x, t.y, '#ffed75', 4);
    }
    function aircraft(i: number) {
      const p = s.players[i]!,
        a = project(p.x, p.y, p.z),
        own = i === h;
      if ((p.fall && p.fall <= 180) || (!own && (a.d < 28 || hidden(p) || hidden(me)))) return;
      const k = 520 / a.d,
        color = colors[i]!;
      if (!own) {
        label('▼  ' + Math.round(dist(me, p)) + ' m', a.x, a.y - 17 * k - 15, 16, ink);
      }
      c.save();
      c.translate(a.x, a.y);
      c.scale(k, k);
      p.lost.forEach((when, j) => {
        const age = s.tick - when;
        if (age < 0 || age > 85) return;
        c.save();
        c.translate((j === 2 || j === 0 ? -1 : 1) * (11 + age * 0.72), age * age * 0.018);
        c.rotate(age * 0.18);
        box(-8, -2, 16, 4, color);
        box(3, -2, 2, 4, paper);
        c.restore();
      });
      c.rotate(p.bank * 0.65 + (p.roll > 245 ? ((300 - p.roll) * Math.PI) / 27 : 0) + (p.fall ? s.tick * 0.09 : 0));
      const side = p.dx * dz - p.dz * dx;
      if (!p.hp[0] || p.fall) for (let j = 0; j < 10; j++) oval(j * 1.6, -j * 2, 3 + j * 0.4, 3 + j * 0.4, '#35292680');
      for (const sign of [-1, 1]) {
        if (!p.hp[sign < 0 ? 2 : 3]) continue;
        c.save();
        c.scale(sign, 1);
        for (const x of [7, 17]) {
          line(x, -7, x - 1, 2, ink, 0.55);
          line(x, -7, x + 2, 2, ink, 0.48);
        }
        for (const y of [2, -7]) {
          box(0, y - 1.6, 22, 3.8, ink);
          box(0, y - 1.8, 21.8, 3.1, color);
          box(15, y - 1.8, 2.1, 3.1, paper);
          box(18, y - 1.8, 0.7, 3.1, paper);
        }
        c.restore();
      }
      const nose = side * 12,
        tail = -side * 11;
      if (p.hp[0]) {
        c.save();
        c.translate(nose, -3);
        c.rotate(s.tick * 0.75);
        box(-0.6, -8, 1.2, 16, '#29202abb');
        c.restore();
      }
      line(nose, -3, tail, 5, ink, 6);
      line(nose, -3, tail, 5, color, 5);
      oval(0, -2, 3.6, 4.2, ink);
      oval(0, -3, 2.9, 2.9, '#a9d8da');
      oval(-0.3, -1, 2, 2, '#67412d');
      box(-2.2, -2.5, 4.4, 0.8, paper);
      if (p.hp[1]) {
        box(tail - 7, 4, 14, 2.3, color);
        box(tail - 1, -1, 2, 8, ink);
        box(tail - 0.8, -0.7, 1.6, 5, paper);
        box(tail - 0.8, 1, 1.6, 1.6, color);
      }
      c.restore();
    }
    s.players
      .map((_, i) => i)
      .sort((a, b) => dist(me, s.players[b]!) - dist(me, s.players[a]!))
      .forEach((i) => {
        if (i !== h) aircraft(i);
      });
    if (hidden(me)) box(-1, -1, 1202, 722, '#fffef1e6');
    aircraft(h);
    const y = 310 + dy * 460 + ((22 - dy * 62 - 180 * dy) * 520) / 242;
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(600, y, 15, 0, 7);
    c.stroke();
    line(578, y, 622, y, ink, 2);
    line(600, y - 22, 600, y + 22, ink, 2);
    if (me.dust) for (let i = 0; i < 28; i++) oval(600 + 300 * Math.sin(i), 360 + 210 * Math.cos(i * 13), 120, 80, '#ffffe8e0');
    box(28, 565, 325, 125, ink);
    label(Math.floor(me.y) + ' m   •   ' + Math.round(me.speed * 216) + ' km/h', 190, 593, 23);
    ['Silnik', 'Ogon', 'L', 'P', 'Kabina'].forEach((t, i) => {
      const hp = me.hp[i]!;
      label(t, 65 + i * 62, 635, 16, hp ? paper : '#ff6141');
      box(42 + i * 62, 654, 46, 9, hp > 1 ? '#82d895' : hp ? '#ffbf57' : '#d43c31');
    });
    box(850, 565, 320, 125, ink);
    label(me.jam ? 'Przegrzanie!' : 'LPM • karabin', 1010, 590, 19);
    box(878, 610, 264, 12, '#42383c');
    box(878, 610, Math.min(264, me.heat * 2.64), 12, '#ff9b37');
    label(me.bag ? 'F • Zrzuć mąkę' : me.roll ? 'Beczka za ' + Math.ceil(me.roll / 60) + ' s' : 'Spacja • Beczka', 1010, 655, 20);
    oval(1085, 175, 91, 91, '#152932be');
    for (const p of s.players)
      if (!hidden(p) && !hidden(me) && !p.fall) {
        const x = p.x - me.x,
          z = p.z - me.z,
          k = Math.min(0.14, 80 / Math.max(1, Math.hypot(x, z)));
        oval(1085 + k * (x * dz - z * dx), 175 - k * (x * dx + z * dz), 5, 5, p === me ? paper : '#ff6d45');
      }
    label(
      me.fall
        ? me.fall > 180
          ? 'Taranuj wrakiem!'
          : 'Nowy samolot za ' + Math.ceil(me.fall / 60)
        : Math.hypot(me.x, me.z) > 455
          ? 'Wiatr zawraca!'
          : 'W / S  •  Gaz',
      600,
      655,
      22,
      ink,
    );
  },
  ['Zestrzelenia', 'Upadki'],
);
