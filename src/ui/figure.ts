import * as THREE from 'three';
import { GENERALS } from '../data/generals.ts';
import { stackHeight } from '../sim/match.ts';
import { bulletMesh, generalModel, HEAD_TOP, hatMesh, type GeneralModel } from './model.ts';
import { UNITS } from './yard.ts';

const MAX_HATS = 40;
const HAT_SCALE = 1.12;

type Flight = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number };

/** Generał ze stosem czapek. Ten sam kod rysuje rywali na placu i Twoją figurkę w rogu. */
export class Figure {
  readonly root = new THREE.Group();
  private readonly model: GeneralModel;
  private readonly hats: THREE.Mesh[] = [];
  private readonly art: Art;
  private readonly gun: boolean;
  private walk = 0;
  private swayX = 0;
  private swayV = 0;
  private lastSide = 0;
  flight: Flight | null = null;

  /** `gun: false` daje generała z pustymi rękami. */
  constructor(art: Art, general: number, gun = true) {
    this.art = art;
    this.gun = gun;
    const source = art.generals[general]!;
    const legs = source.legs.map((l) => l.clone()) as GeneralModel['legs'];
    const upper = new THREE.Group();
    const armed = source.armed.clone();
    const empty = source.empty.clone();
    const free = source.free.clone();
    const arms: THREE.Object3D[] = [source.armed, source.empty, source.free];
    for (const child of source.upper.children) if (!arms.includes(child)) upper.add(child.clone());
    upper.add(armed, empty, free);
    const hat = source.hat.clone();
    upper.add(hat);
    this.model = { root: this.root, upper, legs, armed, empty, free, hat };
    this.model.hat.position.set(0, HEAD_TOP, 0);
    this.root.add(...legs, upper);
  }

  pose(p: { loaded: boolean; speed: number; sideSpeed: number; slope: number; charging: boolean; stunned: boolean; stack: readonly number[]; time: number; dt: number }): void {
    const { upper, legs, armed, empty, free } = this.model;
    armed.visible = this.gun && p.loaded;
    empty.visible = this.gun && !p.loaded;
    free.visible = !this.gun;
    armed.rotation.x = -Math.atan(p.slope) * 0.8;
    this.walk = p.speed > 0.6 ? this.walk + p.dt * (5 + p.speed * 2.1) : 0;
    const stride = Math.sin(this.walk) * Math.min(0.85, p.speed * 0.17);
    legs[0].rotation.x = stride;
    legs[1].rotation.x = -stride;
    upper.position.y = this.walk ? Math.abs(Math.cos(this.walk)) * 0.07 : Math.sin(p.time / 420) * 0.008;
    upper.rotation.x = p.charging ? 0.55 : Math.min(0.12, p.speed * 0.024);
    upper.rotation.z = p.stunned ? Math.sin(p.time / 90) * 0.16 : Math.sin(this.walk) * 0.05;

    // Stos buja się z opóźnieniem względem nóg.
    this.swayV += (p.sideSpeed - this.lastSide) * -1.0 + (-this.swayX * 90 - this.swayV * 6) * p.dt;
    this.lastSide = p.sideSpeed;
    this.swayX = THREE.MathUtils.clamp(this.swayX + this.swayV * p.dt, -1, 1);
    const count = Math.min(MAX_HATS, p.stack.length);
    const step = count ? stackHeight(count) / UNITS / count : 0;
    while (this.hats.length < count) {
      const hat = new THREE.Mesh();
      hat.castShadow = hat.receiveShadow = true;
      hat.scale.setScalar(HAT_SCALE);
      this.hats.push(hat);
      this.model.upper.add(hat);
    }
    this.hats.forEach((hat, i) => {
      hat.visible = i < count;
      if (!hat.visible) return;
      const source = this.art.hats[p.stack[i]!]!;
      hat.geometry = source.geometry;
      hat.material = source.material;
      const k = (i + 1) / Math.max(5, count);
      // Każda czapka leży trochę inaczej, ale zawsze tak samo dla tego samego miejsca w stosie.
      hat.position.set(this.swayX * k * (1 + k) * 0.55 + Math.sin(i * 2.7) * 0.05, HEAD_TOP + 0.08 + (i + 1) * step, Math.cos(i * 1.9) * 0.04);
      hat.rotation.set(Math.sin(i * 2.1) * 0.07, Math.sin(i * 3.7) * 0.5, -this.swayX * k * 0.35 + Math.sin(i * 1.7) * 0.08);
    });
  }

  tumble(dt: number): boolean {
    const f = this.flight;
    if (!f) return false;
    f.life -= dt;
    if (f.life <= 0) {
      this.flight = null;
      return false;
    }
    f.vz -= 11 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;
    this.root.position.set(f.x, f.z, f.y);
    this.root.rotation.x -= dt * 9;
    this.root.rotation.z += dt * 3;
    return true;
  }
}

/** Gotowe bryły, wspólne dla świata, ręki i portretów w menu. */
export class Art {
  readonly generals = GENERALS.map(generalModel);
  readonly hats = GENERALS.map(hatMesh);
  readonly bullet = bulletMesh();
}

/** Światło do zdjęć i do ręki z bronią. Zwraca słońce, żeby dało się je obracać. */
export function studio(scene: THREE.Scene): THREE.DirectionalLight {
  const sun = new THREE.DirectionalLight('#ffb27a', 3.2);
  const back = new THREE.DirectionalLight('#7f8dff', 1.6);
  sun.position.set(-3, 3, 4);
  back.position.set(4, 2, -3);
  scene.add(sun, back, new THREE.HemisphereLight('#aab4ff', '#7a4a4a', 1.5));
  return sun;
}

type Portraits = { generals: string[]; hats: string[] };
let taken: Portraits | null = null;

/** Portrety do menu i ikony czapek do paska z wynikami. Robione raz na całą grę, z tych samych brył. */
export function portraits(art: Art): Portraits {
  if (taken) return taken;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;
  const scene = new THREE.Scene();
  studio(scene);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 50);
  const shoot = (object: THREE.Object3D, width: number, height: number, from: THREE.Vector3, at: THREE.Vector3) => {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.copy(from);
    camera.lookAt(at);
    camera.updateProjectionMatrix();
    scene.add(object);
    renderer.render(scene, camera);
    scene.remove(object);
    return renderer.domElement.toDataURL();
  };
  const result = {
    generals: GENERALS.map((_, i) => {
      const figure = new Figure(art, i);
      figure.pose({ loaded: true, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 0 });
      figure.root.rotation.y = 0.22;
      return shoot(figure.root, 170, 232, new THREE.Vector3(0, 1.7, 7.6), new THREE.Vector3(0, 1.26, 0));
    }),
    hats: art.hats.map((hat) => {
      const copy = hat.clone();
      copy.rotation.y = 0.35;
      return shoot(copy, 144, 108, new THREE.Vector3(0, 0.75, 2.85), new THREE.Vector3(0, 0.15, 0));
    }),
  };
  renderer.dispose();
  renderer.forceContextLoss();
  taken = result;
  return result;
}
