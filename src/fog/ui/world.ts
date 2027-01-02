import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { GENERALS } from '../../data/generals.ts';
import { horizon } from '../../handcar/ui/scenery.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { fieldSky, lightField } from '../../ui/field.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { group, paintLast } from '../../ui/kit.ts';
import { type Body, crankPose, flail, type Hands, type Limb, type Motion, pair, plugPose } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { dice, glow } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { far, isUp, mostOf } from '../sim/fog.ts';
import type { FogState, GameEvent, Point } from '../sim/types.ts';
import { keySpots, WAYS } from './chart.ts';
import type { Ears } from './ears.ts';
import { NIGHT } from './night.ts';
import { CRANK, groundModel, type Gun, gunModel, keySign, kitModel, markModel, nestGeometry, pineGeometry, shellGeometry } from './models.ts';

/** Ile metrów ma kratka mapy. */
const CELL = 11;
const FOV = 50;
const SHADOW = 16;
const V = new THREE.Vector3();
const W = new THREE.Vector3();
const M = new THREE.Matrix4();
const UP = THREE.Object3D.DEFAULT_UP;
const PAINT = new THREE.MeshLambertMaterial({ vertexColors: true });
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const soft = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Ile ticków generał leci po trafieniu. */
const AIR = 62;

type Glow = { wide: THREE.Sprite; core: THREE.Sprite; at: number; power: number; size: number };

export class World {
  readonly art = new Art();
  calm = false;
  /** Dokąd patrzy gracz. Lufa goni to miejsce. */
  view = { yaw: 0, reach: 2 };
  ears: Ears | null = null;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 900);
  private readonly sun = new THREE.DirectionalLight();
  private readonly sky = new THREE.HemisphereLight();
  private readonly lantern = new THREE.PointLight('#ffb866', 26, 13, 1.6);
  private readonly muzzle = new THREE.PointLight('#ffd08a', 0, 40, 1.4);
  private readonly bits = new Bits();
  private readonly glows: Glow[] = [];
  private readonly shells: THREE.Mesh[] = [];
  private readonly trail = glow('#ff9a4a', 2.2, 0.9);
  private readonly signs = WAYS.map(([key]) => keySign(key));
  private readonly moon = group();
  private readonly kit = kitModel();
  private readonly halo = glow('#ffb866', 2.6, 0.6);
  private gun: Gun | null = null;
  private place = new THREE.Group();
  private far: THREE.Group | null = null;
  private sails: THREE.Object3D[] = [];
  /** Drzewa między stanowiskami. To, które stanie przed kamerą, na chwilę znika. */
  private grove: { mesh: THREE.InstancedMesh; spots: THREE.Vector3[]; at: THREE.Matrix4[]; hidden: boolean[] } | null = null;
  private figure: Figure | null = null;
  private size = { width: 1, height: 1 };
  private me = 0;
  private w = 0;
  private h = 0;
  private quake = 0;
  private recoil = 0;
  private crank = 0;
  private aim = { yaw: 0, reach: 2 };
  private chassis = 0;
  private stand = new THREE.Vector3();
  private face = 0;
  private shotAt = -999;
  private downAt = -999;
  private downFrom = new THREE.Vector3();
  private backAt = -999;
  private rolled = 0;
  /** Jak bardzo lufa jest jeszcze w tyle za celownikiem. Korzysta z tego dźwięk korby. */
  busy = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.shadow.mapSize.set(1536, 1536);
    this.quality = new Quality(this.renderer, [this.sun]);
    lightField(this.sun, this.sky, NIGHT, SHADOW);
    this.scene.background = fieldSky(NIGHT);
    this.scene.fog = new THREE.Fog(NIGHT.haze, 26, 190);
    this.far = horizon(NIGHT);
    // Chmury z dnia byłyby nocą białe.
    this.far.traverse((o) => o instanceof THREE.InstancedMesh && (o.material as THREE.MeshBasicMaterial).color.set('#2c3c68'));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(15, 28), new THREE.MeshBasicMaterial({ color: '#fdf6dc', fog: false }));
    this.moon.add(glow('#9db8ff', 190, 0.5), disc);
    this.moon.traverse((o) => (o.renderOrder = 4));
    for (let i = 0; i < 9; i++) {
      const one: Glow = { wide: glow('#ff9a3c', 1, 0), core: glow('#ffe9b0', 1, 0), at: -999, power: 0, size: 1 };
      for (const sprite of [one.wide, one.core]) Object.assign(sprite.material, { depthTest: false });
      this.glows.push(one);
      this.scene.add(one.wide, one.core);
    }
    const shape = shellGeometry();
    for (let i = 0; i < 6; i++) {
      const shell = new THREE.Mesh(shape, PAINT);
      shell.visible = false;
      this.shells.push(shell);
      this.scene.add(shell);
    }
    this.kit.lamp.add(this.halo);
    this.halo.position.y = -0.35;
    this.trail.visible = false;
    this.scene.add(this.sun, this.sun.target, this.sky, this.lantern, this.muzzle, this.bits.mesh, this.far, this.moon, stars(), this.kit.root, this.trail, ...this.signs);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private spot({ x, y }: Point, out: THREE.Vector3): THREE.Vector3 {
    return out.set((x - this.w / 2) * CELL, 0, (y - this.h / 2) * CELL);
  }

  reset(cast: readonly number[], state: FogState, human: number): void {
    this.art.refresh();
    this.scene.remove(this.place);
    if (this.gun) this.scene.remove(this.gun.root);
    if (this.figure) this.scene.remove(this.figure.root);
    this.me = Math.max(0, human);
    [this.w, this.h] = [state.w, state.h];
    this.place = this.build(state);
    const general = cast[this.me]!;
    this.gun = gunModel(GENERALS[general]!.uniform);
    this.gun.root.traverse((o) => o instanceof THREE.Mesh && (o.castShadow = true));
    this.figure = new Figure(this.art, general, false);
    this.scene.add(this.place, this.gun.root, this.figure.root);
    const p = state.players[this.me]!;
    this.view = { yaw: Math.atan2(p.dx, p.dy), reach: p.reach };
    this.aim = { ...this.view };
    this.chassis = this.view.yaw;
    Object.assign(this, { quake: 0, recoil: 0, crank: 0, shotAt: -999, downAt: -999, backAt: -999, busy: 0, rolled: 0 });
    this.figure.sooty = false;
    this.bits.clear();
    for (const one of this.glows) one.at = -999;
    this.settle(state);
  }

  /** Generał i skrzynia od razu na miejscu, bez dochodzenia. */
  private settle(state: FogState): void {
    const at = this.spot(state.players[this.me]!, V);
    this.stand.copy(this.beside(at, this.aim.yaw, W));
    this.face = this.aim.yaw - Math.PI / 2;
  }
  /** Miejsce generała przy korbie. */
  private beside(at: THREE.Vector3, yaw: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(CRANK.x + 0.52, 0, CRANK.z).applyAxisAngle(UP, yaw).add(at);
  }

  /** Ziemia, worki, las dookoła mapy i to, po czym poznaje się okolicę. */
  private build(state: FogState): THREE.Group {
    const { w, h, spots, marks } = state;
    const random = dice(Math.round(spots[0]!.x * 1000) + 7);
    const root = group(groundModel(w * CELL, h * CELL));
    const nests = new THREE.InstancedMesh(nestGeometry(), PAINT, spots.length);
    spots.forEach((spot, i) => nests.setMatrixAt(i, M.makeRotationY(Math.atan2(w / 2 - spot.x, h / 2 - spot.y)).setPosition(this.spot(spot, V))));
    nests.castShadow = nests.receiveShadow = true;
    nests.frustumCulled = false;
    let trees: THREE.Matrix4[] = [];
    const plant = (x: number, y: number, tall: number) => trees.push(new THREE.Matrix4().makeRotationY(random() * 6).scale(V.set(tall, tall * (0.9 + random() * 0.3), tall)).setPosition(this.spot({ x, y }, W)));
    for (let i = 0; i < 300; i++) {
      // Las rośnie pierścieniem za mapą, coraz wyższy.
      const out = 0.5 + random() * 5;
      const side = Math.floor(random() * 4);
      const [x, y] = [random() * (w + 10) - 5, random() * (h + 10) - 5];
      plant(side < 2 ? x : side === 2 ? -out : w + out, side > 1 ? y : side ? -out : h + out, 0.9 + random() * 0.5 + out * 0.1);
    }
    const wood = trees;
    trees = [];
    for (let i = 0; i < w * h * 1.5; i++) {
      const at = { x: random() * w, y: random() * h };
      if (spots.every((spot) => far(spot, at) > 0.5) && marks.every((mark) => far(mark, at) > 0.45)) plant(at.x, at.y, 0.55 + random() * 0.5);
    }
    const pine = pineGeometry();
    const grow = (list: readonly THREE.Matrix4[]) => {
      const mesh = new THREE.InstancedMesh(pine, PAINT, Math.max(1, list.length));
      mesh.count = list.length;
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    };
    const near = grow(trees);
    this.grove = { mesh: near, at: trees, spots: trees.map((m) => new THREE.Vector3().setFromMatrixPosition(m)), hidden: trees.map(() => false) };
    root.add(paintLast(nests, 0), grow(wood), near);
    this.sails = [];
    marks.forEach((mark, i) => {
      const model = markModel(mark.kind, i);
      model.position.copy(this.spot(mark, V));
      model.rotation.y = Math.atan2(w / 2 - mark.x, h / 2 - mark.y) + 0.4;
      const sails = model.getObjectByName('sails');
      if (sails) this.sails.push(sails);
      root.add(model);
    });
    return root;
  }

  onEvents(events: readonly GameEvent[], state: FogState): void {
    const { bits } = this;
    const me = state.players[this.me]!;
    const home = this.spot(me, new THREE.Vector3());
    for (const e of events) {
      if (e.type === 'flash' && e.by !== this.me && isUp(me)) {
        const flash = state.flashes.at(-1)?.id === e.id ? state.flashes.at(-1)! : state.flashes.find((one) => one.id === e.id);
        if (flash && e.kind !== 'sneeze') this.light(this.spot({ x: flash.glowX, y: flash.glowY }, V).setY(3), state.tick, 1, 30);
      }
      if (e.type === 'shot' && e.by === this.me) {
        this.shotAt = state.tick;
        this.recoil = 1;
        this.quake = Math.max(this.quake, 0.5);
        const mouth = this.mouth(V.clone());
        const way = W.set(Math.sin(this.aim.yaw), 0.6, Math.cos(this.aim.yaw));
        bits.burst(mouth, 26, 6, LOOK.fire, { from: 0.4, to: 0.05, life: 0.35, up: 0.4 });
        for (let i = 0; i < 16; i++) bits.add(mouth, [way.x * (3 + i * 0.7) + Math.random() - 0.5, 1 + Math.random() * 2, way.z * (3 + i * 0.7) + Math.random() - 0.5], LOOK.smoke[i % 3]!, { from: 0.18, to: 0.5, life: 0.95, fall: -2.2, drag: 2.2 });
        bits.burst(home, 14, 4, LOOK.dirt, { from: 0.16, to: 0.06, life: 0.7, up: 0.5 });
      }
      if (e.type === 'throw' && e.by === this.me) bits.burst(this.mouth(V.clone()).setY(1.6), 8, 3, [LOOK.red, LOOK.gold], { from: 0.1, to: 0.02, life: 0.4 });
      if (e.type === 'land') {
        const at = this.spot(e, V.clone());
        const d = far(e, me);
        // Tylko ciemna łuna: z niej nie da się poznać, czy ktoś tam stał.
        if (e.by === this.me) this.light(at.clone().setY(1), state.tick, 0.45, 13);
        if (d > 2.4) continue;
        bits.burst(at, 30, 9, LOOK.dirt, { from: 0.5, to: 0.2, life: 1.3, up: 1.7 });
        bits.burst(at, 20, 7, LOOK.fire, { from: 0.8, to: 0.05, life: 0.5, up: 1 });
        bits.burst(at, 14, 4, LOOK.smoke, { from: 0.4, to: 1, life: 1.6, fall: -1.8, drag: 1.4, up: 1 });
        this.quake = Math.max(this.quake, 1.1 - d * 0.4);
      }
      if (e.type === 'silent' && e.on === this.me) {
        this.downAt = state.tick;
        this.downFrom.copy(this.stand);
        this.quake = 1.6;
        bits.burst(home.setY(1), 60, 12, LOOK.fire, { from: 0.6, to: 0.05, life: 0.8, up: 1.3 });
        bits.burst(home, 26, 10, [...LOOK.army, LOOK.iron, LOOK.wood[0]], { from: 0.3, to: 0.26, life: 2.6, up: 1.9 });
        bits.burst(home, 22, 4, LOOK.smoke, { from: 0.3, to: 0.75, life: 1.7, fall: -2.4, drag: 1.3, up: 1.2 });
        this.figure!.sooty = true;
      }
      if (e.type === 'back' && e.player === this.me) {
        this.backAt = state.tick;
        this.downAt = -999;
        this.settle(state);
        this.quake = 0;
        bits.clear();
      }
    }
  }

  private light(at: THREE.Vector3, tick: number, power: number, size: number): void {
    const one = this.glows.reduce((a, b) => (b.at < a.at ? b : a));
    Object.assign(one, { at: tick, power, size });
    one.wide.position.copy(at).setY(at.y + size * 0.1);
    one.core.position.copy(at);
  }

  private mouth(out: THREE.Vector3): THREE.Vector3 {
    this.gun!.barrel.updateWorldMatrix(true, false);
    return this.gun!.barrel.localToWorld(out.set(0, 0, 2.6));
  }

  /** Gdzie na ekranie jest ta strona świata. `side` to -1 albo 1, gdy trzeba się obrócić w lewo albo w prawo. */
  bearing(way: Point): { x: number; y: number; side: number } {
    const diff = turnTo(this.view.yaw, Math.atan2(way.x, way.y));
    const half = Math.atan(Math.tan(((FOV / 2) * Math.PI) / 180) * this.camera.aspect);
    V.copy(this.camera.position).addScaledVector(W.set(Math.sin(this.view.yaw), 0, Math.cos(this.view.yaw)), 400).project(this.camera);
    const y = ((1 - V.y) / 2) * this.size.height;
    if (Math.abs(diff) > half * 0.93) return { x: diff > 0 ? 0 : this.size.width, y, side: diff > 0 ? -1 : 1 };
    return { x: this.size.width / 2 - (Math.tan(diff) / Math.tan(half)) * (this.size.width / 2), y, side: 0 };
  }

  render({ state, alpha, time, dt, eye }: Look<FogState>): void {
    const { gun, figure } = this;
    if (!gun || !figure) return;
    const p = state.players[this.me]!;
    const tick = state.tick + alpha;
    const menu = eye < 0;
    const up = isUp(p);
    const home = this.spot(p, new THREE.Vector3());
    const want = Math.atan2(p.dx, p.dy);
    const turn = turnTo(this.aim.yaw, want) * soft(dt, 20);
    const reach = (p.reach - this.aim.reach) * soft(dt, 20);
    this.aim.yaw += turn;
    this.aim.reach += reach;
    const moved = Math.abs(turn) * 1.4 + Math.abs(reach) * 0.5;
    this.crank += Math.min(0.09, moved);
    this.busy = dt ? this.busy + (Math.min(1, moved / dt) - this.busy) * soft(dt, 10) : 0;
    if (menu) this.view = { yaw: this.aim.yaw, reach: this.aim.reach };

    // Podwozie jedzie przodem tam, dokąd się pcha, a lufa dalej patrzy w cel.
    const rolling = up && p.to >= 0;
    const to = rolling ? state.spots[p.to]! : null;
    const go = to ? Math.atan2(to.x - p.x, to.y - p.y) : this.aim.yaw;
    this.chassis += turnTo(this.chassis, go) * soft(dt, rolling ? 6 : 3);
    const last = V.copy(gun.root.position);
    const step = last.distanceTo(home);
    gun.root.position.copy(home);
    gun.root.visible = up;
    gun.root.rotation.y = this.chassis;
    if (rolling && step < 2) this.rolled += step / 0.62;
    for (const wheel of gun.wheels) wheel.rotation.x = this.rolled;
    this.recoil *= Math.exp(-dt * 5);
    gun.top.rotation.y = this.aim.yaw - this.chassis;
    gun.barrel.position.z = -this.recoil * 0.75;
    gun.barrel.rotation.x = -(0.12 + clamp(this.aim.reach / mostOf(state)) * 0.62) - this.recoil * 0.05;

    this.person(state, figure, home, go, rolling, tick, time, dt);
    gun.crank.rotation.x = crankPose(this.crank, { y: CRANK.y, z: 0.5, r: CRANK.r }, 1).angle;
    this.lamp(home, tick, time, dt, up);
    this.sky3(tick, dt);
    this.flights(state, tick);
    this.boards(state, menu);
    for (const sails of this.sails) sails.rotation.z = this.calm ? 0.4 : time / 2600;
    this.film(state, home, tick, time, dt, menu);
    this.bits.draw(dt, this.camera.position);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private person(state: FogState, figure: Figure, home: THREE.Vector3, go: number, rolling: boolean, tick: number, time: number, dt: number): void {
    const { root } = figure;
    const calm = this.calm;
    const base = { loaded: false, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time, dt, calm };
    const since = tick - this.downAt;
    if (this.downAt > 0 && since >= 0) {
      // Leci z saltem za worki i zostaje tam, aż przyjedzie nowe działo.
      const k = clamp(since / AIR);
      const back = W.set(-Math.sin(this.aim.yaw), 0, -Math.cos(this.aim.yaw));
      root.position.copy(this.downFrom).addScaledVector(back, -4.4 * k);
      root.position.y = 5.2 * 4 * k * (1 - k);
      root.rotation.set(calm || k >= 1 ? 0 : -Math.PI * 2 * ease(k), this.aim.yaw + Math.PI, 0);
      const wild = k < 1 && !calm ? flail(time / 1000) : null;
      const motion: Motion = k < 1 ? { kind: 'fall', at: 0.25 + k * 0.5 } : { kind: 'rise', at: clamp((since - AIR) / (RULES.back - AIR)) * 0.55 };
      figure.pose({ ...base, speed: 0, motion, mood: { kind: 'hurt' }, legs: wild?.legs });
      if (wild) for (const i of [0, 1] as const) figure.grip(i, root.localToWorld(V.set(...wild.hands[i])));
      return;
    }
    if (tick - this.backAt > 260) figure.sooty = false;
    const shot = (tick - this.shotAt) / 60;
    const calmDown = state.phase === 'files' || state.phase === 'over';
    const goal = rolling ? W.set(-Math.sin(go) * 2.15, 0, -Math.cos(go) * 2.15).add(home) : this.beside(home, this.aim.yaw, W);
    const away = this.stand.distanceTo(goal);
    const walk = Math.min(1, away / 0.5);
    const before = V.copy(this.stand);
    this.stand.lerp(goal, soft(dt, rolling ? 7 : 5));
    const speed = dt ? Math.min(3.2, before.distanceTo(this.stand) / dt) : 0;
    const cover = shot >= 0 && shot < 0.75 && !rolling ? ease(shot / 0.08) * (1 - ease((shot - 0.5) / 0.25)) : 0;
    const face = rolling ? go : away > 0.6 ? Math.atan2(goal.x - this.stand.x, goal.z - this.stand.z) : this.aim.yaw - Math.PI / 2;
    this.face += turnTo(this.face, face) * soft(dt, 11);
    root.position.copy(this.stand);
    root.rotation.set(0, this.face, 0);
    const atCrank = !rolling && walk < 0.5 && !calmDown;
    const pose = crankPose(this.crank, { y: CRANK.y, z: 0.5, r: CRANK.r }, 1);
    let hands: Hands | undefined;
    let body: Body | undefined;
    let legs: readonly [Limb, Limb] | undefined;
    if (rolling) [hands, body] = [pair(0.36, 0.92, 0.62), { lean: 0.62, nod: -0.35, sink: 0.08 }];
    else if (cover) ({ hands, body, legs } = plugPose(cover, shot, calm));
    else if (atCrank) ({ body, legs } = pose);
    const pushing = rolling ? Math.max(0.9, speed) : speed > 0.25 ? speed : 0;
    figure.pose({ ...base, speed: pushing, pace: pushing, hands, body, legs: pushing ? undefined : legs, act: figure.actAt(tick), mood: cover ? { kind: 'fear', power: 0.8 } : rolling ? { kind: 'anger', power: 0.7 } : undefined });
    if (atCrank && !cover) for (const i of [0, 1] as const) figure.grip(i, root.localToWorld(V.set(...pose.hands[i])));
  }

  /** Skrzynia z latarnią. Huk buja latarnią tym mocniej, im bliżej strzelono. */
  private lamp(home: THREE.Vector3, tick: number, time: number, dt: number, up: boolean): void {
    const { root, lamp } = this.kit;
    const yaw = this.chassis;
    const want = W.set(-2.15, 0, -0.9).applyAxisAngle(UP, yaw).add(home);
    if (root.position.distanceTo(want) > 8 || !dt) root.position.copy(want);
    else root.position.lerp(want, soft(dt, 4));
    root.rotation.y = yaw + 0.25;
    const boom = this.ears ? Math.max(0, 1 - (tick - this.ears.boom.at) / 75) * this.ears.boom.near : 0;
    const swing = this.calm ? 0 : Math.sin(time / 90) * (0.05 + boom * 0.75 + this.recoil * 0.6);
    lamp.rotation.set(swing * 0.5, 0, swing);
    const shine = (this.calm ? 1 : 0.92 + Math.sin(time / 70) * 0.04 + Math.sin(time / 31) * 0.04) * (up ? 1 : 0.35);
    this.lantern.intensity = 26 * shine;
    this.halo.material.opacity = 0.6 * shine;
    lamp.updateWorldMatrix(true, false);
    lamp.localToWorld(this.lantern.position.set(0, -0.3, 0.25));
    this.muzzle.intensity = 190 * Math.max(0, 1 - (tick - this.shotAt) / 9);
    if (this.muzzle.intensity) this.mouth(this.muzzle.position);
    this.sun.target.position.copy(home);
    this.sun.position.set(...NIGHT.from).normalize().multiplyScalar(SHADOW * 2.4).add(home);
  }

  /** Cudze błyski na horyzoncie: najpierw ostro, potem gasną jak burza za lasem. */
  private sky3(tick: number, _dt: number): void {
    let light = 0;
    for (const { wide, core, at, power, size } of this.glows) {
      const t = (tick - at) / 60;
      const on = t >= 0 && t < 0.9;
      wide.visible = core.visible = on;
      if (!on) continue;
      const flick = t < 0.08 ? 1 : t < 0.12 && !this.calm ? 0.7 : Math.exp(-(t - 0.12) * 3.4);
      const d = Math.max(20, wide.position.distanceTo(this.camera.position));
      // Im dalej, tym słabiej, ale z drugiego końca mapy też widać.
      const near = clamp(1.3 - d / 210, 0.6, 1);
      wide.scale.setScalar(size * (1.1 + d / 110) * (0.8 + t * 0.5));
      core.scale.setScalar(size * 0.42 * (1 + d / 120));
      wide.material.opacity = flick * power * near;
      core.material.opacity = clamp(1.15 - t * 2.6) * power;
      light = Math.max(light, flick * power * near);
    }
    this.sky.intensity = NIGHT.fill + light * 1.1;
  }

  /** Własny pocisk odlatuje, a cudzy, który spadnie blisko, widać w ostatniej sekundzie. */
  private flights(state: FogState, tick: number): void {
    const me = state.players[this.me]!;
    let n = 0;
    this.trail.visible = false;
    for (const f of state.flights) {
      const left = f.land - tick;
      const mine = f.by === this.me;
      const close = !mine && f.what === 'shell' && left < RULES.shell.whistle && far({ x: f.toX, y: f.toY }, me) < 2.4;
      if ((!mine && !close) || n >= this.shells.length) continue;
      const shell = this.shells[n++]!;
      const k = clamp((tick - f.at) / (f.land - f.at));
      const [from, to] = [this.spot(f, V.clone()), this.spot({ x: f.toX, y: f.toY }, W.clone())];
      const top = f.what === 'shell' ? 14 + from.distanceTo(to) * 0.3 : 6;
      const at = (t: number, out: THREE.Vector3) => out.lerpVectors(from, to, t).setY(1.5 * (1 - t) + top * 4 * t * (1 - t));
      at(k, shell.position);
      shell.lookAt(at(Math.min(1, k + 0.03), V));
      shell.scale.setScalar(f.what === 'shell' ? 1.3 : 0.7);
      shell.visible = true;
      if (close || !this.trail.visible) {
        this.trail.visible = true;
        this.trail.position.copy(shell.position);
        this.trail.scale.setScalar(close ? 4.5 : 2);
      }
    }
    for (let i = n; i < this.shells.length; i++) this.shells[i]!.visible = false;
  }

  /** Chowa drzewa, które stoją między kamerą a działem. */
  private clear(home: THREE.Vector3): void {
    const { mesh, spots, at, hidden } = this.grove!;
    const [ax, az, bx, bz] = [this.camera.position.x, this.camera.position.z, home.x, home.z];
    const long = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
    spots.forEach((spot, i) => {
      const t = clamp(((spot.x - ax) * (bx - ax) + (spot.z - az) * (bz - az)) / long);
      const off = Math.hypot(spot.x - ax - (bx - ax) * t, spot.z - az - (bz - az) * t) < 2.3;
      if (off === hidden[i]) return;
      hidden[i] = off;
      mesh.setMatrixAt(i, off ? M.makeScale(0, 0, 0) : at[i]!);
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  /** Tabliczki z klawiszami przy stanowiskach, na które da się teraz pchnąć. */
  private boards(state: FogState, menu: boolean): void {
    const list = menu || state.phase !== 'fight' || state.players[this.me]!.load ? [] : keySpots(state, this.me);
    WAYS.forEach(([key], i) => {
      const board = this.signs[i]!;
      const one = list.find((item) => item.key === key);
      board.visible = Boolean(one);
      if (!one) return;
      this.spot(state.spots[one.spot]!, board.position);
      board.rotation.y = Math.atan2(this.camera.position.x - board.position.x, this.camera.position.z - board.position.z);
    });
  }

  private film(state: FogState, home: THREE.Vector3, tick: number, time: number, dt: number, menu: boolean): void {
    const yaw = menu ? time / 9000 : this.view.yaw;
    this.quake = Math.max(0, this.quake - dt * 2.4);
    const boom = this.ears && !this.calm ? Math.max(0, 1 - (tick - this.ears.boom.at) / 22) * this.ears.boom.near * 0.1 : 0;
    const shake = this.calm ? 0 : this.quake * this.quake * 0.22 + boom;
    // Na początku kamera zjeżdża z góry, żeby było widać okolicę.
    const fly = menu || this.calm ? 0 : 1 - ease((state.phase === 'ready' ? tick / 60 : 9) / 3.2);
    const down = this.downAt > 0 ? ease((tick - this.downAt) / 50) : 0;
    const back = 6.4 + fly * 26 + down * 2.5;
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const tall = 3.35 + fly * 24 + down * 1.4;
    this.camera.position.set(home.x - s * back + Math.sin(time / 37) * shake, tall + Math.sin(time / 29) * shake, home.z - c * back + Math.cos(time / 41) * shake);
    this.camera.lookAt(V.set(home.x + s * 16, 2.5 - fly * 4 + Math.sin(time / 33) * shake * 0.6, home.z + c * 16));
    this.clear(home);
    this.far!.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.moon.position.copy(this.camera.position).add(V.set(-260, 168, -330));
    this.moon.children[1]!.quaternion.copy(this.camera.quaternion);
  }
}

/** Gwiazdy na półkuli nad mapą. */
function stars(): THREE.Points {
  const random = dice(9);
  const at = new Float32Array(360 * 3);
  for (let i = 0; i < 360; i++) {
    const [turn, high] = [random() * Math.PI * 2, 0.16 + random() * 1.2];
    at.set([Math.sin(turn) * Math.cos(high) * 620, Math.sin(high) * 620, Math.cos(turn) * Math.cos(high) * 620], i * 3);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(at, 3));
  const points = new THREE.Points(shape, new THREE.PointsMaterial({ color: '#dfe8ff', size: 2.1, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
  points.frustumCulled = false;
  return points;
}
