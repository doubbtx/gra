import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { turnUp } from '../../ui/moves.ts';
import { Glances } from '../../ui/gaze.ts';
import { Quality } from '../../ui/quality.ts';
import { glow } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import { COVERS, RULES } from '../data/rules.ts';
import { isFrozen, isJailed, speedOf } from '../sim/corporal.ts';
import type { CorporalState, Cover, GameEvent } from '../sim/types.ts';
import { guardSpot, isWet, reachOf } from '../sim/yard.ts';
import { bucketModel, coverModel, CRATE, crateModel, guardModel, puddleModel, RAIN, rainLines, X, yardModel, Z } from './models.ts';

type Man = { root: THREE.Group; figure: Figure; crates: THREE.Group; yaw: number; lie: number; was: { x: number; y: number }; dust: number };
type Puff = { x: number; y: number; z: number; vx: number; vz: number; life: number; size: number };

const PUFFS = 90;
/** Ręka: nad głową ze skrzynkami, wyciągnięta przy pchnięciu, w górze przy wpadce. */
/** Skrzynki leżą na dłoniach nad głową. Złapany trzyma ręce w górze. */
const LOAD = { y: 2.05, z: 0.1, half: CRATE.w / 2 - 0.03 };
const UP = [{ x: -0.6, y: 1.98, z: 0.08 }, { x: 0.6, y: 1.98, z: 0.08 }] as const;
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
/** Najkrótsza droga między kątami. */
const turnTo = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

/** Światło latarki na ziemi: promienie do pierwszej osłony. Z tego samego sprawdzenia korzysta kapral. */
function pool(covers: readonly Cover[], h: number): THREE.BufferGeometry {
  const { home } = RULES;
  const guard = guardSpot(h);
  const angles: number[] = [];
  for (let i = 0; i <= 240; i++) angles.push(Math.PI / 2 + (Math.PI * i) / 240);
  for (const c of covers) for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const a = Math.atan2(c.y + (sy * COVERS[c.kind].h) / 2 - guard.y, c.x + (sx * COVERS[c.kind].w) / 2 - guard.x);
    for (const off of [-1e-4, 1e-4]) angles.push((a < 0 ? a + Math.PI * 2 : a) + off);
  }
  angles.sort((a, b) => a - b);
  const points = angles.map((a) => {
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    const far = Math.min(dx < -1e-6 ? (home - guard.x) / dx : 99, dy > 1e-6 ? (h - guard.y) / dy : dy < -1e-6 ? -guard.y / dy : 99);
    const end = { x: guard.x + dx * far, y: guard.y + dy * far };
    const t = Math.min(1, ...covers.map((c) => reachOf(guard, end, c)));
    return [X(guard.x + dx * far * t), Z(guard.y + dy * far * t, h)] as const;
  });
  const at: number[] = [];
  for (let i = 1; i < points.length; i++) at.push(X(guard.x), 0, Z(guard.y, h), points[i]![0], 0, points[i]![1], points[i - 1]![0], 0, points[i - 1]![1]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  return geometry;
}

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(33, 1, 1, 80);
  private readonly guard = guardModel();
  private readonly beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly light: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly spark = glow(LOOK.beam, 2.6, 0.9);
  private readonly puffs: THREE.InstancedMesh;
  private readonly live: Puff[] = [];
  private readonly covers = new THREE.Group();
  private readonly yard = new THREE.Group();
  private readonly moon = new THREE.DirectionalLight('#c3d3ff', 2.1);
  /** Szerokość placu, który stoi na scenie. */
  private wide = 0;
  private readonly rain = rainLines();
  /** Która noc stoi na scenie. */
  private night = -1;
  private readonly buckets: { mesh: THREE.Object3D; spin: number; jump: number }[] = [];
  private readonly loose: THREE.Object3D[] = [];
  private readonly crate = crateModel();
  private men: Man[] = [];
  private readonly glances = new Glances();
  private facing = Math.PI / 2;
  private readonly eye = new THREE.Vector3(0, 17, 20);
  private readonly aim = new THREE.Vector3();
  private shake = 0;
  private size = { width: 1, height: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.sky);
    const { moon } = this;
    moon.position.set(-9, 18, 9);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.normalBias = 0.04;
    this.quality = new Quality(this.renderer, [moon]);
    const [door, shop] = [new THREE.PointLight('#ffb765', 34, 9, 1.6), new THREE.PointLight('#ffb765', 46, 10, 1.6)];
    door.position.set(X(1.5), 2.6, 0);
    shop.position.set(X(25), 2.8, 1.5);
    this.light = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: LOOK.pool, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.light.position.y = 0.05;
    this.light.renderOrder = 3;
    const cone = new THREE.CylinderGeometry(0.12, 1.6, 5, 24, 1, true).translate(0, -2.5, 0).rotateX(-Math.PI / 2);
    this.beam = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: LOOK.beam, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.beam.position.set(-0.28, 1.36, 1.3);
    this.beam.renderOrder = 4;
    this.spark.position.copy(this.beam.position);
    this.guard.root.add(this.beam, this.spark);
    this.guard.root.position.set(X(RULES.guard.x), 0, 0);
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#8e99b3', transparent: true, opacity: 0.55, depthWrite: false }), PUFFS);
    this.puffs.frustumCulled = false;
    this.scene.add(moon, door, shop, new THREE.HemisphereLight('#a9bdf0', '#3b3a4c', 1.75), this.yard, this.covers, this.rain, this.guard.root, this.light, this.puffs);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[], state: CorporalState): void {
    this.art.refresh();
    this.glances.reset();
    for (const man of this.men) this.scene.remove(man.root);
    this.furnish(state);
    this.men = cast.map((general, id) => {
      const root = new THREE.Group();
      root.rotation.order = 'YXZ';
      const figure = new Figure(this.art, general, false);
      const crates = new THREE.Group();
      for (let i = 0; i < RULES.load.most; i++) {
        const one = this.crate.clone();
        one.position.y = i * CRATE.h;
        one.rotation.y = (i % 2 ? 0.12 : -0.1);
        crates.add(one);
      }
      crates.position.y = 0.15;
      figure.load.add(crates);
      root.add(figure.root);
      this.scene.add(root);
      const { x, y } = state.players[id]!;
      return { root, figure, crates, yaw: Math.PI / 2, lie: 0, was: { x, y }, dust: 0 };
    });
    this.live.length = 0;
    this.facing = Math.PI / 2;
  }

  /** Stawia plac tej szerokości, a razem z nim cienie i deszcz. */
  private build(h: number): void {
    this.wide = h;
    this.yard.traverse((part) => (part as Partial<THREE.Mesh>).geometry?.dispose());
    this.yard.clear();
    this.yard.add(yardModel(h));
    const k = h / RULES.yard.h[0];
    this.rain.scale.z = k;
    Object.assign(this.moon.shadow.camera, { left: -17, right: 17, top: 12 * k, bottom: -12 * k, near: 1, far: 45 }).updateProjectionMatrix();
  }

  /** Ustawia plac tej nocy: osłony, kałuże, wiadra i światło latarki. */
  private furnish(state: CorporalState): void {
    this.night = state.night;
    if (this.wide !== state.h) this.build(state.h);
    this.covers.clear();
    for (const cover of state.covers) this.covers.add(coverModel(cover, state.h));
    for (const puddle of state.puddles) this.covers.add(puddleModel(puddle, state.h));
    this.light.geometry.dispose();
    this.light.geometry = pool(state.covers, state.h);
    this.rain.visible = state.night > 0;
    for (const bucket of this.buckets.splice(0)) this.scene.remove(bucket.mesh);
    for (const _ of state.buckets) {
      const mesh = bucketModel();
      this.scene.add(mesh);
      this.buckets.push({ mesh, spin: 0, jump: 0 });
    }
  }

  onEvents(events: readonly GameEvent[], state: CorporalState, human: number): void {
    for (const e of events) {
      if (e.type === 'clang') {
        this.buckets[e.bucket]!.jump = 1;
        const { x, y } = state.buckets[e.bucket]!;
        for (let i = 0; i < 7; i++) this.puff(x, y, 0.3, 2.2, 0.2);
        this.shake = Math.max(this.shake, 0.4);
      }
      if (e.type === 'shove') {
        const { x, y } = state.players[e.whom]!;
        const by = state.players[e.player]!;
        this.men[e.whom]!.figure.receiveHit(state.tick, by.dx, by.dy, 0.68);
        this.men[e.player]!.figure.feel('anger', 0.9);
        for (let i = 0; i < 6; i++) this.puff(x, y, 1, 2.6, 0.18);
        if (e.whom === human) this.shake = 1;
      }
      if (e.type === 'deliver') {
        this.men[e.player]!.figure.feel('joy', 1.6);
        this.men[e.player]!.figure.act('heave', state.tick);
      }
      // Następne skrzynki dochodzą na wierzch wieży, więc schyla się tylko po pierwszą.
      if ((e.type === 'take' || e.type === 'pick') && state.players[e.player]!.crates === 1) this.men[e.player]!.figure.act('lift', state.tick);
      if ((e.type === 'shove' || e.type === 'swing') && !state.players[e.player]!.crates) this.men[e.player]!.figure.act('shove', state.tick);
      if (e.type === 'caught') {
        this.glances.notice(e.player);
        if (e.player === human) this.shake = 1;
      }
    }
  }

  private puff(x: number, y: number, up: number, speed: number, size: number): void {
    if (this.live.length >= PUFFS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    this.live.push({ x: X(x), y: up, z: Z(y, this.wide), vx: Math.cos(a) * v, vz: Math.sin(a) * v, life: 1, size: size * (0.7 + Math.random() * 0.6) });
  }

  get width(): number {
    return this.size.width;
  }

  /** Miejsce na placu na ekranie, w pikselach. */
  spot(x: number, y: number, up: number): { x: number; y: number } {
    const v = new THREE.Vector3(X(x), up, Z(y, this.wide)).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height };
  }

  render({ state, alpha, time, dt, eye }: Look<CorporalState>): void {
    const now = state.tick + (state.phase === 'over' ? 0 : alpha);
    if (this.night !== state.night) this.furnish(state);
    if (this.rain.visible) this.rain.position.y = -((time / 1000) * 15) % RAIN;
    this.people(state, alpha, now, time, dt);
    this.watch(state, now, time, dt);
    state.buckets.forEach((b, i) => {
      const view = this.buckets[i]!;
      const speed = speedOf(b);
      view.spin += speed * dt * 2.4;
      view.jump = Math.max(0, view.jump - dt * 2.4);
      view.mesh.position.set(X(b.x), Math.sin(view.jump * Math.PI) * 0.4, Z(b.y, this.wide));
      const tip = Math.min(1, speed / 1.5);
      view.mesh.rotation.set(tip * 1.2, speed > 0.1 ? Math.atan2(b.vx, b.vy) : view.mesh.rotation.y, view.spin * tip);
    });
    state.loose.forEach((c, i) => {
      const mesh = (this.loose[i] ??= this.scene.add(this.crate.clone()).children.at(-1)!);
      mesh.visible = true;
      mesh.position.set(X(c.x), 0, Z(c.y, this.wide));
      mesh.rotation.y = c.x * 7;
    });
    for (let i = state.loose.length; i < this.loose.length; i++) this.loose[i]!.visible = false;
    this.dust(dt);
    this.shoot(state, eye, time, dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private people(state: CorporalState, alpha: number, now: number, time: number, dt: number): void {
    // Gdy kapral się odwraca, wszyscy patrzą na niego.
    const alarm = state.guard.mode === 'look' || state.guard.mode === 'turn';
    this.glances.update(this.men.map((man) => man.figure), dt, {
      range: 7, also: [{ x: X(RULES.guard.x), y: 1.8, z: 0 }], focus: alarm ? this.men.length : -1,
    });
    state.players.forEach((p, id) => {
      const man = this.men[id]!;
      const jailed = isJailed(state, p);
      const frozen = isFrozen(state, p);
      const pushups = jailed && !frozen;
      const speed = jailed ? 0 : speedOf(p);
      const back = (alpha - 1) / 60;
      const [x, y] = jailed ? [p.x, p.y] : [p.x + p.vx * back, p.y + p.vy * back];
      const want = Math.atan2(p.dx, p.dy);
      man.yaw = turnTo(man.yaw, pushups ? Math.PI / 2 : want, dt ? soft(dt, 14) : 1);
      // Ostatnia pompka kończy się klękiem. W chwili zwolnienia obie stopy są już pod graczem.
      const rise = pushups && !this.calm ? Math.max(0, 1 - (p.freeAt - now) / 22) : 0;
      if (rise > 0) man.lie = 1 - turnUp(rise);
      else man.lie += ((pushups ? 1 : 0) - man.lie) * soft(dt, 10);
      const bob = Math.abs(Math.sin((now / 60) * 5.2 + id));
      man.root.position.set(X(x) - man.lie * 0.75, man.lie * (0.42 + bob * 0.3), Z(y, this.wide));
      man.root.rotation.set(man.lie * (1.5 - bob * 0.16), man.yaw, 0);
      const side = p.vx * Math.cos(man.yaw) - p.vy * Math.sin(man.yaw);
      const ahead = p.vx * Math.sin(man.yaw) + p.vy * Math.cos(man.yaw);
      const down = 0.42 + bob * 0.3;
      const hands = frozen ? UP : pushups && !rise ? ([{ x: -0.68, y: 1.2, z: down }, { x: 0.68, y: 1.2, z: down }] as const) : undefined;
      man.figure.pose({ loaded: false, calm: this.calm, mood: frozen || state.guard.mode === 'look' ? { kind: 'fear' } : pushups ? { kind: 'tired' } : undefined,
        hit: jailed ? undefined : man.figure.hitAt(now, man.yaw), stunLeft: jailed ? 0 : Math.max(0, p.stunUntil - now),
        motion: rise > 0 ? { kind: 'pushup', at: rise } : undefined,
        act: jailed ? undefined : man.figure.actAt(now), carry: p.crates > 0 && !pushups ? LOAD : null, ...(hands && { hands }), speed: pushups ? 0 : speed, sideSpeed: jailed ? 0 : side, forward: jailed ? 0 : ahead, slope: 0, charging: false, stunned: now < p.stunUntil, stack: [], time: time + id * 300, dt });
      man.crates.children.forEach((one, i) => (one.visible = i < p.crates));
      // Wieża skrzynek chwieje się tym bardziej, im szybciej się biegnie.
      man.crates.rotation.set(-ahead * 0.02, 0, Math.sin(time / 90 + id) * 0.012 * speed);
      // Na mokrym chlapie dużo mocniej, niż kurzy się na suchym.
      const wet = speed > 1.2 && isWet(state.puddles, p.x, p.y);
      man.dust += wet ? dt * 2.4 : speed > 4.2 ? dt : 0;
      if (man.dust > 0.09) {
        man.dust = 0;
        this.puff(p.x, p.y, wet ? 0.25 : 0.12, wet ? 2.2 : 0.6, wet ? 0.2 : 0.16);
      }
    });
  }

  private watch(state: CorporalState, now: number, time: number, dt: number): void {
    const { guard } = state;
    const { mode } = guard;
    const { watch } = RULES;
    const since = now - guard.since;
    // Odwraca się przodem do kamery. Gdy udaje, w połowie drogi się rozmyśla.
    const part = mode === 'look' ? 1 : mode === 'back' ? 1 - since / (watch.back + 6) : mode === 'turn' ? (guard.feint ? 0.45 * Math.sin(Math.min(1, since / watch.feint) * Math.PI) : 0.45 * Math.sin(Math.min(1, since / watch.feint / 0.94) * (Math.PI / 2)) + (since > watch.feint / 2 ? 0.55 * Math.min(1, (since - watch.feint / 2) / (watch.warn - watch.feint / 2)) ** 2 : 0)) : 0;
    const want = Math.PI / 2 - Math.max(0, Math.min(1, part)) * Math.PI;
    this.facing += (want - this.facing) * (dt ? soft(dt, 30) : 1);
    const looking = mode === 'look';
    const { root, paper, torch, brow } = this.guard;
    root.rotation.y = this.facing + (looking ? Math.sin(time / 260) * 0.35 : 0);
    root.position.y = looking ? Math.abs(Math.sin(Math.min(1, since / 12) * Math.PI)) * 0.25 : 0;
    root.rotation.z = mode === 'away' ? Math.sin(time / 900) * 0.03 : 0;
    const awake = mode !== 'away' && !(mode === 'back' && since > 8);
    paper.visible = !awake;
    torch.visible = awake;
    brow.position.y = awake ? -0.02 : 0.05;
    this.beam.visible = this.spark.visible = awake && (looking || part > 0.3);
    const goal = looking ? 0.42 + Math.sin(time / 45) * 0.012 : 0;
    this.light.material.opacity += (goal - this.light.material.opacity) * (dt ? soft(dt, looking ? 40 : 16) : 1);
    this.light.visible = this.light.material.opacity > 0.01;
  }

  private dust(dt: number): void {
    const dummy = new THREE.Object3D();
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i]!;
      p.life -= dt * 1.9;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y += dt * 0.5;
      if (p.life <= 0) this.live.splice(i, 1);
    }
    this.live.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(p.size * (0.4 + (1 - p.life) * 0.9) * Math.min(1, p.life * 3));
      dummy.updateMatrix();
      this.puffs.setMatrixAt(i, dummy.matrix);
    });
    this.puffs.count = this.live.length;
    this.puffs.instanceMatrix.needsUpdate = true;
  }

  private shoot(state: CorporalState, eye: number, time: number, dt: number): void {
    // Na szerszy plac patrzy się trochę bardziej z góry i z dalsza.
    const more = state.h / RULES.yard.h[0] - 1;
    const from = new THREE.Vector3(0, 16.5 + more * 8, 19.5 + more * 1.5);
    const to = new THREE.Vector3(0, 0.2, -1.5 + more * 1.6);
    if (eye >= 0) {
      const { x } = state.players[eye]!;
      from.x = X(x) * 0.13;
      to.x = X(x) * 0.09;
    } else from.x = Math.sin(time / 5000) * 2;
    // Na wąskim ekranie kamera odjeżdża, żeby zmieścić cały plac.
    const far = Math.hypot(from.y, from.z);
    const fits = 2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect * far;
    from.multiplyScalar(Math.max(1, (RULES.yard.w + 3) / fits));
    const k = dt ? soft(dt, 5) : 1;
    this.eye.lerp(from, k);
    this.aim.lerp(to, k);
    this.camera.position.copy(this.eye);
    this.shake *= Math.exp(-dt * 6);
    if (!this.calm) this.camera.position.y += Math.sin(time / 17) * this.shake * 0.16;
    this.camera.lookAt(this.aim);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
