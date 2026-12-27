import * as THREE from 'three';
import { UNITS } from '../../ui/yard.ts';
import type { Hall, Side } from '../sim/types.ts';
import { bustModel, hallModel, tableModel, wreckModel } from './models.ts';
import { chimneyModel, coopModel, coopWreck, NET, NET_WIDE, roofModel } from './roof.ts';

type Place = readonly [x: number, y: number, z: number];
type Light = readonly [color: string, power: number, from: Place];

/** Sala razem ze światłem i tym, czego o niej musi wiedzieć świat. Wymiary w metrach. */
export type Room = {
  /** Wszystko, co się nie rusza, łącznie z tym, co stoi na środku. */
  root: THREE.Group;
  tables: { whole: THREE.Object3D; wreck: THREE.Object3D }[];
  background: string;
  /** Główne światło, które rzuca cień, i drugie, które rozjaśnia cienie. */
  lamp: Light;
  second: Light;
  around: readonly [above: string, below: string, power: number];
  /** Tu na koniec staje zwycięzca. */
  podium: { x: number; y: number; z: number };
  /** Co ma się zmieścić na ekranie: tyle z boków i te punkty (wysokość i głębokość). */
  margin: number;
  /** O tyle bliżej kamery niż środek sali leży środek obrazu. */
  ahead: number;
  corners: readonly (readonly [y: number, z: number])[];
  /** Na jakiej wysokości zatrzymują się guziki i pierze, które tu spadną. */
  floor: (x: number, z: number) => number;
  /** Czy z tyłu stoi podium, od którego wszystko się odbija. */
  stage: boolean;
  /** Wysokość siatki, w którą się spada. Bez niej wypada się przez okno i znika. */
  net: number | null;
  /** Kolory: drzazgi spod młota, rozbity stół i to, co leci za wyrzuconym. */
  splinters: readonly string[];
  debris: readonly string[];
};

export const OUTWARD: Record<Side, readonly [x: number, z: number]> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };

export function openRoom(hall: Hall): Room {
  const W = hall.width / UNITS;
  const D = hall.height / UNITS;
  const roof = hall.key === 'roof';
  const root = new THREE.Group();
  const stand = (view: THREE.Object3D, { x, y }: { x: number; y: number }) => {
    view.position.set(x / UNITS, 0, y / UNITS);
    root.add(view);
    return view;
  };
  root.add(roof ? roofModel(W, D) : hallModel(hall));
  for (const p of hall.pillars) stand((roof ? chimneyModel : bustModel)(p.r), p);
  const tables = hall.tables.map((t) => ({ whole: stand((roof ? coopModel : tableModel)(t.r), t), wreck: stand((roof ? coopWreck : wreckModel)(t.r), t) }));
  if (roof) {
    return {
      root, tables, background: '#bfe0ee',
      lamp: ['#fff0d2', 3.1, [W / 2 - 11, 20, D / 2 + 5]], second: ['#a9c8ff', 0.9, [W + 8, 9, -4]], around: ['#e6f2ff', '#8d8078', 1.6],
      podium: { x: 12.2, y: 0, z: 1.7 }, margin: 2.2, ahead: 0.75, corners: [[-0.9, D + 2.1], [2.9, 0]],
      floor: (x, z) => {
        const past = Math.max(-x, x - W, -z, z - D);
        return past < 0.3 ? 0 : past < NET_WIDE ? NET : -9;
      },
      stage: false, net: NET, splinters: ['#5c606c', '#777c88'], debris: ['#ffffff', '#a9793f', '#c9ced8', '#8a5f36'],
    };
  }
  const pit = hall.exits.find((e) => e.side === 'top')!;
  return {
    root, tables, background: '#1c1626',
    // Ciepłe żyrandole z lewej, zimna noc z okien po prawej.
    lamp: ['#ffd49a', 3.4, [W / 2 - 11, 20, D / 2 + 5]], second: ['#7a8dff', 1.7, [W + 8, 7, -4]], around: ['#ffe2c4', '#5b4a78', 1.5],
    podium: { x: 6.1, y: 0.58, z: -1.4 }, margin: 0.95, ahead: -0.35, corners: [[0, D + 0.3], [2.9, 0]],
    // Za oknem nie ma na czym leżeć.
    floor: (x, z) => (x < -0.8 || x > W + 0.8 ? -9 : z < -0.1 && x * UNITS > pit.from && x * UNITS < pit.to ? -1.45 : 0),
    stage: true, net: null, splinters: ['#7d5a47', '#856350'], debris: ['#f3ead8', '#7d5a47', '#b5642a', '#ffffff'],
  };
}
