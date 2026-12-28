import { BackSide, Color, Mesh, MeshBasicMaterial, SphereGeometry, Float32BufferAttribute, type Scene, type Camera } from 'three';
import { group, bake, put, tube, box, ball, limb } from '../../ui/kit.ts';
const red = '#cc4332',
  ivory = '#fff1cc',
  iron = '#36394b',
  blue = '#356c84';

/** Niebo, pas startowy, hangary i ciężarówki. Oddaje funkcję, która tym rusza: dostaje kamerę i czas w tickach. */
export function airfield(scene: Scene) {
  const sky = new SphereGeometry(1500, 32, 24);
  const tint: number[] = [];
  for (let i = 0; i < sky.attributes.position!.count; i++) {
    const h = Math.max(0, sky.attributes.position!.getY(i) / 1500);
    tint.push(
      ...new Color('#ffeed6')
        .lerp(new Color('#66bee9'), Math.min(1, h * 4))
        .lerp(new Color('#275598'), Math.min(1, h * h))
        .toArray(),
    );
  }
  sky.setAttribute('color', new Float32BufferAttribute(tint, 3));
  const dome = new Mesh(sky, new MeshBasicMaterial({ side: BackSide, vertexColors: true, fog: false, depthWrite: false }));
  dome.renderOrder = -200;
  scene.add(dome);
  const base = group(put(box(34, 0.3, 164, '#525260'), 0, 0.32, 0));
  for (const side of [-1, 1]) {
    base.add(put(box(1, 0.2, 164, ivory), 15 * side, 0.5, 0));
    for (let k = 0; k < 15; k++) {
      base.add(put(box(2, 1.3, 4, k % 2 ? red : ivory), 19 * side, 0.9, 10 * k - 70));
    }
    for (let k = -2; k <= 2; k++) base.add(put(box(3, 0.2, 13, ivory), 5 * k, 0.54, side * 70));
  }
  for (let k = -5; k <= 5; k++) base.add(put(box(1.7, 0.2, 6, '#ffe182'), 0, 0.55, 11 * k));
  for (const z of [-35, 0, 35]) {
    const hangar = group();
    hangar.scale.y = 0.39;
    base.add(hangar);
    hangar.add(put(box(31, 12, 26, '#848577'), -46, 6, z), put(box(1, 10, 22, iron), -30.5, 5, z));
    for (const side of [-1, 1]) hangar.add(put(box(35, 1.3, 15, '#48606c'), -46, 13.8, z + side * 7, side * 0.33));
    for (let j = -2; j <= 2; j++) hangar.add(put(box(1, 2, 2.4, '#ffd56b', 'glow'), -30, 9, z + j * 4));
  }
  const tower = group();
  // Wieża stoi pod pierwszym balonem, a jej antena przechodzi w linę.
  tower.position.set(118, 0, 46);
  base.add(tower);
  tower.add(
    put(tube(5, 8, 27, ivory, 'matte', 8), 47, 13.5, 14),
    put(tube(10, 8, 4, iron, 'matte', 8), 47, 28, 14),
    put(tube(10, 8, 6, blue, 'shiny', 8), 47, 33, 14),
    put(tube(1, 12, 5, red, 'matte', 8), 47, 38, 14),
  );
  for (let k = 0; k < 3; k++) tower.add(put(tube(7.7 - k * 0.7, 8 - k * 0.7, 3, red, 'matte', 8), 47, 3 + k * 6, 14));
  const antenna = bake(
    group(put(box(17, 4, 1, iron), 0, 1, 0), put(box(16, 3, 1, ivory), 0, 1, 0.4), put(ball(1.4, red, 'glow'), 0, 4, 0)),
  );
  scene.add(put(antenna, 165, 42, 60));
  base.add(limb([38, 0, -38], [38, 7, -38], 0.55, iron));
  const sock = group();
  for (let i = 0; i < 6; i++)
    sock.add(put(tube(2.5 - i * 0.25, 2.75 - i * 0.25, 3, i % 2 ? ivory : red), 1.5 + 3 * i, 0, 0, 0, 0, -Math.PI / 2));
  const wind = bake(sock);
  wind.scale.setScalar(0.54);
  scene.add(put(wind, 38, 7, -38));
  scene.add(bake(base));
  const convoy = Array.from({ length: 3 }, () => {
    const truck = bake(
      group(
        put(box(6, 4, 9, '#667047'), 0, 4, 2),
        put(box(6, 4, 4, '#957833'), 0, 3, -4),
        put(box(6.1, 1.6, 3, blue), 0, 4, -4),
        ...[-1, 1].flatMap((x) => [-4, 4].map((z) => put(tube(1.6, 1.6, 1, iron), 3 * x, 1.6, z, 0, 0, Math.PI / 2))),
      ),
    );
    scene.add(truck);
    return truck;
  });
  return (camera: Camera, tick: number) => {
    dome.position.copy(camera.position);
    antenna.rotation.y = tick * 0.046;
    wind.rotation.set(0, 0.5 * Math.sin(tick * 0.017), -0.24 + 0.11 * Math.sin(tick * 0.13));
    convoy.forEach((truck, i) => {
      const a = tick * 0.004 - i * 0.21;
      truck.position.set(82 * Math.cos(a), 0, 82 * Math.sin(a));
      truck.rotation.y = Math.PI - a;
    });
  };
}
