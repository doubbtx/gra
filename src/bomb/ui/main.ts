import { board } from '../../game/board.ts';
import { BOMB, titles, signs, allowed } from '../sim/online.ts';
const paper = '#ffedbb',
  ink = '#302626',
  brass = '#d5a255',
  red = '#a93027';
export const openBomb = board(
  'bomb',
  BOMB,
  ({ ctx, box, label, face }, s, h) => {
    const p = s.players[h]!,
      m = s.modules[Math.min(p.hits, 3)]!,
      { a, b, kind, code } = m;
    box(-10, -10, 1220, 740, '#272e2e');
    for (let i = 0; i < 10; i++) box(-10, 225 + i * 53, 1220, 51, i % 2 ? '#633e2c' : '#583828');
    s.players
      .map((_, i) => i)
      .filter((i) => i !== h)
      .forEach((i, j) => {
        const q = s.players[i]!,
          x = 600 + (j - (s.players.length - 2) / 2) * 160;
        box(x - 75, 80, 150, 182, '#151c20');
        face(i, x, 123, 72);
        label(q.done ? 'GOTOWE' : q.hits + '/4  •  ' + Math.max(0, Math.ceil(q.time / 60)) + ' s', x, 190, 20, q.fast ? '#ff7755' : paper);
        if (!q.done) {
          if (p.charge && allowed(s, i)) {
            box(x - 70, 210, 65, 41, red, 10 + i);
            label('×2', x - 37, 231);
          }
          if (!p.used) {
            box(x + 4, 210, 65, 41, '#724531', 20 + i);
            label('Kawa', x + 36, 231, 16);
          }
        }
      });
    box(67, 282, 1066, 410, '#202321');
    box(80, 292, 1040, 386, '#546355');
    box(103, 316, 230, 106, '#161713');
    label(p.boom ? 'SADZA' : Math.max(0, Math.ceil(p.time / 60)) + ' s', 218, 370, 54, p.fast ? '#ff835b' : '#ffd255');
    label('Klapka ' + Math.min(4, p.hits + 1) + ' / 4', 217, 461, 25);
    label('Przyspieszenia × ' + p.charge, 217, 507, 18);
    box(104, 553, 229, 82, brass, 9);
    label(p.manual ? 'Zamknij' : 'Instrukcja', 218, 594, 23, ink);
    box(357, 315, 736, 341, '#272f2b');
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
    for (const x of [376, 1075])
      for (const y of [334, 636]) {
        ctx.fillStyle = '#959682';
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, 7);
        ctx.fill();
        box(x - 6, y - 2, 12, 4, ink);
      }
    if (kind === 5) {
      ctx.save();
      ctx.translate(481, 526);
      ctx.rotate(p.progress * 1.9);
      ctx.fillStyle = brass;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, 7);
      ctx.fill();
      box(-12, -12, 91, 24, '#7c8079');
      box(56, -17, 34, 34, red);
      ctx.restore();
    }
    opts.forEach((v, i) => {
      const x = 725 + (i - (opts.length - 1) / 2) * 160;
      box(x - 74, 473, 148, 123, '#131711');
      if (kind === 0) {
        box(x - 25, 455, 50, 164, '#bbb69e');
        box(x - 19, 468, 38, 139, [red, '#235696', '#917221'][m.wires[i]!]!, i + 1);
        for (let j = 0; j < 3; j++) label(v, x, 500 + j * 35, 18, 'white', 32);
        return;
      }
      box(x - 71, 479, 142, 107, brass, i + 1);
      label(v, x, 534, kind === 5 ? 24 : 35, ink);
    });
    if (p.manual) {
      box(344, 298, 765, 375, paper);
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
  },
  ['Klapki', 'Pomyłki'],
);
