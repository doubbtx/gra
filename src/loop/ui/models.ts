import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Figure, studio, type Art } from '../../ui/figure.ts';
import { bake, box, group, put, sign, tube } from '../../ui/kit.ts';
import { C } from '../../ui/palette.ts';
import { UNITS } from '../data/rules.ts';
import type { Floor } from '../sim/types.ts';
import { BODY_SCALE, CRATE } from './shapes.ts';

// Magazyn nocą. Wymiary w metrach, środek magazynu w punkcie 0, kamera po stronie +z.

const CONCRETE = '#8b8f98';
const LINE = '#6d717b';
const WOOD = '#c99a5b';
const PLANK = '#a9783f';

/** Gdzie leżą odstawione skrzynie: paleta za linią, do której da się dojść, więc nikt w nie nie wchodzi. */
export const PALLET = { out: 0.72, columns: 4, rows: 2, pitch: CRATE + 0.05 };

export function warehouseModel(floor: Floor): THREE.Group {
  const R = floor.radius / UNITS;
  const root = group(put(tube(R + 3.4, R + 3.6, 0.3, '#3b4150', 'matte', 40), 0, -0.2, 0), put(tube(R, R, 0.3, CONCRETE, 'matte', 64), 0, -0.15, 0));
  // Dylatacje w betonie dzielą podłogę na płyty.
  const lines = floor.docks.length * 2;
  for (let i = 0; i < lines; i++) {
    const a = ((i + 0.5) / lines) * Math.PI * 2;
    root.add(put(box(0.05, 0.02, R * 0.62, LINE), Math.sin(a) * R * 0.69, 0, Math.cos(a) * R * 0.69, 0, a));
  }
  for (const r of [0.38, 0.72]) for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    root.add(put(box((Math.PI * 2 * R * r) / 48 + 0.02, 0.02, 0.05, LINE), Math.sin(a) * R * r, 0, Math.cos(a) * R * r, 0, a));
  }
  // Niski próg pokazuje, dokąd da się dojść. Przy paletach jest w paski.
  const parts = 80;
  for (let i = 0; i < parts; i++) {
    const a = (i / parts) * Math.PI * 2;
    const x = Math.sin(a) * (R + 0.12);
    const z = Math.cos(a) * (R + 0.12);
    const near = floor.docks.some((d) => Math.sqrt((d.x / UNITS - x) ** 2 + (d.y / UNITS - z) ** 2) < 2.5);
    root.add(put(box((Math.PI * 2 * (R + 0.12)) / parts + 0.02, near ? 0.14 : 0.42, 0.26, near ? (i % 2 ? C.gold : C.ink) : '#5a6172'), x, near ? 0.03 : 0.17, z, 0, a));
  }
  for (const dock of floor.docks) {
    const a = Math.atan2(dock.x, dock.y);
    const pallet = group();
    const w = PALLET.columns * PALLET.pitch + 0.1;
    const d = PALLET.rows * PALLET.pitch + 0.1;
    for (let i = 0; i < 5; i++) pallet.add(put(box(w, 0.07, d / 5 - 0.05, WOOD), 0, 0.17, ((i + 0.5) / 5 - 0.5) * d));
    for (const s of [-1, 0, 1]) pallet.add(put(box(0.16, 0.16, d, PLANK), (s * (w - 0.2)) / 2, 0.06, 0));
    root.add(put(pallet, Math.sin(a) * (R + PALLET.out + 0.24), 0, Math.cos(a) * (R + PALLET.out + 0.24), 0, a));
  }
  return bake(root, { vary: 0.04 });
}

/** Beczka. Jej promień to dokładnie miejsce, w które nie da się wejść. */
export function barrelModel(radius: number): THREE.Group {
  const r = radius / UNITS;
  return bake(group(
    put(tube(r * 0.95, r * 0.95, 1.1, '#3f7f86', 'matte', 14), 0, 0.55, 0),
    ...[0.08, 0.4, 0.74, 1.08].map((y) => put(tube(r, r, 0.07, '#2f5f66', 'matte', 14), 0, y, 0)),
    put(tube(r * 0.86, r * 0.86, 0.02, '#58a3ab', 'matte', 14), 0, 1.12, 0),
    put(tube(0.07, 0.07, 0.05, C.ink, 'matte', 8), r * 0.45, 1.14, 0.1),
  ));
}

const single = (root: THREE.Object3D) => bake(root, { only: 'matte' }).children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;

/** Środek bryły jest w środku skrzyni. */
export function crateModel(kind: 'box' | 'heavy'): THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
  const s = CRATE;
  const heavy = kind === 'heavy';
  const root = group(box(s - 0.06, s - 0.06, s - 0.06, heavy ? '#7c2f35' : WOOD));
  // Listwy na krawędziach
  const edge = heavy ? C.gold : PLANK;
  const w = heavy ? 0.1 : 0.09;
  const h = s / 2 - w / 2;
  for (const a of [-h, h]) for (const b of [-h, h]) root.add(put(box(s, w, w, edge), 0, a, b), put(box(w, s, w, edge), a, 0, b), put(box(w, w, s, edge), a, b, 0));
  if (!heavy) root.add(put(box(s * 1.18, 0.05, 0.07, PLANK), 0, s / 2 - 0.03, 0, 0, Math.PI / 4));
  return single(root);
}

/** Trójka na wieku ciężkiej skrzyni, żeby było widać, ile jest warta. */
export function heavyLabel(points: number): THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
  const label = sign(CRATE * 0.66, CRATE * 0.66, '#7c2f35', '#fff3d6', [[String(points), 0.86]], false);
  label.geometry.rotateX(-Math.PI / 2).translate(0, CRATE / 2 + 0.012, 0);
  return label as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
}

/** Kwadrat z taśmy na podłodze: tu zaraz spadnie skrzynia. */
export function markGeometry(): THREE.BufferGeometry {
  return new THREE.RingGeometry(CRATE * 0.6, CRATE * 0.74, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
}

/** Ile metrów pokazuje jedno pole arkusza z tekturowymi generałami i ile ma pikseli. */
const CELL = { width: 2.3, height: 2.9, pixels: 100 };
export const CUTOUT = { width: CELL.width * BODY_SCALE, height: CELL.height * BODY_SCALE };

/**
 * Arkusz z tekturowymi generałami: w górnym rzędzie zwykła tektura, w dolnym złota, dla kopii człowieka.
 * Zdjęcia robi ten sam `renderer`, którym rysujemy grę, więc trzeba to zrobić przed pierwszą klatką.
 */
export function cutoutSheet(renderer: THREE.WebGLRenderer, art: Art): THREE.Texture {
  const w = Math.round(CELL.width * CELL.pixels);
  const h = Math.round(CELL.height * CELL.pixels);
  const count = GENERALS.length;
  const scene = new THREE.Scene();
  studio(scene);
  const camera = new THREE.OrthographicCamera(-CELL.width / 2, CELL.width / 2, CELL.height - 0.12, -0.12, 0.1, 30);
  camera.position.set(0, 0, 10);
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.setClearColor('#000000', 0);
  const canvas = document.createElement('canvas');
  canvas.width = w * count;
  canvas.height = h * 2;
  const ctx = canvas.getContext('2d')!;
  const photo = document.createElement('canvas');
  photo.width = w;
  photo.height = h;
  const paint = photo.getContext('2d')!;
  for (let i = 0; i < count; i++) {
    const figure = new Figure(art, i, false);
    figure.pose({ loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 0 });
    scene.add(figure.root);
    renderer.render(scene, camera);
    scene.remove(figure.root);
    for (const [row, border] of [[0, '#c9a06a'], [1, C.gold]] as const) {
      const x = i * w;
      const y = row * h;
      // Sam kształt w kolorze tektury, rozsunięty na boki, daje równą obwódkę.
      paint.globalCompositeOperation = 'source-over';
      paint.clearRect(0, 0, w, h);
      paint.drawImage(renderer.domElement, 0, 0, w, h);
      paint.globalCompositeOperation = 'source-in';
      paint.fillStyle = border;
      paint.fillRect(0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      for (let k = 0; k < 24; k++) ctx.drawImage(photo, x + Math.cos((k / 24) * Math.PI * 2) * 9, y + Math.sin((k / 24) * Math.PI * 2) * 9);
      ctx.drawImage(photo, x, y);
      // Wyblakły druk: spod farby prześwituje tektura.
      ctx.globalAlpha = 0.8;
      ctx.drawImage(renderer.domElement, x, y, w, h);
      ctx.restore();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Tekturowa kopia generała z arkusza. Stoi na podłodze, w punkcie 0. */
export function cutoutGeometry(general: number, gold: boolean): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(CUTOUT.width, CUTOUT.height).translate(0, CUTOUT.height / 2 - 0.12 * BODY_SCALE, 0);
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (general + uv.getX(i)) / GENERALS.length, (uv.getY(i) + (gold ? 0 : 1)) / 2);
  return geometry;
}
