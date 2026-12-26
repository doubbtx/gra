import * as THREE from 'three';
import type { General } from '../../data/generals.ts';
import { Figure, type Models } from '../../ui/figure.ts';
import { bake, ball, box, group, lathe, limb, part, put, tube } from '../../ui/kit.ts';
import { generalModel, hatMesh } from '../../ui/model.ts';
import { UNIFORMS } from '../data/options.ts';

/** Na co patrzy kamera: wysokość środka kadru, ile metrów widać w pionie i jak obrócony stoi generał. */
export type View = { y: number; tall: number; turn: number; gun?: true };
export const VIEWS = {
  all: { y: 1.3, tall: 3.5, turn: 0.3 },
  head: { y: 1.88, tall: 1.75, turn: 0.35 },
  front: { y: 1.2, tall: 3, turn: 0.3 },
  back: { y: 1.25, tall: 3.3, turn: Math.PI + 0.5 },
  feet: { y: 0.6, tall: 1.9, turn: 0.55 },
  gun: { y: 1.25, tall: 3.1, turn: 0.85, gun: true },
} as const satisfies Record<string, View>;

const WALL = '#8a9ca3';
const WOOD = '#7a5136';
const STEEL = '#c9ccd6';
const BRASS = '#f0bd3e';
const FLOOR = -0.4;

/** Ściana dookoła sceny, widziana od środka. */
const around = (r: number, height: number, y: number, color: string) => put(part(new THREE.CylinderGeometry(r, r, height, 28, 1, true).scale(-1, 1, 1), color), 0, y, 0);

/** Magazyn mundurowy: podest krawiecki, wieszak z mundurami, lustro, parawan i pudła na czapki. */
function roomModel(): THREE.Group {
  const room = group(
    put(tube(9, 9, 0.1, '#5b463c', 'matte', 40), 0, FLOOR - 0.05, 0),
    around(8.5, 9, 4, WALL),
    around(8.42, 1.25, 0.2, '#5f7a78'),
    around(8.38, 0.1, 0.88, BRASS),
    lathe([[1.5, FLOOR], [1.5, -0.24], [1.44, -0.2], [1.2, -0.2], [1.2, -0.04], [1.14, 0], [0, 0]], '#8e2f33', 'matte', 28),
    put(tube(1.215, 1.215, 0.05, BRASS, 'shiny', 28), 0, -0.12, 0),
  );
  const rail = group(limb([-1.9, 2.3, 0], [1.9, 2.3, 0], 0.045, STEEL, 'shiny'));
  for (const x of [-1.9, 1.9]) rail.add(limb([x, -0.3, 0], [x, 2.3, 0], 0.045, STEEL, 'shiny'), limb([x, -0.3, -0.4], [x, -0.3, 0.4], 0.045, STEEL, 'shiny'));
  // Wiszą na nim kolory z magazynu, te same, które można wybrać.
  UNIFORMS.slice(0, 11).forEach(([color], i) => {
    const x = -1.6 + i * 0.32;
    const coat = lathe([[0.36, 0], [0.33, 0.55], [0.31, 0.95], [0.12, 1.12], [0, 1.13]], color, 'matte', 8);
    coat.scale.set(0.42, 1, 1);
    rail.add(put(coat, x, 0.98, 0), limb([x, 2.1, 0], [x, 2.3, 0], 0.018, STEEL, 'shiny', 5));
  });
  room.add(put(rail, -2.9, 0, -4.2, 0, 0.45));
  room.add(put(group(
    put(box(1.75, 3.3, 0.12, WOOD), 0, 1.45, 0),
    put(box(1.45, 3.0, 0.04, '#a9c3d6', 'shiny'), 0, 1.45, 0.06),
    put(box(0.12, 1.9, 0.02, '#dbe9f2', 'shiny'), -0.25, 1.75, 0.085, 0, 0, -0.35),
    put(box(0.05, 1.5, 0.02, '#dbe9f2', 'shiny'), 0.02, 1.6, 0.085, 0, 0, -0.35),
    put(ball(0.16, BRASS, 'shiny'), 0, 3.2, 0),
    ...[-0.75, 0.75].map((x) => put(box(0.14, 0.16, 0.8, WOOD), x, -0.32, 0)),
  ), 2.55, 0, -3.1, 0, -0.55));
  for (let i = 0; i < 4; i++) {
    room.add(put(group(
      put(box(0.95, 2.7, 0.06, i % 2 ? '#d8cdb9' : '#6d8b90'), 0, 1.0, 0),
      ...[-0.36, 2.36].map((y) => put(box(0.98, 0.09, 0.1, WOOD), 0, y, 0)),
    ), -1.0 + i * 0.86, 0, -5.3, 0, i % 2 ? 0.42 : -0.42));
  }
  for (const [x, y, z, size] of [[-3.0, FLOOR, -1.1, 0.95], [-2.95, FLOOR + 0.83, -1.15, 0.66], [3.0, FLOOR, -1.0, 0.85]] as const) {
    room.add(
      put(tube(size * 0.55, size * 0.55, size * 0.75, '#d9c39a', 'matte', 14), x, y + size * 0.375, z),
      put(tube(size * 0.59, size * 0.59, size * 0.16, '#8e2f33', 'matte', 14), x, y + size * 0.79, z),
    );
  }
  return bake(room, { vary: 0.03 });
}

/** Podgląd generała na podeście. */
export class Room {
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
  private figure: Figure | null = null;
  private models: Models | null = null;
  private armed: boolean | null = null;
  private view: View = VIEWS.all;
  /** Kadr w tej chwili. Do `view` i `aim` dojeżdża płynnie. */
  private readonly at = { y: 1.3, tall: 3.5, turn: 0.3 };
  private aim = 0.3;
  private size = { width: 1, height: 1, left: 0, bottom: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#8a9ca3');
    // Ciepła żarówka z lewej, chłodne okno z prawej.
    const lamp = new THREE.DirectionalLight('#ffb983', 3.6);
    lamp.position.set(-4, 5.5, 5);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.normalBias = 0.03;
    lamp.shadow.bias = -0.002;
    lamp.shadow.radius = 3;
    Object.assign(lamp.shadow.camera, { left: -5, right: 5, top: 5, bottom: -4, near: 0.5, far: 18 });
    const window = new THREE.DirectionalLight('#7f95ff', 1.7);
    window.position.set(5, 3, -3);
    this.scene.add(lamp, window, new THREE.HemisphereLight('#c3ccff', '#7a5648', 1.5), roomModel());
  }

  /** `left` i `bottom` to miejsce zajęte przez panel. Generał stoi pośrodku tego, co zostaje. */
  resize(width: number, height: number, ratio: number, left: number, bottom: number): void {
    this.size = { width, height, left, bottom };
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
  }

  wear(general: General): void {
    this.undress();
    this.models = { generals: [generalModel(general)], hats: [hatMesh(general)] };
  }

  /** Zdejmuje stare bryły z karty graficznej, bo przy wybieraniu powstaje ich dużo. */
  private undress(): void {
    if (this.figure) this.scene.remove(this.figure.root);
    this.figure = null;
    this.armed = null;
    const { generals, hats } = this.models ?? { generals: [], hats: [] };
    for (const root of [...generals.map((g) => g.root), ...hats]) root.traverse((o) => o instanceof THREE.Mesh && (o.geometry as THREE.BufferGeometry).dispose());
    this.models = null;
  }

  look(view: View): void {
    if (view === this.view) return;
    this.view = view;
    // Najkrótsza droga do nowego kąta, także po kilku obrotach ręką.
    const turns = Math.round((this.at.turn - view.turn) / (Math.PI * 2));
    this.at.turn -= turns * Math.PI * 2;
    this.aim = view.turn;
  }

  /** Obrót ręką. Zostaje, dopóki gracz nie wybierze czegoś, co widać z innej strony. */
  turn(by: number): void {
    this.at.turn += by;
    this.aim = this.at.turn;
  }

  /** Jeden obrót na podeście, żeby obejrzeć się z każdej strony. */
  spin(): void {
    if (!this.calm) this.at.turn = this.aim - Math.PI * 2;
  }

  /** Miejsce nad czapką na ekranie, do dymku. */
  overHead(): { x: number; y: number } {
    const p = new THREE.Vector3(0, 2.6, 0).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height };
  }

  render(time: number, dt: number): void {
    const ease = (speed: number) => (this.calm ? 1 : 1 - Math.exp(-dt * speed));
    this.at.y += (this.view.y - this.at.y) * ease(7);
    this.at.tall += (this.view.tall - this.at.tall) * ease(7);
    this.at.turn += (this.aim - this.at.turn) * ease(5);

    const armed = this.view.gun === true;
    if (this.models && this.armed !== armed) {
      if (this.figure) this.scene.remove(this.figure.root);
      this.figure = new Figure(this.models, 0, armed);
      this.scene.add(this.figure.root);
      this.armed = armed;
    }
    this.figure?.pose({ loaded: true, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: this.calm ? 0 : time, dt });
    if (this.figure) this.figure.root.rotation.y = this.at.turn;

    // Kadr liczymy dla wolnej części okna, a potem rozszerzamy go pod panel, żeby panel niczego nie zasłaniał.
    const { width, height, left, bottom } = this.size;
    const w = Math.max(1, width - left);
    const h = Math.max(1, height - bottom);
    // W wąskim oknie generał ma się zmieścić także wszerz.
    const tall = Math.max(this.at.tall, (this.at.tall * 0.72 * h) / w);
    const distance = tall / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, -left, 0, width, height);
    this.camera.position.set(0, this.at.y + distance * 0.09, distance);
    this.camera.lookAt(0, this.at.y, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }
}
