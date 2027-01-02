import * as THREE from 'three';
import { Sheet } from '../rally/ui/sheet.ts';

/** Kolory nieba, gór i mgły w oddali. Światło korzysta z tych samych. */
export type Mood = { top: string; middle: string; haze: string; peaks: readonly [string, string, string] };

/** Liczba od 0 do 1 z numeru, zawsze ta sama. */
const hash = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Góry i chmury na horyzoncie. Jadą razem z kamerą, więc nigdy się nie zbliżają. */
export function horizon(mood: Mood): THREE.Group {
  const root = new THREE.Group();
  const sheet = new Sheet();
  const [low, high, snow] = mood.peaks;
  const peak = (turn: number, far: number, wide: number, tall: number, paint: string) => {
    const [x, z] = [Math.sin(turn) * far, -Math.cos(turn) * far];
    const [sx, sz] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
    const top = new THREE.Vector3(x + sx * (hash(turn * 9) - 0.5) * 0.5, tall, z + sz * (hash(turn * 9) - 0.5) * 0.5);
    const [l, r, m] = [new THREE.Vector3(x - sx, -60, z - sz), new THREE.Vector3(x + sx, -60, z + sz), new THREE.Vector3(x * 0.93, -60, z * 0.93)];
    sheet.triangle(l, m, top, paint, 1.05);
    sheet.triangle(m, r, top, paint, 0.9);
    if (tall < 60) return;
    const cap = (p: THREE.Vector3, t: number) => top.clone().lerp(p, t).multiplyScalar(0.998);
    sheet.triangle(cap(l, 0.2), cap(m, 0.27), top.clone().multiplyScalar(0.998), snow, 1);
    sheet.triangle(cap(m, 0.27), cap(r, 0.17), top.clone().multiplyScalar(0.998), snow, 0.9);
  };
  for (let i = 0; i < 20; i++) peak(i * 0.314 + hash(i) * 0.12, 430, 110 + hash(i * 3) * 50, 45 + hash(i * 5) * 60, high);
  for (let i = 0; i < 26; i++) peak(i * 0.242 + hash(i + 40) * 0.1, 380, 75 + hash(i * 7) * 40, 8 + hash(i * 11) * 34, low);
  const mesh = sheet.mesh(false);
  mesh.material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), 42);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 42; i++) {
    const cloud = Math.floor(i / 6);
    const turn = cloud * 0.93 + 0.3;
    const size = 9 + hash(i) * 9;
    dummy.position.set(Math.sin(turn) * 400 + Math.cos(turn) * ((i % 6) - 2.5) * 13, 105 + hash(cloud + 3) * 62 + hash(i * 3) * 5, -Math.cos(turn) * 400 + Math.sin(turn) * ((i % 6) - 2.5) * 13);
    dummy.scale.set(size * 1.3, size * 0.62, size);
    dummy.updateMatrix();
    puffs.setMatrixAt(i, dummy.matrix);
  }
  root.add(mesh, puffs);
  root.traverse((o) => ((o.frustumCulled = false), (o.renderOrder = 3)));
  return root;
}

/** Niebo od góry do mgły, na tło sceny. */
export function skyOf(mood: Mood): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, mood.top);
  fade.addColorStop(0.3, mood.middle);
  fade.addColorStop(0.5, mood.haze);
  fade.addColorStop(1, mood.haze);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 4, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
