import { board } from '../../game/board.ts';
import { LIAR, falseCard } from '../sim/online.ts';
const names = ['Szeregowy', 'Sierżant', 'Generał', 'Kucharz'],
  marks = ['★', '❯❯', '★★★', '♨'];
export const openLiar = board(
  'liar',
  LIAR,
  ({ ctx, box, label, face }, s, h) => {
    const me = s.players[h]!,
      play = s.phase === 'play',
      vote = s.phase === 'vote',
      show = !play && !vote;
    const wood = '#351c19',
      gold = '#ffd46d',
      paper = '#fff1cc';
    for (let x = 0; x < 1200; x += 80) box(x, 0, 81, 720, x % 160 ? '#50302a' : '#5d3830');
    const g = ctx.createRadialGradient(600, 365, 45, 600, 365, 610);
    g.addColorStop(0, '#308168');
    g.addColorStop(1, '#0c332e');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#bc8047';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.ellipse(600, 460, 578, 308, 0, 0, 7);
    ctx.fill();
    ctx.stroke();
    const others = s.players.map((_, i) => i).filter((i) => i !== h);
    others.forEach((i, j) => {
      const p = s.players[i]!,
        x = 600 + (j - (others.length - 1) / 2) * 152,
        y = 138 + Math.abs(x - 600) * 0.16;
      const active = me.dead ? me.send === i || me.peek === i : play ? me.plant === i : me.accuse === i;
      box(x - 73, y - 50, 146, 205, active ? '#a45327' : '#21191bd9', 10 + i);
      face(i, x, y, 85);
      label(p.dead ? 'DUCH' : p.pulls + ' / 6', x, y + 80, 17, gold);
      const open = show && s.tick > s.phaseEndsAt - 300 + i * 30;
      label(
        play ? '' : open && s.players.some((q) => q.accuse === i) ? p.pile.map((v) => marks[v]).join(' ') : '▥ '.repeat(p.pile.length),
        x,
        y + 110,
        21,
        open && s.players.some((q) => q.accuse === i) && p.pile.some((v) => falseCard(s, v)) ? '#ff8b79' : paper,
        137,
      );
      label(show && p.accuse >= 0 ? '→ ' + (p.accuse === h ? 'Ty' : others.indexOf(p.accuse) + 1) : String(j + 1), x, y + 137, 16);
    });
    label('KOLEJKA ' + s.round + ' / 6    •    ' + names[s.rank]!.toUpperCase() + '   ' + marks[s.rank], 600, 394, 30, gold);
    label(
      me.dead
        ? vote
          ? 'Wybierz stos, treść szeptu i odbiorcę'
          : 'Duch • podgląd po rozdaniu'
        : play
          ? 'Wybierz do 3 kart' + (me.used ? '' : '  •  Kliknij rywala, by podrzucić ostatnią')
          : vote
            ? 'Kliknij podejrzanego lub przepuść'
            : 'Sprawdzenie kart',
      600,
      436,
      23,
    );
    label(
      'Spust ' +
        me.pulls +
        ' / 6' +
        (play
          ? ''
          : '     Twój stos   ' +
            (show && s.tick > s.phaseEndsAt - 300 + h * 30 ? me.pile.map((v) => marks[v]).join('  ') : '▥ '.repeat(me.pile.length))) +
        (show ? '     Oskarżenia przeciw Tobie: ' + s.players.filter((q) => q.accuse === h).length : ''),
      600,
      474,
      20,
    );
    if (play && !me.dead)
      me.hand.forEach((v, i) => {
        const x = 282 + i * 159,
          y = 534 - (me.chosen.includes(i) ? 35 : 0);
        box(x - 71, y, 142, 171, paper, i + 1);
        label(marks[v]!, x, y + 68, 40, falseCard(s, v) ? wood : '#138568');
        label(names[v]!, x, y + 132, 20, wood);
        if (me.chosen.includes(i)) label(me.plant >= 0 && me.chosen.at(-1) === i ? 'PODRZUT' : '✓', x, y + 23, 17, '#bd3621');
      });
    if (vote && me.dead && me.peek >= 0) {
      label('Podgląd • ' + names[s.players[me.peek]!.pile[0]!], 600, 523);
      ['Prawda', 'Blef'].forEach((t, i) => {
        box(390 + i * 220, 552, 200, 65, +me.lie === i ? gold : paper, 6 + i);
        label(t, 490 + i * 220, 584, 22, wood);
      });
    }
    if (vote) {
      const messages = s.players.filter((p) => p.send === h);
      messages.forEach((p, n) =>
        label('Szept o graczu ' + (others.indexOf(p.peek) + 1) + ' • ' + (p.lie ? 'blef' : 'prawda'), 600, 529 + 27 * n, 22, gold),
      );
    }
    if (!play && !me.dead) {
      ctx.fillStyle = wood;
      ctx.beginPath();
      ctx.arc(190, 546, 85, 0, 7);
      ctx.fill();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        ctx.fillStyle = k < me.pulls ? '#a95a34' : '#121015';
        ctx.beginPath();
        ctx.arc(190 + Math.sin(a) * 52, 546 - Math.cos(a) * 52, 22, 0, 7);
        ctx.fill();
      }
      label('1 / ' + (6 - me.pulls), 190, 546, 16, gold);
      label('Ryzyko', 190, 657, 19);
      if (vote && me.pile.length > me.chosen.length - Number(me.plant >= 0)) label('Ktoś podrzucił Ci kartę!', 955, 520, 20, gold);
    }
  },
  ['Trafne oskarżenia', 'Spust'],
);
