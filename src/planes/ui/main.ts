import { airfield } from './airfield.ts';
import { impact } from '../../game/impact.ts';
import { Color, Fog, Vector3, HemisphereLight } from 'three';
import { landscape } from '../../airdrop/ui/ground.ts';
import { bake, group, put, ball, box as block, tube, limb, sign } from '../../ui/kit.ts';
import { board } from '../../game/board.ts';
import { PLANES, clouds, cables, hidden, kitchen, dist } from '../sim/online.ts';
const colors = ['#cd3422', '#2584cb', '#e78429', '#834a99', '#af3767', '#198874', '#405aab', '#85604d'];
const ink = '#262232',
  paper = '#fff1cb',
  steel = '#505363';
function airplane(color: string) {
  const cabin = group(
    put(ball(3, color, 'matte', [1, 1, 2.4]), 0, 0, -1),
    put(tube(1, 2.6, 12, color, 'matte', 14), 0, 0, 6, Math.PI / 2),
    put(ball(2.1, ink, 'matte', [1, 0.4, 1.3]), 0, 2.4, 0),
    put(ball(1.7, '#88cddd', 'shiny', [1, 0.8, 0.42]), 0, 3, -2),
  );
  for (const x of [-2, 2])
    cabin.add(
      limb([x * 0.5, -1, -3], [x, -4, -3], 0.22, steel),
      put(tube(1.24, 1.24, 0.68, ink, 'matte', 14), x, -4, -3, 0, 0, Math.PI / 2),
    );
  const wings = [-1, 1].map((side) => {
    const wing = group();
    for (const y of [-1.6, 5]) {
      const z = y > 0 ? -3.5 : -1;
      wing.add(put(block(19, 0.72, 5.3, color), side * 10, y, z), put(ball(2.65, color, 'matte', [0.76, 0.14, 1]), side * 19.4, y, z));
      for (const offset of [14.5, 17]) wing.add(put(block(1.15, 0.84, 5.32, paper), side * offset, y, z));
      for (let j = 3; j < 14; j += 2) wing.add(put(block(0.08, 0.76, 5.32, ink), side * j, y, z));
    }
    for (const x of [4, 12, 18]) {
      for (const z of [-2, 1]) wing.add(limb([side * x, -1.6, z - 1], [side * x, 5, z - 3.5], 0.18, ink));
      if (x !== 18) wing.add(limb([side * x, -1.5, 0], [side * (x + 6), 5, -2.5], 0.08, steel));
    }
    return bake(wing);
  });
  const motor = bake(
    group(put(tube(2.8, 2.8, 2, steel, 'shiny', 16), 0, 0, -6, Math.PI / 2), put(ball(1.6, '#ffd353', 'shiny'), 0, 0, -8)),
  );
  const prop = bake(group(ball(1, ink, 'matte', [0.65, 5.6, 0.24]), ball(1, ink, 'matte', [5.6, 0.65, 0.24])));
  motor.add(put(prop, 0, 0, -7.7));
  const tail = bake(
    group(
      put(ball(2, color, 'matte', [3, 0.2, 1.2]), 0, 0.2, 10.3),
      put(ball(2, color, 'matte', [0.25, 1.6, 1.3]), 0, 1.8, 10.4),
      put(block(1.05, 1, 4.75, paper), 0, 3, 10.5),
    ),
  );
  const flash = group();
  for (const side of [-1, 1]) {
    cabin.add(put(tube(0.34, 0.34, 6, steel, 'shiny'), side * 3.4, 1, -5, Math.PI / 2));
    flash.add(
      put(tube(0.03, 1.04, 5, '#ffb537', 'glow', 6), side * 3.4, 1, -10, -Math.PI / 2),
      put(ball(0.78, '#fff9c1', 'glow', [1, 1, 3]), side * 3.4, 1, -8.5),
    );
  }
  const muzzle = bake(flash);
  const parts = [motor, tail, ...wings, bake(cabin)];
  return { root: group(...parts, muzzle), prop, parts, muzzle };
}
export const openPlanes = board('planes', PLANES, ['Zestrzelenia', 'Upadki'], (world) => {
  const { camera, scene } = world;
  scene.background = new Color('#97d6f1');
  scene.fog = new Fog('#d3eaf1', 280, 930);
  camera.fov = 65;
  camera.near = 0.8;
  camera.updateProjectionMatrix();
  scene.add(landscape());
  const animateField = airfield(scene);
  scene.children.forEach((o) => {
    if (o instanceof HemisphereLight) {
      o.groundColor.set('#b5c7d7');
      o.intensity = 2.1;
    }
  });

  const hills = group();
  for (let i = 0; i < 70; i++) {
    const a = i * 0.09;
    hills.add(put(tube(18, 166, 123 + 70 * Math.sin(i * 17), '#588778', 'matte', 8), Math.cos(a) * 820, 0, Math.sin(a) * 820));
  }
  for (let i = 0; i < 104; i++)
    hills.add(put(block(14, 0.8, 4, paper, 'glow'), Math.sin(i * 0.060415) * 490, 0.9, Math.cos(i * 0.060415) * 490, 0, i * 0.060415));
  scene.add(bake(hills));
  const planes = colors.map((color) => {
    const model = airplane(color);
    scene.add(model.root);
    return model;
  });
  const balloons = [...cables, kitchen].map((p, i) => {
    const top = group(
      put(ball(16, i === 3 ? paper : '#bf4832', 'matte', [1, 1.3, 1]), 0, 0, 0),
      put(tube(16.2, 16.2, 4.8, i === 3 ? '#d29635' : paper), 0, 0, 0),
      put(tube(5, 4, 5, '#956535'), 0, -24, 0),
    );
    for (const side of [-1, 1]) top.add(limb([side * 4, -23, 0], [side * 10, -13, 0], 0.45, ink));
    const model = bake(top);
    if (i === 3)
      for (let k = 0; k < 4; k++)
        model.add(
          put(
            sign(22, 8, paper, ink, [['MĄKA', 0.49]]),
            16 * Math.sin((k * Math.PI) / 2),
            0,
            16 * Math.cos((k * Math.PI) / 2),
            0,
            (k * Math.PI) / 2,
          ),
        );
    scene.add(put(model, p.x, p.y, -p.z));
    if (i !== 3) scene.add(bake(group(limb([p.x, 0, -p.z], [p.x, p.y, -p.z], 0.85, ink))));
    return model;
  });
  const smoke = Array.from({ length: 8 }, () =>
    Array.from({ length: 12 }, (_, i) => {
      const puff = bake(group(ball(1, i < 3 ? '#ff8b16' : '#534d4b', i < 3 ? 'glow' : 'matte')));
      scene.add(puff);
      return puff;
    }),
  );
  const mist = clouds.map((p) => {
    const g = group();
    for (let j = 0; j < 14; j++)
      g.add(
        put(ball(30 + (j % 4) * 4, '#fffffe', 'matte', [1.2, 0.83, 1]), Math.sin(j * 4) * 43, Math.cos(j * 2) * 16, Math.cos(j * 4) * 41),
      );
    const model = bake(g);
    scene.add(put(model, p.x, p.y, -p.z));
    return model;
  });
  const shots = Array.from({ length: 80 }, () => {
    const round = bake(group(put(tube(0.49, 0.49, 9, '#ffec64', 'glow'), 0, 0, 0, Math.PI / 2)));
    scene.add(round);
    return round;
  });
  const trails = [-1, 1].map((side) => ({ side, history: [] as { at: number; v: Vector3 }[] }));
  const partsNames = ['Silnik', 'Ogon', 'Lewe skrzydło', 'Prawe skrzydło', 'Kabina'];
  const last = planes.map(() => ({ hp: [] as number[], hurt: -999, part: 0 }));
  let tick = -1,
    eye = -1,
    score = 0,
    hits = 0,
    gain = -999,
    notice = '';
  return (brush, s, h) => {
    const { ctx: c, label, box, name } = brush;
    const me = s.players[h]!,
      { dx, dz, dy } = me;
    if (s.tick < tick || eye !== h) {
      trails.forEach((t) => (t.history.length = 0));
      last.forEach((q) => {
        q.hp = [];
        q.hurt = -999;
      });
      score = me.points;
      hits = me.hits;
      gain = -999;
    }
    tick = s.tick;
    eye = h;
    if (me.points > score) {
      gain = tick;
      notice = (me.hits > hits ? 'ZESTRZELENIE' : 'CZĘŚĆ ZNISZCZONA') + '  +' + (me.points - score);
      score = me.points;
      hits = me.hits;
    }
    const forward = new Vector3(dx, dy, -dz).normalize(),
      up = new Vector3(-dx * dy, 1, dz * dy).normalize();
    const fired = s.shots.some((b) => b.owner === h && b.life >= 49);
    const rush = Math.max(0, me.speed - 1.5);
    const rolling = me.roll > 245;
    camera.fov = 65 + 7 * rush + (rolling ? 5 * Math.sin(((300 - me.roll) * Math.PI) / 55) : 0);
    camera.updateProjectionMatrix();
    camera.position
      .set(me.x, me.y, -me.z)
      .addScaledVector(forward, fired ? -65 : -64)
      .addScaledVector(up, 21);
    camera.position.y = Math.max(9, camera.position.y);
    camera.lookAt(camera.position.clone().addScaledVector(forward, 100).addScaledVector(up, -10));
    camera.rotateZ(-me.bank * 0.145);
    camera.updateMatrixWorld();
    animateField(camera, tick);
    balloons[3]!.visible = !s.refill;
    mist.forEach((g, i) => {
      g.visible = dist(me, clouds[i]!) > 90;
    });
    let lead: { x: number; y: number; d: number } | undefined;
    const visibleRivals = s.players.filter((q) => q !== me && !hidden(q) && !hidden(me) && !q.fall);
    const nearest = visibleRivals.sort((a, b) => dist(me, a) - dist(me, b))[0];
    const flour = me.bag ? visibleRivals.filter((q) => q.y < me.y && Math.hypot(me.x - q.x, me.z - q.z) < 100).length : 0;
    const tags: { x: number; y: number }[] = [];
    planes.forEach(({ root, parts, prop, muzzle }, i) => {
      const p = s.players[i];
      smoke[i]!.forEach((o) => (o.visible = false));
      root.visible = !!p && (!p.fall || p.fall > 180) && (i === h || (!hidden(p) && !hidden(me)));
      if (!p) return;
      const prev = last[i]!;
      const part = p.hp.findIndex((v, j) => v < prev.hp[j]!);
      if (part >= 0) {
        prev.hurt = tick;
        prev.part = part;
      }
      prev.hp = p.hp.slice();
      if (!root.visible) {
        if (p.fall > 55 && p.fall <= 180 && (i === h || (!hidden(me) && !hidden(p)))) {
          const v = new Vector3(p.x, p.y, -p.z).project(camera);
          if (v.z > 0 && v.z < 1)
            impact(brush, 600 + v.x * 600, 360 - v.y * 360, 180 - p.fall, i === h ? 0.91 : Math.min(0.6, 85 / dist(p, me)));
        }
        return;
      }
      root.position.set(p.x, p.y, -p.z);
      root.rotation.set(
        Math.atan(p.dy),
        Math.atan2(-p.dx, p.dz),
        -p.bank * 0.76 + (p.roll > 245 ? ((300 - p.roll) * Math.PI) / 27 : 0) + (p.fall ? s.tick * 0.09 : 0),
        'YXZ',
      );
      muzzle.visible = !p.fall && s.shots.some((b) => b.owner === i && b.life >= 49);
      prop.rotation.z = s.tick * 0.73;
      const pilot = world.actor(i, s.tick / 60);
      if (pilot.parent !== root) root.add(pilot);
      pilot.rotation.y = Math.PI;
      pilot.position.set(0, 1, 0.4);
      pilot.scale.setScalar(1.34);
      parts.forEach((part, j) => {
        const age = s.tick - p.lost[j]!;
        part.visible = !!p.hp[j] || age < 58;
        const t = p.hp[j] ? 0 : age;
        part.position.set((j % 2 ? 1 : -1) * t * 0.65, -0.018 * t * t, t * 0.34);
        part.rotation.set(t * 0.08, 0, t * 0.12);
      });
      if (p.fall || !p.hp[0])
        smoke[i]!.forEach((o, j) => {
          const age = j + (s.tick % 4) / 4;
          o.visible = true;
          o.position.set(
            p.x - p.dx * age * 2.4 + Math.sin(j) * 1.3 + p.dz * age * 0.75,
            p.y - p.dy * age * 2.4 + age * 0.25,
            -p.z + p.dz * age * 2.4 + p.dx * age * 0.75,
          );
          o.scale.setScalar(1.35 + age * 0.21 + (p.fall > 450 ? Math.sin(((480 - p.fall) * Math.PI) / 30) * 4 : 0));
        });
      const v = root.position.clone().project(camera);
      if (v.z < 0 || v.z >= 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return;
      const x = 600 + 600 * v.x,
        y = 360 - 360 * v.y,
        d = dist(p, me);
      if (p.fall) impact(brush, x, y, 480 - p.fall, i === h ? 0.52 : Math.min(0.52, 65 / d));
      else if (tick - prev.hurt < 32)
        impact(
          brush,
          x + (i === h ? [0, 0, -94, 94, 0][prev.part]! : 0),
          y,
          tick - prev.hurt,
          i === h ? 0.24 : Math.min(0.18, 26 / d),
          false,
        );
      if (i === h || p.fall) return;
      if (d < 355) {
        const dt = d / 7;
        const aim = new Vector3(p.x + p.dx * p.speed * dt, p.y + p.dy * p.speed * dt, -p.z - p.dz * p.speed * dt).project(camera);
        const delta = Math.hypot(aim.x * 600, aim.y * 360 - 60);
        if (aim.z < 1 && delta < 260 && (!lead || delta < lead.d)) lead = { x: 600 + aim.x * 600, y: 360 - aim.y * 360, d: delta };
      }
      const u = Math.max(84, Math.min(1116, x));
      let w = y - 30 - 5200 / Math.max(30, d);
      if (u > 915 && w < 282) return;
      while (tags.some((t) => Math.abs(t.x - u) < 164 && Math.abs(t.y - w) < 43)) w -= 44;
      if (w < 83 || w > 533) return;
      tags.push({ x: u, y: w });
      box(u - 79, w - 17, 158, 35, '#201929ea');
      label(name(i) + '  ' + Math.round(d) + ' m', u, w - 3, 18, paper, 147);
      const hp = p.hp.reduce((sum, n) => sum + n, 0);
      box(u - 69, w + 10, 138, 4, '#56414b');
      box(u - 69, w + 10, (138 * hp) / 12, 4, hp > 5 ? '#ffbf57' : '#ff6752');
      label('▼', u, w + 25, 14, ink);
    });
    // Smugi biegną przez rzeczywiste położenia końców skrzydeł, także po beczce.
    for (const { side, history } of trails) {
      if (me.fall || !me.hp[side < 0 ? 2 : 3]) {
        history.length = 0;
        continue;
      }
      const tip = planes[h]!.root.localToWorld(new Vector3(20 * side, 5, -2));
      if (history.at(-1)?.at !== tick) history.push({ at: tick, v: tip });
      while (history.length && tick - history[0]!.at > 26) history.shift();
      c.save();
      c.lineCap = 'round';
      let prev: Vector3 | undefined;
      for (const point of history) {
        const v = point.v.clone().project(camera);
        if (prev && prev.z < 1 && prev.z > 0 && v.z > 0 && v.z < 1) {
          c.strokeStyle = '#fff9e0';
          c.globalAlpha = (0.15 + Math.abs(me.bank) * 0.3 + (rolling ? 0.33 : 0) + rush * 0.3) * (1 - (tick - point.at) / 27);
          c.lineWidth = 2 + (tick - point.at) * 0.29;
          c.beginPath();
          c.moveTo(600 + 600 * prev.x, 360 - 360 * prev.y);
          c.lineTo(600 + 600 * v.x, 360 - 360 * v.y);
          c.stroke();
        }
        prev = v;
      }
      c.restore();
    }
    shots.forEach((round, i) => {
      const b = s.shots[i];
      round.visible = !!b;
      if (b) {
        round.position.set(b.x, b.y, -b.z);
        round.lookAt(b.x + b.dx, b.y + b.dy, -b.z - b.dz);
      }
    });
    const oval = (x: number, y: number, w: number, r: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, w, r, 0, 0, 7);
      c.fill();
    };
    const line = (x: number, y: number, a: number, b: number, color: string, w: number) => {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(a, b);
      c.stroke();
    };
    if (!me.fall && !hidden(me)) {
      const threat = s.shots.find((b) => {
        if (b.owner === h || dist(b, me) > 166) return false;
        const x = me.x - b.x,
          y = me.y - b.y,
          z = me.z - b.z;
        const t = (x * b.dx + y * b.dy + z * b.dz) / (49 + b.dy * b.dy);
        return t > 0 && t < b.life && Math.hypot(x - b.dx * t, y - b.dy * t, z - b.dz * t) < 36;
      });
      if (threat) {
        const x = threat.x - me.x,
          z = threat.z - me.z;
        c.save();
        c.translate(600, 377);
        c.rotate(Math.atan2(x * dz - z * dx, x * dx + z * dz));
        c.strokeStyle = '#b61f17';
        c.lineWidth = 11;
        c.beginPath();
        c.arc(0, 0, 153, -1.92, -1.22);
        c.stroke();
        c.strokeStyle = '#ffde56';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(-14, -166);
        c.lineTo(0, -178);
        c.lineTo(14, -166);
        c.stroke();
        c.restore();
      }
      if (rolling || rush > 0.15) {
        c.save();
        c.globalAlpha = rolling ? 0.67 : rush * 0.73;
        for (let i = 0; i < 34; i++) {
          const a = i * 2.4,
            r = 1 + ((tick + i * 23) % 32) / 32;
          const x = Math.cos(a) * 365,
            y = Math.sin(a) * 231;
          line(600 + r * x, 360 + r * y, 600 + (r + 0.16) * x, 360 + (r + 0.16) * y, '#fffbea', 1.8);
        }
        c.restore();
      }
    }
    if (hidden(me)) box(0, 0, 1200, 720, '#f8fbffe0');
    const aimPoint = world.point(me.x + dx * 180, me.y + dy * 180, -me.z - dz * 180);
    const y = aimPoint.y;
    c.save();
    c.translate(aimPoint.x - 600, 0);
    const hurt = last[h]!,
      age = tick - hurt.hurt;
    if (age < 39) {
      const g = c.createRadialGradient(600, 360, 195, 600, 360, 640);
      g.addColorStop(0, 'transparent');
      g.addColorStop(1, '#e02f13');
      c.save();
      c.globalAlpha = 0.88 * (1 - age / 39);
      c.fillStyle = g;
      c.fillRect(0, 0, 1200, 720);
      c.restore();
    }
    if (!me.fall) {
      const target = lead as typeof lead | { x: number; y: number; d: number };
      if (target && !me.dust) {
        c.save();
        c.translate(target.x + 600 - aimPoint.x, target.y);
        c.rotate(Math.PI / 4);
        for (const [color, width] of [
          [ink, 5],
          ['#ffdb54', 3],
        ] as const) {
          c.strokeStyle = color;
          c.lineWidth = width;
          c.strokeRect(-9, -9, 18, 18);
        }
        c.restore();
      }
      for (const [color, width] of [
        [ink, 5],
        [me.jam ? '#ff5639' : '#fff6d8', 2],
      ] as const) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.arc(600, y, 17, 0, 7);
        c.stroke();
        for (const sign of [-1, 1]) {
          line(600 + sign * 11, y, 600 + sign * 27, y, color, width);
          line(600, y + sign * 11, 600, y + sign * 27, color, width);
        }
      }
      oval(600, y, 3, 3, '#e73b23');
      if (tick - gain < 25)
        for (const a of [-1, 1]) for (const b of [-1, 1]) line(600 + a * 9, y + b * 9, 600 + a * 23, y + b * 23, '#ff5533', 5);
    }
    c.restore();
    if (me.dust) for (let i = 0; i < 28; i++) oval(600 + 300 * Math.sin(i), 360 + 210 * Math.cos(i * 13), 120, 80, '#ffffe8e0');
    if (!me.fall && me.y < 42 && me.dy < -0.1) {
      box(444, 189, 312, 44, '#a42721');
      label('▲  Podciągnij!  ' + Math.floor(me.y) + ' m', 600, 211, 22);
    }
    if (tick - gain < 85) {
      const y = 151 - (tick - gain) * 0.34;
      box(425, y - 22, 350, 44, ink);
      label(notice, 600, y, 24, '#ffdb54');
    }
    if (age < 89 && !me.fall) {
      box(406, 544, 388, 48, '#911e17ee');
      label(partsNames[hurt.part] + (me.hp[hurt.part] ? ' • Trafienie!' : ' • Awaria!'), 600, 568, 24, paper, 368);
    }
    box(28, 565, 376, 125, ink);
    label(Math.floor(me.y) + ' m   •   ' + Math.round(me.speed * 216) + ' km/h', 216, 593, 23);
    ['Silnik', 'Ogon', 'Lewe', 'Prawe', 'Kabina'].forEach((t, i) => {
      const hp = me.hp[i]!;
      label(t, 71 + i * 72, 635, 18, hp ? paper : '#ff6141', 62);
      const max = i === 0 || i === 4 ? 3 : 2;
      for (let j = 0; j < max; j++)
        box(45 + i * 72 + (j * 52) / max, 654, 52 / max - 3, 13, j >= hp ? '#61383a' : hp === max ? '#82d895' : '#ffbf57');
    });
    box(850, 565, 320, 125, ink);
    label(me.jam ? 'Chłodzenie • ' + Math.ceil(me.jam / 60) + ' s' : fired ? 'Ogień!' : 'LPM • karabin', 1010, 590, 19);
    box(878, 610, 264, 12, '#42383c');
    box(878, 610, Math.min(264, me.heat * 2.64), 12, '#ff9b37');
    label(
      me.bag
        ? flour
          ? 'F • Zasyp rywali: ' + flour
          : 'F • Zrzuć mąkę'
        : rolling
          ? 'Beczka • Unik!'
          : me.roll
            ? 'Beczka za ' + Math.ceil(me.roll / 60) + ' s'
            : 'Spacja • Beczka',
      1010,
      655,
      20,
    );
    oval(1085, 175, 94, 94, ink);
    oval(1085, 175, 90, 90, '#244949');
    c.strokeStyle = '#93c4a484';
    c.lineWidth = 1.5;
    for (const r of [40, 80]) {
      c.beginPath();
      c.arc(1085, 175, r, 0, 7);
      c.stroke();
    }
    for (const sign of [-1, 1]) line(1085, 175, 1085 + sign * 53, 109, '#93c4a484', 2);
    label('▲', 1085, 174, 19, paper);
    for (const p of visibleRivals) {
      const x = p.x - me.x,
        z = p.z - me.z,
        k = Math.min(0.14, 80 / Math.max(1, Math.hypot(x, z)));
      const u = 1085 + k * (x * dz - z * dx),
        v = 175 - k * (x * dx + z * dz);
      if (p === nearest && !me.fall) {
        c.beginPath();
        c.arc(u, v, 10 + Math.sin(tick * 0.12) * 2, 0, 7);
        c.strokeStyle = '#ffdc61';
        c.lineWidth = 2;
        c.stroke();
        if (!lead && x * dx + z * dz < 0 && dist(me, p) < 240) {
          const side = x * dz - z * dx > 0 ? 1 : -1;
          const cx = side > 0 ? 1090 : 110;
          box(cx - 90, 350, 180, 61, ink);
          label(side > 0 ? 'Za tobą  ▶' : '◀  Za tobą', cx, 367, 21, '#ffd85b');
          label(name(s.players.indexOf(p)) + ' • ' + Math.round(dist(me, p)) + ' m', cx, 393, 17, paper, 169);
        }
      }
      oval(u, v, 6, 6, p === nearest ? '#ffdc61' : '#ff8058');
    }
    box(426, 625, 348, 58, me.fall ? '#991f19ee' : '#242632ed');
    label(
      me.fall
        ? me.fall > 180
          ? 'Taranuj wrakiem!'
          : 'Nowy samolot za ' + Math.ceil(me.fall / 60)
        : Math.hypot(me.x, me.z) > 455
          ? 'Wiatr zawraca!'
          : hidden(me)
            ? 'W chmurze • Ukrycie'
            : lead
              ? 'Celuj w żółty romb'
              : 'W / S  •  Gaz',
      600,
      655,
      22,
      paper,
    );
  };
});
