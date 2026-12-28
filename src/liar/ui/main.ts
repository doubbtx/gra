import { gesture } from '../../game/gesture.ts';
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
export const openLiar = board('liar', LIAR, ['Trafne oskarżenia', 'Spust'], (world) => {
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
    const fan = group();
    for (let k = -2; k <= 2; k++) fan.add(put(deck.clone(), k * 0.105, -k * k * 0.019, 0.01 * k, -0.26, 0, -k * 0.18));
    scene.add(fan);
    return { pile, cards, fan };
  });
  const gun = group(
    put(block(0.19, 0.17, 0.84, '#343441', 'shiny'), 0, 0, -0.16),
    put(block(0.16, 0.18, 0.44, '#743e24'), 0, 0, 0.4, 0, 0.45),
    put(tube(0.17, 0.17, 0.3, '#5d6167', 'shiny', 12), 0, 0.06, 0, Math.PI / 2),
  );
  for (let k = 0; k < 6; k++)
    gun.add(put(ball(0.038, '#e1a742', 'shiny'), Math.sin(k * 1.047) * 0.102, 0.06 + Math.cos(k * 1.047) * 0.102, 0.16));
  const revolver = bake(gun);
  scene.add(revolver);
  const beam = new PointLight('#ffce72', 0, 4);
  scene.add(beam);
  let score = 0,
    round = 0,
    last = -1;
  const lifts = new Map<number, number>();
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
    if (round !== s.round || last > s.tick) {
      score = me.points;
      round = s.round;
    }
    last = s.tick;
    const others = s.players.map((_, i) => i).filter((i) => i !== h);
    const t = s.tick / 60;
    const elapsed = s.tick - s.phaseEndsAt + (play ? 540 : vote ? 420 : 300);
    const revealed = s.players.map((_, i) => i).filter((i) => show && elapsed > 30 * i && s.players.some((q) => q.accuse === i));
    const focus = revealed.at(-1) ?? -1,
      age = focus < 0 ? 999 : elapsed - 30 * focus;
    const pileNow = s.players[focus]?.pile ?? [],
      fake = pileNow.some((v) => falseCard(s, v));
    const pulls = (i: number) => focus >= 0 && (fake ? i === focus : s.players[i]!.accuse === focus);
    const recoil = Math.sin(Math.PI * Math.min(1, Math.max(0, (age - 14) / 15)));
    const spin = vote ? Math.min(1, elapsed / 42) : 1;
    revolver.position.set(-1.48, 1.36 + recoil * 0.35, 0.27);
    revolver.rotation.set(-recoil * 0.42, -0.98 + Math.PI * 2 * (1 - spin) ** 2, 1.57);
    if (!play || elapsed < 3) lifts.clear();
    beam.intensity = 0;
    const judged = focus >= 0 && age >= 14;
    const victims = s.players.flatMap((p, i) => (pulls(i) && p.dead ? [i] : []));
    const accusers = s.players.flatMap((p, i) => (focus >= 0 && p.accuse === focus ? [i === h ? 'Ty' : name(i)] : []));
    const pending = s.players.some((p) => p.accuse >= 0);
    const judge = focus === h ? 'Twój stos' : focus < 0 ? '' : name(focus);
    seats.forEach(({ pile, cards, fan }, j) => {
      const i = others[j];
      fan.visible = false;
      pile.visible = i !== undefined;
      if (i === undefined) return;
      const p = s.players[i]!,
        a = ((others.length === 1 ? 0.5 : j / (others.length - 1)) - 0.5) * 2.65,
        x = Math.sin(a),
        z = -Math.cos(a);
      const actor = world.actor(i, t),
        active = show ? focus === i : me.dead ? me.send === i || me.peek === i : play ? me.plant === i : me.accuse === i;
      actor.position.set(x * 3.13, 0.14 + 0.024 * Math.sin(t * 3 + i), z * 3.13);
      const scared = pulls(i) && age < 30,
        knocked = p.dead && !(scared && !judged);
      const startle = scared ? recoil : 0;
      const cheer = judged && fake && p.accuse === focus && !knocked;
      const glance = show && focus >= 0 && !active ? Math.sign(others.indexOf(focus) - j) * 0.39 : Math.sin(t * 1.7 + i * 2) * 0.13;
      const nerves = active ? 0.08 * Math.sin(16 * t) : 0;
      const deal = vote ? Math.max(0, 1 - elapsed / 22) : play ? 1 : 0;
      actor.rotation.set(
        knocked ? 0.43 : active ? 0.14 + nerves : 0.035 * Math.sin(t * 3 + i),
        -a * 0.72 + glance,
        knocked ? 0.34 : startle * 0.36,
        'YXZ',
      );
      actor.position.y += startle * 0.36 + (cheer ? 0.15 * Math.abs(Math.sin(t * 12)) : 0);
      if (knocked) actor.position.y += 0.13 * Math.sin(t * 4 + i);
      gesture(
        actor,
        knocked ? 0.18 : cheer ? 1.98 + 0.35 * Math.sin(15 * t) : 0.82 * deal + startle * 1.7 + 0.23 * Math.sin(t * 4 + i),
        scared ? (age - 14) / 16 : 0,
        knocked ? -0.53 : nerves,
      );
      fan.visible = deal > 0 && !knocked;
      fan.position.set(x * (2.29 + deal * 0.13), 1.33 + 0.28 * deal + 0.035 * Math.sin(t * 4 + i), z * (2.29 + deal * 0.13) + 0.17);
      fan.rotation.set(-1.28 * (1 - deal), -a, 0.06 * Math.sin(t * 4 + i), 'YXZ');
      if (active) {
        beam.position.set(x * 2.15, 2.4, z * 2.15 + 0.45);
        beam.intensity = show ? 4.7 : 2.6;
      }
      const pos = world.point(x * 2.85, 1.32, z * 2.85);
      const u = pos.x,
        v = pos.y;
      if (knocked || active || cheer) {
        ctx.save();
        ctx.translate(u, v - 138 + 5 * Math.sin(t * 6 + i));
        if (knocked) {
          ctx.strokeStyle = gold;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 39, 9, -0.15, 0, 7);
          ctx.stroke();
        } else if (cheer) {
          box(-33, -18, 66, 34, ink);
          label('+2', 0, 0, 24, gold);
        } else {
          for (let k = -1; k <= 1; k++) {
            ctx.save();
            ctx.rotate(k * 0.63);
            box(-4, -31, 8, 21, gold);
            ctx.restore();
          }
        }
        ctx.restore();
      }
      box(u - 68, v - 166, 136, 246, 'transparent', 10 + i);
      box(u - 69, v - 24, 138, 48, active ? gold : '#291c19f5');
      label(name(i), u, v - 10, 19, active ? ink : paper, 125);
      label(
        p.dead
          ? 'DUCH'
          : revealed.includes(i) && (focus !== i || age >= 14)
            ? p.pile.some((v) => falseCard(s, v))
              ? 'BLEF'
              : 'PRAWDA'
            : vote
              ? 'Karty: ' + p.pile.length + ' • ' + p.pulls + '/6'
              : 'Spust ' + p.pulls + '/6',
        u,
        v + 11,
        16,
        active ? ink : gold,
        126,
      );
      const slide = vote ? Math.max(0, 1 - elapsed / 26) : 0;
      pile.position.set(x * (2.14 + 0.7 * slide), 1.31 + 0.32 * Math.sin(slide * Math.PI), z * (2.14 + 0.7 * slide));
      if (vote && me.plant === i && slide > 0) {
        ctx.save();
        ctx.translate(u + (600 - u) * slide, v + 60 + (540 - v) * slide - 130 * Math.sin(slide * Math.PI));
        ctx.rotate(slide * 4);
        box(-34, -46, 68, 92, paper);
        box(-29, -41, 58, 82, red);
        label('★', 0, 0, 29, gold);
        ctx.restore();
      }
      pile.rotation.y = -a * 0.55;
      const cardAge = s.tick - (s.phaseEndsAt - 300 + i * 30),
        reveal = show && s.players.some((q) => q.accuse === i);
      cards.forEach((card, k) => {
        card.visible = k < p.pile.length;
        if (!card.visible) return;
        const flip = reveal ? Math.max(0, Math.min(1, cardAge / 18)) : 0;
        card.position.set((k - (p.pile.length - 1) / 2) * 0.17, 0.012 * k + 0.25 * Math.sin(flip * Math.PI), 0);
        card.rotation.set(-1.06, flip * Math.PI, (k - 1) * -0.08);
        card.children[1]!.children.forEach((f, n) => (f.visible = n === p.pile[k]));
      });
    });
    const mid = world.point(0, 1.25, 0);
    box(437, mid.y - 57, 326, 68, '#142d27eb');
    label('KOLEJKA  ' + s.round + ' / 6', 600, mid.y - 39, 16, gold);
    label(marks[s.rank] + '  ' + names[s.rank]!.toUpperCase(), 600, mid.y - 12, 26);
    const tip = show
      ? focus < 0
        ? pending
          ? 'Za chwilę odkrycie kart'
          : me.pile.some((v) => falseCard(s, v))
            ? 'Blef przeszedł! +2 za każdą fałszywą kartę'
            : 'Nikt nie oskarża. +1 za każdą prawdziwą kartę'
        : !judged
          ? 'Sprawdzamy • ' + judge
          : victims.length
            ? 'Odpadają: ' + victims.map((i) => (i === h ? 'Ty' : name(i))).join(', ')
            : pulls(h)
              ? 'Klik! Tym razem masz szczęście.'
              : fake && me.accuse === focus
                ? 'Masz go! +2 za trafne oskarżenie'
                : fake
                  ? 'Blef wykryty! Pusta komora.'
                  : 'Niewinny! Oskarżyciele trafili na pustą komorę.'
      : me.dead
        ? vote
          ? 'Wybierz stos, treść szeptu i odbiorcę'
          : 'Duch • podgląd po rozdaniu'
        : play
          ? (me.chosen.length ? 'Wybrano ' + me.chosen.length + ' / 3' : 'Wybierz do 3 kart') +
            (me.used ? '' : me.plant >= 0 ? '   •   Podrzut → ' + name(me.plant) : '   •   Kliknij rywala, by podrzucić ostatnią')
          : vote
            ? me.accuse >= 0
              ? 'Oskarżasz: ' + name(me.accuse) + '   •   Kliknij ponownie, by cofnąć'
              : 'Kliknij podejrzanego lub przepuść'
            : 'Sprawdzenie kart';
    box(249, 417, 702, 42, '#241918ed');
    label(tip, 600, 438, 21, paper, 677);
    if (play && !me.dead)
      me.hand.forEach((v, i) => {
        const picked = me.chosen.includes(i);
        if (picked && !lifts.has(i)) lifts.set(i, s.tick);
        if (!picked) lifts.delete(i);
        const lift = picked ? 1 - Math.max(0, 1 - (s.tick - lifts.get(i)!) / 9) ** 3 : 0;
        const deal = Math.max(0, 1 - Math.max(0, elapsed - i * 4) / 22) ** 2;
        const x = 600 + (i - 2) * 153,
          y = 606 + (i - 2) * (i - 2) * 5 - lift * 29 + deal * 250;
        box(x - 75, y - 107, 150, 239, 'transparent', i + 1);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((i - 2) * 0.105 - deal * 0.7);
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
      const risk = me.dead ? 'DUCH' : 'Ryzyko 1 / ' + (6 - me.pulls);
      label(risk, 148, 530, 23, gold);
      ctx.save();
      ctx.translate(148, 616);
      ctx.rotate((spin - 1) * Math.PI * 2 + (me.pulls * Math.PI) / 3);
      for (const [radius, color] of [
        [63, '#b68546'],
        [59, '#504144'],
        [12, gold],
      ] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, 7);
        ctx.fill();
      }
      for (let j = 0; j < 6; j++) {
        ctx.rotate(Math.PI / 3);
        ctx.fillStyle = j < me.pulls ? '#a48157' : '#20151b';
        ctx.beginPath();
        ctx.arc(0, -38, 15, 0, 7);
        ctx.fill();
        if (j >= me.pulls) label('?', 0, -38, 18, gold);
      }
      ctx.restore();
      if (show && focus >= 0) {
        label(accusers.join(', ') + ' → ' + judge, 550, 520, 23, gold, 512);
        label('Zdobywasz w rozdaniu: +' + (me.points - score), 550, 698, 18, paper);
        pileNow.forEach((v, k) => {
          const flip = Math.min(1, age / 14);
          ctx.save();
          ctx.translate(550 + (k - (pileNow.length - 1) / 2) * Math.min(93, 490 / pileNow.length), 613 - 17 * Math.sin(flip * Math.PI));
          ctx.scale(Math.max(0.02, Math.abs(Math.cos(flip * Math.PI))), 1);
          box(-43, -60, 86, 120, paper);
          if (flip < 0.5) {
            box(-38, -55, 76, 110, red);
            label('★', 0, 0, 32, gold);
          } else {
            const color = falseCard(s, v) ? red : '#106252';
            label(marks[v]!, 0, -10, 31, color, 78);
            label(names[v]!, 0, 29, 15, color, 80);
          }
          ctx.restore();
        });
        if (age >= 14) {
          ctx.save();
          ctx.translate(980, 552);
          ctx.rotate(-0.08);
          const scale = 1 + Math.max(0, 1 - (age - 14) / 7) * 0.4;
          ctx.scale(scale, scale);
          const color = fake ? '#ff7850' : '#89edbc';
          ctx.strokeStyle = color;
          ctx.lineWidth = 4;
          ctx.strokeRect(-120, -30, 240, 60);
          label(fake ? 'BLEF' : 'PRAWDA', 0, 0, 38, color);
          ctx.restore();
          const targets = s.players.flatMap((p, i) => (pulls(i) ? [(i === h ? 'Ty' : name(i)) + (p.dead ? ' ✕' : '')] : []));
          label('Spust', 980, 613, 18, gold);
          label(targets.join(', '), 980, 646, 22, paper, 361);
        }
      } else {
        label(show ? 'Twój stos   •   +' + (me.points - score) + ' pkt' : 'Twój stos', 600, 524, 24, gold);
        if (show) {
          for (let k = 0; k < me.points - score; k++) {
            const t = Math.max(0, 1 - Math.max(0, elapsed - h * 30 - k * 5) / 19);
            ctx.save();
            ctx.translate(961 + Math.sin(k * 17) * 4, 663 - k * 12 - 145 * t * t);
            ctx.scale(1, 0.38 + 0.56 * t);
            ctx.rotate(t * 6);
            for (const [r, color] of [
              [48, '#713716'],
              [44, gold],
              [36, '#be6d1d'],
            ] as const) {
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, 7);
              ctx.fill();
            }
            label('★', 0, 0, 35, gold);
            ctx.restore();
          }
        }
        if (!me.dead || show)
          me.pile.forEach((v, k) => {
            const x = 600 + (k - (me.pile.length - 1) / 2) * Math.min(83, 440 / me.pile.length);
            box(x - 36, 583, 72, 104, paper);
            if (!show) box(x - 31, 588, 62, 94, red);
            label(show ? marks[v]! : '★', x, 634, 26, show ? ink : gold, 64);
          });
        if (vote && !me.dead) label(me.accuse < 0 ? 'Przepuszczasz' : '→ ' + name(me.accuse), 980, 616, 23, gold, 300);
      }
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
          .forEach((p, n) => label('Szept o graczu ' + name(p.peek) + ' • ' + (p.lie ? 'blef' : 'prawda'), 600, 562 + 23 * n, 20, gold));
      }
    }
  };
});
