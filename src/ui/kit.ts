import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Wykończenie powierzchni. `glow` świeci samo i nie łapie cieni. */
export type Finish = 'matte' | 'shiny' | 'glow';
type Vec = readonly [x: number, y: number, z: number];

const MATERIALS: Record<Finish, THREE.Material> = {
  // Matowe powierzchnie zajmują prawie cały ekran, więc mają najtańsze światło.
  matte: new THREE.MeshLambertMaterial({ vertexColors: true }),
  shiny: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.3 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};
const DRAFT = new THREE.MeshBasicMaterial();

// Klocki robocze. Same się nie wyświetlają: dopiero `bake` skleja je w gotową bryłę.

export function part(geometry: THREE.BufferGeometry, color: string, finish: Finish = 'matte'): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, DRAFT);
  mesh.userData = { color, finish };
  return mesh;
}

export function ball(r: number, color: string, finish?: Finish, scale: Vec = [1, 1, 1], detail = r > 0.2 ? 2 : 1): THREE.Mesh {
  const mesh = part(new THREE.IcosahedronGeometry(r, detail), color, finish);
  mesh.scale.set(...scale);
  return mesh;
}

export function tube(top: number, bottom: number, height: number, color: string, finish?: Finish, sides = 10): THREE.Mesh {
  return part(new THREE.CylinderGeometry(top, bottom, height, sides), color, finish);
}

export function box(w: number, h: number, d: number, color: string, finish?: Finish): THREE.Mesh {
  return part(new THREE.BoxGeometry(w, h, d), color, finish);
}

export function lathe(profile: readonly (readonly [r: number, y: number])[], color: string, finish?: Finish, sides = 14): THREE.Mesh {
  return part(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), color, finish);
}

/** Kończyna albo pręt między dwoma punktami. */
export function limb(from: Vec, to: Vec, r: number, color: string, finish?: Finish, sides = 7): THREE.Mesh {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const mesh = part(new THREE.CapsuleGeometry(r, a.distanceTo(b), 2, sides), color, finish);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return mesh;
}

export function path(points: readonly Vec[], r: number, color: string, finish?: Finish, steps = points.length * 2): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return part(new THREE.TubeGeometry(curve, steps, r, 5), color, finish);
}

/** Płaski kształt nadmuchany w bryłę. */
export function slab(draw: (s: THREE.Shape) => void, depth: number, puff: number, color: string, finish?: Finish): THREE.Mesh {
  const shape = new THREE.Shape();
  draw(shape);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: puff > 0, bevelSize: puff, bevelThickness: puff, bevelSegments: 1, curveSegments: 4 });
  geometry.translate(0, 0, -depth / 2);
  return part(geometry, color, finish);
}

export function put<T extends THREE.Object3D>(object: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  object.position.set(x, y, z);
  if (rx || ry || rz) object.rotation.set(rx, ry, rz);
  return object;
}

export function group(...parts: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  if (parts.length) g.add(...parts);
  return g;
}

export type BakeOptions = {
  /** O ile różnią się odcieniem sąsiednie ścianki. To daje wrażenie ręcznej roboty. */
  vary?: number;
  /** Przyciemnienie przy ziemi, jakby brakowało tam światła. */
  grounded?: boolean;
  shadows?: boolean;
  /** Wszystko w jednym wykończeniu, żeby powstała dokładnie jedna bryła. */
  only?: Finish;
  /** Numery stawów dla sztywnych części tej samej siatki. */
  joints?: ReadonlyMap<THREE.Object3D, number>;
};

/** Podłogę i pole rysujemy po reszcie, bo w większości coś na nich stoi, a zasłoniętych pikseli karta nie maluje. Obraz jest ten sam. Większy numer to dalsze tło. */
export function paintLast<T extends THREE.Object3D>(floor: T, order = 1): T {
  floor.traverse((object) => (object.renderOrder = order));
  return floor;
}

// Rajd i inne statyczne modele łączą tułów z częściami bez szkieletu.
// Obie wersje korzystają z tych samych buforów pozycji, kolorów i normalnych.
const skins = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
export const skinFor = (geometry: THREE.BufferGeometry) => skins.get(geometry);

/** Skleja wszystkie klocki w najwyżej trzy bryły, po jednej na wykończenie. */
export function bake(root: THREE.Object3D, { vary = 0.05, grounded = false, shadows = true, only, joints }: BakeOptions = {}): THREE.Group {
  root.updateMatrixWorld(true);
  const lists: Record<Finish, THREE.BufferGeometry[]> = { matte: [], shiny: [], glow: [] };
  const result = new THREE.Group();
  const color = new THREE.Color();
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const { color: paint, finish: own } = object.userData as { color?: string; finish: Finish };
    const finish = only ?? own;
    if (!paint) {
      // Napisy mają własną teksturę, więc zostają osobno.
      const copy = new THREE.Mesh(object.geometry as THREE.BufferGeometry, object.material as THREE.Material);
      copy.applyMatrix4(object.matrixWorld);
      copy.receiveShadow = shadows;
      result.add(copy);
      return;
    }
    const source = object.geometry as THREE.BufferGeometry;
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    for (const name of Object.keys(geometry.attributes)) if (name !== 'position') geometry.deleteAttribute(name);
    geometry.applyMatrix4(object.matrixWorld);
    const at = geometry.getAttribute('position') as THREE.BufferAttribute;
    if (object.matrixWorld.determinant() < 0) flip(at);
    geometry.computeVertexNormals();

    const colors = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i += 3) {
      const shade = 1 + (random() - 0.5) * 2 * (finish === 'glow' ? 0 : vary);
      for (let k = i; k < i + 3; k++) {
        const y = at.getY(k);
        const low = grounded ? 0.62 + 0.38 * Math.min(1, Math.max(0, y) / 0.9) : 1;
        color.set(paint).multiplyScalar(shade * low).toArray(colors, k * 3);
      }
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (joints) {
      let parent: THREE.Object3D | null = object;
      while (parent && !joints.has(parent)) parent = parent.parent;
      const index = parent ? joints.get(parent)! : 0;
      const ids = new Uint8Array(at.count * 4);
      const weights = new Uint8Array(at.count * 4);
      for (let i = 0; i < ids.length; i += 4) {
        ids[i] = index;
        weights[i] = 255;
      }
      geometry.setAttribute('skinIndex', new THREE.BufferAttribute(ids, 4));
      geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
    }
    lists[finish].push(geometry);
  });

  for (const finish of ['matte', 'shiny', 'glow'] as const) {
    if (!lists[finish].length) continue;
    const geometry = mergeGeometries(lists[finish])!;
    if (joints) {
      const skin = new THREE.BufferGeometry();
      for (const [name, buffer] of Object.entries(geometry.attributes)) skin.setAttribute(name, buffer);
      geometry.deleteAttribute('skinIndex');
      geometry.deleteAttribute('skinWeight');
      skins.set(geometry, skin);
    }
    const mesh = new THREE.Mesh(geometry, MATERIALS[finish]);
    mesh.castShadow = mesh.receiveShadow = shadows && finish !== 'glow';
    result.add(mesh);
  }
  return result;
}

/** Lustrzane odbicie wywraca ścianki na lewą stronę, więc zamieniamy kolejność wierzchołków. */
function flip(at: THREE.BufferAttribute): void {
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < at.count; i += 3) {
    a.fromBufferAttribute(at, i + 1);
    b.fromBufferAttribute(at, i + 2);
    at.setXYZ(i + 1, b.x, b.y, b.z);
    at.setXYZ(i + 2, a.x, a.y, a.z);
  }
}

/** Tablica z napisem. `lines` to tekst i wysokość liter jako część wysokości tablicy. */
export function sign(w: number, h: number, back: string, front: string, lines: readonly (readonly [text: string, size: number])[], frame = true): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.height = 256;
  canvas.width = Math.round((256 * w) / h);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (frame) {
    ctx.strokeStyle = front;
    ctx.lineWidth = 9;
    ctx.strokeRect(13, 13, canvas.width - 26, canvas.height - 26);
  }
  ctx.fillStyle = front;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const total = lines.reduce((sum, [, size]) => sum + size * 1.16, 0);
  let y = 128 - (total * 256) / 2;
  for (const [text, size] of lines) {
    ctx.font = `800 ${size * 256}px Rubik, sans-serif`;
    y += (size * 1.16 * 256) / 2;
    ctx.fillText(text, canvas.width / 2, y, canvas.width - 50);
    y += (size * 1.16 * 256) / 2;
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map }));
}

/** Kłąb dymu, obłok i pył to ta sama bryła. */
export const puffGeometry = (): THREE.BufferGeometry => new THREE.IcosahedronGeometry(1, 1);
