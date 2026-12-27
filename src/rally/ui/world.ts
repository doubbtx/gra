import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, photos } from '../../ui/figure.ts';
import { HEAD_TOP } from '../../ui/model.ts';
import { Quality } from '../../ui/quality.ts';
import { glow } from '../../ui/yard.ts';
import { CHASE, LOOK, PLACES } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { VEHICLES } from '../data/vehicles.ts';
import { inDraft, inRace, isDown, speedOf, stageOf, WEAPON } from '../sim/race.ts';
import { slipOf } from '../sim/drive.ts';
import { groundAt, highAt, nearest, pointAt, slopeAt, trackOf } from '../sim/track.ts';
import type { Flying, GameEvent, Mark, Racer, RallyState, Track } from '../sim/types.ts';
import { LooseParts } from './loose.ts';
import type { Relief } from './relief.ts';
import { buildScenery, POST_HIGH, RAMP, skyTexture, type Scenery } from './scenery.ts';
import { SkidMarks } from './skids.ts';
import { blobModel, cornerOf, dented, driverMesh, gunModel, hookModel, platesModel, potatoModel, rocketModel, shellModel, soupModel, vehicleModel, type VehicleModel } from './vehicles.ts';

type Spot3 = { x: number; y: number; hx: number; hy: number; z: number; high: number };
export type Positions = { racers: Spot3[]; shells: Map<number, { x: number; y: number }> };
/** Wysokość pojazdu nad poziomem startu. Zasady liczą `z` od drogi. */
const tall = (state: RallyState, r: Racer) => highAt(trackOf(state.course), r.travel) + r.z;
export const positionsOf = (state: RallyState): Positions => ({
  racers: state.racers.map((r) => ({ x: r.x, y: r.y, hx: r.hx, hy: r.hy, z: r.z, high: tall(state, r) })),
  shells: new Map(state.shells.map((s) => [s.id, { x: s.x, y: s.y }])),
});

export type Frame = {
  state: RallyState;
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  /** Czyimi oczami patrzymy. -1 w menu, wtedy kamera jedzie za prowadzącym. */
  human: number;
  /** Zwycięzca na ekranie wyników albo -1. */
  winner: number;
  /** Jaka część ekranu z lewej jest zasłonięta panelem. */
  covered: number;
  /** Celownik gracza w tej chwili, w metrach od jego pojazdu. Null, gdy nikt nie celuje. */
  sight: { x: number; y: number } | null;
  /** Kamera patrzy za siebie. */
  back: boolean;
};

/** Punkt na ekranie w pikselach CSS. `shown` mówi, czy jest przed kamerą. */
export type Spot = { x: number; y: number; shown: boolean };

type Car = {
  root: THREE.Group;
  /** Kadłub i kierowca. Bujają się na zawieszeniu. */
  sprung: THREE.Group;
  driver: THREE.Mesh;
  /** Broń na obrotnicy i jej odrzut od 1 do 0. */
  turret: THREE.Group;
  kick: number;
  aimYaw: number;
  sparks: number;
  /** Pojazd stoi między kamerą a graczem, więc prześwituje. */
  ghost: boolean;
  axles: { object: THREE.Object3D; z: number; r: number; turns: boolean }[];
  /** Gąsienice czołgu. */
  belts: THREE.Object3D[];
  /** Czego brakuje na ekranie (jak `part` w zasadach), gdzie to było i jak bardzo pojazd już na ten róg opadł. */
  part: number;
  corner: { x: number; z: number } | null;
  sag: number;
  grind: number;
  model: VehicleModel | null;
  vehicle: number;
  roll: number;
  pitch: number;
  /** Nachylenie zbocza pod pojazdem: wzdłuż i w poprzek. */
  climb: number;
  lean: number;
  bounce: number;
  bounceSpeed: number;
  wheel: number;
  lastSpeed: number;
  smoke: number;
  fumes: number;
  dust: number;
  /** O ile sekund temu zaczął bączka i w którą stronę się kręci. */
  spin: number;
  /** Jak bardzo pogięta jest blacha, którą właśnie widać. */
  stage: number;
  /** Działo przy torze, gdy kierowca już przy nim siedzi. */
  gun: Gun | null;
};
type Gun = { root: THREE.Group; barrel: THREE.Group; kick: number };
/** Kawałek blachy, który odpadł od pojazdu. */
type Scrap = { at: THREE.Vector3; v: THREE.Vector3; turn: THREE.Euler; spin: number; size: number; life: number; color: THREE.Color };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; grow: number; fall: number; color: THREE.Color; /** Iskra świeci sama i nie jest dymem. */ hot: boolean };
type Tracer = { from: THREE.Vector3; to: THREE.Vector3; life: number };

const MAX_BITS = 460;
const MAX_RINGS = 40;
const MAX_SHELLS = 24;
const MAX_TRACERS = 24;
const MAX_SCRAPS = 60;
/** Tyle ticków wrak leci za wał. */
const TOSS_TICKS = 62;
/** Kamera przy dziale: jak wysoko, ile metrów za nim i jak daleko patrzy. */
const GUN_VIEW = { up: 11.5, back: 8, ahead: 25, fov: 56 };
const TRACER_LIFE = 0.09;
const SUN_FROM = new THREE.Vector3(-30, 24, 16);
/** Z tak dużego kwadratu dookoła kamery widać cienie. */
const SHADE = 34;
const DRIVER_SCALE = 0.92;
const UP = new THREE.Vector3(0, 1, 0);

export class World {
  readonly art = new Art();
  private track: Track;
  private course: number;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CHASE.fov, 1, 0.3, 700);
  private readonly sun = new THREE.DirectionalLight(LOOK.sun, 3.4);
  private scenery: Scenery;
  private readonly flying: Record<Flying, THREE.InstancedMesh>;
  private readonly skids: SkidMarks;
  private readonly rings: THREE.InstancedMesh;
  private readonly sparks: THREE.InstancedMesh;
  private readonly ropes: THREE.InstancedMesh;
  private readonly tracers: THREE.InstancedMesh;
  private readonly soup: THREE.InstancedMesh;
  private readonly dust: THREE.InstancedMesh;
  private readonly scrap: THREE.InstancedMesh;
  private scraps: Scrap[] = [];
  private readonly bent = new Map<string, THREE.BufferGeometry>();
  private readonly loose: LooseParts;
  private readonly blast = glow('#ffb347', 13, 0);
  private cars: Car[] = [];
  private cast: number[] = [];
  private readonly models = new Map<string, VehicleModel>();
  private readonly bits: Bit[] = [];
  private shots: Tracer[] = [];
  private wild = 0;
  private yaw = NaN;
  /** Stanowisko działa, z którego patrzy kamera. */
  private post = -1;
  /** Od 0 do 1: ile pędu widać na brzegach ekranu. */
  rush = 0;
  private behind = false;
  private shake = 0;
  private covered = 0;
  private lift = 0;
  /** Nachylenie, za którym idzie kamera. */
  private slant = 0;
  private readonly eye = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private size = { width: 1, height: 1 };
  private readonly dummy = new THREE.Object3D();
  calm = false;

  constructor(canvas: HTMLCanvasElement, course: number) {
    this.course = course;
    this.track = trackOf(course);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0006;
    Object.assign(sun.shadow.camera, { left: -SHADE, right: SHADE, top: SHADE, bottom: -SHADE, near: 1, far: 110 });
    this.quality = new Quality(this.renderer, [sun]);
    const disc = glow('#ffe0a8', 120, 0.9);
    disc.position.copy(SUN_FROM).normalize().multiplyScalar(420).setY(52);
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#ffe0c8', '#6b6a4a', 1.75), disc);

    this.scenery = this.lay(course);
    this.loose = new LooseParts(this.track, this.relief);
    this.skids = new SkidMarks(this.relief);
    this.scene.add(this.blast, this.skids.mesh, this.loose.root);

    const many = (source: THREE.Mesh, count: number) => {
      const mesh = new THREE.InstancedMesh(source.geometry as THREE.BufferGeometry, source.material as THREE.Material, count);
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.scene.add(mesh);
      return mesh;
    };
    this.flying = { rocket: many(rocketModel(), MAX_SHELLS), hook: many(hookModel(), MAX_SHELLS), soup: many(blobModel(), MAX_SHELLS), potato: many(potatoModel(), MAX_SHELLS), cannon: many(shellModel(), MAX_SHELLS), mortar: many(shellModel(), MAX_SHELLS) };
    this.rings = many(new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, fog: false })), MAX_RINGS);
    this.rings.setColorAt(0, new THREE.Color());
    this.soup = many(soupModel(), 60);
    this.soup.castShadow = false;
    const rope = new THREE.CylinderGeometry(0.045, 0.045, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    this.ropes = many(new THREE.Mesh(rope, new THREE.MeshLambertMaterial({ color: '#3a3431' })), 16);
    const streak = new THREE.BoxGeometry(0.07, 0.07, 1).translate(0, 0, 0.5);
    this.tracers = many(new THREE.Mesh(streak, new THREE.MeshBasicMaterial({ color: '#ffe9a0', fog: false })), MAX_TRACERS);
    this.scrap = many(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.5), new THREE.MeshLambertMaterial()), { castShadow: true }), MAX_SCRAPS);
    this.scrap.setColorAt(0, new THREE.Color());
    this.dust = many(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.1, transparent: true, opacity: 0.62, depthWrite: false })), MAX_BITS);
    this.dust.setColorAt(0, new THREE.Color());
    this.sparks = many(new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false })), MAX_BITS);
    this.sparks.setColorAt(0, new THREE.Color());
  }

  /** Układa trasę razem z całą okolicą i niebem nad nią. */
  private lay(course: number): Scenery {
    const place = PLACES[course]!;
    if (this.scene.background instanceof THREE.Texture) this.scene.background.dispose();
    this.scene.background = skyTexture(place);
    this.scene.fog = new THREE.Fog(place.haze, 70, 330);
    const scenery = buildScenery(trackOf(course), course);
    this.scene.add(scenery.root);
    return scenery;
  }

  /** Przenosi wszystkich na inną trasę. Ta sama zostaje tak, jak jest. */
  private move(course: number): void {
    if (course === this.course) return;
    this.scene.remove(this.scenery.root);
    this.scenery.dispose();
    this.course = course;
    this.track = this.loose.track = trackOf(course);
    this.scenery = this.lay(course);
    this.loose.relief = this.skids.relief = this.relief;
  }

  /** Wysokość okolicy, w której stoi trasa. */
  private get relief(): Relief {
    return this.scenery.relief;
  }

  /** Punkt tyle metrów nad ziemią. */
  private spot(x: number, high: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, high + this.relief.near(x, z), z);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  /** Pojazd w barwach generała. Raz zbudowany zostaje w pamięci. */
  private modelOf(vehicle: number, general: number): VehicleModel {
    const { uniform, trim } = GENERALS[general]!;
    const { key } = VEHICLES[vehicle]!;
    const name = `${key} ${uniform} ${trim}`;
    let model = this.models.get(name);
    if (!model) this.models.set(name, (model = vehicleModel(key, uniform, trim)));
    return model;
  }

  /** Zdjęcia wszystkich pojazdów w barwach generała, do garażu i wyników. */
  portraits(general: number): string[] {
    return photos((shoot) => VEHICLES.map((_, vehicle) => {
      const root = new THREE.Group();
      this.dress(root, this.modelOf(vehicle, general), driverMesh(this.art, general));
      root.rotation.y = 0.72;
      return shoot(root, 260, 190, new THREE.Vector3(0, 3.6, 13), new THREE.Vector3(0, 1.45, 0));
    }));
  }

  private dress(root: THREE.Group, model: VehicleModel, driver: THREE.Mesh): Pick<Car, 'sprung' | 'axles' | 'belts' | 'turret'> {
    const sprung = new THREE.Group();
    const turret = new THREE.Group();
    turret.rotation.order = 'YXZ';
    turret.position.set(...model.turret.at);
    turret.add(model.turret.mesh.clone());
    driver.position.set(...model.seat);
    driver.scale.setScalar(DRIVER_SCALE);
    if (model.turret.crewed) {
      driver.position.sub(turret.position);
      turret.add(driver);
    } else sprung.add(driver);
    const belts = model.belts?.pair.map((belt) => belt.clone()) ?? [];
    sprung.add(model.body.clone(), turret, ...belts);
    const axles = model.axles.map(({ mesh, z, r, turns }) => {
      const object = mesh.clone();
      object.position.set(0, r, z);
      object.rotation.order = 'YXZ';
      return { object, z, r, turns };
    });
    root.add(sprung, ...axles.map((a) => a.object));
    return { sprung, axles, belts, turret };
  }

  reset(cast: readonly number[], course: number): void {
    this.move(course);
    if (this.art.refresh()) {
      this.models.clear();
      for (const geometry of this.bent.values()) geometry.dispose();
      this.bent.clear();
    }
    for (const car of this.cars) {
      this.scene.remove(car.root);
      if (car.gun) this.scene.remove(car.gun.root);
      car.driver.geometry.dispose();
    }
    this.cast = [...cast];
    this.cars = cast.map((general) => {
      const root = new THREE.Group();
      root.rotation.order = 'YXZ';
      this.scene.add(root);
      return { root, sprung: new THREE.Group(), driver: driverMesh(this.art, general), turret: new THREE.Group(), kick: 0, aimYaw: 0, sparks: 0, ghost: false, axles: [], belts: [], part: -1, corner: null, sag: 0, grind: 0, model: null, vehicle: -1, roll: 0, pitch: 0, climb: 0, lean: 0, bounce: 0, bounceSpeed: 0, wheel: 0, lastSpeed: 0, smoke: 0, fumes: 0, dust: 0, spin: 1, stage: 0, gun: null };
    });
    this.bits.length = 0;
    this.shots = [];
    this.scraps = [];
    this.loose.clear();
    this.yaw = NaN;
    this.shake = this.wild = this.slant = this.rush = 0;
    this.lift = NaN;
    this.post = -1;
    this.skids.clear();
  }

  private change(car: Car, vehicle: number, player: number): void {
    car.vehicle = vehicle;
    car.model = this.modelOf(vehicle, this.cast[player]!);
    car.root.clear();
    Object.assign(car, this.dress(car.root, car.model, car.driver));
    car.ghost = false;
    car.stage = car.sag = 0;
    car.part = -1;
    car.corner = null;
  }

  /** Odczepia koło albo gąsienicę i puszcza je luzem. Popsuta broń zostaje na miejscu, ale zwisa. */
  private unfit(car: Car, r: Racer): void {
    const model = car.model!;
    car.part = r.part;
    if (r.part < 0) return this.refit(car, r.id);
    if (r.part === WEAPON) {
      for (let i = 0; i < 16; i++) this.spark(this.on(r.id, model.turret.at), 9, '#ffe9a0', 0.6, 0.1);
      return;
    }
    const corner = cornerOf(model, VEHICLES[r.vehicle]!.key, r.part);
    car.corner = corner;
    const from = this.on(r.id, [corner.x, corner.r, corner.z]);
    const left = Math.sign(corner.x);
    for (let i = 0; i < 18; i++) this.spark(from, 10, '#ffe9a0', 0.6, 0.1);
    if (model.belts) {
      car.belts[r.part]!.visible = false;
      this.loose.belt(model.belts.track(), this.on(r.id, [corner.x, 0, -1.4]), Math.atan2(r.hx, r.hy));
      return;
    }
    const { object } = car.axles[corner.axle]!;
    const axle = model.axles[corner.axle]!;
    const rest = axle.at.filter((x) => x !== corner.x);
    if (rest.length) (object as THREE.Mesh).geometry = axle.keep(rest).geometry;
    else object.visible = false;
    // Wylatuje na zewnątrz, a do przodu pędzi szybciej niż pojazd, który właśnie zwalnia.
    const speed = Math.max(7, Math.hypot(r.vx, r.vy) * 1.25);
    const v = new THREE.Vector3(r.hx * speed + r.hy * left * 4, 5.5, r.hy * speed - r.hx * left * 4);
    this.loose.wheel(axle.keep([0]), axle.r, from, v, r.at);
  }

  /** Mechanicy przykręcają wszystko z powrotem. */
  private refit(car: Car, player: number): void {
    const model = car.model!;
    car.corner = null;
    for (const belt of car.belts) belt.visible = true;
    car.axles.forEach(({ object }, i) => {
      object.visible = true;
      (object as THREE.Mesh).geometry = model.axles[i]!.mesh.geometry as THREE.BufferGeometry;
    });
    car.bounceSpeed += 2.4;
    for (let i = 0; i < 26; i++) this.spark(this.on(player, [(Math.random() - 0.5) * 2, 0.6, (Math.random() - 0.5) * 3]), 8, i % 2 ? LOOK.gold : '#fff3cf', 0.7, 0.11);
  }

  /** Wgniata blachę kadłuba i broni. Koła zostają okrągłe. */
  private bend(car: Car, player: number, stage: number): void {
    car.stage = stage;
    const { uniform, trim } = GENERALS[this.cast[player]!]!;
    const parts = [[car.sprung.children.find((o) => o !== car.driver && o !== car.turret), car.model!.body, 'body'], [car.turret.children[0], car.model!.turret.mesh, 'turret']] as const;
    for (const [mesh, source, part] of parts) {
      if (!(mesh instanceof THREE.Mesh)) continue;
      const key = `${VEHICLES[car.vehicle]!.key} ${uniform} ${trim} ${part} ${stage}`;
      let geometry = stage ? this.bent.get(key) : (source.geometry as THREE.BufferGeometry);
      if (!geometry) this.bent.set(key, (geometry = dented(source.geometry as THREE.BufferGeometry, stage)));
      mesh.geometry = geometry;
    }
  }

  private readonly solid = new Map<THREE.Material, THREE.Material>();
  private readonly clear = new Map<THREE.Material, THREE.Material>();
  private setGhost(car: Car, on: boolean): void {
    if (car.ghost === on) return;
    car.ghost = on;
    car.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const now = object.material as THREE.Material;
      if (!on) object.material = this.solid.get(now) ?? now;
      else {
        let ghost = this.clear.get(now);
        if (!ghost) {
          ghost = Object.assign(now.clone(), { transparent: true, opacity: 0.2, depthWrite: false });
          this.clear.set(now, ghost);
          this.solid.set(ghost, now);
        }
        object.material = ghost;
      }
    });
  }

  /** Kto wjedzie między kamerę a pojazd gracza, ten robi się przezroczysty. Inaczej w tłoku nie widać własnych kół. */
  private uncover(frame: Frame): void {
    const chased = frame.human >= 0 && frame.winner < 0 && frame.state.phase === 'race' && inRace(frame.state.racers[frame.human]!);
    const eye = this.camera.position;
    const own = this.cars[frame.human]?.root.position;
    for (const [id, car] of this.cars.entries()) {
      let covers = false;
      if (chased && own && id !== frame.human) {
        const [dx, dz] = [own.x - eye.x, own.z - eye.z];
        const long = Math.hypot(dx, dz);
        const [px, pz] = [car.root.position.x - eye.x, car.root.position.z - eye.z];
        const along = (px * dx + pz * dz) / long;
        covers = along > -2 && along < long - 1.2 && Math.abs(px * dz - pz * dx) / long < 2.3;
      }
      this.setGhost(car, covers);
    }
  }

  private project(p: THREE.Vector3): Spot {
    const shown = p.clone().sub(this.camera.position).dot(this.camera.getWorldDirection(new THREE.Vector3())) > 1;
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height, shown };
  }

  /** Miejsce nad głową kierowcy i jego odległość od kamery. */
  overHead(player: number): Spot & { far: number } {
    const car = this.cars[player]!;
    const at = car.root.position.clone();
    at.y += (car.model?.seat[1] ?? 0) + (HEAD_TOP + 0.55) * DRIVER_SCALE;
    const far = at.distanceTo(this.camera.position);
    return { ...this.project(at), far };
  }

  /** Miejsce nad drogą i jego odległość od kamery. */
  above(x: number, y: number, high: number): Spot & { far: number } {
    const at = this.spot(x, high, y);
    const far = at.distanceTo(this.camera.position);
    return { ...this.project(at), far };
  }

  /** Miejsce na pojeździe w układzie świata. */
  private on(player: number, offset: readonly [number, number, number]): THREE.Vector3 {
    return new THREE.Vector3(...offset).applyMatrix4(this.cars[player]!.root.matrixWorld);
  }

  /** Koniec lufy w układzie świata. */
  private muzzle(player: number): THREE.Vector3 {
    const { model, turret } = this.cars[player]!;
    return new THREE.Vector3(...model!.muzzle).applyMatrix4(turret.matrixWorld);
  }

  /** Skąd leci pocisk z działa przy torze. */
  private gunMuzzle(player: number): THREE.Vector3 {
    const { gun } = this.cars[player]!;
    return gun ? new THREE.Vector3(0, 0, 2.5).applyMatrix4(gun.barrel.matrixWorld) : new THREE.Vector3();
  }

  /** Blacha odpada i leci za pojazdem. */
  private shed(player: number, count: number, speed: number): void {
    const { uniform, trim } = GENERALS[this.cast[player]!]!;
    for (let i = 0; i < count; i++) {
      const wide = () => (Math.random() - 0.5) * 2;
      this.scraps.push({ at: this.on(player, [wide() * 0.8, 0.8 + Math.random(), wide() * 1.4]), v: new THREE.Vector3(wide() * speed, 3 + Math.random() * speed, wide() * speed), turn: new THREE.Euler(wide() * 3, wide() * 3, 0), spin: 6 + Math.random() * 10, size: 0.6 + Math.random() * 0.9, life: 5 + Math.random() * 2, color: new THREE.Color([uniform, uniform, trim, '#2b2932'][i % 4]!) });
    }
    if (this.scraps.length > MAX_SCRAPS) this.scraps.splice(0, this.scraps.length - MAX_SCRAPS);
  }

  private moveScraps(dt: number): void {
    const { dummy } = this;
    let n = 0;
    this.scraps = this.scraps.filter((s) => (s.life -= dt) > 0);
    for (const s of this.scraps) {
      const floor = this.relief.near(s.at.x, s.at.z) + 0.06;
      if (s.at.y > floor || s.v.y > 0) {
        s.v.y -= 16 * dt;
        s.at.addScaledVector(s.v, dt);
        s.turn.x += s.spin * dt;
        s.turn.z += s.spin * 0.7 * dt;
      }
      if (s.at.y <= floor) {
        // Odbija się raz czy dwa i zostaje na drodze.
        s.at.y = floor;
        s.v.multiplyScalar(0.4);
        s.v.y = s.v.y < -1.2 ? -s.v.y : 0;
        if (s.v.y === 0) s.turn.x = s.turn.z = 0;
      }
      dummy.position.copy(s.at);
      dummy.rotation.copy(s.turn);
      dummy.scale.setScalar(s.size * Math.min(1, s.life));
      dummy.updateMatrix();
      this.scrap.setMatrixAt(n, dummy.matrix);
      this.scrap.setColorAt(n++, s.color);
    }
    dummy.scale.setScalar(1);
    this.scrap.count = n;
    this.scrap.instanceMatrix.needsUpdate = true;
    this.scrap.instanceColor!.needsUpdate = true;
  }

  private explode(at: THREE.Vector3, size: number): void {
    const wide = () => (Math.random() - 0.5) * 2.4 * size;
    // Najpierw ogień, a z niego dym, który jeszcze chwilę wisi nad drogą.
    for (let i = 0; i < 34; i++) this.puff(new THREE.Vector3(at.x + wide(), at.y + 0.1 + Math.random() * 1.2, at.z + wide()), 13 * size, LOOK.fire[i % 3]!, 0.6, 0.5 * size);
    for (let i = 0; i < 16; i++) this.puff(new THREE.Vector3(at.x + wide(), at.y + 0.2 + Math.random(), at.z + wide()), 5, i % 2 ? '#4a4048' : '#6b5f63', 1.3, 0.6 * size, 0.9, -1.2);
    this.blast.position.copy(at).setY(at.y + 0.8);
    this.blast.material.opacity = 1;
    this.shake = Math.max(this.shake, 0.55 * this.near(at));
  }

  /** Punkt na drodze pod kursorem, liczony od pojazdu gracza. Nad horyzontem zostaje sam kierunek. */
  sightAt(x: number, y: number, from: { x: number; y: number }): { x: number; y: number } {
    const eye = this.camera.position;
    const ray = new THREE.Vector3((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2, 0.5).unproject(this.camera).sub(eye).normalize();
    const flat = Math.hypot(ray.x, ray.z) || 1;
    // Celuje na wysokość zderzaka, nie na ziemię, bo tam są rywale.
    const far = this.relief.flat ? (ray.y < -0.001 ? Math.min(90, ((eye.y - 0.8) / -ray.y) * flat) : 90) : this.reach(ray) * flat;
    return { x: eye.x + (ray.x / flat) * far - from.x, y: eye.z + (ray.z / flat) * far - from.y };
  }

  /** Jak daleko od kamery promień wbija się w zbocze. */
  private reach(ray: THREE.Vector3): number {
    const eye = this.camera.position;
    const over = (far: number) => eye.y + ray.y * far - 0.8 - this.relief.near(eye.x + ray.x * far, eye.z + ray.z * far);
    let far = 3;
    while (far < 90 && over(far) > 0) far += 3;
    let [from, to] = [far - 3, far];
    for (let i = 0; i < 6; i++) {
      const middle = (from + to) / 2;
      if (over(middle) > 0) from = middle;
      else to = middle;
    }
    return Math.min(90, to);
  }

  onEvents(events: readonly GameEvent[], state: RallyState, human: number): void {
    for (const e of events) {
      if (e.type === 'mortar') {
        const { gun } = this.cars[e.player]!;
        const at = this.gunMuzzle(e.player);
        if (gun) gun.kick = 1;
        for (let i = 0; i < 18; i++) this.puff(at, 5, i % 3 ? '#e8ddd0' : '#ffb347', 0.7, 0.4);
        if (e.player === human) this.shake = Math.max(this.shake, 0.4);
      } else if (e.type in this.flying && 'player' in e) {
        const car = this.cars[e.player]!;
        if (car.model) {
          car.kick = 1;
          const at = this.muzzle(e.player);
          if (car.part === WEAPON) for (let i = 0; i < 12; i++) this.spark(at, 9, '#ffe9a0', 0.5, 0.1);
          if (e.type === 'rocket' || e.type === 'cannon') for (let i = 0; i < 14; i++) this.puff(at, 5, i % 2 ? '#e8ddd0' : '#ffb347', 0.55, 0.32);
          if (e.type === 'potato') for (let i = 0; i < 7; i++) this.puff(at, 3, '#f4efe6', 0.4, 0.2);
          if (e.type === 'cannon' && e.player === human) this.shake = Math.max(this.shake, 0.28);
        }
      }
      // Długi drift podbił mnożnik.
      if (e.type === 'mult') for (const side of [-0.85, 0.85]) for (let i = 0; i < 10; i++) this.spark(this.on(e.player, [side, 0.2, -1.3]), 7, LOOK.combo[e.mult - 1]!, 0.45, 0.1);
      // Niezapisane punkty sypią się z pojazdu.
      if (e.type === 'lost' && e.points > 200) for (let i = 0; i < 18; i++) this.spark(this.on(e.player, [Math.random() - 0.5, 1.3, 0]), 8, LOOK.gold, 0.8, 0.13);
      if (e.type === 'choke') {
        const at = this.on(e.player, this.cars[e.player]!.model!.exhaust);
        for (let i = 0; i < 12; i++) this.puff(at, e.armour ? 6 : 2.5, e.armour ? '#c89a55' : '#37333b', e.armour ? 0.4 : 1, e.armour ? 0.12 : 0.34);
        if (e.player === human && !e.armour) this.shake = Math.max(this.shake, 0.15);
      }
      if (e.type === 'splash') for (let i = 0; i < 16; i++) this.puff(this.spot(e.x, 0.2, e.y), 6, i % 4 ? LOOK.soup : LOOK.pea, 0.5, 0.2);
      if (e.type === 'shot') {
        const car = this.cars[e.player]!;
        if (!car.model) continue;
        car.kick = Math.max(car.kick, 0.5);
        const from = this.muzzle(e.player);
        const wide = () => (Math.random() - 0.5) * 0.6;
        const to = this.spot(e.x + wide(), e.victim < 0 ? 0.3 : 0.9 + wide(), e.y + wide());
        this.shots.push({ from, to, life: TRACER_LIFE });
        if (this.shots.length > MAX_TRACERS) this.shots.shift();
        this.puff(from, 1.4, '#ffd98a', 0.14, 0.2);
        if (car.part === WEAPON) for (let i = 0; i < 3; i++) this.spark(from, 8, '#ffe9a0', 0.4, 0.08);
        if (e.armour) for (let i = 0; i < 4; i++) this.spark(to, 8, '#ffe9a0', 0.3, 0.07);
        else for (let i = 0; i < 2; i++) this.puff(to, 3, e.victim < 0 ? '#b7946a' : '#5a5560', 0.35, 0.12);
        if (e.victim === human) this.shake = Math.max(this.shake, 0.06);
      }
      if (e.type === 'boom') this.explode(this.spot(e.x, 0.8, e.y), 1);
      if (e.type === 'broken') {
        this.shed(e.player, e.stage * 4, 4);
        for (let i = 0; i < 14; i++) this.spark(this.on(e.player, [Math.random() - 0.5, 1, Math.random() - 0.5]), 9, '#ffe9a0', 0.5, 0.09);
      }
      if (e.type === 'part' && e.player === human) this.shake = Math.max(this.shake, 0.3);
      if (e.type === 'wreck') {
        this.explode(this.on(e.player, [0, 0.8, 0]), 1.5);
        this.shed(e.player, 14, 9);
        this.wild = 1;
      }
      if (e.type === 'spin' || e.type === 'knock') {
        const r = state.racers[e.player]!;
        const car = this.cars[e.player]!;
        const cause = e.type === 'knock' ? e.cause : null;
        if (!cause) car.spin = 0;
        else {
          // Trafiony podskakuje na zawieszeniu i przechyla się w stronę, w którą go szarpnęło.
          car.bounceSpeed += 3.4;
          car.roll += Math.sign(r.vx * r.hy - r.vy * r.hx || 1) * 0.2;
        }
        const paint = cause === 'soup' ? LOOK.soup : cause === 'gun' ? '#37333b' : '#d9c4a4';
        for (let i = 0; i < 18; i++) this.puff(this.spot(r.x + (Math.random() - 0.5) * 2, 0.4, r.y + (Math.random() - 0.5) * 2), 6, i % 4 ? paint : '#fff4d6', 0.7, 0.3);
        if (e.player === human) this.shake = Math.max(this.shake, 0.35);
        this.wild = 1;
      }
      if (e.type === 'land') {
        const car = this.cars[e.player]!;
        car.bounceSpeed -= e.speed * 0.5;
        const r = state.racers[e.player]!;
        for (let i = 0; i < 10; i++) this.puff(this.spot(r.x, 0.1, r.y), 4, '#c9a77c', 0.6, 0.3);
        if (e.player === human) this.shake = Math.max(this.shake, e.speed * 0.03);
      }
      if (e.type === 'jump' || e.type === 'fall') this.wild = 1;
      if (e.type === 'fall') {
        const r = state.racers[e.player]!;
        for (let i = 0; i < 14; i++) this.puff(this.spot(r.x + (Math.random() - 0.5) * 2, 0.2, r.y + (Math.random() - 0.5) * 2), 4, PLACES[this.course]!.rock[i % 3]!, 0.8, 0.28);
        if (e.player === human) this.shake = Math.max(this.shake, 0.3);
      }
      if (e.type === 'crash') {
        const r = state.racers[e.player]!;
        const m = this.track.marks[r.at]!;
        const s = Math.sign(r.side);
        for (let i = 0; i < 7; i++) this.puff(this.spot(r.x - m.ty * s * 1.4, 0.5, r.y + m.tx * s * 1.4), 3 + e.speed * 0.3, i % 2 ? '#7a6340' : '#8b9448', 0.6, 0.22);
        if (e.player === human) this.shake = Math.max(this.shake, Math.min(0.3, e.speed * 0.03));
      }
      if (e.type === 'bump') {
        const [a, b] = [state.racers[e.player]!, state.racers[e.other]!];
        for (let i = 0; i < 5; i++) this.puff(this.spot((a.x + b.x) / 2, 0.9, (a.y + b.y) / 2), 5, '#ffe9a0', 0.25, 0.08);
        if (e.player === human || e.other === human) this.shake = Math.max(this.shake, Math.min(0.25, e.speed * 0.03));
      }
      if (e.type === 'finish') this.confetti();
      if (e.type === 'lap') this.wild = 1;
    }
  }

  /** Plusk w miejscu, w którym pojazd wpadł do wody. */
  private plunge(x: number, water: number, z: number): void {
    for (let i = 0; i < 26; i++) this.puff(new THREE.Vector3(x + (Math.random() - 0.5) * 2.4, water + 0.4, z + (Math.random() - 0.5) * 2.4), 9, i % 3 ? '#e8f4f6' : PLACES[this.course]!.sea, 0.9, 0.34, 0.2, 13);
  }

  /** Od 0 z daleka do 1 z bliska. */
  private near(at: THREE.Vector3): number {
    return Math.max(0, 1 - at.distanceTo(this.camera.position) / 45);
  }

  private confetti(): void {
    // Na trasie bez okrążeń meta jest na progu skoczni.
    const m = this.track.marks[this.track.end ? Math.round((this.track.goal - 26) / this.track.step) : 0]!;
    for (let i = 0; i < 50; i++) {
      const side = (Math.random() - 0.5) * 2 * this.track.half;
      this.puff(new THREE.Vector3(m.x - m.ty * side, m.high + 5.5, m.y + m.tx * side), 4, ['#ffbf3a', '#c32633', '#f7eedf', '#2f8f50'][i % 4]!, 2.2, 0.13);
    }
  }

  private puff(at: THREE.Vector3, speed: number, color: string, life: number, size: number, grow = 0, fall = 5, hot = false): void {
    // Najstarszy obłok ustępuje nowemu, żeby wybuch i dym było widać także w tłoku.
    if (this.bits.length >= MAX_BITS) this.bits.shift();
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: Math.random() * speed * 0.8, life: total, total, size: size * (0.7 + Math.random() * 0.6), grow, fall, color: new THREE.Color(color), hot });
  }

  private spark(at: THREE.Vector3, speed: number, color: string, life: number, size: number): void {
    this.puff(at, speed, color, life, size, 0, 14, true);
  }

  private moveBits(dt: number): void {
    const { dummy } = this;
    dummy.rotation.order = 'XYZ';
    let [n, dust, sparks] = [0, 0, 0];
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const drag = Math.exp(-dt * 2.6);
      b.vx *= drag;
      b.vz *= drag;
      b.vy = b.vy * drag - dt * b.fall;
      b.x += b.vx * dt;
      // Nad przepaścią nic się nie zatrzymuje na wysokości drogi.
      const floor = this.relief.near(b.x, b.z);
      b.y = Math.max(b.y < floor - (this.relief.flat ? 0 : 0.7) ? floor - 20 : floor + 0.05, b.y + b.vy * dt);
      b.z += b.vz * dt;
      b.size += b.grow * dt;
      dummy.position.set(b.x, b.y, b.z);
      const size = b.size * Math.sin(Math.min(1, (b.life / b.total) * 1.5) * Math.PI * 0.5);
      if (b.hot) {
        // Iskra ciągnie się za swoim ruchem.
        dummy.scale.set(size * 0.5, size * 0.5, size * 2.4);
        dummy.lookAt(b.x + b.vx, b.y + b.vy, b.z + b.vz);
      } else {
        dummy.rotation.set(b.total * 90 + b.life * 3, b.total * 50, 0);
        // Tuż przy kamerze obłok zasłoniłby drogę.
        dummy.scale.setScalar(size * Math.min(1, Math.max(0, (dummy.position.distanceTo(this.camera.position) - 5) / 6)));
      }
      dummy.updateMatrix();
      const mesh = b.hot ? this.sparks : this.dust;
      const i = b.hot ? sparks++ : dust++;
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = n;
    for (const [mesh, count] of [[this.dust, dust], [this.sparks, sparks]] as const) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  render(frame: Frame): void {
    const dt = Math.min(frame.dt, 0.05);
    this.quality.frame();
    frame.state.racers.forEach((r) => this.poseCar(frame, r, dt));
    this.poseShells(frame);
    this.posePuddles(frame);
    this.poseRings(frame);
    this.poseTracers(dt);
    this.skids.update();
    this.moveBits(dt);
    this.moveScraps(dt);
    this.loose.move(dt);
    this.wild *= Math.exp(-dt * 0.6);
    if (!this.calm && dt > 0) this.scenery.cheer(frame.time, Math.min(1, this.wild));
    this.blast.material.opacity *= Math.exp(-dt * 9);
    this.blast.visible = this.blast.material.opacity > 0.02;
    this.moveCamera(frame, dt);
    this.uncover(frame);
    this.scenery.near(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }

  private poseCar(frame: Frame, r: Racer, dt: number): void {
    const { state, alpha } = frame;
    const car = this.cars[r.id]!;
    if (car.vehicle !== r.vehicle || !car.model) this.change(car, r.vehicle, r.id);
    if (r.plated && !car.sprung.getObjectByName('plates')) car.sprung.add(platesModel(car.model!));
    if (r.wreckedAt >= 0) return this.poseWreck(frame, r, car, dt);
    if (car.stage !== stageOf(r)) this.bend(car, r.id, stageOf(r));
    if (car.part !== r.part) this.unfit(car, r);
    const from = frame.previous.racers[r.id] ?? r;
    const mix = (a: number, b: number) => a + (b - a) * alpha;
    const now = tall(state, r);
    let [x, y, hx, hy, z, high] = [mix(from.x, r.x), mix(from.y, r.y), mix(from.hx, r.hx), mix(from.hy, r.hy), mix(from.z, r.z), mix('high' in from ? from.high : now, now)];
    this.now = state.tick;
    const spun = state.tick < r.spunUntil;
    const speed = r.vx * r.hx + r.vy * r.hy;

    // Podjazd na hopkę widać, choć dla zasad droga jest płaska.
    let climb = 0;
    if (r.z === 0 && Math.abs(r.side) < this.track.half + 1) {
      const lap = ((r.travel % this.track.length) + this.track.length) % this.track.length;
      for (const ramp of this.track.ramps) {
        const left = ramp - lap;
        if (left > 0 && left < RAMP.long) climb = 1 - left / RAMP.long;
      }
    }

    // Wraca na drogę jednym skokiem, więc nie ma czego wygładzać.
    if (from.z < 0 && r.z === 0) [x, y, hx, hy, z, high] = [r.x, r.y, r.hx, r.hy, 0, now];
    const down = isDown(r);
    const { water } = PLACES[this.course]!;
    if (down && water !== null && from.z > water && r.z <= water) this.plunge(r.x, water, r.y);
    car.root.visible = !down || water === null || z > water - 2.5;
    if (frame.winner >= 0) {
      // Zwycięzca stoi na mecie, a reszta poszła do domu.
      car.root.visible = r.id === frame.winner;
      const m = this.podium();
      [x, y, hx, hy, z, high] = [m.x, m.y, m.tx, m.ty, 0, m.high];
      climb = 0;
    }
    car.spin += dt / 0.95;
    // Im dłużej trwa bączek, tym więcej obrotów. Kończy zawsze przodem tam, gdzie dla zasad jest maska.
    const twirl = car.spin < 1 && frame.winner < 0 ? (1 - (1 - car.spin) ** 2) * Math.PI * 4 * (r.id % 2 ? 1 : -1) : 0;
    car.root.position.set(x, high + climb * RAMP.high, y);
    const steep = this.slopeUnder(r, z, x, y, hx, hy);
    const settle = dt > 0 ? 1 - Math.exp(-dt * (z > 0 ? 4 : 16)) : 1;
    car.climb += (steep.along - car.climb) * settle;
    car.lean += (steep.across - car.lean) * settle;
    // W przepaść leci nosem w dół.
    car.root.rotation.set(-car.climb - climb * 0.17 - Math.min(0.3, r.vz * 0.05) * (z > 0 && this.relief.flat ? 1 : 0) + (down ? Math.min(1.1, -z * 0.16) : 0), Math.atan2(hx, hy) + twirl, 0);

    const push = dt > 0 ? (speed - car.lastSpeed) / Math.max(dt, 0.008) : 0;
    car.lastSpeed = speed;
    const soft = 1 - Math.exp(-dt * 9);
    const moving = Math.min(1, Math.abs(speed) / 12);
    // Przechył idzie za siłą, która naprawdę ciągnie na bok, a nurkowanie za przeniesionym ciężarem.
    car.roll += (THREE.MathUtils.clamp((r.yaw * speed) / 22, -1.1, 1.1) * 0.14 - car.roll) * soft;
    car.pitch += (THREE.MathUtils.clamp(-r.load * 0.42 - push * 0.0015, -0.11, 0.11) - car.pitch) * soft;
    car.bounceSpeed += (-car.bounce * 190 - car.bounceSpeed * 13) * dt;
    car.bounce = THREE.MathUtils.clamp(car.bounce + car.bounceSpeed * dt, -0.22, 0.25);
    const ground = z !== 0 ? 'road' : groundAt(this.track, r, r.side);
    const rough = (ground === 'road' ? 0.012 : 0.045) * moving;
    const jolt = this.calm ? 0 : Math.sin(frame.time / 31 + r.id * 2) * rough + Math.sin(frame.time / 47 + r.id) * rough;
    car.sprung.position.y = car.bounce + jolt + Math.sin(frame.time / 38 + r.id) * 0.006;
    // Auto przechyla się na zewnątrz zakrętu, a motocykl kładzie się cały do środka.
    const bike = VEHICLES[r.vehicle]!.key === 'bike';
    car.sprung.rotation.set(car.pitch, 0, bike ? 0 : -car.roll);
    car.root.rotation.z = car.lean + (bike ? car.roll * 3 : 0);
    // Bez koła pojazd siada na tym rogu, czołg na gołych rolkach, a motocykl bez przedniego koła jedzie na tylnym.
    car.sag += ((car.corner ? 1 : 0) - car.sag) * (1 - Math.exp(-dt * (car.corner ? 9 : 16)));
    const wheelie = bike && car.part === 0 ? 0.28 + (this.calm ? 0 : Math.sin(frame.time / 160) * 0.035 * moving) : 0;
    if (car.corner && !wheelie) {
      const { x: cx, z: cz } = car.corner;
      car.sprung.rotation.x += Math.sign(cz) * (bike ? 0 : 0.11) * car.sag;
      car.sprung.rotation.z -= Math.sign(cx) * (car.belts.length ? 0.1 : 0.16) * car.sag;
      car.sprung.position.y -= (bike ? 0.05 : 0.1) * car.sag;
    }
    // Obraca się wokół tylnego koła.
    const rear = 1.05;
    if (wheelie) {
      car.sprung.rotation.x -= wheelie * car.sag;
      car.sprung.position.y += rear * Math.sin(wheelie * car.sag);
    }
    // Broń idzie za celownikiem, a po strzale odskakuje.
    const own = r.id === frame.human ? frame.sight : null;
    const ready = state.phase === 'race' && inRace(r) && frame.winner < 0;
    const wantAim = ready ? Math.atan2(own?.x ?? r.aimX, own?.y ?? r.aimY) - Math.atan2(hx, hy) : 0;
    car.aimYaw += Math.atan2(Math.sin(wantAim - car.aimYaw), Math.cos(wantAim - car.aimYaw)) * (1 - Math.exp(-dt * 22));
    car.kick *= Math.exp(-dt * 7);
    const ladle = VEHICLES[r.vehicle]!.gadget === 'soup';
    // Popsuta zwisa z obrotnicy i lata na boki.
    const slack = car.part === WEAPON ? (car.model!.turret.crewed ? 0.09 : 0.34) : 0;
    car.turret.rotation.set((ladle ? car.kick * 1.1 : 0) + slack, car.aimYaw, slack * (0.6 + (this.calm ? 0 : Math.sin(frame.time / 130) * 0.35 * moving)));
    const [ax, ay, az] = car.model!.turret.at;
    const back = ladle ? 0 : car.kick * 0.28;
    car.turret.position.set(ax - Math.sin(car.aimYaw) * back, ay, az - Math.cos(car.aimYaw) * back);
    car.wheel += (speed * dt) / 0.46;
    for (const { object, z: far, r: radius, turns } of car.axles) {
      object.position.y = radius + (far + rear) * Math.sin(wheelie * car.sag);
      object.rotation.set((car.wheel * 0.46) / radius, turns ? -r.wheel : 0, 0);
    }
    if (frame.winner >= 0 || dt === 0) return;
    car.root.updateMatrixWorld(true);
    if (!down) this.trail(car, r, ground, speed, spun, z > 0, dt);
  }

  /** Nachylenie pod pojazdem: wzdłuż maski i w poprzek, w radianach. W locie nos idzie za torem lotu. */
  private slopeUnder(r: Racer, z: number, x: number, y: number, hx: number, hy: number): { along: number; across: number } {
    if (this.relief.flat || z < 0) return { along: 0, across: 0 };
    if (z > 0) return { along: Math.max(-0.6, Math.min(0.4, Math.atan2(r.vz, Math.max(6, speedOf(r))) * 0.8)), across: 0 };
    const m = this.track.marks[nearest(this.track, { x, y }, r.at)]!;
    const slope = slopeAt(this.track, r.travel);
    return { along: Math.atan(slope * (hx * m.tx + hy * m.ty)), across: Math.atan(slope * (hy * m.tx - hx * m.ty)) };
  }

  /** Miejsce, w którym na końcu stoi zwycięzca: za linią mety, a na trasie ze skocznią na wybiegu. */
  private podium(): Mark {
    const { marks, step, end } = this.track;
    return marks[end ? Math.round((end - 44) / step) : 1]!;
  }

  /** Wrak: wylatuje w powietrze, spada za wałem na dach i dymi do końca wyścigu, a kierowca idzie do działa. */
  private poseWreck(frame: Frame, r: Racer, car: Car, dt: number): void {
    const { state, alpha, time } = frame;
    if (car.stage !== 3) this.bend(car, r.id, 3);
    const t = Math.min(1, (state.tick + alpha - r.wreckedAt) / TOSS_TICKS);
    // Dopóki nikt nie siedzi przy dziale, `x` i `y` to miejsce wybuchu.
    const seated = r.post >= 0;
    const [x, y] = seated ? [r.wreckX, r.wreckY] : [r.x + (r.wreckX - r.x) * t, r.y + (r.wreckY - r.y) * t];
    const side = r.id % 2 ? 1 : -1;
    const turn = seated ? 1 : t;
    car.root.visible = frame.winner < 0 || r.id === frame.winner;
    car.root.position.set(x, this.relief.at(x, y) + 1.55 * turn + 7 * 4 * turn * (1 - turn) * 0.5, y);
    car.root.rotation.set(turn * 0.24, Math.atan2(r.hx, r.hy) + turn * 2.2 * side, turn * (Math.PI * 3 - 0.3) * side);
    car.driver.visible = !seated;
    car.sprung.position.y = 0;
    car.sprung.rotation.set(0, 0, 0);
    if (seated && !car.gun) this.arm(car, r.id);
    const { gun } = car;
    if (gun) {
      // Kilka osób przy jednym stanowisku staje obok siebie.
      const around = (r.id / 8) * Math.PI * 2;
      const own = r.id === frame.human ? frame.sight : null;
      gun.kick *= Math.exp(-dt * 5);
      const far = Math.hypot(r.aimX, r.aimY);
      gun.root.visible = seated && frame.winner < 0;
      gun.root.position.set(r.x + Math.cos(around) * 1.7, this.relief.at(r.x, r.y) + POST_HIGH, r.y + Math.sin(around) * 1.7);
      gun.root.rotation.y = Math.atan2(r.aimX, r.aimY);
      gun.barrel.rotation.x = -(0.95 - Math.min(0.45, far / 170)) + (own ? Math.sin(time / 90) * 0.004 : 0);
      gun.barrel.position.z = -gun.kick * 0.55;
      gun.root.updateMatrixWorld(true);
    }
    if (frame.winner === r.id) {
      const p = this.podium();
      car.root.position.set(p.x, p.high + 1.5, p.y);
    }
    if (dt === 0 || frame.winner >= 0) return;
    car.root.updateMatrixWorld(true);
    car.smoke += dt * (t < 1 ? 40 : 7);
    while (car.smoke > 1) {
      car.smoke -= 1;
      const fire = Math.random() < (t < 1 ? 0.5 : 0.25);
      this.puff(new THREE.Vector3(car.root.position.x + Math.random() - 0.5, car.root.position.y + 0.3, car.root.position.z + Math.random() - 0.5), 0.9, fire ? LOOK.fire[0]! : '#37333b', fire ? 0.5 : 1.9, 0.3, fire ? 0 : 0.7, -2.6);
    }
  }

  /** Stawia działo dla tego, kto odpadł. */
  private arm(car: Car, player: number): void {
    const general = this.cast[player]!;
    const { uniform, trim } = GENERALS[general]!;
    const { base, barrel } = gunModel(uniform, trim);
    const root = new THREE.Group();
    const slide = new THREE.Group();
    slide.add(barrel);
    const crew = new THREE.Mesh(car.driver.geometry, car.driver.material);
    crew.castShadow = true;
    crew.position.set(0.55, 0.25, -1.25);
    root.add(base, slide, crew);
    slide.position.set(0, 1.15, 0);
    this.scene.add(root);
    car.gun = { root, barrel: slide, kick: 0 };
  }

  /** Dym z poślizgu, kurz spod kół, błoto, dym z rury i z przebitych opon. */
  private trail(car: Car, r: Racer, ground: 'road' | 'verge' | 'mud', speed: number, spun: boolean, flying: boolean, dt: number): void {
    // Z daleka i tak nie widać, a drobinek jest skończona liczba.
    if (car.root.position.distanceToSquared(this.camera.position) > 3600) return;
    const back = car.model!.axles.at(-1);
    const slide = Math.abs(-r.vx * r.hy + r.vy * r.hx);
    const drifting = r.drift !== 0 && !flying;
    const rear = back ? 0.86 : 0.88;
    // Czołg zostawia ślady gąsienic, a motocykl tylko dwa cienkie.
    if (!flying && ground !== 'mud' && (drifting || spun || slide > 4)) {
      const wide = VEHICLES[r.vehicle]!.key === 'tank' ? 0.5 : VEHICLES[r.vehicle]!.key === 'bike' ? 0.15 : 0.27;
      for (const side of [-1, 1]) this.skids.touch(r.id * 2 + (side > 0 ? 1 : 0), this.on(r.id, [side * rear, 0, -1.1]), wide);
    } else for (const side of [0, 1]) this.skids.lift(r.id * 2 + side);
    if (drifting) {
      const color = LOOK.combo[r.mult - 1]!;
      const deep = Math.abs(slipOf(r).sin);
      car.dust += dt * (14 + deep * 34);
      while (car.dust > 1) {
        car.dust -= 1;
        this.puff(this.on(r.id, [Math.random() > 0.5 ? rear : -rear, 0.2, -1.3]), 1.6, color, 0.7 + deep * 0.5, 0.2, 0.9 + deep * 0.6, 0.3);
      }
      // Tuż przy wale lecą iskry i premia.
      if (r.near) car.sparks += dt * 60;
      while (car.sparks > 1) {
        car.sparks -= 1;
        this.spark(this.on(r.id, [r.side > 0 === r.drift > 0 ? rear : -rear, 0.4, -1.8]), 7, LOOK.gold, 0.4, 0.1);
      }
    }
    if (drifting) {
      // Dym z poślizgu zastępuje zwykły kurz.
    } else if (!flying && back) {
      car.dust += dt * (Math.abs(speed) * (ground === 'road' ? 0.5 : 1.3) + slide * 5 + (spun ? 40 : 0));
      while (car.dust > 1) {
        car.dust -= 1;
        const at = this.on(r.id, [Math.random() > 0.5 ? 0.85 : -0.85, 0.15, -1.3]);
        if (ground === 'mud') this.puff(at, 4.5, LOOK.mud, 0.5, 0.17);
        else this.puff(at, 1.3, ground === 'road' ? '#cfae86' : '#a9a662', 0.75, 0.16, 0.5, 0.4);
      }
    } else if (!flying && car.model) {
      car.dust += dt * Math.abs(speed) * 0.9;
      while (car.dust > 1) {
        car.dust -= 1;
        this.puff(this.on(r.id, [Math.random() > 0.5 ? 0.88 : -0.88, 0.15, -1.5]), 1.8, ground === 'mud' ? LOOK.mud : '#cfae86', 0.75, 0.2, 0.4, 0.8);
      }
    }
    this.scrape(car, r, speed, flying, dt);
    const cook = VEHICLES[r.vehicle]!.key === 'kitchen';
    car.smoke += dt * (cook ? 7 : 3 + (r.holes > 0 ? r.holes * 2.5 : 0) + (this.now < r.chokedUntil ? 16 : 0));
    while (car.smoke > 1) {
      car.smoke -= 1;
      this.puff(this.on(r.id, car.model!.exhaust), 0.6, r.holes > 3 || this.now < r.chokedUntil ? '#3f3a42' : cook ? '#e9e2d6' : '#a79f9c', 0.9, 0.12, 0.35, -1.6);
    }
    // Rozbity silnik dymi spod maski, a pod koniec widać i ogień.
    if (car.stage > 0) {
      car.fumes += dt * (car.stage === 1 ? 9 : 22);
      while (car.fumes > 1) {
        car.fumes -= 1;
        const fire = car.stage === 2 && Math.random() < 0.35;
        this.puff(this.on(r.id, [(Math.random() - 0.5) * 0.8, 1.7, 0.9]), 0.8, fire ? LOOK.fire[1]! : car.stage === 1 ? '#a39ca1' : '#2f2b33', fire ? 0.4 : car.stage === 1 ? 0.9 : 1.5, fire ? 0.28 : car.stage === 1 ? 0.2 : 0.32, fire ? 0 : 0.7, -3.4);
      }
    }
    if (this.isBoosted(r)) for (let i = 0; i < 2; i++) this.puff(this.on(r.id, [i ? 0.5 : -0.5, 0.6, -2]), 2, LOOK.fire[i]!, 0.3, 0.26);
  }

  /** Oś bez koła trze o drogę: sypie iskrami i żłobi rowek. Z popsutej broni leci dym. */
  private scrape(car: Car, r: Racer, speed: number, flying: boolean, dt: number): void {
    const groove = 100 + r.id;
    const wheelie = r.part === 0 && VEHICLES[r.vehicle]!.key === 'bike';
    if (!car.corner || flying || wheelie || Math.abs(speed) < 1.5) this.skids.lift(groove);
    else {
      const { x, z } = car.corner;
      this.skids.touch(groove, this.on(r.id, [x, 0, z]), car.belts.length ? 0.34 : 0.16);
      car.grind += dt * Math.min(46, Math.abs(speed) * 2.6);
      while (car.grind > 1) {
        car.grind -= 1;
        this.spark(this.on(r.id, [x, 0.14, car.belts.length ? (Math.random() - 0.5) * 2.4 : z]), 6.5, Math.random() < 0.4 ? '#fff3cf' : LOOK.fire[1]!, 0.45, 0.085);
      }
    }
    if (r.part !== WEAPON) return;
    car.grind += dt * 11;
    while (car.grind > 1) {
      car.grind -= 1;
      const [x, y, z] = car.model!.turret.at;
      this.puff(this.on(r.id, [x, y + 0.6, z]), 0.7, '#4a444c', 1.1, 0.16, 0.5, -2.4);
    }
  }

  private now = 0;
  private isBoosted(r: Racer): boolean {
    return this.now < r.boostUntil || r.hooked >= 0;
  }

  private poseShells(frame: Frame): void {
    const { state, alpha } = frame;
    const { dummy } = this;
    dummy.rotation.order = 'YXZ';
    dummy.scale.setScalar(1);
    const counts: Record<Flying, number> = { rocket: 0, hook: 0, soup: 0, potato: 0, cannon: 0, mortar: 0 };
    let ropes = 0;
    const rope = (player: number, to: THREE.Vector3) => {
      const from = this.muzzle(player);
      dummy.position.copy(from);
      dummy.scale.set(1, 1, from.distanceTo(to));
      dummy.lookAt(to);
      dummy.updateMatrix();
      this.ropes.setMatrixAt(ropes++, dummy.matrix);
      dummy.scale.setScalar(1);
      dummy.rotation.order = 'YXZ';
    };
    for (const s of state.shells) {
      if (counts[s.kind] >= MAX_SHELLS || (s.kind === 'hook' && ropes >= 16)) continue;
      const from = frame.previous.shells.get(s.id) ?? s;
      const t = Math.min(1, (state.tick - 1 + alpha - s.since) / Math.max(1, s.until - s.since));
      // Dla zasad wszystko leci tuż nad drogą, a tu schodzi do niej od lufy. Grochówka leci łukiem.
      const start = (this.cars[s.by]!.model?.turret.at[1] ?? 1) + (this.cars[s.by]!.model?.muzzle[1] ?? 0);
      const low = s.kind === 'soup' || s.kind === 'rocket' ? 0.15 : 0.9;
      const high = s.kind === 'soup' ? start * (1 - t) + 9 * t * (1 - t) : low + (start - low) * (1 - t) ** 2;
      const at = new THREE.Vector3(from.x + (s.x - from.x) * alpha, high, from.y + (s.y - from.y) * alpha);
      if (s.kind !== 'mortar') at.y += this.relief.at(at.x, at.z);
      if (s.kind === 'mortar') {
        // Stromy łuk: widać, że leci, i jest czas uciec z kręgu.
        const top = 9 + (s.until - s.since) * 0.09;
        const gun = state.racers[s.by]!;
        const left = (s.until - state.tick) / 60;
        const [low, end] = [this.relief.at(gun.x, gun.y), this.relief.at(s.x + s.hx * s.speed * left, s.y + s.hy * s.speed * left)];
        at.y = low + (end - low) * t + (POST_HIGH + 2.5) * (1 - t) + top * 4 * t * (1 - t);
        dummy.position.copy(at);
        dummy.rotation.set(-Math.atan2(top * 4 * (1 - 2 * t), 30), Math.atan2(s.hx, s.hy), 0);
        dummy.scale.setScalar(2.4);
        dummy.updateMatrix();
        dummy.scale.setScalar(1);
        this.flying.mortar.setMatrixAt(counts.mortar++, dummy.matrix);
        if (frame.dt > 0) this.puff(at, 0.4, '#d8d0c8', 0.6, 0.24, 0.4, -0.2);
        continue;
      }
      dummy.position.copy(at);
      dummy.rotation.set(s.kind === 'potato' || s.kind === 'soup' ? frame.time / 70 : 0, Math.atan2(s.hx, s.hy), 0);
      // Wszystko w locie jest trochę większe niż na pojeździe, żeby było to widać z daleka.
      dummy.scale.setScalar(s.kind === 'hook' ? 1.1 : 1.45);
      dummy.updateMatrix();
      dummy.scale.setScalar(1);
      this.flying[s.kind].setMatrixAt(counts[s.kind]++, dummy.matrix);
      const tail = () => at.clone().add(new THREE.Vector3(-s.hx * 1.2, 0, -s.hy * 1.2));
      if (frame.dt > 0 && s.kind === 'rocket') this.puff(tail(), 0.8, Math.random() > 0.35 ? '#e8ddd0' : '#ffb347', 0.7, 0.22, 0.5, -0.4);
      if (frame.dt > 0 && s.kind === 'cannon') this.puff(tail(), 0.4, '#d8d0c8', 0.35, 0.14, 0.4, -0.2);
      if (s.kind === 'hook') rope(s.by, at);
    }
    for (const r of state.racers) {
      if (r.hooked < 0 || ropes >= 16 || counts.hook >= MAX_SHELLS) continue;
      const at = this.on(r.hooked, [0, 1.0, -1.7]);
      dummy.position.copy(at);
      dummy.rotation.set(0, Math.atan2(at.x - this.cars[r.id]!.root.position.x, at.z - this.cars[r.id]!.root.position.z), 0);
      dummy.updateMatrix();
      this.flying.hook.setMatrixAt(counts.hook++, dummy.matrix);
      rope(r.id, at);
    }
    const gone = frame.winner >= 0;
    for (const kind of Object.keys(counts) as Flying[]) {
      this.flying[kind].count = gone ? 0 : counts[kind];
      this.flying[kind].instanceMatrix.needsUpdate = true;
    }
    this.ropes.count = gone ? 0 : ropes;
    this.ropes.instanceMatrix.needsUpdate = true;
  }

  /** Kręgi na drodze: gdzie zaraz spadnie rakieta albo grochówka i gdzie celuje gracz. */
  private poseRings(frame: Frame): void {
    const { state, human, sight } = frame;
    const { dummy } = this;
    let n = 0;
    const ring = (x: number, y: number, r: number, color: string) => {
      if (n >= MAX_RINGS) return;
      this.relief.lay(dummy, x, y, this.relief.flat ? 0.07 : 0.16);
      dummy.scale.set(r, 1, r);
      dummy.updateMatrix();
      this.rings.setMatrixAt(n, dummy.matrix);
      this.rings.setColorAt(n++, new THREE.Color(color));
    };
    if (frame.winner < 0) {
      for (const s of state.shells) {
        if (s.kind !== 'rocket' && s.kind !== 'soup' && s.kind !== 'mortar') continue;
        const left = (s.until - state.tick) / 60;
        const r = s.kind === 'soup' ? RULES.soup.r : RULES[s.kind].blast;
        const [x, y] = [s.x + s.hx * s.speed * left, s.y + s.hy * s.speed * left];
        const color = s.kind === 'soup' ? '#cfe04a' : s.by === human ? '#ffbf3a' : '#ff2f3f';
        ring(x, y, r, color);
        // Drugi krąg zbiega się do środka i pokazuje, ile zostało czasu.
        ring(x, y, r * Math.max(0.05, Math.min(s.kind === 'mortar' ? 2.2 : 1, left * 1.4)), color);
      }
      const me = state.racers[human];
      // Kto ma coś zepsute, ten widzi z daleka, gdzie to naprawić.
      if (me && me.part >= 0 && inRace(me)) for (const p of this.track.pits) {
        const beat = this.calm ? 0.5 : (frame.time / 700) % 1;
        ring(p.x, p.y, RULES.pit.r, LOOK.gold);
        ring(p.x, p.y, RULES.pit.r * beat, LOOK.gold);
      }
      const gadget = me && VEHICLES[me.vehicle]!.gadget;
      if (me && me.post >= 0) {
        // Tu spadłby pocisk, gdyby strzelić teraz. Lufa dopiero dojeżdża do kursora.
        const color = me.charge >= 1 && state.tick >= me.nextAt ? '#fff3cf' : '#9b93a3';
        for (const part of [1, 0.55, 0.12]) ring(me.x + me.aimX, me.y + me.aimY, RULES.mortar.blast * part, color);
      } else if (me && sight && (gadget === 'rocket' || gadget === 'soup')) {
        const far = Math.hypot(sight.x, sight.y) || 1;
        const k = Math.min(1, RULES.reach[gadget] / far);
        const at = this.cars[human]!.root.position;
        ring(at.x + sight.x * k, at.z + sight.y * k, gadget === 'rocket' ? RULES.rocket.blast : RULES.soup.r, me.charge >= 1 ? '#fff3cf' : '#9b93a3');
      }
    }
    this.rings.count = n;
    this.rings.instanceMatrix.needsUpdate = true;
    this.rings.instanceColor!.needsUpdate = true;
  }

  private posePuddles(frame: Frame): void {
    const { state, alpha } = frame;
    const { dummy } = this;
    dummy.rotation.order = 'YXZ';
    let n = 0;
    for (const p of state.puddles) {
      if (n >= 60 || frame.winner >= 0) break;
      const age = state.tick + alpha - p.since;
      const size = RULES.soup.r * Math.min(1, 0.4 + age / 14) * Math.min(1, (p.until - state.tick) / 40);
      this.relief.lay(dummy, p.x, p.y, (this.relief.flat ? 0.02 : 0.05) + (p.id % 5) * 0.004, p.id * 1.7);
      dummy.scale.set(Math.max(0.01, size), 1, Math.max(0.01, size));
      dummy.updateMatrix();
      this.soup.setMatrixAt(n++, dummy.matrix);
    }
    this.soup.count = n;
    this.soup.instanceMatrix.needsUpdate = true;
  }

  private poseTracers(dt: number): void {
    const { dummy } = this;
    let n = 0;
    this.shots = this.shots.filter((s) => (s.life -= dt) > 0);
    for (const s of this.shots) {
      const t = 1 - s.life / TRACER_LIFE;
      const long = s.from.distanceTo(s.to);
      dummy.position.lerpVectors(s.from, s.to, t * 0.7);
      dummy.scale.set(1, 1, long * 0.3);
      dummy.lookAt(s.to);
      dummy.updateMatrix();
      this.tracers.setMatrixAt(n++, dummy.matrix);
    }
    dummy.scale.setScalar(1);
    this.tracers.count = n;
    this.tracers.instanceMatrix.needsUpdate = true;
  }

  private moveCamera(frame: Frame, dt: number): void {
    const { state, time } = frame;
    const { width, height } = this.size;
    const garage = state.phase === 'garage' && frame.human >= 0;
    const leader = state.racers.reduce((a, b) => (inRace(b) !== inRace(a) ? (inRace(b) ? b : a) : b.travel > a.travel ? b : a)).id;
    const player = frame.winner >= 0 ? frame.winner : frame.human >= 0 ? frame.human : leader;
    const r = state.racers[player]!;
    const car = this.cars[player]!;
    const at = car.root.position;
    // W poślizgu kamera patrzy tam, dokąd pojazd jedzie, a nie tam, dokąd celuje maska. Widać wtedy i zakręt, i bok pojazdu.
    const going = Math.hypot(r.vx, r.vy);
    const sideways = going > 5 && r.vx * r.hx + r.vy * r.hy > 0 && state.tick >= r.spunUntil ? 0.72 : 0;
    const wantYaw = Math.atan2(r.hx * (1 - sideways) + (r.vx / (going || 1)) * sideways, r.hy * (1 - sideways) + (r.vy / (going || 1)) * sideways);
    let fov: number = CHASE.fov;
    let cut = false;
    // Ze skoczni na mecie leci się dalej z kamerą za pojazdem, aż wyląduje i odjedzie.
    const landed = r.finishedAt >= 0 && (!this.track.end || r.travel > this.track.goal + 95);
    const eye = new THREE.Vector3();
    const aim = new THREE.Vector3();
    if (frame.winner >= 0 || garage) {
      // Pojazd stoi, a kamera kołysze się przed nim.
      const m = frame.winner >= 0 ? this.podium() : this.track.marks[r.at]!;
      // W garażu patrzymy od strony pobocza, bo od środka drogi zasłaniałaby sąsiednia kolumna.
      const around = Math.atan2(m.tx, m.ty) + (garage ? -0.95 * Math.sign(r.side) : 0.35) + (this.calm ? 0 : Math.sin(time / 2600) * (garage ? 0.16 : 0.28));
      const far = garage ? 9.5 : 7.4;
      eye.set(at.x + Math.sin(around) * far, at.y + (garage ? 2.7 : 2.3), at.z + Math.cos(around) * far);
      aim.set(at.x, at.y + (garage ? 1.0 : 1.5), at.z);
      fov = 40;
      this.yaw = NaN;
      cut = this.eye.distanceTo(eye) > 14;
    } else if (landed && this.track.end) {
      // Pod skocznią: widać próg i każdego, kto z niego leci.
      const p = pointAt(this.track, this.track.goal + 66, -this.track.half - 7);
      eye.copy(this.spot(p.x, 5.5, p.y));
      const lip = pointAt(this.track, this.track.goal + 14, 0);
      aim.set(lip.x, highAt(this.track, this.track.goal) - 3, lip.y);
      fov = 58;
      this.yaw = NaN;
      cut = this.eye.distanceTo(eye) > 60;
    } else if (landed) {
      // Po mecie kamera stoi przy bramce i patrzy, kto jeszcze dojeżdża.
      const p = pointAt(this.track, 17, -this.track.half - 3.4);
      eye.copy(this.spot(p.x, 4.6, p.y));
      const gate = pointAt(this.track, -9, 0);
      aim.copy(this.spot(gate.x, 0.9, gate.y));
      fov = 46;
      this.yaw = NaN;
      cut = this.eye.distanceTo(eye) > 60;
    } else if (isDown(r)) {
      // Kamera zostaje na krawędzi i patrzy w dół, a potem przeskakuje na drogę.
      eye.copy(this.eye).setY(Math.max(this.eye.y, highAt(this.track, r.travel) + 6.5));
      aim.copy(at);
      this.yaw = NaN;
      this.lift = NaN;
    } else if (r.wreckedAt >= 0) {
      if (r.post < 0) {
        // Chwila na obejrzenie, jak własny pojazd leci za wał.
        eye.copy(this.eye).setY(Math.max(this.eye.y, this.relief.near(r.x, r.y) + 5.5));
        aim.copy(at);
        this.yaw = NaN;
      } else {
        const turnTo = frame.sight ?? { x: r.aimX, y: r.aimY };
        const want = Math.atan2(turnTo.x, turnTo.y);
        if (this.post !== r.post || Number.isNaN(this.yaw)) {
          this.yaw = Math.atan2(r.aimX, r.aimY);
          this.post = r.post;
          cut = true;
        } else {
          // Kursor na środku nic nie obraca, a przy brzegu ekranu widok idzie za nim, tym szybciej, im dalej.
          const off = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
          this.yaw += Math.sign(off) * Math.min(1.1, Math.max(0, Math.abs(off) - 0.16)) * 2.1 * dt;
        }
        const [sx, sz] = [Math.sin(this.yaw), Math.cos(this.yaw)];
        const deck = this.relief.at(r.x, r.y);
        eye.set(r.x - sx * GUN_VIEW.back, deck + GUN_VIEW.up, r.y - sz * GUN_VIEW.back);
        aim.copy(this.spot(r.x + sx * GUN_VIEW.ahead, 0, r.y + sz * GUN_VIEW.ahead));
        aim.y = Math.max(deck - 9, Math.min(deck + 5, aim.y));
        fov = GUN_VIEW.fov;
      }
    } else {
      if (Number.isNaN(this.yaw)) {
        this.yaw = wantYaw;
        cut = true;
      }
      const turn = Math.atan2(Math.sin(wantYaw - this.yaw), Math.cos(wantYaw - this.yaw));
      this.yaw += turn * (1 - Math.exp(-dt * 6.5));
      // Rzut oka za siebie jest natychmiastowy, w obie strony.
      if (frame.back !== this.behind) cut = true;
      const face = frame.back ? -1 : 1;
      const [sx, sz] = [Math.sin(this.yaw) * face, Math.cos(this.yaw) * face];
      if (cut || Number.isNaN(this.lift)) this.lift = at.y;
      if (this.relief.flat) {
        this.lift += (at.y - this.lift) * (1 - Math.exp(-dt * 5));
        eye.set(at.x - sx * CHASE.back, CHASE.up + this.lift * 0.7, at.z - sz * CHASE.back);
        aim.set(at.x + sx * CHASE.ahead, CHASE.aim + this.lift * 0.6, at.z + sz * CHASE.ahead);
      } else {
        // W górach kamera pochyla się razem z drogą, inaczej z góry nie byłoby widać, dokąd się jedzie.
        const m = this.track.marks[r.at]!;
        const steep = r.z > 0 ? Math.max(-0.5, Math.min(0.2, r.vz / Math.max(8, going))) * face : slopeAt(this.track, r.travel) * (sx * m.tx + sz * m.ty);
        this.slant += (steep - this.slant) * (cut ? 1 : 1 - Math.exp(-dt * 4));
        this.lift += (at.y - this.lift) * (1 - Math.exp(-dt * 10));
        eye.set(at.x - sx * CHASE.back, this.lift + CHASE.up - this.slant * CHASE.back * 0.75, at.z - sz * CHASE.back);
        aim.set(at.x + sx * CHASE.ahead, this.lift + CHASE.aim + this.slant * CHASE.ahead * 0.85, at.z + sz * CHASE.ahead);
      }
      fov += (CHASE.fast * Math.min(1.25, going / 24) + (this.isBoosted(r) ? CHASE.boost : 0)) * (this.calm ? 0 : 1);
    }
    this.behind = frame.back && !garage;
    const rushing = inRace(r) && state.phase === 'race' ? (this.isBoosted(r) ? 1 : inDraft(state, r) ? 0.55 : 0) : 0;
    this.rush += (rushing - this.rush) * (1 - Math.exp(-dt * 8));
    // Za pojazdem kamera jest przyklejona, a między widokami przelatuje.
    const chasing = frame.winner < 0 && !garage && !landed && !isDown(r) && (r.wreckedAt < 0 || r.post >= 0);
    const pace = cut || this.calm || dt === 0 ? 1 : chasing ? 1 - Math.exp(-dt * 16) : 1 - Math.exp(-dt * 3.2);
    // Kamera nigdy nie wjeżdża w zbocze.
    if (!this.relief.flat) eye.y = Math.max(eye.y, this.relief.near(eye.x, eye.z) + 1.3);
    this.eye.lerp(eye, pace);
    this.aim.lerp(aim, pace);
    this.camera.fov += (fov - this.camera.fov) * (cut ? 1 : 1 - Math.exp(-dt * 4));
    this.covered += (frame.covered - this.covered) * (cut ? 1 : 1 - Math.exp(-dt * 6));
    this.shake *= Math.exp(-dt * 7);
    this.camera.position.copy(this.eye);
    this.camera.up.copy(UP);
    this.camera.lookAt(this.aim);
    if (!this.calm) {
      this.camera.position.x += Math.sin(time / 17) * this.shake;
      this.camera.position.y += Math.sin(time / 13) * this.shake * 0.6;
    }
    // W garażu dół ekranu zajmują karty, więc pojazd stoi wyżej.
    const low = garage ? height * 0.07 : 0;
    this.camera.setViewOffset(width, height, (-this.covered * width) / 2, low, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    // Cienie idą za tym, na co patrzymy. Skok o cały piksel mapy, żeby krawędzie nie pływały.
    const texel = (SHADE * 2) / this.sun.shadow.mapSize.x;
    const focus = chasing ? this.aim : at;
    this.sun.target.position.set(Math.round(focus.x / texel) * texel, Math.round(this.relief.near(focus.x, focus.z) / 3) * 3, Math.round(focus.z / texel) * texel);
    this.sun.position.copy(this.sun.target.position).add(SUN_FROM);
  }
}
