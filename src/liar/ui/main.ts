import { board } from '../../game/board.ts';
import { roomModel, lampModel, tableModel } from '../../assembly/ui/models.ts';
import { put, group, tube, box as block, sign, ball, bake } from '../../ui/kit.ts';
import { PointLight } from 'three';
import { LIAR, falseCard } from '../sim/online.ts';
const names = ['Szeregowy', 'Sierżant', 'Generał', 'Kucharz'],
  marks = ['★', '❯❯', '★★★', '♨'];
const ink = '#341e23',
  gold = '#ffd564',
  paper = '#fff1cd',
  red = '#b62e23';
export const openLiar = board(
  'liar',
  LIAR,
  () => {},
  ['Trafne oskarżenia', 'Spust'],
  (world) => {
    const { camera, scene } = world;
    camera.position.set(0, 3.75, 5.85);
    camera.rotation.x = -0.37;
    camera.updateMatrixWorld();
    scene.add(
      roomModel(),
      tableModel(),
      bake(
        group(
          put(tube(2.62, 2.64, 0.075, '#e1ae48', 'shiny', 64), 0, 0.93, 0),
          put(tube(2.57, 2.57, 0.35, '#15594a', 'matte', 64), 0, 1.005, 0),
        ),
      ),
      put(lampModel().root, 0, 3.82, 0),
      put(new PointLight('#ffbb55', 10, 7), 0, 3.35, 0),
    );
    const deck = sign(0.39, 0.55, red, paper, [['★', 0.38]]);
    const fronts = marks.map((m, i) =>
      sign(0.39, 0.55, paper, i === 3 ? red : ink, [
        [m, 0.24],
        [names[i]!, 0.1],
      ]),
    );
    const seats = Array.from({ length: 7 }, () => {
      const pile = group();
      scene.add(pile);
      const cards = Array.from({ length: 10 }, () => {
        const card = group(deck.clone(), put(group(...fronts.map((f) => f.clone())), 0, 0, -0.003, 0, Math.PI));
        pile.add(card);
        return card;
      });
      return { pile, cards };
    });
    const gun = group(
      put(block(0.19, 0.17, 0.84, '#343441', 'shiny'), 0, 0, -0.16),
      put(block(0.16, 0.18, 0.44, '#743e24'), 0, 0, 0.4, 0, 0.45),
      put(tube(0.17, 0.17, 0.3, '#5d6167', 'shiny', 12), 0, 0.06, 0, Math.PI / 2),
    );
    for (let k = 0; k < 6; k++)
      gun.add(put(ball(0.038, '#e1a742', 'shiny'), Math.sin(k * 1.047) * 0.102, 0.06 + Math.cos(k * 1.047) * 0.102, 0.16));
    scene.add(put(bake(gun), -1.42, 1.36, 0.25, 0, -0.98, 1.57));
    const chips = group();
    for (let j = 0; j < 14; j++)
      for (let n = 0; n < 1 + (j % 5); n++)
        chips.add(
          put(
            tube(0.095, 0.095, 0.037, n % 2 ? paper : j % 2 ? red : '#30519a', 'matte', 14),
            1.03 + (j % 5) * 0.212,
            1.21 + n * 0.039,
            0.03 + Math.floor(j / 5) * 0.22,
          ),
        );
    scene.add(bake(chips));
    return ({ ctx, label, box, name }, s, h) => {
      const me = s.players[h]!,
        play = s.phase === 'play',
        vote = s.phase === 'vote',
        show = !play && !vote;
      const others = s.players.map((_, i) => i).filter((i) => i !== h);
      const t = s.tick / 60;
      seats.forEach(({ pile, cards }, j) => {
        const i = others[j];
        pile.visible = i !== undefined;
        if (i === undefined) return;
        const p = s.players[i]!,
          a = (j / (others.length - 1) - 0.5) * 2.65,
          x = Math.sin(a),
          z = -Math.cos(a);
        const actor = world.actor(i, t),
          active = me.dead ? me.send === i || me.peek === i : play ? me.plant === i : me.accuse === i;
        actor.position.set(x * 3.13, 0.14 + 0.024 * Math.sin(t * 3 + i), z * 3.13);
        actor.rotation.set(p.dead ? 0.98 : 0.04 * Math.sin(t * 2 + i), -a * 0.72, 0, 'YXZ');
        if (p.dead) actor.position.y = 0.35;
        const pos = world.point(x * 2.85, 1.32, z * 2.85);
        const u = pos.x,
          v = pos.y;
        box(u - 68, v - 166, 136, 246, 'transparent', 10 + i);
        box(u - 69, v - 19, 138, 39, active ? gold : '#291c19ed');
        label(name(i), u, v - 6, 17, active ? ink : paper, 125);
        label(
          p.dead
            ? 'DUCH'
            : j +
                1 +
                '   •   ' +
                p.pulls +
                ' / 6' +
                (show && p.accuse >= 0 ? '   → ' + (p.accuse === h ? 'Ty' : others.indexOf(p.accuse) + 1) : ''),
          u,
          v + 11,
          14,
          active ? ink : gold,
        );
        pile.position.set(x * 2.14, 1.31, z * 2.14);
        pile.rotation.y = -a * 0.55;
        const age = s.tick - (s.phaseEndsAt - 300 + i * 30),
          reveal = show && s.players.some((q) => q.accuse === i);
        cards.forEach((card, k) => {
          card.visible = k < p.pile.length;
          if (!card.visible) return;
          const flip = reveal ? Math.max(0, Math.min(1, age / 18)) : 0;
          card.position.set((k - (p.pile.length - 1) / 2) * 0.17, 0.012 * k + 0.25 * Math.sin(flip * Math.PI), 0);
          card.rotation.set(-1.06, flip * Math.PI, (k - 1) * -0.08);
          card.children[1]!.children.forEach((f, n) => (f.visible = n === p.pile[k]));
        });
      });
      const mid = world.point(0, 1.25, 0);
      box(437, mid.y - 32, 326, 68, '#142d27eb');
      label('KOLEJKA  ' + s.round + ' / 6', 600, mid.y - 14, 16, gold);
      label(marks[s.rank] + '  ' + names[s.rank]!.toUpperCase(), 600, mid.y + 13, 26);
      const tip = me.dead
        ? vote
          ? 'Wybierz stos, treść szeptu i odbiorcę'
          : 'Duch • podgląd po rozdaniu'
        : play
          ? 'Wybierz do 3 kart' + (me.used ? '' : '  •  Kliknij rywala, by podrzucić ostatnią')
          : vote
            ? 'Kliknij podejrzanego lub przepuść'
            : 'Sprawdzenie kart';
      box(249, 441, 702, 42, '#241918ed');
      label(tip, 600, 462, 21, paper, 677);
      if (play && !me.dead)
        me.hand.forEach((v, i) => {
          const picked = me.chosen.includes(i),
            x = 600 + (i - 2) * 153,
            y = 606 + (i - 2) * (i - 2) * 5 - (picked ? 45 : 0) + Math.max(0, 1 - (540 - s.phaseEndsAt + s.tick) / 22) * 240;
          box(x - 75, y - 107, 150, 239, 'transparent', i + 1);
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate((i - 2) * 0.105);
          ctx.shadowBlur = 14;
          ctx.shadowColor = '#210d0c';
          box(-78, -104, 156, 223, picked ? gold : paper);
          ctx.shadowBlur = 0;
          const color = falseCard(s, v) ? red : '#106252';
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.strokeRect(-69, -95, 138, 201);
          label(picked ? (me.plant >= 0 && me.chosen.at(-1) === i ? 'PODRZUT' : '✓') : i + 1, 0, -72, 20, color);
          label(marks[v]!, 0, -5, 51, color, 129);
          label(names[v]!, 0, 46, 21, ink, 132);
          ctx.restore();
        });
      else {
        box(0, 492, 1200, 228, '#211613db');
        label('Spust ' + me.pulls + ' / 6', 160, 544, 24, gold);
        label(me.dead ? 'Duch' : 'Ryzyko 1 / ' + (6 - me.pulls), 160, 587);
        label('Twój stos   ' + (show ? me.pile.map((v) => marks[v]).join('   ') : '▥ '.repeat(me.pile.length)), 600, 526, 25);
        if (show) label('Oskarżenia przeciw Tobie: ' + s.players.filter((q) => q.accuse === h).length, 600, 589);
        if (vote && me.dead && me.peek >= 0) {
          label('Podgląd • ' + names[s.players[me.peek]!.pile[0]!], 600, 568);
          ['Prawda', 'Blef'].forEach((v, i) => {
            box(390 + i * 220, 607, 200, 65, +me.lie === i ? gold : paper, 6 + i);
            label(v, 490 + i * 220, 640, 22, ink);
          });
        }
        if (vote && !me.dead) {
          if (me.pile.length > me.chosen.length - Number(me.plant >= 0)) label('Ktoś podrzucił Ci kartę!', 969, 539, 19, gold);
          s.players
            .filter((p) => p.send === h)
            .forEach((p, n) =>
              label('Szept o graczu ' + (others.indexOf(p.peek) + 1) + ' • ' + (p.lie ? 'blef' : 'prawda'), 600, 562 + 23 * n, 20, gold),
            );
        }
      }
    };
  },
);
