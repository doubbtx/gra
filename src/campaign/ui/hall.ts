import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { vehicleModel } from '../../rally/ui/vehicles.ts';
import { Figure, type Art } from '../../ui/figure.ts';
import { bake, ball, box, group, limb, paintLast, path, put, sign, tube } from '../../ui/kit.ts';
import { hatMesh } from '../../ui/model.ts';
import { Glances } from '../../ui/gaze.ts';
import type { Mood } from '../../ui/face.ts';
import { cheer } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import type { Medal } from '../data/medals.ts';
import { chainMesh, medalMesh } from './medal.ts';

/** Kto stoi na apelu: numer generała i płyty jego stosu, od dołu. */
export type Standing = { general: number; slabs: readonly { name: string; high: number }[] };
/** Miejsce podpisu w pikselach: środek stosu, dół stosu i czubek czapki. */
export type Spot = { x: number; y: number; top: number };

/** Odstęp między stosami, a także szerokość i głębokość płyty, w metrach. */
const GAP = 2;
const SLAB = { w: 1.72, d: 1.7 };
/** Najwyższy stos sięga dotąd, ale jeden punkt nie jest wyższy niż `most`. */
const TALL = 4.3;
const MOST = 0.17;
/** Krawędź sceny. Pod nią są podpisy. */
const EDGE = 1.7;
const WALL = -3.1;
const FOV = 26;
const FLAKES = 260;
const HANG = { y: 5.7, z: 4.4, size: 1.5 };
const TANK = 0.8;
const PINNED = 0.25;
const POSE = { loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [] };

type Man = {
  figure: Figure;
  general: number;
  x: number;
  /** Stos pod nim i jego wysokość. */
  pile: THREE.Group;
  high: number;
  medals: THREE.Object3D[];
  /** Od kiedy podskakuje z radości, kręci głową albo dostał w czapkę, w sekundach zegara sceny. */
  glad: number;
  sour: number;
  bonk: number;
  bare: boolean;
};
type Tween = { time: number; length: number; step: (k: number) => void; done: () => void };
type View = { x: number; y: number; tall: number; yaw: number };
type Flake = { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; rain: boolean };
type Cap = { mesh: THREE.Mesh; x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number };

const inOut = (k: number) => k * k * (3 - 2 * k);
const outBack = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

/**
 * Sala apelowa: szereg na stosach, zdjęcia z wojny na sznurku, reflektor i medale. Sama nic nie wie o wojnie, robi to, co każe `Ceremony`.
 * Powstaje przy pierwszym apelu i zostaje na następne.
 */
export class Hall {
  readonly canvas = document.createElement('canvas');
  /** Trzy razy szybciej po „Przyspiesz”. */
  speed = 1;
  calm = false;
  /** Dowiaduje się w każdej klatce, gdzie na ekranie stoją stosy. */
  onSpots: (spots: readonly Spot[]) => void = () => {};
  private readonly art: Art;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 90);
  private readonly sun = new THREE.DirectionalLight('#ffd9a8', 1);
  private readonly back = new THREE.DirectionalLight('#8a97ff', 1);
  private readonly sky = new THREE.HemisphereLight('#c9d0ff', '#7a5a4a', 1);
  private readonly lamp = new THREE.SpotLight('#ffe9b8', 0, 0, 0.13, 0.35, 0);
  /** Świeci tylko na wiszący medal, bo do ludzi za nim nie sięga. */
  private readonly gleam = new THREE.PointLight('#fff0c8', 0, 6, 0);
  private readonly beam: THREE.Mesh;
  private readonly rays: THREE.Mesh;
  private readonly halinka: THREE.Group;
  private readonly wall = new THREE.Group();
  private readonly stage = new THREE.Group();
  private readonly chain = chainMesh(9);
  private readonly flakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.19), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), FLAKES);
  private readonly flying: Flake[] = [];
  private men: Man[] = [];
  private caps: Cap[] = [];
  private tweens: Tween[] = [];
  private hung: THREE.Group | null = null;
  private tank: THREE.Group | null = null;
  private rider = -1;
  private time = 0;
  private last = 0;
  private running = 0;
  private on = false;
  private gloom = 0;
  private gloomTo = 0;
  private black = false;
  private lit = 0;
  private readonly aim = new THREE.Vector3(0, 2, 0);
  private shake = 0;
  private view: View = { x: 0, y: 3.6, tall: 12, yaw: 0 };
  /** Które ujęcie ma zostać po zmianie okna. */
  private framed: () => View = () => this.view;

  constructor(art: Art) {
    this.art = art;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#1b1722');
    const { sun, back, lamp } = this;
    sun.position.set(-7, 13, 12);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -6, near: 1, far: 40 });
    sun.shadow.bias = -0.0008;
    back.position.set(8, 7, -2);
    lamp.position.set(0, 13, 11);

    // Stożek światła: jasny przy lampie, a przy ziemi gaśnie.
    const fade = document.createElement('canvas');
    fade.width = 4;
    fade.height = 128;
    const ctx = fade.getContext('2d')!;
    const mild = ctx.createLinearGradient(0, 0, 0, 128);
    mild.addColorStop(0, 'rgb(255 236 190 / 0.5)');
    mild.addColorStop(1, 'rgb(255 236 190 / 0)');
    ctx.fillStyle = mild;
    ctx.fillRect(0, 0, 4, 128);
    const glow = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false } as const;
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 1.75, 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...glow, map: new THREE.CanvasTexture(fade), side: THREE.DoubleSide }));
    this.beam.visible = false;
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ ...glow, map: raysTexture() }));
    this.rays.visible = this.chain.visible = false;
    this.flakes.frustumCulled = false;
    this.halinka = halinkaModel();
    this.halinka.position.set(8.4, 7.35, WALL + 0.2);
    this.scene.add(sun, sun.target, back, this.sky, lamp, lamp.target, this.gleam, hallModel(), this.halinka, this.wall, this.stage, this.chain, this.beam, this.rays, this.flakes);
    this.quality = new Quality(this.renderer, [sun]);
    for (let i = 0; i < FLAKES; i++) this.flying.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, spin: Math.random() * 9, rain: false });
  }

  /** Ustawia szereg od nowa, a na ścianie wiesza zdjęcia z tej wojny. */
  set(people: readonly Standing[], photos: readonly (HTMLCanvasElement | HTMLImageElement)[]): void {
    this.art.refresh();
    this.stage.clear();
    this.wall.clear();
    this.tweens = [];
    this.caps = [];
    this.men = [];
    this.tank = this.hung = null;
    this.rider = -1;
    this.gloom = this.gloomTo = this.lit = this.shake = 0;
    this.black = this.rays.visible = this.chain.visible = false;
    for (const f of this.flying) f.y = -50;
    const tallest = Math.max(1, ...people.map(({ slabs }) => slabs.reduce((sum, s) => sum + s.high, 0)));
    this.glances.reset();
    this.point = Math.min(MOST, TALL / (tallest + 6));
    this.men = people.map(({ general, slabs }, i) => {
      const figure = new Figure(this.art, general, false);
      const pile = new THREE.Group();
      const man: Man = { figure, general, x: (i - (people.length - 1) / 2) * GAP, pile, high: 0, medals: [], glad: -1, sour: -1, bonk: -1, bare: false };
      pile.position.x = man.x;
      for (const slab of slabs) this.lay(man, slab.name, slab.high, GENERALS[general]!.uniform, GENERALS[general]!.trim);
      this.stage.add(pile, figure.root);
      return man;
    });
    this.hang(photos);
  }
  private readonly glances = new Glances();
  /** Ile metrów ma jeden punkt potęgi. */
  private point = MOST;

  private lay(man: Man, name: string, points: number, color: string, trim: string): THREE.Group {
    const high = points * this.point;
    const slab = group(bake(group(put(box(SLAB.w, high - 0.03, SLAB.d, color), 0, high / 2, 0), put(box(SLAB.w + 0.07, 0.07, SLAB.d + 0.07, trim), 0, high - 0.035, 0)), { vary: 0.03 }));
    if (high > 0.3) slab.add(put(sign(1.5, 0.26, '#241f2b', '#f7eedf', [[name, 0.74]], false), 0, (high - 0.07) / 2, SLAB.d / 2 + 0.01));
    slab.position.y = man.high;
    man.high += high;
    man.pile.add(slab);
    return slab;
  }

  private hang(photos: readonly (HTMLCanvasElement | HTMLImageElement)[]): void {
    if (!photos.length) return;
    const wide = Math.min(2.15, 15.2 / photos.length);
    const from = -0.9 - ((photos.length - 1) / 2) * wide;
    const sag = (x: number) => 8.35 + (x / 11) ** 2 * 0.5;
    this.wall.add(bake(path([-10.5, -5, 0, 5, 7.2].map((x) => [x, sag(x) + 0.02, WALL + 0.32] as const), 0.02, '#d8cdb8', 'matte', 30), { shadows: false }));
    photos.forEach((photo, i) => {
      const map = new THREE.CanvasTexture(photo);
      map.colorSpace = THREE.SRGBColorSpace;
      const [w, h] = [wide * 0.88, wide * 0.88 * 0.6];
      const x = from + i * wide;
      const print = group(
        bake(group(put(box(w + 0.12, h + 0.24, 0.03, '#f7eedf'), 0, -h / 2 - 0.12, 0), put(box(0.07, 0.2, 0.09, '#c32633'), 0, 0, 0.02)), { vary: 0 }),
        put(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map })), 0, -h / 2 - 0.06, 0.02),
      );
      print.position.set(x, sag(x), WALL + 0.36);
      print.rotation.z = [0.05, -0.04, 0.02, -0.06, 0.03][i % 5]!;
      this.wall.add(print);
    });
  }

  resize(): void {
    const [w, h] = [innerWidth, innerHeight];
    this.quality.resize(w, h, Math.min(2, devicePixelRatio || 1));
    this.camera.aspect = w / h;
    this.view = this.framed();
  }

  start(host: HTMLElement): void {
    host.prepend(this.canvas);
    this.resize();
    const run = ++this.running;
    this.on = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (run !== this.running || !this.canvas.isConnected) return;
      this.frame(now);
      requestAnimationFrame(loop);
    };
    this.frame(this.last);
    requestAnimationFrame(loop);
  }

  /** Zatrzymuje obraz na ostatniej klatce. Kto na coś czekał, od razu dostaje koniec, więc nikt nie utknie. */
  stop(): void {
    this.running++;
    this.on = false;
    for (const { done } of this.tweens.splice(0)) done();
  }

  // Czas i kamera

  private animate(seconds: number, step: (k: number) => void): Promise<void> {
    if (!this.on) {
      step(1);
      return Promise.resolve();
    }
    return new Promise((done) => this.tweens.push({ time: 0, length: seconds, step, done }));
  }
  wait(seconds: number): Promise<void> {
    return this.animate(seconds, () => {});
  }

  /** Cały szereg, a pod sceną miejsce na podpisy stosów i pasek z napisem. */
  private wide(): View {
    const tall = Math.max(13, (this.men.length * GAP + 1.6) / this.camera.aspect);
    return { x: 0, y: tall * (0.5 - 0.284), tall, yaw: 0 };
  }
  /** Jedna osoba z bliska, nad paskiem z napisem. */
  private close(player: number, tall: number, up: number): View {
    const man = this.men[player]!;
    return { x: man.x, y: man.high + up - tall * 0.115, tall, yaw: man.x <= 0 ? 0.13 : -0.13 };
  }
  private top(player: number): number {
    return this.men[player]!.high;
  }

  private async glide(find: () => View, seconds: number): Promise<void> {
    const from = { ...this.view };
    this.framed = find;
    if (this.calm || !seconds) {
      this.view = find();
      return;
    }
    await this.animate(seconds, (k) => {
      const to = find();
      const e = inOut(k);
      for (const key of ['x', 'y', 'tall', 'yaw'] as const) this.view[key] = from[key] + (to[key] - from[key]) * e;
    });
  }
  all(seconds: number): Promise<void> {
    return this.glide(() => this.wide(), seconds);
  }
  /** `tank` zostawia miejsce na czołg pod nogami. */
  zoom(player: number, seconds: number, tank = false): Promise<void> {
    return this.glide(() => this.close(player, tank ? 5.6 : 4, tank ? 1.55 : 1.15), seconds);
  }

  // Światło

  /** Przygasza salę: 0 to pełne światło, a 1 to prawie ciemno. */
  dim(to: number): void {
    this.gloomTo = to;
  }
  /** Gasi wszystko naraz albo zapala z powrotem. */
  blackout(on: boolean): void {
    this.black = on;
    if (!on) this.gloom = this.gloomTo = 0;
  }
  /** Reflektor na tę osobę. -1 go gasi. */
  light(player: number): void {
    this.lit = player < 0 ? 0 : 1;
    if (player >= 0) this.aim.set(this.men[player]!.x, this.top(player) + 0.9, 0);
  }

  // Medale

  /** Wielki medal zjeżdża na łańcuchu przed szereg. */
  async lower(medal: Medal): Promise<void> {
    const hung = medalMesh(medal);
    this.stage.add(hung);
    this.hung = hung;
    this.chain.visible = this.rays.visible = true;
    this.lowering = true;
    await this.animate(this.calm ? 0.01 : 0.8, (k) => this.dangle(HANG.y + 9 * (1 - outBack(k)), HANG.size, (1 - k) * (1 - k) * 9));
    this.lowering = false;
    this.spun = this.time;
  }
  private lowering = false;
  private spun = 0;
  private hangs = { y: HANG.y, size: HANG.size };
  private dangle(y: number, size: number, turn: number): void {
    if (!this.hung) return;
    this.hangs = { y, size };
    this.hung.position.set(0, y, HANG.z);
    this.hung.scale.setScalar(size);
    this.hung.rotation.y = turn;
    this.chain.position.set(0, y + 2 * size, HANG.z);
    this.chain.scale.setScalar(size * 0.8);
  }
  /** Medal podjeżdża pod sufit, żeby było widać ludzi pod nim. */
  async lift(): Promise<void> {
    await this.animate(0.45, (k) => this.dangle(HANG.y + 1.9 * inOut(k), HANG.size * (1 - 0.42 * inOut(k)), 0));
  }

  /** Miejsce na piersi. Przykłada medal do prawdziwej powierzchni munduru, więc pasuje do każdej tuszy. */
  private chest(player: number, slot: number, of: number): THREE.Vector3 {
    const { figure: { root }, medals } = this.men[player]!;
    const spot = new THREE.Vector3((slot - (of - 1) / 2) * Math.min(0.46, 0.8 / of), 1.02 - (of > 2 && slot % 2 ? 0.16 : 0), 0.6);
    root.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(root.localToWorld(spot.clone().setZ(3)), new THREE.Vector3(0, 0, -1).transformDirection(root.matrixWorld));
    const hit = ray.intersectObject(root, true).find(({ object }) => shown(object) && !medals.some((medal) => medal === object.parent));
    if (hit) spot.z = root.worldToLocal(hit.point.clone()).z + 0.03;
    return spot;
  }

  private wear(player: number, medal: Medal): THREE.Group {
    const { figure, medals } = this.men[player]!;
    const mesh = medalMesh(medal);
    const spots = [...medals, mesh].map((_, i, all) => this.chest(player, i, all.length));
    // Starsze medale przesuwają się, żeby zrobić miejsce.
    medals.forEach((old, i) => {
      const from = old.position.clone();
      if (this.calm) old.position.copy(spots[i]!);
      else void this.animate(0.3, (k) => old.position.lerpVectors(from, spots[i]!, inOut(k)));
      old.rotation.y = spots[i]!.x * 0.9;
    });
    mesh.scale.setScalar(PINNED);
    mesh.position.copy(spots.at(-1)!);
    mesh.rotation.y = mesh.position.x * 0.9;
    figure.root.add(mesh);
    medals.push(mesh);
    return mesh;
  }

  /** Od razu na piersi, bez lotu. */
  pin(player: number, medal: Medal): void {
    this.wear(player, medal);
  }

  /** Medal spod sufitu wali prosto w pierś. */
  async strike(player: number, medal: Medal): Promise<void> {
    const mesh = this.wear(player, medal);
    const { root } = this.men[player]!.figure;
    const to = { at: mesh.position.clone(), turn: mesh.rotation.y };
    const from = this.hung ? this.hung.position.clone() : new THREE.Vector3(0, 9, 4);
    const size = this.hangs.size;
    if (this.hung) this.stage.remove(this.hung);
    this.hung = null;
    this.chain.visible = this.rays.visible = false;
    if (!this.calm) {
      const start = root.worldToLocal(from);
      await this.animate(0.42, (k) => {
        const e = k * k * k;
        mesh.position.lerpVectors(start, to.at, e);
        mesh.position.y += Math.sin(k * Math.PI) * 0.7;
        mesh.scale.setScalar(size + (PINNED - size) * e);
        mesh.rotation.y = to.turn + (1 - k) * 9;
      });
    }
    mesh.position.copy(to.at);
    mesh.scale.setScalar(PINNED);
    mesh.rotation.y = to.turn;
    this.men[player]!.bonk = this.time;
    this.men[player]!.glad = this.time + 0.35;
    this.shake = 0.16;
  }

  /** Kapsel spada z góry na czapkę, odbija się i przykleja do munduru. `hit` woła się przy uderzeniu. */
  async drop(player: number, medal: Medal, hit: () => void): Promise<void> {
    const man = this.men[player]!;
    const mesh = this.wear(player, medal);
    const to = mesh.position.clone();
    const turn = mesh.rotation.y;
    if (!this.calm) {
      mesh.scale.setScalar(PINNED * 1.35);
      await this.animate(0.42, (k) => {
        mesh.position.set(0.05, 5.4 - 3.15 * k * k, 0.12);
        mesh.rotation.set(k * 7, k * 3, 0);
      });
      hit();
      man.bonk = this.time;
      await this.animate(0.5, (k) => {
        mesh.position.set(to.x * k + Math.sin(k * Math.PI) * 0.25, 2.25 + (to.y - 2.25) * k + Math.sin(k * Math.PI) * 0.75, 0.12 + (to.z - 0.12) * k + Math.sin(k * Math.PI) * 0.7);
        mesh.rotation.set((1 - k) * 8, turn, (1 - k) * 3);
      });
    } else hit();
    mesh.position.copy(to);
    mesh.scale.setScalar(PINNED);
    mesh.rotation.set(0, turn, 0);
    man.sour = this.time;
  }

  /** Pod nogi wjeżdża złota płyta i podnosi całego człowieka. */
  async raise(player: number, name: string, points: number, seconds: number): Promise<void> {
    const man = this.men[player]!;
    const before = man.high;
    const slab = this.lay(man, name, points, '#ffbf3a', '#fff0b8');
    const after = man.high;
    if (!seconds || this.calm) return;
    await this.animate(seconds, (k) => {
      man.high = before + (after - before) * outBack(k);
      slab.scale.set(1, Math.max(0.01, outBack(k)), 1);
    });
    man.high = after;
  }

  // Finał

  /** Czołg spada na stos razem ze zwycięzcą. `seconds` równe 0 stawia go od razu. */
  async crown(player: number, seconds: number, landed: () => void): Promise<void> {
    const man = this.men[player]!;
    const { uniform, trim } = GENERALS[man.general]!;
    const model = vehicleModel('tank', uniform, trim);
    const turret = put(group(model.turret.mesh.clone()), ...model.turret.at);
    const tank = group(model.body.clone(), turret, ...(model.belts?.pair.map((belt) => belt.clone()) ?? []));
    tank.scale.setScalar(TANK);
    tank.position.x = man.x;
    this.stage.add(tank);
    this.tank = tank;
    this.rider = player;
    this.seat = model.seat;
    const set = (above: number, squash: number) => {
      this.above = above;
      this.squash = squash;
    };
    if (seconds && !this.calm) await this.animate(seconds, (k) => set(9 * (1 - k * k), 0));
    set(0, 0);
    landed();
    if (!seconds || this.calm) return;
    this.shake = 0.34;
    void this.animate(0.55, (k) => set(0, Math.sin(k * Math.PI * 3) * (1 - k)));
  }
  private seat: readonly [number, number, number] = [0, 0, 0];
  private above = 0;
  private squash = 0;

  /** Lufa pluje konfetti prosto w kamerę. */
  salute(colours: readonly string[]): void {
    const man = this.men[this.rider];
    if (!man) return;
    this.throw(man.x, man.high + 1.5, 2.4, colours, 130, 0.7);
    this.shake = 0.2;
    this.kick = 1;
  }
  private kick = 0;

  /** Papierki z miejsca, w którym ktoś stoi. */
  confetti(player: number, colours: readonly string[]): void {
    this.throw(this.men[player]!.x, this.top(player) + 1.3, 0.6, colours, 90, 1);
  }

  private next = 0;
  private throw(x: number, y: number, z: number, colours: readonly string[], count: number, spread: number): void {
    if (this.calm) return;
    const color = new THREE.Color();
    for (let n = 0; n < count; n++) {
      const i = this.next++ % FLAKES;
      const angle = Math.random() * Math.PI * 2;
      const push = 0.6 + Math.random() * 4.2 * spread;
      Object.assign(this.flying[i]!, { x, y, z, vx: Math.cos(angle) * push, vy: 3 + Math.random() * 6, vz: Math.abs(Math.sin(angle)) * push * 0.7 + (spread < 1 ? 3 : 0), rain: false });
      this.flakes.setColorAt(i, color.set(colours[n % colours.length]!));
    }
    this.flakes.instanceColor!.needsUpdate = true;
  }

  /** Papierki sypią się z sufitu już do końca. */
  rain(colours: readonly string[]): void {
    if (this.calm) return;
    const color = new THREE.Color();
    this.flying.forEach((f, i) => {
      Object.assign(f, { x: (Math.random() - 0.5) * 24, y: 10 + Math.random() * 12, z: Math.random() * 5 - 2, vx: 0, vy: -1.6, vz: 0, rain: true });
      this.flakes.setColorAt(i, color.set(colours[i % colours.length]!));
    });
    this.flakes.instanceColor!.needsUpdate = true;
  }

  /** Wszyscy poza zwycięzcą rzucają czapkami. */
  hats(): void {
    if (this.calm) return;
    this.men.forEach((man, i) => {
      if (i === this.rider || man.bare) return;
      man.bare = true;
      man.glad = this.time;
      const mesh = hatMesh(GENERALS[man.general]!).clone();
      mesh.castShadow = true;
      this.stage.add(mesh);
      this.caps.push({ mesh, x: man.x, y: man.high + 1.95, z: 0, vx: (Math.random() - 0.5) * 1.6, vy: 7 + Math.random() * 3, vz: 0.4 + Math.random() * 1.4, spin: 3 + Math.random() * 6 });
    });
  }

  // Klatka

  private frame(now: number): void {
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const dt = real * this.speed;
    this.time += dt;
    for (const tween of [...this.tweens]) {
      tween.time += dt;
      tween.step(Math.min(1, tween.time / tween.length));
      if (tween.time < tween.length) continue;
      this.tweens.splice(this.tweens.indexOf(tween), 1);
      tween.done();
    }
    this.people(now, dt);
    this.fly(dt);
    this.lights(dt);
    if (this.hung) {
      this.rays.position.set(0, this.hangs.y, HANG.z - 0.6);
      this.rays.scale.setScalar(this.hangs.size / HANG.size);
      this.rays.rotation.z = this.calm ? 0 : now / 4200;
      if (!this.lowering) this.hung.rotation.y = this.calm ? 0 : Math.sin((this.time - this.spun) * 2.1) * 0.5;
    }
    this.halinka.rotation.z = this.calm ? 0 : Math.sin(now / 700) * 0.015;
    this.look(dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
    this.tell();
  }

  private people(now: number, dt: number): void {
    // Wszyscy patrzą tam, gdzie świeci lampa, a zwycięzca i znudzeni w kamerę.
    const { x, y, z } = this.camera.position;
    const star = this.rider >= 0 ? this.rider : this.lit ? this.men.findIndex((man) => Math.abs(man.x - this.aim.x) < GAP / 3) : -1;
    this.glances.update(this.men.map((man) => man.figure), dt, {
      range: 0, also: [{ x, y, z }],
      focus: (i) => (star >= 0 && star !== i && (this.time + i * 1.37) % 5 < 2.2 ? star : this.men.length),
    });
    this.men.forEach((man, i) => {
      const { root } = man.figure;
      const since = (at: number) => (at < 0 || this.time < at ? 9 : this.time - at);
      const mood: Mood | null = since(man.bonk) < 0.45 ? 'hurt' : since(man.sour) < 2.2 ? 'anger' : since(man.glad) < 3 || i === this.rider ? 'joy' : null;
      const proud = since(man.glad) < 2.6 || i === this.rider;
      man.figure.pose({ hands: proud ? cheer(this.time, this.calm) : undefined, mood: mood ? { kind: mood } : undefined, ...POSE, bare: man.bare, time: this.calm ? 0 : now + i * 700, dt });
      if (i === this.rider && this.tank) {
        // Od pasa w górę wystaje z wieży, a nogi chowają się w kadłubie.
        this.kick = Math.max(0, this.kick - dt * 3);
        this.tank.position.set(man.x, man.high + this.above, -this.kick * 0.25);
        this.tank.scale.set(TANK * (1 + this.squash * 0.1), TANK * (1 - this.squash * 0.16), TANK);
        root.position.set(man.x + this.seat[0] * TANK, man.high + this.above + this.seat[1] * TANK - 0.02, this.seat[2] * TANK - this.kick * 0.25);
        root.rotation.set(0, this.calm ? 0 : Math.sin(this.time * 2.4) * 0.3, 0);
        root.scale.setScalar(0.86);
        return;
      }
      const [bonk, sour, glad] = [since(man.bonk), since(man.sour), since(man.glad)];
      const squash = bonk < 0.3 ? 1 - bonk / 0.3 : 0;
      const hop = !this.calm && glad < 2.6 ? Math.abs(Math.sin(glad * 6.4)) * (1 - glad / 2.6) : 0;
      // Na kapsel patrzy z góry i kręci głową, że nie.
      const shame = sour < 1.8 ? Math.sin(Math.min(1, sour * 4) * Math.PI * 0.5) * (1 - Math.max(0, sour - 1.4) / 0.4) : 0;
      root.position.set(man.x, man.high + hop * 0.5, 0);
      root.rotation.set(shame * 0.2 - squash * 0.12, (this.calm ? 0 : shame * Math.sin(sour * 9) * 0.32) + (glad < 2.6 ? 0 : THREE.MathUtils.clamp(((this.rider >= 0 ? this.men[this.rider]!.x : 0) - man.x) * 0.06, -0.5, 0.5)), 0);
      root.scale.set(1 + squash * 0.15, 1 - squash * 0.2, 1 + squash * 0.15);
    });
  }

  private fly(dt: number): void {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const [at, one] = [new THREE.Vector3(), new THREE.Vector3(1, 1, 1)];
    this.flying.forEach((f, i) => {
      if (f.y > -9) {
        f.vy = Math.max(-1.9, f.vy - 10 * dt);
        const drag = Math.exp(-dt * 1.2);
        f.vx *= drag;
        f.vz *= drag;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;
        f.spin += dt * 7;
        if (f.rain && f.y < -4) f.y = 11 + Math.random() * 3;
      }
      this.flakes.setMatrixAt(i, m.compose(at.set(f.x + Math.sin(f.spin * 0.6) * 0.12, f.y, f.z), q.setFromEuler(e.set(f.spin, f.spin * 0.7, f.spin * 0.3)), one));
    });
    this.flakes.instanceMatrix.needsUpdate = true;
    this.caps = this.caps.filter((cap) => {
      cap.vy -= 9 * dt;
      cap.x += cap.vx * dt;
      cap.y += cap.vy * dt;
      cap.z += cap.vz * dt;
      cap.mesh.position.set(cap.x, cap.y, cap.z);
      cap.mesh.rotation.set(cap.y * 0.9, cap.y * cap.spin * 0.2, cap.y * 0.5);
      if (cap.y > -5) return true;
      this.stage.remove(cap.mesh);
      return false;
    });
  }

  private lights(dt: number): void {
    this.gloom += (this.gloomTo - this.gloom) * (1 - Math.exp(-dt * 7));
    const day = this.black ? 0 : 1 - this.gloom * 0.86;
    this.sun.intensity = 3.1 * day;
    this.back.intensity = 1.3 * day;
    this.sky.intensity = 1.45 * (this.black ? 0.02 : 1 - this.gloom * 0.76);
    const on = this.lit && !this.black;
    this.lamp.intensity = on ? 4.6 : 0;
    this.gleam.intensity = this.hung ? 5 : 0;
    this.gleam.position.set(-1.2, this.hangs.y + 1, HANG.z + 2.6);
    this.beam.visible = Boolean(on);
    this.lamp.target.position.lerp(this.aim, this.calm ? 1 : 1 - Math.exp(-dt * 22));
    this.lamp.target.updateMatrixWorld();
    this.beam.position.copy(this.lamp.position);
    this.beam.lookAt(this.lamp.target.position);
    this.beam.scale.set(1, 1, this.lamp.position.distanceTo(this.lamp.target.position));
  }

  private look(dt: number): void {
    const { camera, view } = this;
    this.shake = Math.max(0, this.shake - dt * 0.55);
    const far = view.tall / 2 / Math.tan((FOV * Math.PI) / 360);
    const jolt = this.calm ? 0 : this.shake;
    const x = view.x + Math.sin(this.time * 71) * jolt;
    const y = view.y + Math.cos(this.time * 83) * jolt;
    camera.position.set(x + Math.sin(view.yaw) * far, y + far * 0.05, Math.cos(view.yaw) * far);
    camera.lookAt(x, y, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  private readonly spot = new THREE.Vector3();
  private tell(): void {
    const at = (x: number, y: number, z: number) => {
      const p = this.spot.set(x, y, z).project(this.camera);
      return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
    };
    this.onSpots(this.men.map((man, i) => {
      const { x, y } = at(man.x, -0.42, EDGE);
      return { x, y, top: at(man.x, man.high + (i === this.rider ? 3 : 2.3), 0).y };
    }));
  }
}

const shown = (object: THREE.Object3D | null): boolean => !object || (object.visible && shown(object.parent));

/** Promienie za złotym medalem. */
function raysTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(256, 256);
  const mild = ctx.createRadialGradient(0, 0, 40, 0, 0, 250);
  mild.addColorStop(0, 'rgb(255 191 58 / 0.75)');
  mild.addColorStop(1, 'rgb(255 191 58 / 0)');
  ctx.fillStyle = mild;
  for (let i = 0; i < 14; i++) {
    ctx.rotate((Math.PI * 2) / 14);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-28, -256);
    ctx.lineTo(28, -256);
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Ściana z boazerią i proporcami, deski, krawędź sceny i lampki. */
function hallModel(): THREE.Group {
  const wall = group(put(box(60, 22, 0.4, '#3d5649'), 0, 7, WALL - 0.2), put(box(60, 1.5, 0.12, '#2a3b33'), 0, 0.75, WALL + 0.06), put(box(60, 0.12, 0.2, '#c58a2e'), 0, 1.56, WALL + 0.08));
  for (let i = -5; i <= 5; i++) wall.add(put(box(0.5, 14, 0.2, '#334a3f'), i * 3.4, 8.5, WALL + 0.08));
  for (let i = -5; i < 5; i++) {
    const x = (i + 0.5) * 3.4;
    wall.add(
      put(box(0.86, 4.9, 0.05, '#cdbf9f'), x - 0.42, 4.55, WALL + 0.12), put(box(0.86, 4.9, 0.05, '#93212c'), x + 0.42, 4.55, WALL + 0.12),
      put(tube(0.05, 0.05, 2, '#c58a2e', 'shiny', 8), x, 7.02, WALL + 0.18, 0, 0, Math.PI / 2), ...[-1, 1].map((s) => put(ball(0.1, '#c58a2e', 'shiny'), x + s * 1.02, 7.02, WALL + 0.18)),
    );
    for (let n = 0; n < 7; n++) wall.add(put(box(0.18, 0.2, 0.05, '#c58a2e'), x - 0.75 + n * 0.25, 2.02, WALL + 0.12));
  }
  const floor = group();
  for (let i = 0; i < 9; i++) floor.add(put(box(60, 0.3, 0.52, i % 2 ? '#7a5941' : '#6d4e39'), 0, -0.15, EDGE - 0.27 - i * 0.54));
  // Przód sceny: próg w paski, a pod nim ciemne deski, na których leżą podpisy.
  floor.add(put(box(60, 9, 0.3, '#2a2130'), 0, -4.8, EDGE - 0.2));
  for (let i = -26; i < 26; i++) floor.add(put(box(0.6, 0.24, 0.06, i % 2 ? '#f7eedf' : '#c32633'), (i + 0.5) * 0.6, -0.13, EDGE + 0.02));
  const lights = group();
  const wire = (x: number) => 9.7 + Math.cos((x * Math.PI) / 3.4) * 0.22;
  for (let x = -17; x <= 17; x += 0.85) lights.add(limb([x, wire(x), WALL + 0.9], [x + 0.85, wire(x + 0.85), WALL + 0.9], 0.015, '#241f2b'), put(ball(0.09, '#ffd98a', 'glow'), x, wire(x) - 0.12, WALL + 0.9));
  return group(paintLast(bake(wall, { vary: 0.03 }), 2), paintLast(bake(floor, { vary: 0.04 })), bake(lights, { shadows: false }));
}

/** Pani Halinka w okienku kadr, z mikrofonem i szczekaczką. */
function halinkaModel(): THREE.Group {
  const [skin, hair, knit] = ['#f0c4a4', '#8c5a86', '#a8324a'];
  const lady = group(
    put(ball(0.46, knit, 'matte', [1.15, 0.85, 0.7]), 0, -0.52, 0), put(tube(0.13, 0.15, 0.2, skin), 0, -0.14, 0),
    put(ball(0.32, skin, 'matte', [0.95, 1.05, 0.95]), 0, 0.14, 0.02),
    put(ball(0.36, hair, 'matte', [1.05, 0.95, 0.9]), 0, 0.26, -0.1), put(ball(0.21, hair), 0, 0.66, -0.08),
    ...[-1, 1].flatMap((s) => [put(tube(0.115, 0.115, 0.03, '#241f2b', 'matte', 12), s * 0.13, 0.17, 0.31, Math.PI / 2), put(tube(0.088, 0.088, 0.04, '#e6f1f2', 'shiny', 12), s * 0.13, 0.17, 0.315, Math.PI / 2), put(ball(0.035, '#241f2b'), s * 0.13, 0.15, 0.335), put(ball(0.05, '#ffbf3a', 'shiny'), s * 0.31, 0.02, 0.05)]),
    put(ball(0.045, skin), 0, 0.09, 0.35), put(ball(0.065, '#c32633', 'matte', [1.4, 0.5, 0.5]), 0, -0.02, 0.3),
    ...Array.from({ length: 7 }, (_, i) => put(ball(0.045, '#f7eedf', 'shiny'), Math.sin((i - 3) * 0.38) * 0.24, -0.24 - Math.cos((i - 3) * 0.38) * 0.05, 0.26)),
  );
  const mic = group(limb([0.3, -0.78, 0.5], [0.16, -0.16, 0.52], 0.02, '#241f2b'), put(ball(0.08, '#4a4652', 'shiny'), 0.15, -0.12, 0.5));
  const frame = group(put(box(1.9, 1.75, 0.05, '#1b1722'), 0, 0.02, -0.2), ...[-1, 1].map((s) => put(box(0.12, 1.85, 0.3, '#7a5941'), s * 0.94, 0, 0.02)), put(box(2, 0.12, 0.3, '#7a5941'), 0, 0.93, 0.02), put(box(2.1, 0.12, 0.55, '#8f6a4c'), 0, -0.86, 0.12));
  // Szczekaczka na ścianie, pod okienkiem.
  const horn = group(put(tube(0.42, 0.1, 0.55, '#8d959c', 'shiny', 14), 0, 0, 0.3, Math.PI / 2), put(tube(0.36, 0.36, 0.02, '#3a3642', 'matte', 14), 0, 0, 0.58, Math.PI / 2), put(box(0.14, 0.3, 0.2, '#4a4652'), 0, 0, 0));
  return group(bake(group(put(lady, 0, -0.02, 0), mic, frame, put(horn, -1.45, -0.4, 0.05, 0.12, -0.35)), { vary: 0.03 }), put(sign(1.5, 0.3, '#ffbf3a', '#241f2b', [['KADRY', 0.72]], false), 0, -1.12, 0.06));
}
