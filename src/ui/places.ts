import * as THREE from 'three';
import type { Arena } from '../sim/types.ts';
import { bake, ball, box, group, limb, paintLast, part, path, put, sign, tube } from './kit.ts';
import { birch, braziers, buildSolid, buildYard, dice, fence, flagpole, flats, glow, pine, surroundings, UNITS, type Mood, type Sky, type Yard } from './yard.ts';

const CREAM = '#f3e9d8';
const RED = '#c32633';

/** Wszystko, co widać na arenie i dookoła niej. */
export const buildPlace = (arena: Arena): Yard => (arena.look === 'station' ? buildStation(arena) : arena.look === 'depot' ? buildDepot(arena) : buildYard(arena));

/** Światło zawieszone nad ziemią, z żarówką i poświatą. */
function lamp(x: number, y: number, z: number, color: string, power: number, range: number): THREE.Object3D[] {
  const light = new THREE.PointLight(color, power, range, 1.5);
  light.position.set(x, y, z);
  return [light, put(glow(color, 2.6, 0.75), x, y, z)];
}

function solids(arena: Arena): THREE.Group {
  const cover = group();
  arena.solids.forEach((solid, i) => cover.add(buildSolid(solid, i, arena.height / 2 / UNITS)));
  return bake(cover, { grounded: true, vary: 0.06 });
}

const MORNING: Sky = { low: [[0.86, 0.62, 0.6], [1, 0.66, 0.36]], mid: [[0.38, 0.52, 0.78], [0.72, 0.6, 0.62]], top: [0.12, 0.27, 0.58], stars: 0, east: true };
const MORNING_MOOD: Mood = { from: [21, 15, 10], sun: '#ffe2b4', power: 3.9, above: '#cfe2ff', below: '#8d8478', fill: 2.5, fog: '#c9a9a4', halo: ['#ffd596', 74, 0.9] };

/** Dworzec o poranku. Tory i perony są na jednym poziomie, bo na podwyższenie zabrakło betonu. */
function buildStation(arena: Arena): Yard {
  const W = arena.width / UNITS;
  const D = arena.height / UNITS;
  const root = new THREE.Group();
  const random = dice(53);
  const tracks = [...new Set(arena.solids.filter((s) => s.kind === 'rect' && s.look === 'wagon').map((s) => s.y))].map((y) => y / UNITS + 1.27);
  const onTrack = (z: number, margin: number) => tracks.some((t) => Math.abs(z - t) < 1.62 + margin);

  const floor = group();
  const size = 1.36;
  for (let row = 0; row * size < D; row++) for (let col = 0; col * size < W; col++) {
    const z = (row + 0.5) * size;
    if (onTrack(z, -0.6)) continue;
    floor.add(put(box(size - 0.05, 0.12, size - 0.05, ['#9a948f', '#a39c96', '#8f8a87', '#aaa39b'][Math.floor(random() * 4)]!), (col + 0.5) * size, -0.06 + (random() - 0.5) * 0.02, z, (random() - 0.5) * 0.012, 0, (random() - 0.5) * 0.012));
  }
  const gaps = (z: number) => {
    const cars = arena.solids.flatMap((s) => (s.kind === 'rect' && Math.abs(s.y / UNITS + 1.27 - z) < 0.1 ? [[s.x / UNITS, (s.x + s.w) / UNITS] as const] : [])).sort((a, b) => a[0] - b[0]);
    return cars.slice(1).map((car, i) => [cars[i]![1], car[0]] as const);
  };
  for (const z of tracks) {
    floor.add(put(box(W, 0.14, 3.2, '#6d655f'), W / 2, -0.075, z));
    for (let i = 0; i < 150; i++) floor.add(put(part(new THREE.IcosahedronGeometry(0.07 + random() * 0.06, 0), ['#837a73', '#5f5852', '#958c84'][i % 3]!), random() * W, 0, z + (random() - 0.5) * 3, random() * 3, random() * 3));
    for (let x = 0.4; x < W; x += 0.85) floor.add(put(box(0.26, 0.05, 2.5, '#5b4634'), x, 0.005, z));
    for (const s of [-1, 1]) floor.add(put(box(W, 0.07, 0.08, '#a9adb5', 'shiny'), W / 2, 0.045, z + s * 0.75), put(box(W, 0.02, 0.16, '#e6bf3a'), W / 2, 0.012, z + s * 1.86));
    // Przejścia z desek między wagonami, żeby z daleka było widać, którędy się da.
    for (const [from, to] of gaps(z)) for (let i = 0; i < 9; i++) floor.add(put(box(to - from - 0.3, 0.05, 0.3, i % 2 ? '#a87d4e' : '#96703f'), (from + to) / 2, 0.055, z + (i - 4) * 0.34));
  }
  const baked = paintLast(bake(floor, { vary: 0.06 }));
  baked.traverse((o) => (o.castShadow = false));
  root.add(baked);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(170, 40), new THREE.MeshLambertMaterial({ color: '#6b7350' }));
  soil.receiveShadow = true;
  root.add(paintLast(put(soil, W / 2, -0.16, D / 2, -Math.PI / 2), 2), solids(arena));

  // Dworzec od północy, a z reszty stron płot, przez który tory po prostu przechodzą.
  const around = group(put(stationHouse(W + 1.2), -0.6, 0, 0), put(fence(W, 2.5), 0, 0, D + 0.06), put(fence(D, 2.5), -0.06, 0, D, 0, Math.PI / 2), put(fence(D, 2.5), W + 0.06, 0, D, 0, Math.PI / 2));
  const boards = [['TOR 3', 'ukradziony'], ['OPÓŹNIENIE', 'od 1997'], ['WYJŚCIE', 'zależy dokąd']] as const;
  boards.forEach(([first, second], i) => around.add(put(sign(2.9, 0.95, i === 1 ? '#f3d24a' : '#2f4f6d', i === 1 ? '#2b2530' : CREAM, [[first, 0.36], [second, 0.26]]), W * (0.2 + i * 0.3), 1.75, D - 0.13, 0, Math.PI)));
  for (const [side, z] of tracks.flatMap((t) => [[0, t] as const, [1, t] as const])) {
    // Kozioł oporowy i semafor na końcu toru
    const x = side ? W - 0.3 : 0.3;
    for (const s of [-1, 1]) around.add(put(box(0.24, 1.3, 0.24, '#4a4650'), x, 0.65, z + s * 0.75));
    around.add(put(box(0.3, 0.42, 2.3, RED), x, 1.1, z), put(box(0.32, 0.42, 0.5, CREAM), x, 1.1, z));
    const post = side ? W + 0.7 : -0.7;
    around.add(put(tube(0.07, 0.09, 6.4, '#4a4650', 'matte', 7), post, 3.2, z + 1.2), put(box(0.3, 1.1, 0.42, '#2b2930'), post, 5.9, z + 1.2), put(ball(0.13, side ? '#ff4a3a' : '#55e07a', 'glow'), post + (side ? -0.17 : 0.17), side ? 6.2 : 5.65, z + 1.2));
  }
  // Bramki z drutem, w którym nie ma prądu od lat.
  for (const x of [0.12, 0.37, 0.63, 0.88].map((k) => k * W)) {
    around.add(put(box(0.14, 0.2, D + 1.4, '#5b5762'), x, 7.4, D / 2));
    for (const z of [-0.5, D + 0.5]) around.add(put(tube(0.11, 0.14, 7.4, '#5b5762', 'matte', 6), x, 3.7, z));
    for (const z of tracks) around.add(limb([x, 7.4, z], [x, 6.7, z], 0.03, '#8b8792'), put(ball(0.09, '#e9e4da', 'shiny'), x, 6.75, z));
  }
  for (const z of tracks) around.add(path([[-6, 6.7, z], [W * 0.12, 6.62, z], [W * 0.37, 6.62, z], [W * 0.63, 6.62, z], [W * 0.88, 6.62, z], [W + 6, 6.7, z]], 0.018, '#35313a'));
  root.add(bake(around, { grounded: true }));

  const beyond = group();
  for (let i = 0; i < 18; i++) {
    const tree = random() < 0.65 ? birch(random, 5.5 + random() * 2.5) : pine(random, 7 + random() * 3);
    beyond.add(put(tree, -4 + i * ((W + 8) / 18) + random() * 1.4, 0, D + 2.4 + random() * 7));
  }
  for (const side of [0, 1]) for (let i = 0; i < 8; i++) {
    const z = i * (D / 7) + random();
    if (!onTrack(z, 1)) beyond.add(put(birch(random, 5 + random() * 3), side ? W + 3 + random() * 8 : -3 - random() * 8, 0, z));
  }
  beyond.add(put(flats(5, 3, 71), W * 0.2, 0, -26), put(flats(11, 2, 77), W * 0.78, 0, -34));
  root.add(bake(beyond, { vary: 0.08 }));

  const sky = surroundings(W, D, MORNING, { tones: ['#f1c9c4', '#fbe6d4'], shine: '#6b5a5c' }, random);
  const { flag, mast } = flagpole(W / 2, 9.6, -1.6);
  const { fires, parts } = braziers(W, D);
  root.add(...sky.parts, flag, mast, ...parts, ...lamp(W * 0.3, 4.6, 0.9, '#ffd9a0', 20, 12), ...lamp(W * 0.7, 4.6, 0.9, '#ffd9a0', 20, 12));
  return { root, fires, clouds: sky.moving, flag, mood: MORNING_MOOD };
}

/** Budynek dworca. Lico w z = 0, biegnie w stronę +x. */
function stationHouse(w: number): THREE.Group {
  const h = 6;
  const g = group(put(box(w, h, 5, '#a8604a'), w / 2, h / 2, -2.62), put(box(w + 0.5, 0.28, 5.8, '#4f5f6d'), w / 2, h + 0.1, -2.5), put(box(w, 0.9, 0.2, '#6d6a72'), w / 2, 0.45, -0.1), put(box(w, 0.22, 0.24, CREAM), w / 2, h - 0.45, -0.1));
  const random = dice(29);
  const count = 2 * Math.floor(w / 6.4) + 1;
  const step = w / count;
  for (let row = 0; row < 14; row++) for (let i = 0; i < 26; i++) if (random() < 0.4) g.add(put(box(0.7 + random() * 0.5, 0.26, 0.05, ['#b56b53', '#9b5540', '#bd7760'][i % 3]!), random() * w, 1.1 + row * 0.33, -0.115));
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * step;
    const door = i % 3 === 1;
    const tall = door ? 2.7 : 2;
    const y = door ? 0 : 1.15;
    const lit = random() < 0.6 ? '#ffd27a' : '#53606f';
    // Okno z łukiem: prostokąt i pół walca
    g.add(put(box(1.9, tall + 0.1, 0.16, CREAM), x, y + tall / 2, -0.07), put(tube(0.95, 0.95, 0.16, CREAM, 'matte', 16), x, y + tall, -0.07, Math.PI / 2));
    g.add(put(box(1.6, tall, 0.2, door ? '#4d6b65' : lit, door ? 'matte' : 'glow'), x, y + tall / 2, -0.06), put(tube(0.8, 0.8, 0.2, lit, 'glow', 16), x, y + tall, -0.06, Math.PI / 2));
    g.add(put(box(0.07, tall + 0.8, 0.24, CREAM), x, y + (tall + 0.8) / 2, -0.05), put(box(1.6, 0.08, 0.24, CREAM), x, y + tall, -0.05));
    if (door) for (const s of [-1, 1]) g.add(put(box(0.6, 1, 0.24, lit, 'glow'), x + s * 0.4, 1.75, -0.05), put(ball(0.06, '#e0a83a', 'shiny'), x + s * 0.12, 1.15, 0.08));
  }
  // Wieżyczka z zegarem, który chodzi dwa razy na dobę dobrze
  g.add(put(box(5.4, 3.4, 3.2, '#b56b53'), w / 2, h + 1.7, -2.2), put(box(5.8, 0.25, 3.6, CREAM), w / 2, h + 3.4, -2.2), put(tube(0.2, 3.2, 1.2, '#4f5f6d', 'matte', 4), w / 2, h + 4.1, -2.2, 0, Math.PI / 4));
  g.add(put(tube(0.95, 0.95, 0.12, '#35313a', 'matte', 22), w / 2, h + 2, -0.58, Math.PI / 2), put(tube(0.84, 0.84, 0.06, '#fff6dd', 'glow', 22), w / 2, h + 2, -0.5, Math.PI / 2), put(box(0.07, 0.55, 0.04, '#2b2530'), w / 2 + 0.14, h + 2.2, -0.45, 0, 0, -0.6), put(box(0.05, 0.72, 0.04, '#2b2530'), w / 2 - 0.22, h + 2.22, -0.45, 0, 0, 0.8));
  g.add(put(box(8.4, 1.15, 0.14, '#1f3a52'), w / 2, 4.62, 0.05), put(sign(8.2, 1, '#2f5d8c', CREAM, [['GENERAŁOWO GŁÓWNE', 0.44], ['przesiadka na wojnę', 0.26]]), w / 2, 4.62, 0.13));
  const small = [['KASA', 'kasjer też'], ['POCZEKALNIA', 'pełna od maja'], ['BAR', 'pociąg nie ucieknie'], ['ZGUBY', 'honor, 2 szt.']] as const;
  small.forEach(([first, second], i) => {
    const x = w * [0.12, 0.31, 0.69, 0.88][i]!;
    g.add(put(box(2.7, 0.8, 0.1, '#6b4a30'), x, 4.55, 0.02), put(sign(2.6, 0.72, CREAM, '#8f1f2a', [[first, 0.44], [second, 0.28]]), x, 4.55, 0.08));
  });
  return g;
}

const NIGHT: Sky = { low: [[0.06, 0.1, 0.2], [0.1, 0.17, 0.3]], mid: [[0.025, 0.05, 0.13], [0.04, 0.08, 0.18]], top: [0.008, 0.016, 0.055], stars: 1 };
const NIGHT_MOOD: Mood = { from: [-14, 21, 10], sun: '#9db8ff', power: 1.5, above: '#8ea4d8', below: '#7a6048', fill: 2.1, fog: '#141c30', halo: ['#bcd0ff', 26, 0.8] };

/** Magazyn nocą: wysokie blachy, lampy na łańcuchach i dach, który jest tylko na fakturze. */
function buildDepot(arena: Arena): Yard {
  const W = arena.width / UNITS;
  const D = arena.height / UNITS;
  const H = 5.6;
  const root = new THREE.Group();
  const random = dice(67);

  const floor = group();
  const size = 2.6;
  for (let row = 0; row * size < D; row++) for (let col = 0; col * size < W; col++) {
    floor.add(put(box(size - 0.03, 0.12, size - 0.03, ['#87837f', '#8e8a85', '#7f7b79', '#93908b'][Math.floor(random() * 4)]!), Math.min((col + 0.5) * size, W - size / 2 + 0.6), -0.06, Math.min((row + 0.5) * size, D - size / 2 + 0.6)));
  }
  // Żółte linie wzdłuż regałów i plamy oleju
  for (const s of arena.solids) {
    if (s.kind !== 'rect' || (s.look !== 'rack' && s.look !== 'shelf')) continue;
    const [x, z, w, d] = [s.x / UNITS, s.y / UNITS, s.w / UNITS, s.h / UNITS];
    for (const side of [-0.22, 0.22]) floor.add(d > w ? put(box(0.09, 0.02, d, '#e0b83a'), x + (side < 0 ? side : w + side), 0.008, z + d / 2) : put(box(w, 0.02, 0.09, '#e0b83a'), x + w / 2, 0.008, z + (side < 0 ? side : d + side)));
  }
  for (let i = 0; i < 14; i++) floor.add(put(tube(0.3 + random() * 0.5, 0.3 + random() * 0.5, 0.012, '#55514f', 'shiny', 9), random() * W, 0.006, random() * D));
  const baked = paintLast(bake(floor, { vary: 0.05 }));
  baked.traverse((o) => (o.castShadow = false));
  root.add(baked);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(170, 40), new THREE.MeshLambertMaterial({ color: '#2f3330' }));
  root.add(paintLast(put(soil, W / 2, -0.16, D / 2, -Math.PI / 2), 2), solids(arena));

  const around = group();
  /** Blaszana ściana od środka. Biegnie w stronę +x, lico w z = 0. */
  const sheet = (length: number, gates: readonly (readonly [at: number, first: string, second: string])[], notes: readonly (readonly [at: number, back: string, first: string, second: string])[]) => {
    const g = group(put(box(length, H, 0.2, '#4b5a58'), length / 2, H / 2, -0.16), put(box(length, 1.3, 0.12, '#7a4a35'), length / 2, 0.65, -0.03), put(box(length + 0.3, 0.24, 0.5, '#35413f'), length / 2, H, -0.1));
    const ribs = Math.round(length / 0.7);
    for (let i = 0; i < ribs; i++) g.add(put(box(0.34, H - 1.35, 0.12, i % 2 ? '#5c6e6b' : '#546562'), (i + 0.5) * (length / ribs), (H + 1.3) / 2, -0.04));
    const panes = Math.round(length / 5.2);
    for (let i = 0; i < panes; i++) {
      const x = (i + 0.5) * (length / panes);
      g.add(put(box(2.3, 0.86, 0.12, '#35413f'), x, H - 0.85, 0.02));
      for (let k = 0; k < 3; k++) g.add(put(box(0.66, 0.68, 0.14, (i * 3 + k) % 5 === 2 ? '#26343f' : '#7f9fd0', 'glow'), x + (k - 1) * 0.72, H - 0.85, 0.02));
    }
    for (const [at, first, second] of gates) {
      const x = at * length;
      for (let i = 0; i < 9; i++) g.add(put(box(4, 0.3, 0.1 + (i % 2) * 0.04, i % 2 ? '#8b8f96' : '#7b7f87', 'shiny'), x, 0.2 + i * 0.34, 0.03));
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.add(put(box(0.24, 0.52, 0.18, i % 2 ? '#e0b83a' : '#2b2930'), x + s * 2.12, 0.27 + i * 0.53, 0.05));
      g.add(put(sign(2.4, 0.7, '#e0b83a', '#2b2530', [[first, 0.42], [second, 0.28]]), x, 3.5, 0.08));
    }
    for (const [at, back, first, second] of notes) g.add(put(sign(1.9, 0.86, back, back === CREAM ? '#8f1f2a' : CREAM, [[first, 0.34], [second, 0.26]]), at * length, 2.35, 0.05));
    return g;
  };
  around.add(
    sheet(W, [[0.5, 'BRAMA 1', 'zacięta']], [[0.17, CREAM, 'BHP', 'zdarza się'], [0.8, '#2f5d8c', 'INWENTURA', 'trwa od 1991']]),
    put(sheet(W, [[0.5, 'BRAMA 2', 'też']], [[0.2, '#8f1f2a', 'NIE BIEGAĆ', 'bez powodu'], [0.83, CREAM, 'ZWROTY', 'tylko w snach']]), W, 0, D, 0, Math.PI),
    put(sheet(D, [], [[0.3, CREAM, 'MAGAZYNIER', 'na zapleczu życia'], [0.72, '#2f5d8c', 'GAŚNICA', 'pożyczona']]), 0, 0, D, 0, Math.PI / 2),
    put(sheet(D, [], [[0.3, '#8f1f2a', 'PRZERWA', '8:00–15:00'], [0.72, CREAM, 'DACH', 'jest na fakturze']]), W, 0, 0, 0, -Math.PI / 2),
  );
  // Słupy w rogach zasłaniają szparę, w której spotykają się blachy.
  for (const x of [0, W]) for (const z of [0, D]) around.add(put(box(0.42, H + 0.1, 0.42, '#6b3b2f'), x, H / 2, z));
  // Kratownice, na których miał leżeć dach
  const trusses = 6;
  for (let i = 0; i < trusses; i++) {
    const x = ((i + 0.5) / trusses) * W;
    for (const [y, tall] of [[H + 0.1, 0.16], [H + 1.1, 0.12]] as const) around.add(put(box(0.14, tall, D, '#6b3b2f'), x, y, D / 2));
    for (let k = 0; k < 14; k++) around.add(limb([x, H + (k % 2 ? 1.1 : 0.1), (k / 14) * D], [x, H + (k % 2 ? 0.1 : 1.1), ((k + 1) / 14) * D], 0.045, '#7d4636', 'matte', 5));
  }
  // Lamp jest zawsze sześć, więc w dużym magazynie każda świeci dalej.
  const bright = Math.max(1, W / 46.8);
  const spots = [[0.13, 0.27], [0.13, 0.75], [0.5, 0.2], [0.5, 0.8], [0.87, 0.25], [0.87, 0.73]] as const;
  for (const [kx, kz] of spots) around.add(put(tube(0.015, 0.015, 1.5, '#2b2530', 'matte', 4), kx * W, H - 0.55, kz * D), put(tube(0.08, 0.5, 0.34, '#3f5a55', 'matte', 12), kx * W, H - 1.3, kz * D), put(ball(0.13, '#ffe6b0', 'glow'), kx * W, H - 1.48, kz * D));
  root.add(bake(around, { grounded: true }));
  for (const [kx, kz] of spots) root.add(...lamp(kx * W, H - 1.6, kz * D, '#ffc36e', 62 * bright, 19 * bright));

  const beyond = group();
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    beyond.add(put(pine(random, 8 + random() * 4), W / 2 + Math.cos(a) * (W / 2 + 7 + random() * 6), 0, D / 2 + Math.sin(a) * (D / 2 + 7 + random() * 6)));
  }
  root.add(bake(beyond, { vary: 0.09, shadows: false }));
  const sky = surroundings(W, D, NIGHT, { tones: ['#232c47', '#2f3a59'], shine: '#0d1220' }, random);
  const { flag, mast } = flagpole(W / 2, H, -0.5);
  root.add(...sky.parts, flag, mast);
  return { root, fires: [], clouds: sky.moving, flag, mood: NIGHT_MOOD };
}
