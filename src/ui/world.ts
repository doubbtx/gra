import * as THREE from 'three';
import { GENERALS } from '../data/generals.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { hasClearPath, resolveContacts } from '../sim/geometry.ts';
import { bulletOf, isLethal, leaderOf, speedOf, stackHeight } from '../sim/match.ts';
import type { Arena, GameEvent, MatchState } from '../sim/types.ts';
import { Art, Figure, studio } from './figure.ts';
import { handModel } from './model.ts';
import { Glances } from './gaze.ts';
import { Quality } from './quality.ts';
import { buildPlace } from './places.ts';
import { glow, UNITS, type Yard } from './yard.ts';

/** Skąd świeci zachodzące słońce. */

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
  eye: Eye;
};

type BulletView = { model: THREE.Object3D; mark: THREE.Group; ring: THREE.Mesh; beam: THREE.Mesh; shine: THREE.Sprite; trail: THREE.Mesh };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; life: number; total: number; size: number; heavy: boolean; color: THREE.Color };

/** Bańka świeżo odrodzonego, w metrach: mieści brzuch, łokcie i czapkę. */
const BUBBLE = new THREE.SphereGeometry(1.35, 20, 14);

const additive = (color: string, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });

/** Pięcioramienna gwiazda ze złota, taka jak na pagonach. */
function starMark(): THREE.Mesh {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const r = i % 2 ? 0.17 : 0.4;
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05);
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: '#ffbf3a', emissive: '#ffbf3a', emissiveIntensity: 0.55 }));
}

export class World {
  readonly art = new Art();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(64, 1, 0.06, 420);
  private yard!: Yard;
  private arena!: Arena;
  private flagBase!: Float32Array;
  /** Raz zbudowane miejsca czekają na następną partię. */
  private readonly places = new Map<Arena, Yard>();
  private readonly sun = new THREE.DirectionalLight();
  private readonly sunHalo = glow('#ffffff', 1);
  private readonly fill = new THREE.HemisphereLight();
  private readonly sunFrom = new THREE.Vector3();
  private figures: { figure: Figure; general: number; shield: THREE.Mesh }[] = [];
  private readonly bullets: BulletView[] = [];
  /** Gwiazda nad prowadzącym i jego numer. */
  private readonly mark = starMark();
  private leader = -1;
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
  calm = false;

  constructor(canvas: HTMLCanvasElement, arena: Arena) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camera.rotation.order = 'YXZ';

    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0005;
    sun.shadow.radius = 2.5;
    this.quality = new Quality(this.renderer, [sun], 2);
    this.scene.add(sun, sun.target, this.sunHalo, this.fill, this.flash, this.flashHalo);
    this.lay(arena);

    const soft = new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 });
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), soft, 150);
    this.scraps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.12, 0.7), new THREE.MeshLambertMaterial(), 150);
    this.stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: '#ffd45c' }), 32);
    for (const mesh of [this.smoke, this.scraps, this.stars]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.scene.add(mesh);
    }
    this.scene.add(this.mark);
    this.smoke.setColorAt(0, new THREE.Color());
    this.scraps.setColorAt(0, new THREE.Color());

    this.handSun = studio(this.handScene);
  }

  /** Stawia inną arenę, razem z jej porą dnia. */
  lay(arena: Arena): void {
    if (arena === this.arena) return;
    if (this.arena) this.scene.remove(this.yard.root);
    this.arena = arena;
    let yard = this.places.get(arena);
    if (!yard) this.places.set(arena, (yard = buildPlace(arena)));
    this.yard = yard;
    this.flagBase ??= (yard.flag.geometry.getAttribute('position').array as Float32Array).slice();
    this.scene.add(yard.root);

    const { from, sun, power, above, below, fill, fog, halo } = yard.mood;
    const [W, D] = [arena.width / UNITS, arena.height / UNITS];
    const middle = new THREE.Vector3(W / 2, 0, D / 2);
    this.sunFrom.set(...from);
    this.sun.color.set(sun);
    this.sun.intensity = power;
    this.sun.position.copy(middle).addScaledVector(this.sunFrom, 1.7);
    this.sun.target.position.copy(middle);
    // Na dużej arenie cienie muszą sięgać dalej.
    const more = Math.max(1, D / 29.5);
    Object.assign(this.sun.shadow.camera, { left: -W * 0.48, right: W * 0.48, top: 20 * more, bottom: -17 * more, near: 1, far: 84 * more });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sunHalo.material.color.set(halo[0]);
    this.sunHalo.material.opacity = halo[2];
    this.sunHalo.scale.setScalar(halo[1]);
    this.sunHalo.position.copy(middle).add(new THREE.Vector3(Math.sign(from[0]) * 170, from[1] * 2, from[2] * 4.4));
    this.fill.color.set(above);
    this.fill.groundColor.set(below);
    this.fill.intensity = fill;
    this.scene.fog = new THREE.Fog(fog, 34, 190);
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
    this.quality.resize(width, height, ratio);
    this.camera.aspect = this.handCamera.aspect = width / height;
    this.handCamera.updateProjectionMatrix();
  }

  reset(): void {
    this.bits[0]!.length = this.bits[1]!.length = 0;
    // Następna partia może mieć mniej graczy.
    for (const { figure } of this.figures) this.scene.remove(figure.root);
    this.figures = [];
    if (this.art.refresh()) this.handOf = -1;
    this.recoil = this.lowered = 0;
    this.glances.reset();
  }
  private readonly glances = new Glances();

  onEvents(events: readonly GameEvent[], state: MatchState, cast: readonly number[], viewer: number): void {
    for (const e of events) {
      if (e.type === 'shot') {
        const p = state.players[e.player]!;
        this.figures[e.player]?.figure.act('shoot', state.tick);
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
      } else if (e.type === 'bullet' || e.type === 'hat') {
        // W prawej jest broń, więc po nabój i po czapkę sięga lewa.
        this.figures[e.player]?.figure.act('reach', state.tick);
      } else if (e.type === 'tackle') {
        const by = state.players[e.player]!;
        this.figures[e.player]?.figure.feel('joy', 1.2);
        this.figures[e.player]?.figure.act('shove', state.tick);
        this.figures[e.victim]?.figure.receiveHit(state.tick, by.chargeX, by.chargeY, 0.82);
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
        slot?.figure.receiveHit(state.tick, e.dirX, e.dirY, 1);
        if (e.shooter !== e.victim) this.figures[e.shooter]?.figure.feel('joy', 2);
        if (slot && e.victim !== viewer) slot.figure.launch(x, y, e.dirX * 4.5, e.dirY * 4.5);
      }
    }
  }

  /** Lecące ciało zatrzymuje się na murach tak samo jak żywy generał. */
  private readonly keepOut = (body: { x: number; y: number; z: number }): void => {
    const at = { x: body.x * UNITS, y: body.y * UNITS };
    resolveContacts(this.arena, at, RULES.playerRadius, body.z * UNITS);
    body.x = at.x / UNITS;
    body.y = at.y / UNITS;
  };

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
    this.quality.frame();
    this.camera.position.set(eye.x / UNITS, eye.z / UNITS, eye.y / UNITS);
    // W układzie sceny kamera domyślnie patrzy na północ, a obrót w lewo jest dodatni.
    this.camera.rotation.set(eye.pitch, -eye.yaw - Math.PI / 2, eye.roll);
    this.camera.fov = eye.fov;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    this.stars.count = 0;
    this.leader = leaderOf(state);
    this.mark.visible = false;
    // Patrzą tylko na tych, których naprawdę widzą, więc głowa nie zdradza nikogo za murem.
    this.glances.update(this.figures.map((slot) => slot?.figure), dt, {
      range: 14, eye: state.players[frame.viewer]?.alive ? { id: frame.viewer, ...this.camera.position } : undefined,
      clear: (from, to) => hasClearPath(this.arena, { x: from.x * UNITS, y: from.z * UNITS }, { x: to.x * UNITS, y: to.z * UNITS }, 1),
    });
    for (const player of state.players) this.poseFigure(frame, player.id, cast[player.id]!, dt);
    this.stars.instanceMatrix.needsUpdate = true;
    while (this.bullets.length < state.bullets.length) this.bullets.push(this.makeBullet());
    state.bullets.forEach((_, i) => this.poseBullet(frame, i));
    this.poseGroundHats(frame);
    this.moveBits(dt);
    this.animateYard(time, dt);

    // Cienie odświeżamy co drugą klatkę. Nie widać różnicy, a to spora część pracy.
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
      slot = this.figures[id] = { figure: new Figure(this.art, general), general, shield: new THREE.Mesh(BUBBLE, additive('#7fc8ff', 0.3)) };
      slot.shield.position.y = 1.15;
      slot.figure.root.add(slot.shield);
      this.scene.add(slot.figure.root);
    }
    const { figure } = slot;
    const player = state.players[id]!;
    if (!player.alive && figure.flight) {
      figure.root.visible = figure.tumble(dt, this.keepOut, this.calm, figure.hitAt(state.tick + frame.alpha));
      slot.shield.visible = false;
      return;
    }
    figure.root.visible = player.alive && id !== frame.viewer;
    // Świeżo odrodzony stoi w bańce, dopóki nie da się go trafić. Naboje się od niej odbijają.
    slot.shield.visible = figure.root.visible && state.tick < player.protectedUntil;
    if (!player.alive || id === frame.viewer) return;
    figure.flight = null;
    // Kamera z zewnątrz krąży nisko. Kto stoi tuż przed nią, zasłoniłby cały ekran.
    if (frame.viewer < 0 && Math.hypot(player.x - frame.eye.x, player.y - frame.eye.y) < 150) figure.root.visible = false;

    const at = mix(frame.previous.players[id]!, { x: player.x, y: player.y, z: 0 }, frame.alpha);
    figure.root.position.set(at.x / UNITS, 0, at.y / UNITS);
    figure.root.rotation.set(0, Math.atan2(player.aimX, player.aimY), 0);
    slot.shield.scale.setScalar(1 + Math.sin(time / 110) * 0.03);
    if (id === this.leader) {
      // Za prowadzącego jest więcej punktów, więc gwiazda wisi nad stosem i widać ją zza muru.
      this.mark.visible = figure.root.visible;
      this.mark.position.set(at.x / UNITS, 2.75 + stackHeight(player.hats.length) / UNITS + Math.sin(time / 300) * 0.06, at.y / UNITS);
      this.mark.rotation.y = time / 600;
    }
    const stunned = state.tick < player.stunnedUntil;
    figure.magnet = Boolean(player.magnet);
    figure.pose({
      act: figure.actAt(state.tick + frame.alpha),
      loaded: bulletOf(state, id) !== undefined,
      speed: speedOf(player),
      pace: speedOf(player) * TICKS_PER_SECOND / UNITS,
      calm: this.calm,
      sideSpeed: -player.vx * player.aimY + player.vy * player.aimX,
      forward: player.vx * player.aimX + player.vy * player.aimY,
      slope: player.slope,
      charging: state.tick < player.chargeUntil,
      stunned, hit: figure.hitAt(state.tick + frame.alpha),
      stunLeft: Math.max(0, player.stunnedUntil - state.tick - frame.alpha),
      stack: player.hats.map((owner) => frame.cast[owner]!),
      time: time + id * 300,
      dt,
    });
    const foot = figure.root.visible && figure.footstep();
    if (foot) this.emit(0, foot.x, foot.z, 0.09, 0.65, '#d7c6aa', 0.26, 0.13);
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
    this.handSun.position.copy(this.sunFrom).applyQuaternion(this.camera.quaternion.clone().invert()).normalize().multiplyScalar(6);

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
    mini.magnet = Boolean(me.magnet);
    mini.pose({ loaded, calm: this.calm, act: this.figures[frame.viewer]?.figure.actAt(state.tick + frame.alpha),
      hit: this.figures[frame.viewer]?.figure.hitAt(state.tick + frame.alpha, Math.atan2(me.aimX, me.aimY)),
      stunLeft: me.alive ? Math.max(0, me.stunnedUntil - state.tick - frame.alpha) : 0, speed: 0, sideSpeed: speed * Math.sin(this.step) * 0.25, slope: 0, charging: false, stunned: !me.alive || state.tick < me.stunnedUntil, stack, time, dt });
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
