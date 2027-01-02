import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { cowGeometry } from '../../handcar/ui/models.ts';
import { GENERALS } from '../../data/generals.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { group, paintLast } from '../../ui/kit.ts';
import { cheer, type Hands } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK, MOODS } from '../data/look.ts';
import { RULES, type Loot } from '../data/rules.ts';
import { far, isClear, sees } from '../sim/fog.ts';
import type { Flight, FogState, GameEvent } from '../sim/types.ts';
import { Bank, type Gap, type Glow } from './bank.ts';
import { balloonModel, blockModel, chuteModel, crateModel, fenceModel, gunModel, sackGeometry, shellGeometry } from './models.ts';

export type Spot = { x: number; y: number; on: boolean };
type Gun = ReturnType<typeof gunModel> & {
  place: THREE.Group;
  figure: Figure;
  man: THREE.Group;
  balloon: THREE.Group;
  turn: number;
  kick: number;
  speed: number;
  /** Ile sekund balon już wznosi się po rozwaleniu działa. */
  up: number;
  toss: number;
};
/** Ślad po błysku albo skrzypnięciu: pierścień na mgle, który powoli gaśnie. */
type Echo = { x: number; z: number; at: number; life: number; from: number; to: number; color: string; mesh: THREE.Mesh };

const V = new THREE.Vector3();
const W = new THREE.Vector3();
const dummy = new THREE.Object3D();
const ray = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const soft = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);
/** Kamera patrzy z góry pod takim kątem, a na mgle leżą pierścienie i znaki. */
const PITCH = 1.1;
const TOP = 2.9;
const BALLOON = 5.2;
/** Dłonie równo po obu stronach. */
const hands = (x: number, y: number, z: number): Hands => [{ x, y, z }, { x: -x, y, z }];
const FIRE = new THREE.Color('#ffb54a');
const BLAST = new THREE.Color('#ff7a35');
const FLARE = new THREE.Color('#ffe9a0');

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 5, 260);
  private readonly sun = new THREE.DirectionalLight('#ffffff', 2.5);
  private readonly sky = new THREE.HemisphereLight('#ffffff', '#888888', 1.4);
  private readonly bits = new Bits();
  private readonly bank = new Bank();
  private readonly shells = many(shellGeometry(), 60);
  private readonly sacks = many(sackGeometry(), 20);
  private readonly cows = many(cowGeometry(), 12);
  private readonly craters = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 11).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: LOOK.burnt }), 120);
  /** Celownik: pole wybuchu, pole obok i łuk przeładowania. */
  private readonly aim = group();
  private readonly load = ring(1.25, 1.5, LOOK.gold, 40);
  private readonly dangers = Array.from({ length: 6 }, () => ({ rim: ring(0.9, 1, '#ff3b2a', 40), fill: disc('#ff3b2a') }));
  private readonly below = ring(0.965, 1, '#ffffff', 48);
  /** Kółko pod własnym działem. Widać je także zza stodoły. */
  private readonly mine = ring(1.95, 2.15, LOOK.gold, 40);
  private echoes: Echo[] = [];
  private spare: THREE.Mesh[] = [];
  private readonly echoShape = new THREE.RingGeometry(0.72, 1, 36).rotateX(-Math.PI / 2);
  private glows: (Glow & { fade: number })[] = [];
  private guns: Gun[] = [];
  private field: THREE.Group | null = null;
  private built = -1;
  private crates = new Map<Loot, THREE.Group>();
  private readonly chute = chuteModel();
  private size = { width: 1, height: 1 };
  private half = { w: 1, h: 1 };
  private readonly home = new THREE.Vector3();
  private quake = 0;
  private seen = new Set<number>();
  /** Gdzie jest mysz, już na polu. */
  private cursor = { x: 0, y: 0 };
  private digs = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.06;
    this.quality = new Quality(this.renderer, [this.sun]);
    this.craters.frustumCulled = false;
    this.craters.receiveShadow = true;
    const { kill, graze } = RULES.blast;
    this.aim.add(ring(kill - 0.32, kill + 0.1, LOOK.ink, 40), ring(graze - 0.16, graze + 0.07, LOOK.ink, 48), ring(kill - 0.22, kill, LOOK.gold, 40), ring(graze - 0.09, graze, '#ffffff', 48), ...[0, 1, 2, 3].map((i) => {
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.7).rotateX(-Math.PI / 2), paint(LOOK.gold));
      tick.position.set(Math.sin((i * Math.PI) / 2) * 0.62, 0, Math.cos((i * Math.PI) / 2) * 0.62);
      tick.rotation.y = (i * Math.PI) / 2;
      tick.renderOrder = 6;
      return tick;
    }));
    this.scene.add(this.sun, this.sun.target, this.sky, this.bits.mesh, this.bank.root, this.shells, this.sacks, this.cows, this.craters, this.aim, this.load, this.below, this.mine, this.chute, ...this.dangers.flatMap(({ rim, fill }) => [rim, fill]));
    for (const kind of ['salvo', 'big', 'oil'] as const) {
      const model = crateModel(kind);
      this.crates.set(kind, model);
      this.scene.add(model);
    }
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.fit();
  }

  /** Kamera tak daleko, żeby całe pole mieściło się między górną belką a przyciskami. */
  private fit(): void {
    const { camera, half, size } = this;
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    let [near, distant] = [10, 220];
    const [low, high] = [-1 + 210 / size.height, 1 - 190 / size.height];
    let shift = 0;
    const look = (d: number) => {
      const spread = { x: 0, top: -9, bottom: 9 };
      for (let n = 0; n < 2; n++) {
        camera.position.set(0, Math.sin(PITCH) * d, Math.cos(PITCH) * d + shift);
        camera.lookAt(0, 0, shift);
        camera.updateMatrixWorld(true);
        Object.assign(spread, { x: 0, top: -9, bottom: 9 });
        for (const x of [-1, 1]) {
          for (const z of [-1, 1]) {
            V.set(x * (half.w + 1), z < 0 ? 3 : 0, z * (half.h + 1)).project(camera);
            spread.x = Math.max(spread.x, Math.abs(V.x));
            spread.top = Math.max(spread.top, V.y);
            spread.bottom = Math.min(spread.bottom, V.y);
          }
        }
        shift += ((low + high) / 2 - (spread.top + spread.bottom) / 2) * d * Math.tan((camera.fov * Math.PI) / 360) * (1 / Math.sin(PITCH));
      }
      return spread.x < 0.97 && spread.top - spread.bottom < high - low;
    };
    for (let n = 0; n < 14; n++) {
      const middle = (near + distant) / 2;
      if (look(middle)) distant = middle;
      else near = middle;
    }
    look(distant);
    look(distant);
    this.home.copy(camera.position);
  }

  reset(cast: readonly number[], state: FogState, human = -1): void {
    this.art.refresh();
    for (const gun of this.guns) this.scene.remove(gun.place, gun.man, gun.balloon);
    this.guns = cast.map((general, id) => {
      const color = GENERALS[general]!.uniform;
      const model = gunModel(color);
      const figure = new Figure(this.art, general);
      const man = group(figure.root);
      const balloon = balloonModel(color);
      const place = group(model.root);
      place.scale.setScalar(1.5);
      man.scale.setScalar(1.5);
      const thin = id === human ? null : THIN;
      if (thin) balloon.traverse((part) => part instanceof THREE.Mesh && (part.material = thin));
      this.scene.add(place, man, balloon);
      return { ...model, place, figure, man, balloon, turn: 0, kick: 0, speed: 0, up: 0, toss: 9 };
    });
    this.bits.clear();
    this.built = -1;
    this.setUp(state);
  }

  private setUp(state: FogState): void {
    if (this.built === state.round) return;
    this.built = state.round;
    const { w, h } = state;
    this.half = { w: w / 2, h: h / 2 };
    if (this.field) this.scene.remove(this.field);
    const mood = MOODS[state.round % MOODS.length]!;
    this.field = group(ground(w, h, state.round + state.blocks.length), fenceModel(w, h), ...state.blocks.map((block, i) => {
      const model = blockModel(block.kind, block.r, i * 7 + state.round);
      model.position.set(block.x - w / 2, 0, block.y - h / 2);
      if (block.kind !== 'church' && block.kind !== 'house') model.rotation.y = i * 1.7;
      else model.rotation.y = (i % 3) * 0.35 - 0.35;
      return model;
    }));
    this.scene.add(this.field);
    this.bank.build(w, h, mood.fog);
    this.bank.level = 1;
    this.scene.background = new THREE.Color(mood.fog[0]);
    this.sun.color.set(mood.sun);
    this.sun.intensity = mood.power;
    this.sun.position.set(mood.from[0] * 2.2, mood.from[1] * 2.2, mood.from[2] * 2.2);
    const reach = Math.max(w, h) / 2 + 5;
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach * 0.8, bottom: -reach * 0.8, near: 1, far: 140 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sky.color.set(mood.above);
    this.sky.groundColor.set(mood.below);
    this.sky.intensity = mood.fill;
    this.craters.count = this.digs = 0;
    this.glows = [];
    for (const echo of this.echoes) this.drop(echo);
    this.echoes = [];
    for (const gun of this.guns) Object.assign(gun, { up: 0, kick: 0, toss: 9 });
    this.fit();
  }

  private at(x: number, y: number, high: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(x - this.half.w, high, y - this.half.h);
  }

  /** Punkt pola pod myszą. */
  ground(x: number, y: number): { x: number; y: number } {
    ray.setFromCamera(new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
    if (ray.ray.intersectPlane(plane, W)) this.cursor = { x: W.x + this.half.w, y: W.z + this.half.h };
    return this.cursor;
  }

  private echo(x: number, y: number, life: number, from: number, to: number, color: string, now: number): void {
    const mesh = this.spare.pop() ?? new THREE.Mesh(this.echoShape, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, side: THREE.DoubleSide }));
    (mesh.material as THREE.MeshBasicMaterial).color.set(color);
    mesh.renderOrder = 5;
    mesh.position.copy(this.at(x, y, TOP, V));
    this.scene.add(mesh);
    this.echoes.push({ x, z: y, at: now, life, from, to, color, mesh });
  }
  private drop(echo: Echo): void {
    this.scene.remove(echo.mesh);
    this.spare.push(echo.mesh);
  }

  onEvents(events: readonly GameEvent[], state: FogState, human: number): void {
    const { bits } = this;
    const now = performance.now();
    const me = state.players[human];
    for (const e of events) {
      if (e.type === 'ready') this.setUp(state);
      if (e.type === 'flash') {
        this.glows.push({ ...this.flat(e.x, e.y), r: 5.2, power: 1, fade: 1.5, color: FIRE });
        this.echo(e.x, e.y, 4200, 1, 1.7, '#e0421a', now);
        this.echo(e.x, e.y, 700, 0.6, 5, '#ffd27a', now);
        bits.burst(this.at(e.x, e.y, 2.6, V), 20, 6, LOOK.fire, { from: 0.34, to: 0.05, life: 0.5, up: 1.4 });
        bits.burst(V, 9, 2.4, ['#ffffff', '#e4e1ea'], { from: 0.45, to: 1.1, life: 1.1, fall: -1.2, drag: 2 });
      }
      if (e.type === 'shot') Object.assign(this.guns[e.by]!, { kick: 1 });
      if (e.type === 'throw') this.guns[e.by]!.toss = 0;
      if (e.type === 'squeak' && e.by !== human && (!me || me.out || far(e, me) < RULES.squeak.hear)) this.echo(e.x, e.y, 1200, 0.3, 1.4, '#4a4f86', now);
      if (e.type === 'sneeze') {
        for (const late of [0, 1, 2]) this.echo(e.x, e.y, 1500 + late * 500, 0.4, 2.2 + late * 1.3, '#9be27a', now);
        bits.burst(this.at(e.x, e.y, 2.6, V), 30, 5, ['#d9f7c6', '#ffffff', '#9be27a'], { from: 0.2, life: 0.9, up: 0.9, drag: 1.5 });
      }
      if (e.type === 'blast') {
        const k = e.big ? RULES.blast.big : 1;
        this.glows.push({ ...this.flat(e.x, e.y), r: 7.5 * k, power: 1, fade: 1.1, color: BLAST });
        this.at(e.x, e.y, 1, V);
        bits.burst(V, 46 * k, 10 * k, LOOK.fire, { from: 0.55 * k, to: 0.05, life: 0.75, up: 1.1 });
        bits.burst(V, 16 * k, 7 * k, LOOK.smoke, { from: 0.45, to: 0.85 * k, life: 0.8, up: 1, fall: -3, drag: 2 });
        bits.burst(V, 30 * k, 12 * k, [LOOK.dirt, LOOK.grass[1], LOOK.burnt], { from: 0.26, to: 0.14, life: 1.1, up: 1.3 });
        this.crater(e.x, e.y, 1.5 * k);
        const near = me ? clamp(1.15 - far(e, me) / 14) : 0.2;
        this.quake = Math.max(this.quake, near * k + 0.08);
      }
      if (e.type === 'kill') {
        const gun = this.guns[e.on]!;
        gun.up = 0;
        this.at(state.players[e.on]!.x, state.players[e.on]!.y, 1.4, V);
        bits.burst(V, 44, 12, [LOOK.iron, LOOK.wood[0], LOOK.army[0], gun.figure.general.uniform], { from: 0.34, to: 0.2, life: 1.5, up: 1.5 });
        if (e.on === human) this.quake = 1.4;
      }
      if (e.type === 'graze') bits.burst(this.at(state.players[e.on]!.x, state.players[e.on]!.y, 1, V), 16, 7, [LOOK.wood[0], LOOK.iron], { from: 0.24, life: 0.9, up: 1.2 });
      if (e.type === 'cow') bits.burst(this.at(e.x, e.y, 1.2, V), 46, 9, ['#c3272b', '#e8505b', '#ffffff', '#1f1b22'], { from: 0.34, to: 0.2, life: 1.3, up: 1.4 });
      if (e.type === 'take') {
        this.echo(e.x, e.y, 3500, 0.8, 1.9, LOOK.gold, now);
        bits.burst(this.at(e.x, e.y, 2.5, V), 24, 6, [LOOK.gold, '#ffffff', LOOK.wood[0]], { from: 0.24, life: 0.8, up: 1.2 });
      }
      if (e.type === 'flare') bits.burst(this.at(e.x, e.y, 2.5, V), 26, 7, ['#fff6cf', '#ffe08a'], { from: 0.22, life: 0.8, up: 1 });
      if (e.type === 'sack') bits.burst(this.at(e.x, e.y, 1.5, V), 30, 6, ['#d9c59a', '#c4ad7e', '#efe0bd'], { from: 0.28, to: 0.1, life: 0.8, up: 0.9 });
    }
  }

  private flat(x: number, y: number): { x: number; z: number } {
    return { x: x - this.half.w, z: y - this.half.h };
  }
  private crater(x: number, y: number, r: number): void {
    dummy.position.copy(this.at(x, y, 0.05 + (this.digs % 9) * 0.004, V));
    dummy.rotation.set(0, this.digs * 2.1, 0);
    dummy.scale.set(r, 1, r);
    dummy.updateMatrix();
    this.craters.setMatrixAt(this.digs % 120, dummy.matrix);
    this.digs++;
    this.craters.count = Math.min(120, this.digs);
    this.craters.instanceMatrix.needsUpdate = true;
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, on: v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02 };
  }
  /** Nad działem albo nad balonem, o ile go widać. */
  crown(state: FogState, id: number): Spot {
    const p = state.players[id]!;
    if (p.out) return this.project(this.at(p.x, p.y, BALLOON + 9.6, W));
    return { ...this.project(this.at(p.x, p.y, 3.7, W)), on: this.seen.has(id) };
  }
  /** Miejsce na polu na ekranie. */
  spot(x: number, y: number, high = TOP): Spot {
    return this.project(this.at(x, y, high, W));
  }

  render({ state, alpha, time, dt, eye }: Look<FogState>): void {
    const moving = state.phase === 'fight';
    const tick = state.tick + (moving ? alpha : 0);
    const own = eye >= 0 ? state.players[eye]! : null;
    const open = state.phase === 'rest' || state.phase === 'over' || isClear(state);
    this.bank.level += ((open ? 0 : 1) - this.bank.level) * soft(dt, 1.7);
    this.seen = new Set(state.players.flatMap((p, id) => (!p.out && (id === eye || !own || sees(state, eye, p)) ? [id] : [])));
    this.guns.forEach((gun, id) => this.paint(gun, state, id, moving ? alpha : 0, time, dt));
    this.fly(state, tick, time, eye, own);
    this.things(state, tick, time, eye);
    this.marks(state, tick, eye);

    const gaps: Gap[] = state.holes.map((hole) => ({ ...this.flat(hole.x, hole.y), r: hole.r, open: 1 }));
    if (own) gaps.push({ ...this.flat(own.x, own.y), r: own.out ? (own.outAt + 50 > state.tick ? 0 : RULES.balloon.sight) : RULES.gun.sight, open: 1 });
    else for (const p of state.players) if (!p.out) gaps.push({ ...this.flat(p.x, p.y), r: 3.6, open: 1 });
    this.glows = this.glows.filter((glow) => (glow.power -= dt * glow.fade) > 0);
    const lit = state.holes.filter((hole) => hole.by >= 0).map((hole) => ({ ...this.flat(hole.x, hole.y), r: hole.r + 3.5, power: 0.75, color: FLARE }));
    this.bank.draw(time, dt, gaps, [...this.glows, ...lit], this.calm);

    const { camera } = this;
    camera.position.copy(this.home);
    camera.rotation.set(-PITCH, 0, 0);
    this.quake *= Math.exp(-dt * 3.6);
    if (!this.calm && this.quake > 0.01) {
      camera.position.x += Math.sin(time / 19) * this.quake * 0.35;
      camera.position.y += Math.sin(time / 23 + 2) * this.quake * 0.35;
      camera.rotateZ(Math.sin(time / 27 + 4) * this.quake * 0.006);
    }
    camera.updateMatrixWorld(true);
    this.bits.draw(dt, camera.position);
    this.quality.frame();
    this.renderer.render(this.scene, camera);
  }

  private paint(gun: Gun, state: FogState, id: number, ahead: number, time: number, dt: number): void {
    const p = state.players[id]!;
    const { place, man, figure, balloon, root, barrel, wheels } = gun;
    gun.toss += dt;
    const [x, y] = [p.x + p.vx * ahead, p.y + p.vy * ahead];
    balloon.visible = p.out;
    place.visible = !p.out && this.seen.has(id);
    man.visible = p.out || place.visible;
    const shared = { loaded: false, slope: 0, charging: false, stack: [], time, dt, calm: this.calm };
    if (p.out) {
      gun.up += dt;
      // Wylatuje w górę i ląduje w koszu balonu, który akurat przelatywał.
      const up = clamp(gun.up / 1.1);
      const sway = this.calm ? 0 : Math.sin(time / 900 + id) * 0.25;
      this.at(x, y, BALLOON + sway, balloon.position);
      balloon.scale.setScalar(1.12 * clamp(gun.up * 1.6, 0.01, 1));
      balloon.rotation.set(p.vy * 0.9, 0, -p.vx * 0.9);
      man.position.copy(balloon.position).y += 0.15;
      if (up < 1) man.position.y += Math.sin(up * Math.PI) * 5 - (1 - up) * BALLOON;
      man.rotation.set(up < 1 ? up * Math.PI * 4 : 0, up < 1 ? 0 : 0.3 * Math.sin(time / 1700 + id), 0);
      const rest = state.phase === 'rest' || state.phase === 'over';
      figure.pose({ ...shared, speed: 0, sideSpeed: 0, stunned: false, mood: { kind: up < 1 ? 'fear' : 'anger', power: 0.9 }, hands: rest || gun.toss > 0.45 ? hands(0.42, 1.02, 0.5) : hands(0.3, 1.5, 0.5), ...(up < 1 ? { motion: { kind: 'fall' as const, at: gun.up } } : {}) });
      return;
    }
    gun.up = 0;
    if (!place.visible) return;
    const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy) * 60;
    gun.speed += (speed - gun.speed) * soft(dt, 12);
    gun.kick = Math.max(0, gun.kick - dt * 2.6);
    const want = Math.atan2(p.ax, p.ay);
    const gap = Math.atan2(Math.sin(want - gun.turn), Math.cos(want - gun.turn));
    gun.turn += gap * soft(dt, 14);
    const [sx, sz] = [Math.sin(gun.turn), Math.cos(gun.turn)];
    const back = gun.kick * gun.kick * 0.55;
    this.at(x - sx * back, y - sz * back, 0, place.position);
    root.rotation.set(-gun.kick * 0.13, gun.turn, 0);
    barrel.position.z = 0.1 - gun.kick * 0.5;
    barrel.rotation.x = -0.34;
    // Urwane koło leży, a działo ciągnie się bokiem.
    const broken = p.hp < RULES.gun.hp;
    wheels[1]!.visible = !broken;
    root.rotation.z = broken ? -0.17 + Math.sin(time / 70) * Math.min(1, gun.speed) * 0.03 : 0;
    const along = (p.vx * sx + p.vy * sz) * 60;
    for (const wheel of wheels) wheel.rotation.x += (along * dt) / 0.93;
    const stand = 2.5;
    this.at(x - sx * stand, y - sz * stand, 0, man.position);
    man.rotation.set(0, gun.turn, 0);
    const won = state.phase === 'rest' || state.phase === 'over';
    const stunned = p.stun > state.tick;
    if (won) man.rotation.y = 0;
    figure.pose({
      ...shared, speed: won ? 0 : gun.speed * 0.9, forward: along * 0.9, sideSpeed: (p.vx * sz - p.vy * sx) * 54, stunned,
      mood: won ? { kind: 'joy' } : stunned ? { kind: 'hurt' } : { kind: 'anger', power: 0.5 },
      hands: won ? cheer(time / 1000 + id, this.calm) : gun.kick > 0.4 ? hands(0.3, 1.52, 0.18) : hands(0.34, 0.98, 0.58),
    });
  }

  /** Gdzie jest to, co leci. `k` idzie od 0 do 1. */
  private along(f: Flight, k: number, out: THREE.Vector3): THREE.Vector3 {
    const drop = f.what === 'flare' || f.what === 'sack';
    const peak = f.what === 'cracker' ? 4 : 5 + far({ x: f.x, y: f.y }, { x: f.toX, y: f.toY }) * 0.24;
    const high = drop ? BALLOON * (1 - k * k) : 1.4 * (1 - k) + 4 * peak * k * (1 - k);
    return this.at(f.x + (f.toX - f.x) * k, f.y + (f.toY - f.y) * k, high, out);
  }

  private fly(state: FogState, tick: number, time: number, eye: number, own: FogState['players'][number] | null): void {
    let [shells, sacks, danger] = [0, 0, 0];
    const free = !own || own.out || isClear(state);
    for (const f of state.flights) {
      const k = clamp((tick - f.at) / (f.land - f.at));
      const mine = f.by === eye;
      if (f.what === 'shell' && !mine && !free && f.land - tick > RULES.shell.seen) continue;
      // Petarda w locie i worek zdradzałyby podstęp, więc widzi je tylko ten, kto rzucił, i balony.
      if (f.what !== 'shell' && f.what !== 'flare' && !mine && !free) continue;
      this.along(f, k, V);
      this.along(f, Math.min(1, k + 0.02), W);
      const mesh = f.what === 'sack' ? this.sacks : this.shells;
      dummy.position.copy(V);
      dummy.lookAt(W);
      dummy.scale.setScalar(f.what === 'shell' ? (f.big ? 2 : 1.25) : f.what === 'cracker' ? 0.6 : 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(f.what === 'sack' ? sacks++ : shells++, dummy.matrix);
      if (!this.calm || Math.floor(time / 60) % 3 === 0) this.bits.add(V, [0, 0.3, 0], f.what === 'flare' ? '#ffe08a' : f.what === 'shell' ? (mine ? '#ffd27a' : '#f4efe6') : '#c9b68c', { life: 0.45, from: f.big ? 0.34 : 0.2, to: 0.02, fall: 0 });
      if (f.what !== 'shell' || danger >= this.dangers.length) continue;
      const r = RULES.blast.graze * (f.big ? RULES.blast.big : 1);
      const close = own && !own.out && far({ x: f.toX, y: f.toY }, own) < r + 3.2;
      if (f.land - tick > RULES.shell.seen || (!close && !free)) continue;
      const { rim, fill } = this.dangers[danger++]!;
      const left = clamp((f.land - tick) / RULES.shell.seen);
      for (const [mesh2, size] of [[rim, r], [fill, r * (1 - left)]] as const) {
        mesh2.visible = true;
        mesh2.position.copy(this.at(f.toX, f.toY, own && !own.out && !isClear(state) ? 0.14 : 0.2, V));
        mesh2.scale.setScalar(Math.max(0.01, size));
      }
    }
    this.shells.count = shells;
    this.sacks.count = sacks;
    this.shells.instanceMatrix.needsUpdate = this.sacks.instanceMatrix.needsUpdate = true;
    for (const { rim, fill } of this.dangers.slice(danger)) rim.visible = fill.visible = false;
  }

  private things(state: FogState, tick: number, time: number, eye: number): void {
    let n = 0;
    for (const cow of state.cows) {
      if (eye >= 0 && !sees(state, eye, cow)) continue;
      const go = tick >= cow.wait;
      dummy.position.copy(this.at(cow.x, cow.y, go && !this.calm ? Math.abs(Math.sin(time / 130)) * 0.08 : 0, V));
      dummy.rotation.set(0, Math.atan2(cow.toX - cow.x, cow.toY - cow.y), go && !this.calm ? Math.sin(time / 130) * 0.04 : 0);
      dummy.scale.setScalar(1.1);
      dummy.updateMatrix();
      this.cows.setMatrixAt(n++, dummy.matrix);
    }
    this.cows.count = n;
    this.cows.instanceMatrix.needsUpdate = true;

    const { crate } = state;
    for (const [kind, model] of this.crates) model.visible = crate?.kind === kind;
    this.chute.visible = Boolean(crate);
    if (!crate) return;
    const fall = clamp((crate.landAt - tick) / RULES.crate.fall);
    const bob = this.calm ? 0 : Math.sin(time / 600) * 0.15;
    const model = this.crates.get(crate.kind)!;
    this.at(crate.x, crate.y, 2 + fall * 20 + bob, model.position);
    model.rotation.y = time / 1400;
    model.scale.setScalar(1.25);
    this.chute.position.copy(model.position);
    this.chute.scale.setScalar(1.25);
    this.chute.rotation.set(0, time / 1400, Math.sin(time / 800) * 0.08);
  }

  private marks(state: FogState, tick: number, eye: number): void {
    const now = performance.now();
    this.echoes = this.echoes.filter((echo) => {
      const k = (now - echo.at) / echo.life;
      if (k >= 1) this.drop(echo);
      else {
        echo.mesh.scale.setScalar(echo.from + (echo.to - echo.from) * (1 - (1 - k) * (1 - k)));
        (echo.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.95;
      }
      return k < 1;
    });
    const own = eye >= 0 ? state.players[eye]! : null;
    const fight = Boolean(own) && (state.phase === 'fight' || state.phase === 'ready');
    this.aim.visible = this.load.visible = fight && !own!.out;
    this.below.visible = fight && own!.out;
    this.mine.visible = this.aim.visible;
    if (this.mine.visible) this.mine.position.copy(this.at(own!.x, own!.y, 0.1, V));
    if (this.below.visible) {
      this.below.position.copy(this.at(own!.x, own!.y, TOP, V));
      this.below.scale.setScalar(RULES.balloon.flare);
    }
    if (!this.aim.visible) return;
    const big = own!.loot === 'big' ? RULES.blast.big : 1;
    const wait = clamp((own!.loadAt - tick) / RULES.shell.load);
    const at = { x: clamp(this.cursor.x, 0.5, state.w - 0.5), y: clamp(this.cursor.y, 0.5, state.h - 0.5) };
    this.at(at.x, at.y, isClear(state) ? 0.3 : 1, this.aim.position);
    this.aim.scale.setScalar(big);
    this.aim.rotation.y = wait ? 0.78 : 0;
    for (const child of this.aim.children) ((child as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = wait ? 0.4 : 1;
    this.load.position.copy(this.aim.position);
    this.load.visible = wait > 0;
    this.load.scale.setScalar(big * (1 + wait * 1.4));
    (this.load.material as THREE.MeshBasicMaterial).opacity = 1 - wait * 0.7;
  }
}

const PAINT = new THREE.MeshLambertMaterial({ vertexColors: true });
/** Cudzy balon jest przezroczysty, bo inaczej zasłaniałby działa pod sobą. */
const THIN = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false });
function many(geometry: THREE.BufferGeometry, count: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, PAINT, count);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.count = 0;
  return mesh;
}
const paint = (color: string): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, transparent: true });
function ring(inner: number, outer: number, color: string, sides: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, sides).rotateX(-Math.PI / 2), paint(color));
  mesh.renderOrder = 6;
  return mesh;
}
function disc(color: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), paint(color));
  (mesh.material as THREE.MeshBasicMaterial).opacity = 0.38;
  mesh.renderOrder = 4;
  return mesh;
}

/** Trawa w łaty, każda trójkątna płytka trochę inna. */
function ground(w: number, h: number, seed: number): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(w + 14, h + 14, Math.round(w / 2.4), Math.round(h / 2.4)).rotateX(-Math.PI / 2).toNonIndexed();
  const at = shape.getAttribute('position');
  const colors = new Float32Array(at.count * 3);
  const tint = LOOK.grass.map((c) => new THREE.Color(c));
  const mud = new THREE.Color(LOOK.dirt);
  for (let i = 0; i < at.count; i += 3) {
    const [x, z] = [(at.getX(i) + at.getX(i + 1) + at.getX(i + 2)) / 3, (at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2)) / 3];
    const wave = Math.sin(x * 0.23 + seed) + Math.cos(z * 0.31 + seed * 2) + Math.sin((x + z) * 0.11);
    const color = wave < -1.75 ? mud : tint[Math.abs(Math.floor(wave * 1.9 + (i % 7) * 0.12 + 8)) % tint.length]!;
    for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const mesh = new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  return paintLast(mesh);
}
