import { gesture } from '../../game/gesture.ts';
import { surprises } from './surprises.ts';
import { impact } from '../../game/impact.ts';
import { desk } from './desk.ts';
import { board } from '../../game/board.ts';
import { BOMB, titles, signs, allowed } from '../sim/online.ts';
const paper = '#ffedbb',
  ink = '#302626',
  brass = '#d5a255',
  red = '#a93027';
export const openBomb = board('bomb', BOMB, ['Klapki', 'Pomyłki'], (world) => {
  const change = desk(world);
  const fx = surprises(world);
  let hits = 0,
    successAt = -100,
    tick = -1,
    book = 0,
    opened = false,
    progress = 0,
    stepAt = -100,
    hadShield = false,
    saved = false;
  const explosions = new Map<number, number>();
  return (brush, s, h) => {
    const { ctx, box, label, name } = brush;
    const p = s.players[h]!,
      m = s.modules[Math.min(p.hits, 3)]!,
      { a, b, kind, code } = m;
    if (s.tick < tick || tick < 0) {
      hits = p.hits;
      successAt = -100;
      explosions.clear();
      opened = false;
      progress = 0;
      stepAt = -100;
      hadShield = p.shield;
      saved = false;
    }
    fx.begin(tick > s.tick || tick < 0);
    tick = s.tick;
    if (hits !== p.hits) {
      successAt = tick;
      hits = p.hits;
    }
    if (p.manual !== opened) {
      opened = p.manual;
      book = tick;
    }
    if (p.progress !== progress) {
      stepAt = tick;
      progress = p.progress;
    }
    if (p.wait === 0) saved = false;
    if (hadShield && !p.shield) saved = true;
    hadShield = p.shield;
    s.players.forEach((q, i) => {
      if (q.boom && !explosions.has(i)) explosions.set(i, tick);
    });
    const age = tick - (explosions.get(h) ?? -999),
      cough = age < 360 && p.wait > 0;
    const shake = age < 38 ? Math.pow(1 - age / 38, 2) : 0;
    const dx = Math.cos(age * 2.7) * shake * 22,
      dy = Math.sin(age * 1.6) * shake * 17;
    change(kind, m.wires, p.progress, dx, dy);
    ctx.save();
    ctx.translate(dx, dy);
    s.players
      .map((_, i) => i)
      .filter((i) => i !== h)
      .forEach((i, j) => {
        const q = s.players[i]!,
          x = 600 + (j - (s.players.length - 2) / 2) * 160;
        const root = world.actor(i, s.tick / 60);
        root.position.set((x - 600) * 0.009, 0.23 + 0.018 * Math.sin(i + s.tick * 0.05), -4.1);
        root.rotation.y = (600 - x) * 0.00092;
        const since = tick - (explosions.get(i) ?? -999);
        root.rotation.x = q.boom
          ? since < 25
            ? -0.65 + since * 0.04
            : 0.34 + 0.15 * Math.sin(tick * 0.26)
          : 0.04 * Math.sin(i + s.tick * 0.036);
        const panic = q.fast > 0 || (!q.boom && q.time < 900);
        const jolt = Math.max(0, 1 - since / 32);
        root.rotation.z = q.done ? 0.13 * Math.sin(tick * 0.17) : q.boom ? -0.16 : panic ? 0.09 * Math.sin(tick * 0.45 + i) : 0;
        root.position.y += q.done ? 0.17 * Math.abs(Math.sin(tick * 0.13)) : 0;
        gesture(
          root,
          q.done
            ? 2.36 + 0.3 * Math.sin(tick * 0.24)
            : jolt * 2 + (panic ? 1.1 + 0.61 * Math.sin(tick * 0.41) : 0.69 + 0.22 * Math.sin(tick * 0.08 + i)),
          since / 43,
          q.boom ? -0.41 : 0,
        );
        fx.rival(brush, i, x, tick, q.coffee, q.fast, q.done);
        impact(brush, x, 180, since, 0.32);
        box(x - 72, 199, 144, 46, '#161b1de8');
        label(name(i), x, 211, 16, paper, 138);
        label(
          q.done ? 'GOTOWE' : q.boom ? 'SADZA' : q.hits + '/4  •  ' + Math.max(0, Math.ceil(q.time / 60)) + ' s',
          x,
          232,
          20,
          q.fast ? '#ff7755' : paper,
        );
        if (!q.done) {
          if (p.charge && allowed(s, i)) {
            box(x - 70, 247, 65, 32, brush.hover === 10 + i ? '#f54721' : red, 10 + i);
            label('×2', x - 37, 263);
          }
          if (!p.used && !q.coffee) {
            box(x + 4, 247, 65, 32, brush.hover === 20 + i ? '#bd7139' : '#724531', 20 + i);
            label('Kawa', x + 36, 263, 16);
          }
        }
      });
    ctx.restore();
    ctx.save();
    ctx.translate(dx, dy);
    const danger = (p.time < 900 || p.fast) && !p.boom && !p.done;
    if (danger) {
      ctx.shadowBlur = 23;
      ctx.shadowColor = '#ff3411';
      box(109, 314, 219, 118, '#761505');
      ctx.shadowBlur = 0;
    }
    label(p.boom ? '½ PKT' : Math.max(0, Math.ceil(p.time / 60)) + ' s', 218, 370, 50, danger ? '#fff1c7' : '#ffd255');
    box(93, 437, 247, 83, '#151616ee');
    label('Klapka ' + Math.min(4, p.hits + 1) + ' / 4', 217, 461, 25);
    for (let i = 0; i < 4; i++) box(107 + i * 57, 482, 49, 6, i < p.hits ? '#69ef9a' : i === p.hits ? '#ffd554' : '#58514a');
    label(p.fast ? 'Zegar ×2   ' + Math.ceil(p.fast / 60) + ' s' : 'Ataki × ' + p.charge, 217, 505, 18, p.fast ? '#ff9b63' : paper);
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
      if (!p.manual && !p.wait && !p.done && brush.hover === i + 1) {
        ctx.strokeStyle = '#ffde75';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(x - 63, 465, 126, 150, 15);
        ctx.stroke();
        box(x - 63, 465, 126, 150, '#ffef9f22');
      }
      ctx.shadowColor = ink;
      ctx.shadowBlur = 5;
      if (kind === 0) {
        for (let j = 0; j < 3; j++) label(v, x, 504 + j * 32, 17, 'white', 28);
      } else label(v, x, kind === 4 ? 565 - i * 68 : 540, kind === 5 ? 21 : 32, 'white', 90);
      ctx.restore();
    });
    if (!p.manual && !p.wait && !p.done) {
      box(360, 626, 725, 45, ink);
      label(
        !p.used && brush.hover >= 20
          ? 'Zalej instrukcję kawą na 6 sekund'
          : brush.hover >= 10 && brush.hover < 20 && p.charge
            ? 'Podwój tempo zegara na 6 sekund'
            : brush.hover > 0 && brush.hover <= opts.length
              ? ['Przetnij przewód nr ', 'Ustaw cyfrę ', 'Wciśnij znak ', 'Zadzwoń ', 'Przesuń wajchę ', ''][kind]! +
                (kind === 0 ? String(brush.hover) : opts[brush.hover - 1]!)
              : p.progress
                ? 'Dobrze! Kontynuuj sekwencję.'
                : p.charge
                  ? 'Kliknij ×2 przy rywalu, żeby przyspieszyć mu zegar.'
                  : 'Najpierw otwórz instrukcję po lewej.',
        720,
        649,
        20,
        p.progress ? '#86f5b2' : paper,
      );
      if (tick - stepAt < 22 && p.progress) label('✓', 1030, 415 - (tick - stepAt), 36, '#96fc9b');
    }
    if (p.manual) {
      ctx.save();
      ctx.translate(333, 605);
      ctx.scale(0.05 + 0.95 * Math.min(1, (tick - book) / 11), 1);
      ctx.translate(-333, -605);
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
        fx.stain(ctx, p.coffee);
        ctx.fillStyle = '#542508ed';
        ctx.beginPath();
        ctx.ellipse(723, 500, 267, 95, -0.2, 0, 7);
        ctx.fill();
        label('Kawa • ' + Math.ceil(p.coffee / 60) + ' s', 720, 500);
      }
      ctx.restore();
    }
    ctx.restore();
    if (p.boom) {
      const soot = ctx.createRadialGradient(620, 390, 220, 620, 390, 690);
      soot.addColorStop(0, 'transparent');
      soot.addColorStop(1, '#130d0adb');
      ctx.fillStyle = soot;
      ctx.fillRect(0, 0, 1200, 720);
    }
    fx.mine(brush, tick, p.coffee, p.fast, p.done, tick - successAt);
    impact(brush, 600, 478, age, 1.65);
    if (age < 100) return;
    if (p.wait || p.done || tick - successAt < 42) {
      const good = p.done || (tick - successAt < 42 && p.wait <= 35);
      const title = p.done ? 'ROZBROJONO' : cough ? 'WYBUCH!' : good ? 'KLAPKA ROZBROJONA' : saved ? 'BEZPIECZNIK' : 'POMYŁKA';
      ctx.save();
      ctx.translate(710, 478);
      ctx.rotate(-0.05);
      box(-340, -79, 680, 158, '#211917f5');
      const colour = good ? '#80f4ac' : '#ff9361';
      ctx.strokeStyle = colour;
      ctx.lineWidth = 4;
      ctx.strokeRect(-330, -69, 660, 138);
      label(title, 0, -23, 41, colour, 628);
      label(
        p.done
          ? p.points + ' pkt'
          : cough
            ? 'Kaszel jeszcze ' + Math.ceil(p.wait / 60) + ' s. Potem grasz za pół punktów.'
            : good
              ? 'Masz przyspieszenie. Wybierz rywala.'
              : saved
                ? 'Bez straty czasu'
                : p.boom
                  ? 'Spróbuj ponownie'
                  : '−8 sekund',
        0,
        33,
        23,
        paper,
        620,
      );
      ctx.restore();
      if (!good && !cough) impact(brush, 750, 588, 90 - p.wait, 0.35, false);
    }
  };
});
