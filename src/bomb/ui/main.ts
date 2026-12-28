import { desk } from './desk.ts';
import { board } from '../../game/board.ts';
import { BOMB, titles, signs, allowed } from '../sim/online.ts';
const paper = '#ffedbb',
  ink = '#302626',
  brass = '#d5a255',
  red = '#a93027';
export const openBomb = board(
  'bomb',
  BOMB,
  () => {},
  ['Klapki', 'Pomyłki'],
  (world) => {
    const change = desk(world);
    return ({ ctx, box, label, name }, s, h) => {
      const p = s.players[h]!,
        m = s.modules[Math.min(p.hits, 3)]!,
        { a, b, kind, code } = m;
      change(kind, m.wires, p.progress);
      s.players
        .map((_, i) => i)
        .filter((i) => i !== h)
        .forEach((i, j) => {
          const q = s.players[i]!,
            x = 600 + (j - (s.players.length - 2) / 2) * 160;
          const root = world.actor(i, s.tick / 60);
          root.position.set((x - 600) * 0.009, 0.23 + 0.018 * Math.sin(i + s.tick * 0.05), -4.1);
          root.rotation.y = (600 - x) * 0.00092;
          root.rotation.x = q.boom ? 0.54 : 0.04 * Math.sin(i + s.tick * 0.036);
          box(x - 72, 199, 144, 46, '#161b1de8');
          label(name(i), x, 211, 16, paper, 138);
          label(
            q.done ? 'GOTOWE' : q.hits + '/4  •  ' + Math.max(0, Math.ceil(q.time / 60)) + ' s',
            x,
            232,
            20,
            q.fast ? '#ff7755' : paper,
          );
          if (!q.done) {
            if (p.charge && allowed(s, i)) {
              box(x - 70, 247, 65, 32, red, 10 + i);
              label('×2', x - 37, 263);
            }
            if (!p.used) {
              box(x + 4, 247, 65, 32, '#724531', 20 + i);
              label('Kawa', x + 36, 263, 16);
            }
          }
        });
      label(p.boom ? 'SADZA' : Math.max(0, Math.ceil(p.time / 60)) + ' s', 218, 370, 54, p.fast ? '#ff835b' : '#ffd255');
      box(93, 437, 247, 83, '#151616ee');
      label('Klapka ' + Math.min(4, p.hits + 1) + ' / 4', 217, 461, 25);
      label('Przyspieszenia × ' + p.charge, 217, 507, 18);
      box(88, 541, 243, 97, 'transparent', 9);
      label(p.manual ? 'Zamknij' : 'Instrukcja', 218, 594, 23, ink);

      label(titles[kind]!.toUpperCase() + '   •   NR ' + a + b + code, 725, 361, 28);
      const stamp = ['Brąz', 'Srebro', 'Złoto', 'Platyna'][a]!;
      const opts = [m.wires.map((v) => ['///', '•••', '+++'][v]!), ['0', '1', '2', '3'], signs, ['Dzwoń'], ['↓', '↑'], ['Obróć', 'Puść']][
        kind
      ]!;
      label(
        [
          'Przetnij jeden przewód',
          'Wybierz cyfrę',
          'Rząd ' + (a + 1) + '    •    ' + p.progress + '/4',
          'Patrz na sekundy',
          Array.from({ length: 4 }, (_, i) => (i === a || i === b ? '◉' : '○')).join('   ') + '   •   Wajcha ' + (p.progress + 1),
          stamp + '   •   Obroty ' + p.progress,
        ][kind]!,
        725,
        424,
        24,
        brass,
      );
      opts.forEach((v, i) => {
        const x = 725 + (i - (opts.length - 1) / 2) * 160;
        box(x - 72, 461, 144, 158, 'transparent', i + 1);
        ctx.save();
        ctx.shadowColor = ink;
        ctx.shadowBlur = 5;
        if (kind === 0) {
          for (let j = 0; j < 3; j++) label(v, x, 504 + j * 32, 17, 'white', 28);
        } else label(v, x, kind === 4 ? 565 - i * 68 : 540, kind === 5 ? 21 : 32, 'white', 90);
        ctx.restore();
      });
      if (p.manual) {
        box(327, 285, 806, 410, '#492820');
        for (let j = 5; j >= 0; j--) box(344 + j * 2, 298 + j * 3, 765, 375, j % 2 ? '#b39a69' : paper);
        for (let i = 0; i < 8; i++) {
          box(332, 320 + i * 45, 40, 9, ink);
          box(332, 318 + i * 45, 40, 5, brass);
        }
        box(400, 385, 642, 3, red);
        label('§ ' + (kind + 1) + '   /   ' + titles[kind], 722, 352, 34, red);
        const lines = [
          [
            'Dokładnie dwa /// ? Tnij ostatni ///.',
            'W przeciwnym razie bez ••• tnij drugi.',
            'Jeśli żaden warunek nie pasuje, tnij nr ' + (a + 1) + '.',
          ],
          ['Sprawdź ostatnią cyfrę numeru seryjnego.', 'Parzysta → ustaw środkową cyfrę.', 'Nieparzysta → ustaw pierwszą.'],
          Array.from(
            { length: 4 },
            (_, r) => r + 1 + '     ' + Array.from({ length: 4 }, (_, k) => signs[(r + k * (b % 2 ? 3 : 1)) % 4]).join('    '),
          ),
          ['Dzwoń, gdy ostatnia cyfra sekund to ' + code + '.', 'Po wybuchu dzwoń od razu.'],
          ['Od lewej. Przy ◉ w górę, przy ○ w dół.', 'Jeśli numer seryjny jest nieparzysty,', 'wszystko odwrotnie.'],
          ['Brąz 1 • Srebro 2 • Złoto 3 • Platyna 4', 'Nieparzysty numer oznacza dodatkowy obrót.', 'Na końcu puść korbę.'],
        ][kind]!;
        lines.forEach((v, i) => label(v, 720, 421 + i * 54, 25, ink, 707));
        if (p.coffee) {
          ctx.fillStyle = '#542508ed';
          ctx.beginPath();
          ctx.ellipse(723, 500, 267, 95, -0.2, 0, 7);
          ctx.fill();
          label('Kawa • ' + Math.ceil(p.coffee / 60) + ' s', 720, 500);
        }
      }
      if (p.done || p.wait > 35) {
        box(350, 310, 750, 350, '#221d19f9');
        label(p.done ? 'Rozbrojono!' : p.boom ? 'Kaszel…' : 'Błąd!', 720, 470, 40);
      }
    };
  },
);
