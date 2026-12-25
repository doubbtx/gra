import * as THREE from 'three';
import { GENERALS } from '../data/generals.ts';
import { bulletOf, isLethal, speedOf, stackHeight } from '../sim/match.ts';
import type { Arena, GameEvent, MatchState } from '../sim/types.ts';
import { bulletMesh, generalModel, HEAD_TOP, handModel, hatMesh, type GeneralModel } from './model.ts';
import { buildYard, glow, UNITS, type Yard } from './yard.ts';

const MAX_HATS = 40;
const HAT_SCALE = 1.12;
/** Skąd świeci zachodzące słońce. */
const SUN = new THREE.Vector3(-22, 13, 9);

type Point = { x: number; y: number; z: number };
export type Positions = { players: Point[]; bullets: Point[]; hats: Map<number, Point> };

export function positionsOf(state: MatchState): Positions {
  return {
    players: state.players.map((p) => ({ x: p.x, y: p.y, z: 0 })),
    bullets: state.bullets.map((b) => ({ x: b.x, y: b.y, z: b.z })),
    hats: new Map(state.hats.map((h) => [h.id, { x: h.x, y: h.y, z: h.z }])),
  };
}

/** Kamera w układzie gry: x i y to arena, z to wysokość, kąty w radianach. Kąt 0 patrzy na wschód. */
export type Eye = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; fov: number };

export type Frame = {
  state: MatchState;
  /** Położenia z poprzedniego ticku, żeby ruch był płynny także na ekranach szybszych niż 60 Hz. */
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  cast: readonly number[];
  /** Gracz, którego oczami patrzymy. Zamiast jego figurki rysujemy rękę z bronią. */
  viewer: number;
  /** Zwycięzca na ekranie wyników. Widać go zawsze, nawet jeśli w ostatniej chwili oberwał. */
  winner: number;
  eye: Eye;
};

type Flight = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number };

/** Generał ze stosem czapek. Ten sam kod rysuje rywali na placu i Twoją figurkę w rogu. */
class Figure {
  readonly root = new THREE.Group();
  private readonly model: GeneralModel;
  private readonly hats: THREE.Mesh[] = [];
  private readonly art: Art;
  private walk = 0;
  private swayX = 0;
  private swayV = 0;
  private lastSide = 0;
  flight: Flight | null = null;

  constructor(art: Art, general: number) {
    this.art = art;
    const source = art.generals[general]!;
    const legs = source.legs.map((l) => l.clone()) as GeneralModel['legs'];
    const upper = new THREE.Group();
    const armed = source.armed.clone();
    const empty = source.empty.clone();
    for (const child of source.upper.children) if (child !== source.armed && child !== source.empty) upper.add(child.clone());
    upper.add(armed, empty);
    const hat = source.hat.clone();
    upper.add(hat);
    this.model = { root: this.root, upper, legs, armed, empty, hat };
    this.model.hat.position.set(0, HEAD_TOP, 0);
    this.root.add(...legs, upper);
  }

  pose(p: { loaded: boolean; speed: number; sideSpeed: number; slope: number; charging: boolean; stunned: boolean; stack: readonly number[]; time: number; dt: number }): void {
    const { upper, legs, armed, empty } = this.model;
    armed.visible = p.loaded;
    empty.visible = !p.loaded;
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

function studio(scene: THREE.Scene): THREE.DirectionalLight {
  const sun = new THREE.DirectionalLight('#ffb27a', 3.2);
  const back = new THREE.DirectionalLight('#7f8dff', 1.6);
  sun.position.set(-3, 3, 4);
  back.position.set(4, 2, -3);
  scene.add(sun, back, new THREE.HemisphereLight('#aab4ff', '#7a4a4a', 1.5));
  return sun;
}

/** Portrety do menu i ikony czapek do paska z wynikami. Robione raz, z tych samych brył co gra. */
export function portraits(art: Art): { generals: string[]; hats: string[] } {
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
  return result;
}

type BulletView = { model: THREE.Object3D; mark: THREE.Group; ring: THREE.Mesh; beam: THREE.Mesh; shine: THREE.Sprite; trail: THREE.Mesh };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; life: number; total: number; size: number; heavy: boolean; color: THREE.Color };

const additive = (color: string, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });

export class World {
  readonly art = new Art();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(64, 1, 0.06, 420);
  private readonly yard: Yard;
  private readonly flagBase: Float32Array;
  private figures: { figure: Figure; general: number }[] = [];
  private readonly bullets: BulletView[] = [];
  private readonly groundHats = new Map<number, THREE.Mesh>();
  private readonly stars: THREE.InstancedMesh;
  private readonly smoke: THREE.InstancedMesh;
  private readonly scraps: THREE.InstancedMesh;
  private readonly bits: Bit[][] = [[], []];
  private readonly flash = new THREE.PointLight('#ffc27a', 0, 9, 1.6);
  private readonly flashHalo = glow('#ffd9a0', 2.4, 0);

  // Ręka z bronią i figurka w rogu mają osobną scenę, żeby nie wchodziły w ściany.
  private readonly handScene = new THREE.Scene();
  private readonly handCamera = new THREE.PerspectiveCamera(50, 1, 0.02, 20);
  private readonly handSun: THREE.DirectionalLight;
  private hand: ReturnType<typeof handModel> | null = null;
  private mini: Figure | null = null;
  private handOf = -1;
  private recoil = 0;
  private lowered = 0;
  private step = 0;

  private size = { width: 1, height: 1 };
  private pixelRatio = 1;
  private slowTime = 0;
  private frames = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement, arena: Arena) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.camera.rotation.order = 'YXZ';

    this.yard = buildYard(arena);
    this.scene.add(this.yard.root);
    this.scene.fog = new THREE.Fog('#8a4a5c', 34, 190);
    this.flagBase = (this.yard.flag.geometry.getAttribute('position').array as Float32Array).slice();

    const middle = new THREE.Vector3(arena.width / 2 / UNITS, 0, arena.height / 2 / UNITS);
    const sun = new THREE.DirectionalLight('#ffb07a', 4.4);
    sun.position.copy(middle).add(SUN);
    sun.target.position.copy(middle);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0005;
    sun.shadow.radius = 2.5;
    Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 15, bottom: -15, near: 1, far: 62 });
    const sunHalo = glow('#ffb066', 70, 0.95);
    sunHalo.position.copy(middle).add(new THREE.Vector3(-170, 26, 40));
    this.scene.add(sun, sun.target, sunHalo, new THREE.HemisphereLight('#a9acff', '#9a6a62', 2.35), this.flash, this.flashHalo);

    const soft = new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 });
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), soft, 150);
    this.scraps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.12, 0.7), new THREE.MeshLambertMaterial(), 150);
    this.stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: '#ffd45c' }), 32);
    for (const mesh of [this.smoke, this.scraps, this.stars]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.scene.add(mesh);
    }
    this.smoke.setColorAt(0, new THREE.Color());
    this.scraps.setColorAt(0, new THREE.Color());

    this.handSun = studio(this.handScene);
  }

  /** Gdzie na ekranie wypada punkt areny. Null, gdy jest za plecami. */
  project(at: Point): { x: number; y: number; distance: number } | null {
    const p = new THREE.Vector3(at.x / UNITS, at.z / UNITS, at.y / UNITS);
    const distance = p.distanceTo(this.camera.position) * UNITS;
    p.project(this.camera);
    if (p.z > 1) return null;
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height, distance };
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = this.handCamera.aspect = width / height;
    this.handCamera.updateProjectionMatrix();
  }

  /** Na słabszym komputerze zmniejszamy rozdzielczość, bo w tej grze płynność jest ważniejsza niż ostrość. */
  private keepSmooth(dt: number): void {
    this.slowTime = dt > 0.024 ? this.slowTime + dt : Math.max(0, this.slowTime - dt * 2);
    if (this.slowTime > 1.2 && this.pixelRatio > 0.75) {
      this.slowTime = 0;
      this.resize(this.size.width, this.size.height, Math.max(0.75, this.pixelRatio - 0.35));
    }
  }

  reset(): void {
    this.bits[0]!.length = this.bits[1]!.length = 0;
    for (const { figure } of this.figures) figure.flight = null;
    this.recoil = this.lowered = 0;
  }

  onEvents(events: readonly GameEvent[], state: MatchState, cast: readonly number[], viewer: number): void {
    for (const e of events) {
      if (e.type === 'shot') {
        const p = state.players[e.player]!;
        const at = [e.x / UNITS + p.aimX * 0.4, e.y / UNITS + p.aimY * 0.4, 1.2] as const;
        this.flash.position.set(at[0], 1.5, at[1]);
        this.flash.intensity = 30;
        if (e.player === viewer) this.recoil = 1;
        else {
          this.flashHalo.position.set(at[0], at[2], at[1]);
          this.flashHalo.material.opacity = 1;
          for (let i = 0; i < 7; i++) this.emit(0, at[0], at[1], at[2], 1.3, '#fff0de', 0.7, 0.2);
        }
      } else if (e.type === 'bounce') {
        for (let i = 0; i < 7; i++) this.emit(1, e.x / UNITS, e.y / UNITS, e.z / UNITS, 3.5, '#ffd27a', 0.35, 0.07);
      } else if (e.type === 'tackle') {
        for (let i = 0; i < 9; i++) this.emit(0, e.x / UNITS, e.y / UNITS, 0.7, 2.2, '#cdb9ae', 0.55, 0.22);
      } else if (e.type === 'spawn' && e.player !== viewer) {
        const p = state.players[e.player]!;
        for (let i = 0; i < 10; i++) this.emit(0, p.x / UNITS, p.y / UNITS, 0.8, 2, '#fff4ea', 0.6, 0.3);
      } else if (e.type === 'knock') {
        for (let i = 0; i < 10; i++) this.emit(1, e.x / UNITS, e.y / UNITS, e.z / UNITS, 3.6, i % 2 ? '#fff4e4' : '#ffbf3a', 1, 0.13);
      } else if (e.type === 'hit') {
        const general = GENERALS[cast[e.victim]!]!;
        const x = e.x / UNITS;
        const y = e.y / UNITS;
        for (let i = 0; i < 24; i++) this.emit(1, x, y, 1.4, 4.4, i % 3 ? general.uniform : general.trim, 1.4, 0.16);
        for (let i = 0; i < 8; i++) this.emit(0, x, y, 1.2, 2, '#fff4ea', 0.6, 0.32);
        const slot = this.figures[e.victim];
        if (slot && e.victim !== viewer) slot.figure.flight = { x, y, z: 0.2, vx: e.dirX * 4.5, vy: e.dirY * 4.5, vz: 11.5, life: 1.9 };
      }
    }
  }

  private emit(kind: 0 | 1, x: number, y: number, z: number, speed: number, color: string, life: number, size: number): void {
    const list = this.bits[kind]!;
    const mesh = kind ? this.scraps : this.smoke;
    if (list.length >= mesh.instanceMatrix.count) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const total = life * (0.7 + Math.random() * 0.6);
    list.push({
      x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: kind ? 2 + Math.random() * speed : (Math.random() - 0.2) * speed,
      spin: Math.random() * 12 - 6, life: total, total, size: size * (0.7 + Math.random() * 0.6), heavy: kind === 1,
      color: new THREE.Color(color),
    });
  }

  private moveBits(dt: number): void {
    const dummy = new THREE.Object3D();
    this.bits.forEach((list, kind) => {
      const mesh = kind ? this.scraps : this.smoke;
      let n = 0;
      for (const b of list) {
        b.life -= dt;
        if (b.life <= 0) continue;
        const drag = Math.exp(-dt * (b.heavy ? 1.6 : 3.4));
        b.vx *= drag;
        b.vy *= drag;
        b.vz = b.heavy ? b.vz - 8 * dt : b.vz * drag + 0.5 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z = Math.max(0.03, b.z + b.vz * dt);
        const k = b.life / b.total;
        dummy.position.set(b.x, b.z, b.y);
        dummy.rotation.set(b.life * b.spin, b.life * b.spin * 0.7, b.spin);
        dummy.scale.setScalar(b.heavy ? b.size * Math.min(1, k * 3) : b.size * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.5) * (1.7 - k * 0.7));
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        mesh.setColorAt(n, b.color);
        list[n++] = b;
      }
      list.length = n;
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
  }

  render(frame: Frame): void {
    const dt = Math.min(frame.dt, 0.05);
    const { state, eye, time, cast } = frame;
    this.keepSmooth(frame.dt);
    this.camera.position.set(eye.x / UNITS, eye.z / UNITS, eye.y / UNITS);
    // W układzie sceny kamera domyślnie patrzy na północ, a obrót w lewo jest dodatni.
    this.camera.rotation.set(eye.pitch, -eye.yaw - Math.PI / 2, eye.roll);
    this.camera.fov = eye.fov;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    this.stars.count = 0;
    for (const player of state.players) this.poseFigure(frame, player.id, cast[player.id]!, dt);
    this.stars.instanceMatrix.needsUpdate = true;
    while (this.bullets.length < state.bullets.length) this.bullets.push(this.makeBullet());
    state.bullets.forEach((_, i) => this.poseBullet(frame, i));
    this.poseGroundHats(frame);
    this.moveBits(dt);
    this.animateYard(time, dt);

    // Cienie odświeżamy co drugą klatkę. Nie widać różnicy, a to spora część pracy.
    this.renderer.shadowMap.needsUpdate = this.frames++ % 2 === 0;
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (frame.viewer >= 0) this.renderHand(frame, dt);
  }

  private animateYard(time: number, dt: number): void {
    this.flash.intensity *= Math.exp(-dt * 22);
    this.flashHalo.material.opacity *= Math.exp(-dt * 16);
    if (this.calm) return;
    this.yard.clouds.rotation.y = time / 900000;
    this.yard.fires.forEach((f, i) => {
      const flicker = 0.85 + Math.sin(time / 90 + i * 2) * 0.08 + Math.sin(time / 37 + i * 5) * 0.07;
      f.light.intensity = f.power * flicker;
      f.halo.scale.setScalar(2.5 * flicker);
    });
    const at = this.yard.flag.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const x = this.flagBase[i * 3]!;
      const k = (x + 1.45) / 2.9;
      at.setZ(i, Math.sin(x * 2.6 - time / 190) * 0.24 * k);
      at.setY(i, this.flagBase[i * 3 + 1]! - k * 0.18 + Math.sin(x * 1.7 - time / 260) * 0.07 * k);
    }
    at.needsUpdate = true;
  }

  private poseFigure(frame: Frame, id: number, general: number, dt: number): void {
    const { state, time } = frame;
    let slot = this.figures[id];
    if (!slot || slot.general !== general) {
      if (slot) this.scene.remove(slot.figure.root);
      slot = this.figures[id] = { figure: new Figure(this.art, general), general };
      this.scene.add(slot.figure.root);
    }
    const { figure } = slot;
    const player = state.players[id]!;
    const won = id === frame.winner;
    if (!player.alive && !won && figure.flight) {
      figure.root.visible = figure.tumble(dt);
      return;
    }
    // Świeżo odrodzony mruga, dopóki nie da się go trafić.
    const blink = !won && state.tick < player.protectedUntil && Math.floor(time / 90) % 3 === 0;
    figure.root.visible = (player.alive || won) && id !== frame.viewer && !blink;
    if ((!player.alive && !won) || id === frame.viewer) return;
    figure.flight = null;
    // Kamera z zewnątrz krąży nisko. Kto stoi tuż przed nią, zasłoniłby cały ekran.
    if (frame.viewer < 0 && !won && Math.hypot(player.x - frame.eye.x, player.y - frame.eye.y) < 150) figure.root.visible = false;

    const at = mix(frame.previous.players[id]!, { x: player.x, y: player.y, z: 0 }, frame.alpha);
    figure.root.position.set(at.x / UNITS, 0, at.y / UNITS);
    figure.root.rotation.set(0, Math.atan2(player.aimX, player.aimY), 0);
    const stunned = state.tick < player.stunnedUntil;
    figure.pose({
      loaded: bulletOf(state, id) !== undefined,
      speed: speedOf(player),
      sideSpeed: -player.vx * player.aimY + player.vy * player.aimX,
      slope: player.slope,
      charging: state.tick < player.chargeUntil,
      stunned,
      stack: player.hats.map((owner) => frame.cast[owner]!),
      time: time + id * 300,
      dt,
    });
    if (!stunned) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 4; i++) {
      const a = time / 170 + (i * Math.PI) / 2;
      dummy.position.set(at.x / UNITS + Math.cos(a) * 0.6, 2.05, at.y / UNITS + Math.sin(a) * 0.6);
      dummy.rotation.set(a, a, 0);
      dummy.updateMatrix();
      this.stars.setMatrixAt(this.stars.count++, dummy.matrix);
    }
  }

  private makeBullet(): BulletView {
    const model = this.art.bullet.clone();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 20), additive('#ff9a1f', 0.7));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    // Słup światła wystaje ponad mury, bo z poziomu oczu nie widać, co leży po drugiej stronie.
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.11, 6, 8, 1, true), additive('#ff9a1f', 0.3));
    beam.position.y = 3;
    const shine = glow('#ffb63d', 2, 0.65);
    shine.position.y = 0.55;
    const mark = new THREE.Group();
    mark.add(ring, beam, shine);
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.0, 1, 7, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5), additive('#ffd9a0', 0.75));
    this.scene.add(model, mark, trail);
    return { model, mark, ring, beam, shine, trail };
  }

  private poseBullet(frame: Frame, index: number): void {
    const { state, time } = frame;
    const bullet = state.bullets[index]!;
    const view = this.bullets[index]!;
    const loose = bullet.holder < 0;
    const lethal = isLethal(bullet);
    view.model.visible = loose;
    view.mark.visible = loose && !lethal;
    view.trail.visible = lethal;
    if (!loose) return;

    const at = mix(frame.previous.bullets[index]!, bullet, frame.alpha);
    const x = at.x / UNITS;
    const z = at.y / UNITS;
    if (lethal) {
      // Nabój startuje na wysokości oczu. Dla strzelca wygląda, jakby wylatywał z lufy obok.
      const drop = Math.max(0, 1 - bullet.travelled / 420) * 0.5;
      const flat = Math.hypot(bullet.vx, bullet.vy);
      view.model.position.set(x, at.z / UNITS - drop, z);
      view.model.rotation.set(-Math.atan2(bullet.vz, flat), Math.atan2(bullet.vx, bullet.vy), 0, 'YXZ');
      view.model.scale.setScalar(0.85);
      view.trail.position.copy(view.model.position);
      view.trail.rotation.copy(view.model.rotation);
      view.trail.scale.set(1, 1, Math.min(3.2, 0.1 + bullet.travelled / UNITS));
      return;
    }
    const resting = at.z < 2;
    view.model.position.set(x, resting ? 0.58 + Math.sin(time / 260 + index) * 0.08 : at.z / UNITS + 0.15, z);
    view.model.rotation.set(-0.9, time / 480 + index, 0, 'YXZ');
    view.model.scale.setScalar(1.25);
    view.mark.position.set(x, 0, z);
    const pulse = (time / 1000 + index * 0.13) % 1;
    view.ring.scale.setScalar(0.5 + pulse);
    (view.ring.material as THREE.MeshBasicMaterial).opacity = (1 - pulse) * 0.7;
    view.beam.visible = view.shine.visible = resting;
  }

  private poseGroundHats(frame: Frame): void {
    const { state, cast, time } = frame;
    for (const hat of state.hats) {
      let mesh = this.groundHats.get(hat.id);
      if (!mesh) {
        mesh = this.art.hats[cast[hat.owner]!]!.clone();
        mesh.scale.setScalar(1.25);
        this.groundHats.set(hat.id, mesh);
        this.scene.add(mesh);
      }
      const at = mix(frame.previous.hats.get(hat.id) ?? hat, hat, frame.alpha);
      mesh.position.set(at.x / UNITS, at.z / UNITS + 0.24 + Math.sin(time / 260 + hat.id) * 0.06, at.y / UNITS);
      mesh.rotation.set(0.25, time / 700 + hat.id, at.z * 0.03);
    }
    if (this.groundHats.size === state.hats.length) return;
    const alive = new Set(state.hats.map((h) => h.id));
    for (const [id, mesh] of this.groundHats) {
      if (alive.has(id)) continue;
      this.scene.remove(mesh);
      this.groundHats.delete(id);
    }
  }

  private renderHand(frame: Frame, dt: number): void {
    const { state, time } = frame;
    const me = state.players[frame.viewer]!;
    const general = frame.cast[frame.viewer]!;
    if (this.handOf !== general) {
      if (this.hand) this.handScene.remove(this.hand.root);
      if (this.mini) this.handScene.remove(this.mini.root);
      this.hand = handModel(GENERALS[general]!);
      this.mini = new Figure(this.art, general);
      this.handScene.add(this.hand.root, this.mini.root);
      this.handOf = general;
    }
    const hand = this.hand!;
    const mini = this.mini!;
    const loaded = bulletOf(state, frame.viewer) !== undefined;
    const speed = speedOf(me);
    const charging = state.tick < me.chargeUntil;
    this.recoil *= Math.exp(-dt * 8);
    this.lowered += ((loaded ? 0 : 1) - this.lowered) * (1 - Math.exp(-dt * 11));
    this.step = speed > 0.6 ? this.step + dt * (4 + speed * 1.4) : this.step * Math.exp(-dt * 6);
    const sway = this.calm ? 0 : 1;

    // Słońce ma świecić na broń z tej samej strony co na plac.
    this.handSun.position.copy(SUN).applyQuaternion(this.camera.quaternion.clone().invert()).normalize().multiplyScalar(6);

    // Na wąskim oknie broń odjeżdża do środka, żeby nie wyszła poza kadr.
    const side = Math.min(1, this.handCamera.aspect / 1.6);
    hand.full.visible = loaded;
    hand.spent.visible = !loaded;
    hand.root.visible = me.alive;
    hand.root.position.set(
      (0.42 + Math.sin(this.step) * 0.012 * sway) * side,
      -0.27 - Math.abs(Math.cos(this.step)) * 0.012 * sway - this.lowered * 0.13 + this.recoil * 0.05,
      -0.8 + this.recoil * 0.2,
    );
    // Lufa modelu patrzy w +z, a kamera w -z.
    hand.root.rotation.set(-0.13 - this.recoil * 0.55 + this.lowered * 0.5 - (charging ? 0.5 : 0), Math.PI + 0.13 - this.lowered * 0.2, 0, 'YXZ');

    // Własny stos widać tylko tutaj, a trzeba wiedzieć, jak bardzo wystaje.
    const stack = me.hats.map((owner) => frame.cast[owner]!);
    mini.pose({ loaded, speed: 0, sideSpeed: speed * Math.sin(this.step) * 0.25, slope: 0, charging: false, stunned: !me.alive || state.tick < me.stunnedUntil, stack, time, dt });
    const tall = 2.35 + stackHeight(stack.length) / UNITS;
    const scale = Math.min(0.21, 1.02 / tall);
    const half = Math.tan((this.handCamera.fov * Math.PI) / 360) * 2;
    mini.root.scale.setScalar(scale);
    mini.root.position.set(-half * this.handCamera.aspect + 0.27, -half + 0.05, -2);
    mini.root.rotation.set(0.08, 0.35, 0);

    this.renderer.clearDepth();
    this.renderer.render(this.handScene, this.handCamera);
  }
}

function mix(a: Point, b: Point, t: number): Point {
  // Po odrodzeniu gracz jest nagle daleko. Nie przeciągamy go wtedy przez pół areny.
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 90) return { x: b.x, y: b.y, z: b.z };
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}
