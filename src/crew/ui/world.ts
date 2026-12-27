import * as THREE from 'three';
import { Art } from '../../ui/figure.ts';
import { Quality } from '../../ui/quality.ts';
import { glow } from '../../ui/yard.ts';
import { CAMERA, LOOK, PAINTS } from '../data/look.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { barrelOf, groundOf, heightAt, isBroken, isDown, isSafe, seatOf, speedOf } from '../sim/crew.ts';
import { flightTo, type Garden } from '../sim/garden.ts';
import type { CrewState, GameEvent, Tank } from '../sim/types.ts';
import { crateMesh, crewMesh, hatchMesh, HATCH, hulls, shellModel, TANK_SCALE, tankModel } from './models.ts';
import { buildEstate, Plots, skyDome } from './plots.ts';

type Pose = Pick<Tank, 'x' | 'y' | 'dirX' | 'dirY' | 'gunX' | 'gunY'>;
export type Positions = { round: number; tanks: Pose[]; shells: Map<number, { x: number; y: number }> };
export const positionsOf = (state: CrewState): Positions => ({
  round: state.round,
  tanks: state.tanks.map(({ x, y, dirX, dirY, gunX, gunY }) => ({ x, y, dirX, dirY, gunX, gunY })),
  shells: new Map(state.shells.map(({ id, x, y }) => [id, { x, y }])),
});

export type Frame = {
  state: CrewState;
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  /** Czyimi oczami patrzymy. -1 w menu i na wynikach. */
  human: number;
  /** Czołg, na który patrzy kamera, gdy nikt nie gra. */
  star: number;
  /** Dokąd patrzy mysz. Dla działonowego to kierunek wieży, a dla kierowcy odchylenie od kadłuba. */
  look: number;
  /** Podniesienie lufy, o które prosi mysz, i to, czy działonowy patrzy przez lunetę. */
  lift: number;
  zoom: boolean;
  covered: number;
};
/** Punkt na ekranie w pikselach CSS. */
export type Spot = { x: number; y: number; shown: boolean };

type Rig = {
  root: THREE.Group;
  sprung: THREE.Group;
  body: THREE.Mesh;
  turret: THREE.Group;
  tower: THREE.Mesh;
  belts: THREE.Object3D[];
  driver: THREE.Mesh;
  gunner: THREE.Mesh;
  halo: THREE.Mesh;
  stage: number;
  kick: number;
  roll: number;
  pitch: number;
  last: { speed: number; yaw: number };
  /** Sekundy od rozbicia i od zrzutu nowego czołgu. Ujemne, gdy nic się nie dzieje. */
  wreck: number;
  drop: number;
  duck: number;
  track: number;
  smoke: number;
};
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; grow: number; fall: number; color: THREE.Color; hot: boolean };

const MAX_BITS = 420;
const MAX_TRACKS = 700;
const MAX_SHELLS = 24;
const SHADE = 34;
const SUN_FROM = new THREE.Vector3(-22, 36, 18);
const DROP = 0.55;
const HIGH = 14;

export class World {
  readonly art = new Art();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.3, 700);
  private readonly sun = new THREE.DirectionalLight(LOOK.sun, 3.3);
  private readonly estate = buildEstate();
  private plots: Plots | null = null;
  private garden: Garden | null = null;
  private rigs: Rig[] = [];
  private readonly crates: THREE.Mesh[] = [];
  private readonly rings: THREE.InstancedMesh;
  private readonly shells: THREE.InstancedMesh;
  private readonly dust: THREE.InstancedMesh;
  private readonly sparks: THREE.InstancedMesh;
  private readonly tracks: THREE.InstancedMesh;
  private laid = 0;
  private readonly flash = glow('#ffc65c', 9, 0);
  private readonly bits: Bit[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly eye = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private cast: readonly number[] = [];
  private round = -1;
  private yaw = NaN;
  private pull = 1;
  private shake = 0;
  private rush = 0;
  /** Od 0 do 1: jak bardzo kamera siedzi już we włazie działonowego. */
  private inside = 0;
  private zoom = 0;
  private covered = 0;
  private size = { width: 1, height: 1 };
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = skyDome();
    this.scene.fog = new THREE.Fog(LOOK.haze, 90, 330);
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0006;
    Object.assign(sun.shadow.camera, { left: -SHADE, right: SHADE, top: SHADE, bottom: -SHADE, near: 1, far: 120 });
    this.quality = new Quality(this.renderer, [sun]);
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#dff0ff', '#8a8f52', 1.9), this.estate, this.flash);

    const many = (source: THREE.Mesh, count: number, tinted = false) => {
      const mesh = new THREE.InstancedMesh(source.geometry as THREE.BufferGeometry, source.material as THREE.Material, count);
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      mesh.frustumCulled = false;
      mesh.count = 0;
      if (tinted) mesh.setColorAt(0, new THREE.Color());
      this.scene.add(mesh);
      return mesh;
    };
    this.shells = many(shellModel(), MAX_SHELLS);
    this.rings = many(new THREE.Mesh(new THREE.RingGeometry(1.35, 1.62, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false })), 8, true);
    this.tracks = many(new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3f3320', transparent: true, opacity: 0.34, depthWrite: false })), MAX_TRACKS);
    this.dust = many(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12, transparent: true, opacity: 0.72, depthWrite: false })), MAX_BITS, true);
    this.sparks = many(new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false })), MAX_BITS, true);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[], state: CrewState): void {
    this.art.refresh();
    this.cast = [...cast];
    const garden = groundOf(state);
    if (garden !== this.garden) {
      if (this.plots) {
        this.scene.remove(this.plots.root);
        this.plots.dispose();
      }
      this.garden = garden;
      this.plots = new Plots(garden, state.seed);
      this.scene.add(this.plots.root);
      this.estate.position.set(garden.width / 2, 0, garden.height / 2);
    }
    for (const mesh of this.crates.splice(0)) this.scene.remove(mesh);
    for (const crate of state.crates) {
      const mesh = crateMesh(crate.kind);
      this.crates.push(mesh);
      this.scene.add(mesh);
    }
    this.bits.length = 0;
    this.laid = this.tracks.count = 0;
    this.round = -1;
    this.yaw = NaN;
    this.shake = this.rush = this.inside = this.zoom = 0;
  }

  /** Nowe czołgi na nową rundę, bo co rundę siedzi w nich kto inny. */
  private board(state: CrewState): void {
    for (const rig of this.rigs) {
      this.scene.remove(rig.root);
      for (const who of [rig.driver, rig.gunner]) if (!who.userData.shared) (who.geometry as THREE.BufferGeometry).dispose();
    }
    this.round = state.round;
    this.rigs = state.roster[state.round]!.map((crew, index) => {
      const model = tankModel(index);
      const [driver, gunner] = crew.map((who) => {
        const general = this.cast[who] ?? -1;
        const mesh = crewMesh(this.art, general);
        mesh.userData.shared = general < 0;
        return mesh;
      }) as [THREE.Mesh, THREE.Mesh];
      const root = new THREE.Group();
      const sprung = new THREE.Group();
      const turret = new THREE.Group();
      const body = model.body.clone();
      const tower = model.turret.mesh.clone();
      const belts = model.belts!.pair.map((belt) => belt.clone());
      turret.position.set(...model.turret.at);
      gunner.position.set(model.seat[0], model.seat[1] - model.turret.at[1], model.seat[2] - model.turret.at[2]);
      gunner.scale.setScalar(0.92);
      turret.add(tower, gunner);
      driver.position.set(HATCH.x, HATCH.y, HATCH.z);
      driver.scale.setScalar(HATCH.scale);
      const hatch = hatchMesh(index);
      hatch.position.set(HATCH.x, 0, HATCH.z);
      sprung.add(body, turret, driver, hatch, ...belts);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(2.7, 20, 12), new THREE.MeshBasicMaterial({ color: PAINTS[index]!.dot, transparent: true, opacity: 0.22, depthWrite: false }));
      halo.position.y = 1;
      halo.visible = false;
      root.add(sprung, halo);
      root.scale.setScalar(TANK_SCALE);
      this.scene.add(root);
      return { root, sprung, body, turret, tower, belts, driver, gunner, halo, stage: 0, kick: 0, roll: 0, pitch: 0, last: { speed: 0, yaw: 0 }, wreck: -1, drop: -1, duck: 0, track: 0, smoke: 0 };
    });
  }

  private puff(x: number, y: number, z: number, count: number, color: string, { speed = 2.5, size = 0.5, life = 0.8, up = 1.5, grow = 1.2, fall = 0, hot = false } = {}): void {
    for (let i = 0; i < count && this.bits.length < MAX_BITS; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      const total = life * (0.6 + Math.random() * 0.6);
      this.bits.push({ x, y, z, vx: Math.cos(a) * v, vy: up * (0.4 + Math.random()), vz: Math.sin(a) * v, life: total, total, size: size * (0.6 + Math.random() * 0.7), grow, fall, color: new THREE.Color(color).multiplyScalar(0.85 + Math.random() * 0.3), hot });
    }
  }

  private jolt(at: { x: number; y: number }, power: number): void {
    if (this.calm) return;
    const far = Math.hypot(at.x - this.eye.x, at.y - this.eye.z);
    this.shake = Math.min(1.2, Math.max(this.shake, power * Math.max(0, 1 - far / 55)));
  }

  onEvents(events: readonly GameEvent[], state: CrewState): void {
    if (this.round !== state.round) return;
    const garden = this.garden!;
    for (const e of events) {
      if (e.type === 'shot') {
        const { gunX, gunY } = state.tanks[e.tank]!;
        this.rigs[e.tank]!.kick = 1;
        this.puff(e.x, 1.65, e.y, 7, '#f3ead8', { speed: 3, size: 0.42, life: 0.6, up: 0.8 });
        this.puff(e.x + gunX * 0.4, 1.65, e.y + gunY * 0.4, 6, '#ffb52e', { speed: 7, size: 0.2, life: 0.16, up: 1, grow: -0.6, hot: true });
        this.flash.position.set(e.x, 1.7, e.y);
        this.flash.material.opacity = 0.95;
        this.jolt(e, 0.32);
      }
      if (e.type === 'boom') {
        this.puff(e.x, 0.9, e.y, 12, LOOK.dust, { speed: 4, size: 0.55, up: 3.4, fall: 5 });
        this.puff(e.x, 1, e.y, 8, '#ff9a2e', { speed: 6, size: 0.22, life: 0.3, up: 3, grow: -0.5, hot: true });
        this.jolt(e, 0.25);
      }
      if (e.type === 'hit' || e.type === 'ping') {
        const strong = e.type === 'hit' ? 14 : 6;
        this.puff(e.x, 1.2, e.y, strong, '#ffd257', { speed: 9, size: 0.17, life: 0.42, up: 5, grow: -0.6, fall: 14, hot: true });
        if (e.type === 'hit') {
          this.puff(e.x, 1.2, e.y, 9, LOOK.smoke, { speed: 3, size: 0.55, up: 2.6 });
          this.puff(e.x, 1.3, e.y, 5, PAINTS[e.tank]!.paint, { speed: 6, size: 0.26, life: 1.1, up: 7, grow: 0, fall: 16 });
          this.jolt(e, 0.5);
        }
      }
      if (e.type === 'wreck') {
        const { x, y } = state.tanks[e.tank]!;
        this.rigs[e.tank]!.wreck = 0;
        this.puff(x, 1.4, y, 26, LOOK.smoke, { speed: 6, size: 1.1, life: 1.5, up: 5 });
        this.puff(x, 1.4, y, 26, '#ff8a1f', { speed: 11, size: 0.5, life: 0.5, up: 8, grow: -0.4, hot: true });
        this.puff(x, 1.4, y, 12, PAINTS[e.tank]!.paint, { speed: 9, size: 0.34, life: 1.6, up: 10, grow: 0, fall: 15 });
        this.flash.position.set(x, 2, y);
        this.flash.material.opacity = 1;
        this.jolt({ x, y }, 1.1);
      }
      if (e.type === 'back') {
        const rig = this.rigs[e.tank]!;
        rig.wreck = -1;
        rig.drop = 0;
      }
      if (e.type === 'boost') {
        const { x, y, dirX, dirY } = state.tanks[e.tank]!;
        this.puff(x - dirX * 2.2, 1, y - dirY * 2.2, 14, '#6b6470', { speed: 3, size: 0.6, up: 1.6 });
        this.puff(x - dirX * 2.2, 1, y - dirY * 2.2, 8, '#ff9a2e', { speed: 4, size: 0.24, life: 0.3, up: 1, grow: -0.5, hot: true });
      }
      if (e.type === 'crash') {
        const { dirX, dirY } = state.tanks[e.tank]!;
        const { kind } = garden.things[e.thing]!;
        this.plots!.topple(e.thing, dirX, dirY);
        if (kind === 'fence') this.puff(e.x, 0.6, e.y, 4, '#d8b98a', { speed: 4, size: 0.16, life: 0.8, up: 4, grow: 0, fall: 14 });
        if (kind === 'glass') this.puff(e.x, 1.2, e.y, 26, '#d8f4f0', { speed: 7, size: 0.2, life: 1, up: 6, grow: 0, fall: 16, hot: true });
        if (kind === 'pool') this.puff(e.x, 0.6, e.y, 30, LOOK.water, { speed: 6, size: 0.3, life: 0.9, up: 8, grow: 0, fall: 17 });
        if (kind === 'bench') this.puff(e.x, 0.5, e.y, 8, LOOK.wood, { speed: 5, size: 0.2, life: 0.9, up: 5, grow: 0, fall: 14 });
      }
      if (e.type === 'crate') {
        const { x, y } = state.tanks[e.tank]!;
        this.puff(x, 1.6, y, 12, e.kind === 'ammo' ? LOOK.gold : '#8dffb0', { speed: 3, size: 0.17, life: 0.7, up: 5, grow: -0.4, hot: true });
      }
      if (e.type === 'bump' && e.speed > 7) {
        const { x, y, dirX, dirY } = state.tanks[e.tank]!;
        this.puff(x + dirX * 1.9, 1, y + dirY * 1.9, 7, '#ffd257', { speed: 7, size: 0.14, life: 0.3, up: 3, grow: -0.5, fall: 12, hot: true });
        this.jolt({ x, y }, 0.35);
      }
    }
  }

  /** Ułożenie czołgu między dwoma tickami. */
  private pose(f: Frame, index: number): Pose {
    const now = f.state.tanks[index]!;
    const before = f.previous.round === f.state.round ? f.previous.tanks[index]! : now;
    const jumped = Math.abs(now.x - before.x) + Math.abs(now.y - before.y) > 4;
    const a = jumped ? 1 : f.alpha;
    const mix = (from: number, to: number) => from + (to - from) * a;
    return { x: mix(before.x, now.x), y: mix(before.y, now.y), dirX: mix(before.dirX, now.dirX), dirY: mix(before.dirY, now.dirY), gunX: mix(before.gunX, now.gunX), gunY: mix(before.gunY, now.gunY) };
  }

  render(f: Frame): void {
    const { state, dt, time } = f;
    if (state.round !== this.round) {
      this.board(state);
      this.yaw = NaN;
    }
    this.plots!.sync((thing) => isBroken(state, thing));
    const poses = state.tanks.map((_, i) => this.pose(f, i));
    state.tanks.forEach((tank, i) => this.drive(state, tank, poses[i]!, this.rigs[i]!, i, dt));
    this.look(f, poses);
    this.supplies(state, time);
    this.fly(f);
    this.particles(dt);
    this.flash.material.opacity *= Math.exp(-dt * 16);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private drive(state: CrewState, tank: Tank, pose: Pose, rig: Rig, index: number, dt: number): void {
    const { root, sprung, turret } = rig;
    const down = isDown(state, tank);
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);
    root.position.set(pose.x, 0, pose.y);
    const yaw = Math.atan2(pose.dirX, pose.dirY);
    root.rotation.y = yaw;
    const gun = Math.atan2(pose.gunX, pose.gunY) - yaw;

    // Kadłub kiwa się przy gazie, hamowaniu i skręcie.
    const speed = speedOf(tank);
    const push = dt ? (speed - rig.last.speed) / Math.max(dt, 0.008) : 0;
    const swing = dt ? Math.atan2(Math.sin(yaw - rig.last.yaw), Math.cos(yaw - rig.last.yaw)) / Math.max(dt, 0.008) : 0;
    rig.last = { speed, yaw };
    if (!this.calm) {
      rig.pitch += (Math.max(-0.09, Math.min(0.09, -push * 0.004)) - rig.kick * 0.03 - rig.pitch) * ease(9);
      rig.roll += (Math.max(-0.05, Math.min(0.05, swing * speed * 0.003)) - rig.roll) * ease(8);
    }
    const rumble = this.calm || down ? 0 : Math.sin(state.tick * 1.9 + index) * 0.012 * Math.min(1, 0.4 + Math.abs(speed) / 8);
    sprung.rotation.set(rig.pitch, 0, rig.roll);
    sprung.position.y = rumble;

    // Zgnieciona blacha po każdym trafieniu.
    const stage = down ? 3 : Math.min(2, RULES.tank.health - tank.health);
    if (stage !== rig.stage) {
      rig.stage = stage;
      const list = hulls(index);
      rig.body.geometry = list[stage * 2]!;
      rig.tower.geometry = list[stage * 2 + 1]!;
    }

    rig.kick *= Math.exp(-dt * 9);
    // Lufa podnosi się razem z całą wieżą, ale tylko trochę, żeby wieża nie odstawała od kadłuba.
    turret.rotation.set(-barrelOf(state, tank).lift * 0.35, gun, 0, 'YXZ');
    turret.position.set(-Math.sin(gun) * rig.kick * 0.28, tankModel(index).turret.at[1], tankModel(index).turret.at[2] - Math.cos(gun) * rig.kick * 0.28);
    if (down && rig.wreck < 0) rig.wreck = 9;
    if (!down) rig.wreck = -1;
    if (rig.wreck >= 0) {
      // Wieża wylatuje w górę razem z działonowym i spada trochę krzywo.
      rig.wreck += dt;
      const t = Math.min(1, rig.wreck / 1.15);
      turret.position.y += Math.sin(t * Math.PI) * 5.2 + t * 0.16;
      turret.rotation.set(t * 0.24 * (index % 2 ? 1 : -1), gun + t * Math.PI * 4 + t * 0.6, t * 0.2);
      rig.smoke += dt;
      if (rig.smoke > 0.09) {
        rig.smoke = 0;
        this.puff(pose.x, 1.6, pose.y, 1, LOOK.smoke, { speed: 0.6, size: 0.6, life: 1.5, up: 3.4, grow: 1.6 });
      }
    } else if (tank.health === 1) {
      rig.smoke += dt;
      if (rig.smoke > 0.16) {
        rig.smoke = 0;
        this.puff(pose.x - pose.dirX * 1.6, 1.5, pose.y - pose.dirY * 1.6, 1, LOOK.smoke, { speed: 0.5, size: 0.36, life: 1, up: 2.4 });
      }
    }
    if (rig.drop >= 0) {
      const before = rig.drop;
      rig.drop += dt;
      root.position.y = Math.max(0, HIGH * (1 - (rig.drop / DROP) ** 2));
      if (before < DROP && rig.drop >= DROP) {
        this.puff(pose.x, 0.3, pose.y, 22, LOOK.dust, { speed: 7, size: 0.7, up: 1.4 });
        this.jolt(pose, 0.5);
      }
      if (rig.drop > DROP) rig.drop = -1;
    }
    rig.halo.visible = isSafe(state, tank) && !down;
    if (rig.halo.visible) rig.halo.scale.setScalar(1 + Math.sin(state.tick * 0.3) * 0.03);

    // Lufa przechodzi nad głową kierowcy, więc kierowca się schyla.
    const near = Math.abs(Math.atan2(Math.sin(gun - 0.32), Math.cos(gun - 0.32)));
    rig.duck += ((near < 0.62 || down ? 1 : 0) - rig.duck) * ease(16);
    rig.driver.position.y = HATCH.y - rig.duck * HATCH.duck * 0.62;

    // Odcisk gąsienic i kurz.
    if (!down && rig.drop < 0 && dt) {
      rig.track += Math.max(Math.abs(tank.left), Math.abs(tank.right)) * dt;
      if (rig.track > 0.42) {
        rig.track = 0;
        for (const s of [-1, 1]) {
          this.dummy.position.set(pose.x - pose.dirY * s * 0.98 - pose.dirX * 1.3, 0.066, pose.y + pose.dirX * s * 0.98 - pose.dirY * 1.3);
          this.dummy.rotation.set(0, yaw, 0);
          this.dummy.scale.setScalar(1);
          this.dummy.updateMatrix();
          this.tracks.setMatrixAt(this.laid++ % MAX_TRACKS, this.dummy.matrix);
        }
        this.tracks.count = Math.min(MAX_TRACKS, this.laid);
        this.tracks.instanceMatrix.needsUpdate = true;
        if (Math.abs(speed) > 6) this.puff(pose.x - pose.dirX * 2.1, 0.3, pose.y - pose.dirY * 2.1, 1, LOOK.dust, { speed: 1, size: 0.42, life: 0.7, up: 1 });
      }
      if (state.tick < tank.boostUntil) this.puff(pose.x - pose.dirX * 2.2, 0.9, pose.y - pose.dirY * 2.2, 1, '#ff9a2e', { speed: 2, size: 0.3, life: 0.25, up: 0.8, grow: -0.6, hot: true });
    }
  }

  private look(f: Frame, poses: readonly Pose[]): void {
    const { state, dt, human, time } = f;
    const { camera } = this;
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);
    const seat = human >= 0 ? seatOf(state, human) : null;
    const index = seat ? seat.tank : f.star;
    const pose = poses[index]!;
    const tank = state.tanks[index]!;
    let { back, up } = CAMERA as { back: number; up: number };
    let yaw: number;
    if (!seat) {
      // W menu i na wynikach kamera krąży wokół czołgu.
      yaw = time / 7000;
      back = 9;
      up = 3.8;
      this.yaw = yaw;
    } else {
      const hull = Math.atan2(pose.dirY, pose.dirX);
      const goal = seat.role === 'gunner' ? f.look : hull + f.look;
      if (Number.isNaN(this.yaw)) this.yaw = goal;
      const off = Math.atan2(Math.sin(goal - this.yaw), Math.cos(goal - this.yaw));
      this.yaw += off * (seat.role === 'gunner' ? 1 : ease(7));
      yaw = this.yaw;
      if (state.phase === 'seats') {
        // Przed rundą kamera pokazuje załogę z przodu, a potem zjeżdża za czołg.
        const left = (state.phaseEndsAt - state.tick) / TICKS_PER_SECOND;
        const t = Math.max(0, Math.min(1, (left - 0.4) / 2.2));
        const turn = t * t * (3 - 2 * t);
        yaw += this.calm ? 0 : turn * 2.7;
        back -= turn * 2.6;
        up -= turn * 2.1;
      }
    }
    const [lx, ly] = [Math.cos(yaw), Math.sin(yaw)];
    // Mur za plecami przysuwa kamerę, żeby nie patrzyła ze środka altanki.
    const free = flightTo(this.garden!, pose.x, pose.y, pose.x - lx * (back + 0.8), pose.y - ly * (back + 0.8));
    this.pull += (Math.max(seat ? 0.28 : 0.62, free) - this.pull) * (free < this.pull && seat ? 1 : ease(3));
    const near = back * this.pull;
    this.eye.set(pose.x - lx * near, up + (1 - this.pull) * (seat ? 3.4 : 1), pose.y - ly * near);
    const ahead = seat ? CAMERA.ahead * (state.phase === 'seats' ? 0.25 + 0.75 * (1 - Math.min(1, (state.phaseEndsAt - state.tick) / 130)) : 1) : 0;
    this.aim.set(pose.x + lx * ahead, CAMERA.look, pose.y + ly * ahead);
    this.hatch(f, pose, tank, seat?.role === 'gunner' && state.phase !== 'seats' && !isDown(state, tank) && this.rigs[index]!.drop < 0, index);
    this.shake *= Math.exp(-dt * 5.5);
    if (this.shake > 0.01) this.eye.add(new THREE.Vector3((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake).multiplyScalar(0.7));
    this.rush += ((seat && state.tick < tank.boostUntil && !this.calm ? 1 : 0) - this.rush) * ease(8);
    camera.fov = CAMERA.fov + (CAMERA.rush - CAMERA.fov) * this.rush + (CAMERA.scope - CAMERA.fov) * this.zoom * this.inside;
    this.covered += (f.covered - this.covered) * (this.calm ? 1 : ease(6));
    const { width, height } = this.size;
    camera.setViewOffset(width, height, (-this.covered * width) / 2, 0, width, height);
    camera.position.copy(this.eye);
    camera.lookAt(this.aim);
    camera.updateMatrixWorld();
    // Słońce chodzi za graczem skokami, żeby cienie nie pływały.
    const step = (SHADE * 2) / 2048;
    const [sx, sz] = [Math.round((pose.x + lx * 12) / step) * step, Math.round((pose.y + ly * 12) / step) * step];
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.copy(SUN_FROM).add(this.sun.target.position);
    this.sun.target.updateMatrixWorld();
    this.plots!.update(dt, this.eye, pose);
  }

  /** Działonowy patrzy z włazu. Głowa nadąża za myszą, a lufa dopiero za głową, i to celownik pokazuje, gdzie naprawdę jest. */
  private hatch(f: Frame, pose: Pose, tank: Tank, open: boolean, index: number): void {
    const ease = (rate: number) => 1 - Math.exp(-f.dt * rate);
    this.inside += ((open ? 1 : 0) - this.inside) * (this.calm ? 1 : ease(open ? 9 : 14));
    this.zoom += ((f.zoom && open ? 1 : 0) - this.zoom) * ease(16);
    this.rigs.forEach((rig, i) => (rig.gunner.visible = i !== index || this.inside < 0.55));
    if (this.inside < 0.005) return;
    const [lx, ly] = [Math.cos(f.look), Math.sin(f.look)];
    const rock = this.calm ? 0 : tank.rock * Math.sin(f.state.tick * 0.17) * 0.05;
    const eye = new THREE.Vector3(pose.x - lx * 0.7, CAMERA.hatch + rock, pose.y - ly * 0.7);
    this.eye.lerp(eye, this.inside);
    this.aim.lerp(new THREE.Vector3(eye.x + lx * 20, eye.y + (f.lift - CAMERA.tilt) * 20, eye.z + ly * 20), this.inside);
  }

  private supplies(state: CrewState, time: number): void {
    const { crossings } = this.garden!;
    let shown = 0;
    state.crates.forEach((crate, i) => {
      const mesh = this.crates[i]!;
      mesh.visible = !crate.backAt;
      if (crate.backAt) return;
      const { x, y } = crossings[crate.spot]!;
      const hop = this.calm ? 0.3 : 0.28 + Math.sin(time / 380 + i) * 0.14;
      mesh.position.set(x, hop, y);
      mesh.rotation.y = this.calm ? 0.5 : time / 1300 + i;
      mesh.scale.setScalar(1.15);
      this.dummy.position.set(x, 0.09, y);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(this.calm ? 1 : 1 + Math.sin(time / 300 + i) * 0.06);
      this.dummy.updateMatrix();
      this.rings.setMatrixAt(shown, this.dummy.matrix);
      this.rings.setColorAt(shown++, new THREE.Color(crate.kind === 'ammo' ? LOOK.gold : '#ff5a5a'));
    });
    this.rings.count = shown;
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
  }

  private fly({ state, previous, alpha }: Frame): void {
    this.shells.count = Math.min(MAX_SHELLS, state.shells.length);
    state.shells.slice(0, MAX_SHELLS).forEach((shell, i) => {
      const from = previous.shells.get(shell.id) ?? { x: shell.x - (shell.dx * RULES.shell.speed) / 60, y: shell.y - (shell.dy * RULES.shell.speed) / 60 };
      const [x, y] = [from.x + (shell.x - from.x) * alpha, from.y + (shell.y - from.y) * alpha];
      const z = shell.z - (shell.dz * (1 - alpha)) / 60;
      this.dummy.position.set(x, z, y);
      this.dummy.rotation.set(-Math.atan2(shell.dz, RULES.shell.speed), Math.atan2(shell.dx, shell.dy), 0, 'YXZ');
      this.dummy.scale.set(1.5, 1.5, 2);
      this.dummy.updateMatrix();
      this.shells.setMatrixAt(i, this.dummy.matrix);
      if (Math.random() < 0.7) this.puff(x - shell.dx * 0.6, z, y - shell.dy * 0.6, 1, '#e8e0d2', { speed: 0.3, size: 0.2, life: 0.35, up: 0.2, grow: 0.7 });
    });
    this.dummy.rotation.order = 'XYZ';
    this.shells.instanceMatrix.needsUpdate = true;
  }

  private particles(dt: number): void {
    let [soft, hot] = [0, 0];
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.life -= dt;
      if (b.life <= 0) {
        this.bits.splice(i, 1);
        continue;
      }
      b.vy -= b.fall * dt;
      const drag = Math.exp(-dt * (b.fall ? 0.6 : 2.6));
      b.vx *= drag;
      b.vz *= drag;
      if (!b.fall) b.vy *= drag;
      b.x += b.vx * dt;
      b.y = Math.max(0.08, b.y + b.vy * dt);
      b.z += b.vz * dt;
      // Kłąb tuż przed nosem zasłoniłby cały ekran.
      if (!b.hot && this.eye.distanceToSquared(this.dummy.position.set(b.x, b.y, b.z)) < 12) continue;
      const t = 1 - b.life / b.total;
      this.dummy.position.set(b.x, b.y, b.z);
      this.dummy.rotation.set(b.x, b.y * 2, b.z);
      this.dummy.scale.setScalar(Math.max(0.001, b.size * (1 + b.grow * t) * Math.min(1, (1 - t) * 3)));
      this.dummy.updateMatrix();
      const mesh = b.hot ? this.sparks : this.dust;
      const slot = b.hot ? hot++ : soft++;
      mesh.setMatrixAt(slot, this.dummy.matrix);
      mesh.setColorAt(slot, b.color);
    }
    for (const [mesh, count] of [[this.dust, soft], [this.sparks, hot]] as const) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Gdzie na ekranie jest punkt z ogródków. */
  project(x: number, high: number, y: number): Spot {
    const p = new THREE.Vector3(x, high, y).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height, shown: p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 };
  }

  /** Gdzie na ekranie byłby pocisk po tylu metrach, gdyby padł strzał właśnie teraz. */
  path(state: CrewState, index: number, far: number): Spot {
    const { position } = this.rigs[index]!.root;
    const { x, y, lift } = barrelOf(state, state.tanks[index]!);
    return this.project(position.x + x * far, heightAt(lift, far), position.z + y * far);
  }

  /** Punkt daleko przed lufą, w linii prostej. Tu stoi krzyż celownika. */
  cross(state: CrewState, index: number): Spot {
    const { position } = this.rigs[index]!.root;
    const { x, y, lift } = barrelOf(state, state.tanks[index]!);
    return this.project(position.x + x * 60, RULES.shell.high + lift * 60, position.z + y * 60);
  }

  /** Gdzie na ekranie jest czołg. */
  tank(index: number, high: number): Spot {
    const { position } = this.rigs[index]!.root;
    return this.project(position.x, position.y + high, position.z);
  }

  /** Kąt, pod którym patrzy kamera. Dla dźwięku i strzałek z kierunkiem trafienia. */
  get heading(): number {
    return this.yaw;
  }
}
