import * as THREE from 'three';
import { Art, Figure } from '../../ui/figure.ts';
import { C } from '../../ui/palette.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK } from '../data/look.ts';
import { recruitsFor, RULES } from '../data/rules.ts';
import { INSPECTION } from '../sim/parade.ts';
import type { GameEvent, Kind, Show } from '../sim/types.ts';
import { Crowd, hop } from './crowd.ts';
import { BLOCK, blockModel, Inspector, ringModel, Truck } from './models.ts';

export type Frame = {
  show: Show;
  alpha: number;
  dt: number;
  time: number;
  /** Rekrut człowieka albo -1. Obwódkę widzi tylko on. */
  mine: number;
  /** Na koniec wszyscy generałowie zrzucają przebranie: reveal[gracz] to numer rekruta. Wcześniej null. */
  reveal: readonly number[] | null;
  /** Rekrut, za którym ukrywał się zwycięzca, albo -1. */
  winner: number;
  /** Jaka część ekranu z lewej jest zasłonięta panelem. */
  covered: number;
};

/** Punkt na ekranie w pikselach CSS. */
export type Spot = { x: number; y: number };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color };

const MAX_BITS = 260;
/** Wysokość paska z wynikami. */
const BAR = 60;
const TILT = new THREE.Vector3(0, 0.52, 0.85).normalize();
const UP = new THREE.Vector3(0, TILT.z, -TILT.y);
/** Tak kamera patrzy na zwycięzcę. */
const LOW = new THREE.Vector3(0, 0.4, 1).normalize();
const FOV = 30;
const GAP_X = 1.62;
const GAP_Z = 1.95;
/** Oficer chodzi tyle metrów przed pierwszym szeregiem. Bliżej zasłaniałby rekrutów. */
const PATROL = 2.7;
/** Kolumna idzie tyle metrów na sekundę, czyli dwa kroki. */
const PACE = 1.25;
/** Rekrut jest trochę mniejszy od generała, więc generał wyskakuje ponad szereg. */
const RECRUIT = 0.95;

const MOST_RECRUITS = recruitsFor(RULES.maxPlayers);
const columnsOf = (recruits: number): number => recruits / RULES.rows;
function standing(index: number, recruits: number): { x: number; z: number } {
  const columns = columnsOf(recruits);
  const row = Math.floor(index / columns);
  return { x: ((index % columns) - (columns - 1) / 2) * GAP_X + (row % 2 ? 0.36 : -0.36), z: -row * GAP_Z };
}

export class World {
  readonly art = new Art();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 160);
  private readonly crowd = new Crowd(MOST_RECRUITS);
  private readonly truck = new Truck();
  private readonly blocks: THREE.Group[] = [];
  private readonly ring = ringModel(C.gold);
  private readonly inspector = new Inspector();
  private figures: Figure[] = [];
  /** Kto stoi bez przebrania: numer rekruta i odkąd. */
  private readonly shown = new Map<number, { player: number; since: number }>();
  private revealed = false;
  /** Od ilu ticków trwa finał. Symulacja już wtedy stoi. */
  private bow = 0;
  private readonly bits: Bit[] = [];
  private readonly dust: THREE.InstancedMesh;
  private readonly look = new THREE.Vector3(0, 1, -4);
  private readonly tilt = TILT.clone();
  private recruits = MOST_RECRUITS;
  private distance = 0;
  /** Tyle metrów jezdni ma być widać przed pierwszym szeregiem. */
  private front = 2.1;
  private covered = 0;
  private way = 0;
  private size = { width: 1, height: 1 };
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.sky);
    this.scene.fog = new THREE.Fog(LOOK.sky, 46, 105);
    // Słońce z lewej, chłodne niebo z prawej.
    const sun = new THREE.DirectionalLight('#ffe2ae', 3.3);
    sun.position.set(-13, 18, 7);
    sun.target.position.set(0, 0, -5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.04;
    sun.shadow.bias = -0.0005;
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -14, near: 1, far: 50 });
    this.quality = new Quality(this.renderer, [sun]);
    const cool = new THREE.DirectionalLight('#8fb4ff', 1.5);
    cool.position.set(14, 8, 3);
    cool.target.position.set(0, 0, -5);
    this.scene.add(sun, sun.target, cool, cool.target, new THREE.HemisphereLight('#e4f1ff', '#a98f78', 1.45));
    const block = blockModel();
    for (let i = 0; i < 3; i++) {
      const copy = i ? block.clone() : block;
      this.blocks.push(copy);
      this.scene.add(copy);
    }
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.1 }), MAX_BITS);
    this.dust.frustumCulled = false;
    this.dust.count = 0;
    this.dust.setColorAt(0, new THREE.Color());
    this.scene.add(this.crowd.root, this.truck.root, this.ring, this.inspector.root, this.inspector.carpet, this.dust);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[], recruits: number, kind: Kind): void {
    this.front = kind === INSPECTION ? PATROL + 0.9 : 2.1;
    for (const figure of this.figures) this.scene.remove(figure.root);
    this.art.refresh();
    this.figures = cast.map((general) => {
      const figure = new Figure(this.art, general, false);
      figure.root.visible = false;
      this.scene.add(figure.root);
      return figure;
    });
    this.shown.clear();
    this.revealed = false;
    this.bits.length = 0;
    this.distance = 0;
    this.crowd.count = this.recruits = recruits;
    this.truck.root.position.z = this.back - 3.3;
  }

  /** Gdzie stoi ostatni szereg. */
  private get back(): number {
    return standing(this.recruits - 1, this.recruits).z;
  }

  private project(x: number, y: number, z: number): Spot {
    const p = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height };
  }

  /** Miejsce nad głową rekruta albo generała, który tu właśnie stoi. */
  overHead(recruit: number): Spot {
    const { x, z } = standing(recruit, this.recruits);
    return this.project(x, this.shown.has(recruit) ? 3 : 2.25, z);
  }

  /** Pierś rekruta i ile pikseli ma tam metr. */
  middle(recruit: number): Spot & { r: number } {
    const { x, z } = standing(recruit, this.recruits);
    const a = this.project(x, 1.15, z);
    return { ...a, r: this.project(x + 1, 1.15, z).x - a.x };
  }

  /** Rekrut pod kursorem albo -1. Wystarczy trafić obok, bo w szeregu i tak stoi się ciasno. */
  recruitAt(x: number, y: number): number {
    let best = -1;
    let least = 1;
    for (let i = 0; i < this.recruits; i++) {
      const m = this.middle(i);
      const far = Math.hypot((x - m.x) / (0.85 * m.r), (y - m.y) / (1.15 * m.r));
      if (far < least) {
        least = far;
        best = i;
      }
    }
    return best;
  }

  onEvents(events: readonly GameEvent[], show: Show): void {
    for (const e of events) {
      if (e.type === 'caught') {
        this.shown.set(e.recruit, { player: e.victim, since: show.tick });
        this.burst(e.recruit, 16);
      }
      if (e.type === 'wrong') {
        const { x, z } = standing(e.recruit, this.recruits);
        for (let i = 0; i < 6; i++) this.puff(x, 1.9, z, 1.6, '#ffffff', 0.4, 0.13);
      }
    }
  }

  /** Przebranie rozpada się na strzępy munduru. */
  private burst(recruit: number, count: number): void {
    const { x, z } = standing(recruit, this.recruits);
    for (let i = 0; i < count; i++) this.puff(x, 1.2, z, 4, [LOOK.uniform, LOOK.white, C.gold, LOOK.red][i % 4]!, 0.8, 0.15);
  }

  private puff(x: number, y: number, z: number, speed: number, color: string, life: number, size: number): void {
    if (this.bits.length >= MAX_BITS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (0.4 + Math.random()) * speed, life: total, total, size: size * (0.7 + Math.random() * 0.6), color: new THREE.Color(color) });
  }

  private moveBits(dt: number): void {
    const dummy = new THREE.Object3D();
    let n = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const drag = Math.exp(-dt * 2.6);
      b.vx *= drag;
      b.vz *= drag;
      b.vy = b.vy * drag - dt * 7;
      b.x += b.vx * dt;
      b.y = Math.max(0.05, b.y + b.vy * dt);
      b.z += b.vz * dt;
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.x * 5, b.z * 5, 0);
      dummy.scale.setScalar(b.size * Math.sin(Math.min(1, (b.life / b.total) * 1.4) * Math.PI * 0.5));
      dummy.updateMatrix();
      this.dust.setMatrixAt(n, dummy.matrix);
      this.dust.setColorAt(n, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = this.dust.count = n;
    this.dust.instanceMatrix.needsUpdate = true;
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true;
  }

  render(frame: Frame): void {
    const { show, alpha, mine } = frame;
    const dt = Math.min(frame.dt, 0.05);
    const now = show.tick + alpha;
    this.quality.frame();

    // Ulica ucieka do tyłu, a kolumna zostaje na środku ekranu, żeby dało się w kogoś trafić.
    const marching = show.phase !== 'over';
    if (marching && !this.calm) this.way = (this.way + dt * PACE) % BLOCK;
    this.blocks.forEach((block, i) => (block.position.z = BLOCK * (1 - i) - this.way + 14));
    this.truck.show(show, now, this.calm);
    this.patrol(show, now);
    if (!this.calm && marching) this.truck.root.position.y = Math.abs(Math.sin(now / 7)) * 0.02;

    if (frame.reveal && !this.revealed) {
      this.revealed = true;
      this.shown.clear();
      frame.reveal.forEach((recruit, player) => {
        this.shown.set(recruit, { player, since: show.tick });
        this.burst(recruit, 10);
      });
    }
    this.poseGenerals(frame, now, dt);
    this.bow = frame.reveal ? this.bow + dt * 60 : 0;
    show.recruits.forEach((r, i) => {
      const { x, z } = standing(i, this.recruits);
      const size = this.shown.has(i) ? 0 : RECRUIT;
      // Na koniec rekruci przysiadają, żeby było widać wszystkich generałów, którzy się wśród nich chowali.
      if (frame.reveal) this.crowd.pose(i, { ...r, before: r.pose, pose: 4, since: 0, hiccupUntil: 0 }, x, z, this.bow, size, this.calm);
      else this.crowd.pose(i, r, x, z, now, size, this.calm);
    });
    this.crowd.done();
    this.ring.visible = mine >= 0 && marching;
    if (this.ring.visible) {
      const { x, z } = standing(mine, this.recruits);
      this.ring.position.set(x, 0, z);
      this.ring.scale.setScalar(1 - Math.min(0.2, hop(show.recruits[mine]!, now)));
    }
    this.moveBits(dt);
    this.moveCamera(frame, dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** Oficer i czerwony dywan, który rozwija się pod wizytowaną kolumną. */
  private patrol(show: Show, now: number): void {
    const { officer } = show;
    const { root, carpet } = this.inspector;
    root.visible = officer !== null && show.phase === 'march';
    carpet.visible = false;
    if (!officer || !root.visible) return;
    const columns = columnsOf(this.recruits);
    const place = (column: number) => (column < 0 ? -columns / 2 - 4 : column - (columns - 1) / 2) * GAP_X;
    const way = Math.min(1, Math.max(0, (now - officer.leftAt) / Math.max(1, officer.at - officer.leftAt)));
    const from = place(officer.from);
    const to = place(officer.column);
    const walking = way < 1 && to !== from;
    root.position.set(from + (to - from) * way, 0, PATROL);
    this.inspector.pose(walking ? Math.sign(to - from) : 0, now, this.calm);
    // Stary dywan zwija się, gdy oficer odchodzi, a nowy rozwija, gdy staje.
    const rolled = walking ? 1 - (now - officer.leftAt) / 14 : (now - officer.at) / 10;
    const column = walking ? officer.from : officer.column;
    if (column < 0 || rolled <= 0) return;
    carpet.visible = true;
    carpet.position.set(place(column), 0.035, PATROL - 0.7);
    carpet.scale.z = (PATROL - 0.7 - this.back + 0.9) * Math.min(1, rolled);
  }

  private poseGenerals(frame: Frame, now: number, dt: number): void {
    for (const figure of this.figures) figure.root.visible = false;
    for (const [recruit, { player, since }] of this.shown) {
      const left = frame.reveal ? Infinity : since + RULES.unmaskedTicks - now;
      if (left <= 0) {
        // Generał zapada się pod ziemię, a na miejsce wraca prawdziwy rekrut.
        this.shown.delete(recruit);
        const { x, z } = standing(recruit, this.recruits);
        for (let i = 0; i < 9; i++) this.puff(x, 0.5, z, 2, '#efe4d0', 0.5, 0.28);
        continue;
      }
      const { root } = this.figures[player]!;
      const { x, z } = standing(recruit, this.recruits);
      const age = frame.reveal ? this.bow : now - since;
      const grow = this.calm ? 1 : Math.min(1, age / 7) * (1 + 0.28 * Math.exp(-age / 9) * Math.sin(age / 3.2)) * Math.min(1, left / 7);
      const up = this.calm ? 0 : Math.max(0, Math.sin(Math.min(1, age / 26) * Math.PI)) * 0.75;
      root.visible = true;
      root.position.set(x, up, z + 0.12);
      root.scale.setScalar(Math.max(0.01, grow * 1.1));
      this.figures[player]!.pose({ loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: !frame.reveal && age > 26, stack: [], time: frame.time + player * 300, dt });
      root.rotation.y = 0;
    }
  }

  /** Kamera stoi przed kolumną i widzi wszystkich razem z tablicą. */
  private moveCamera(frame: Frame, dt: number): void {
    const { width, height } = this.size;
    const back = this.back;
    const side = ((columnsOf(this.recruits) - 1) / 2) * GAP_X + 1.35;
    const wantLook = new THREE.Vector3(0, 1.4, back / 2 - 0.4);
    const tall = Math.tan((FOV * Math.PI) / 360);
    let want = 0;
    if (frame.winner >= 0) {
      const { x, z } = standing(frame.winner, this.recruits);
      wantLook.set(x, 1.5, z);
      want = 12.5;
    } else {
      const sideRoom = tall * this.camera.aspect * (1 - frame.covered) * 0.985;
      const upRoom = tall * ((height - BAR) / height) * 0.985;
      const corners = [[side, 0, this.front], [side, 2, back], [Truck.half, Truck.top + 0.12, back - 1.45]] as const;
      // Szukamy też wysokości, na której nad tablicą i pod pierwszym szeregiem zostaje tyle samo.
      for (let i = 0; i < 3; i++) {
        want = 0;
        let top = 0;
        let bottom = 0;
        for (const [x, y, z] of corners) {
          const q = new THREE.Vector3(x, y, z).sub(wantLook);
          want = Math.max(want, q.dot(TILT) + Math.abs(x) / sideRoom, q.dot(TILT) + Math.abs(q.dot(UP)) / upRoom);
        }
        for (const [x, y, z] of corners) {
          const q = new THREE.Vector3(x, y, z).sub(wantLook);
          const at = q.dot(UP) / (want - q.dot(TILT));
          top = Math.max(top, at);
          bottom = Math.min(bottom, at);
        }
        wantLook.addScaledVector(UP, ((top + bottom) / 2) * want);
      }
    }
    const pace = !this.distance || this.calm ? 1 : 1 - Math.exp(-dt * 5);
    this.distance += (want - this.distance) * pace;
    this.look.lerp(wantLook, pace);
    this.tilt.lerp(frame.winner >= 0 ? LOW : TILT, pace).normalize();
    this.covered += (frame.covered - this.covered) * pace;
    this.camera.position.copy(this.look).addScaledVector(this.tilt, this.distance);
    this.camera.lookAt(this.look);
    this.camera.setViewOffset(width, height, (-this.covered * width) / 2, frame.winner >= 0 ? 0 : -BAR / 2, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
