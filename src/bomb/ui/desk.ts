import { roomModel } from '../../assembly/ui/models.ts';
import { put, group, tube, box as block, ball, bake, path, limb } from '../../ui/kit.ts';
import type { Screen } from '../../game/screen.ts';
const iron = '#293138',
  steel = '#808989',
  copper = '#d39740',
  paint = '#495c48',
  ruby = '#bd3021';
export function desk(world: Screen) {
  const { scene, camera } = world;
  camera.position.set(0, 2.1, 5.9);
  camera.rotation.x = -0.19;
  camera.updateMatrixWorld();
  scene.add(camera, roomModel());
  const desks = group();
  for (let i = -3; i <= 3; i++) {
    desks.add(
      put(block(1.48, 0.13, 1.3, '#894829'), i * 1.52, 0.94, -3.3),
      put(block(1.39, 0.7, 0.1, '#563823'), i * 1.52, 0.6, -2.7),
      put(block(0.9, 0.38, 0.48, paint), i * 1.52, 1.19, -3.12),
    );
  }
  scene.add(bake(desks));
  const panel = group();
  camera.add(panel);
  panel.position.z = -1;
  panel.scale.setScalar(Math.tan(Math.PI / 10) / 360);
  const base = group();
  for (let j = 0; j < 13; j++) base.add(put(block(119, 530, 24, j % 2 ? '#773e25' : '#8a4c29'), (j - 6) * 120, -176, -142));
  base.add(
    put(block(1180, 450, 68, iron), 0, -145, -87),
    put(block(1150, 428, 36, paint), 0, -143, -46),
    put(block(755, 350, 18, iron), 121, -125, -22),
    put(block(728, 326, 16, '#3b4341'), 121, -125, -12),
    put(block(248, 132, 34, iron), -374, -14, -13),
    put(block(225, 104, 14, '#110f0d'), -374, -14, 10),
  );
  for (const x of [-546, -237, 485, 540])
    for (const y of [37, -284]) {
      base.add(put(tube(11, 12, 10, steel, 'shiny', 8), x, y, 0, Math.PI / 2), put(block(15, 3, 2, iron), x, y, 6, 0, 0, x));
    }
  for (let i = 0; i < 5; i++) {
    const x = -492 + i * 55;
    base.add(
      put(tube(25, 25, 209, ruby), x, -194, -7),
      put(tube(25, 25, 14, copper, 'shiny'), x, -114, -7),
      put(tube(26, 26, 10, iron), x, -276, -7),
    );
  }
  for (let j = 0; j < 3; j++)
    base.add(
      path(
        [
          [-230, 5 + j * 8, 0],
          [-290, 85 + j * 10, 8],
          [-467, 73 + j * 9, 8],
          [-530, 50, 5],
          [-530, -123, 10],
          [-492 + 55 * j, -117, 20],
        ],
        5,
        [ruby, iron, copper][j]!,
      ),
    );
  base.add(
    put(block(233, 98, 27, '#56351e'), -369, -229, 20, 0, 0, -0.045),
    put(block(224, 90, 17, '#eed7a0'), -369, -222, 36, 0, 0, -0.045),
  );
  // Żółte pasy na ramie i tabliczka z numerem seryjnym.
  for (const x of [-219, 466]) {
    base.add(put(block(30, 272, 8, iron), x, -116, 0));
    for (let i = 0; i < 9; i++) base.add(put(block(27, 14, 6, '#e5a331'), x, -232 + i * 29, 5, 0, 0, -0.38));
  }
  base.add(put(block(539, 55, 12, '#88714e'), 122, 0, 1), put(block(527, 48, 8, '#202830'), 122, 0, 9));
  for (const x of [-126, 370]) base.add(put(tube(7, 7, 5, copper, 'shiny'), x, 0, 15, Math.PI / 2));
  panel.add(bake(base));
  const knobs = Array.from({ length: 6 }, (_, kind) => {
    const parts = group();
    const count = [4, 4, 4, 1, 2, 2][kind]!;
    if (count <= 2)
      for (const x of [-135, 375]) {
        parts.add(put(block(80, 143, 12, iron), x, -173, 0));
        for (let j = 0; j < 7; j++) parts.add(put(block(63, 9, 5, '#141617'), x, -120 - j * 17, 8));
      }
    for (let j = 0; j < count; j++) {
      const x = 125 + (j - (count - 1) / 2) * 160;
      if (kind === 0) {
        for (const y of [-111, -245]) parts.add(put(tube(22, 28, 21, steel, 'shiny'), x, y, 9, Math.PI / 2));
        continue;
      }
      if (kind === 4) {
        parts.add(
          put(block(72, 144, 11, iron), x, -176, 0),
          put(block(26, 120, 6, '#10151a'), x, -176, 8),
          limb([x, -176, 10], [x, -176 + (j ? 38 : -38), 48], 9, steel, 'shiny'),
          put(ball(26, ruby, 'shiny'), x, -176 + (j ? 38 : -38), 48),
        );
        continue;
      }
      parts.add(
        put(tube(58, 65, 21, iron, 'shiny', 24), x, -174, 0, Math.PI / 2),
        put(
          tube(49, 54, 23, kind === 2 ? [ruby, '#176e84', copper, '#53804c'][j]! : kind === 3 ? ruby : copper, 'shiny', 24),
          x,
          -174,
          19,
          Math.PI / 2,
        ),
      );
      if (kind === 1)
        for (let k = 0; k < 12; k++)
          parts.add(put(block(8, 13, 9, iron), x + 48 * Math.cos(k * 0.524), -174 + 48 * Math.sin(k * 0.524), 28, 0, 0, k * 0.524));
    }
    const model = bake(parts);
    panel.add(model);
    return model;
  });
  const cords = Array.from({ length: 4 }, (_, j) =>
    [ruby, '#2684c5', '#f6c643'].map((color) => {
      const x = 125 + (j - 1.5) * 160;
      const wire = bake(
        group(
          path(
            [
              [x, -111, 12],
              [x + 10, -145, 33],
              [x - 8, -201, 32],
              [x, -245, 12],
            ],
            13,
            color,
            'shiny',
          ),
        ),
      );
      panel.add(wire);
      return wire;
    }),
  );
  const crank = bake(
    group(
      put(tube(49, 51, 20, steel, 'shiny'), 0, 0, 0, Math.PI / 2),
      put(block(103, 21, 20, copper), 36, 0, 15),
      put(tube(17, 18, 40, ruby), 78, 0, 35, Math.PI / 2),
    ),
  );
  panel.add(put(crank, -139, -172, 10));
  return (kind: number, wires: number[], progress: number, dx: number, dy: number) => {
    panel.position.set(dx * panel.scale.x, -dy * panel.scale.y, -1);
    knobs.forEach((v, i) => (v.visible = i === kind));
    cords.forEach((row, i) => row.forEach((v, j) => (v.visible = kind === 0 && wires[i] === j)));
    crank.visible = kind === 5;
    crank.rotation.z += (-progress * 1.9 - crank.rotation.z) * 0.26;
  };
}
