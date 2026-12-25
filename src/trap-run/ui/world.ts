import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { UNITS } from '../../ui/yard.ts';
import { RULES, TRAP_SIZE } from '../data/rules.ts';
import { canBuild, footprint, kettleAt } from '../sim/track.ts';
import type { GameEvent, RunState, Track, Trap, TrapKind } from '../sim/types.ts';
import { railsModel, trackModel, trapModel, type TrapModel } from './models.ts';

type Point = { x: number; y: number; z: number };
export type Positions = Point[];
export const positionsOf = (state: RunState): Positions => state.players.map((p) => ({ x: p.x, y: p.y, z: p.z }));

/** `chase` biegnie za graczem, `plan` pokazuje cały tor z góry, `finish` patrzy na metę. */
export type View = { kind: 'chase'; player: number } | { kind: 'plan' } | { kind: 'finish'; player: number };

export type Frame = {
  state: RunState;
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  cast: readonly number[];
  /** Nad kim wisi strzałka. -1, gdy nikt nie gra. */
  human: number;
  view: View;
  /** Pole pod kursorem, gdy człowiek stawia pułapkę. */
  aim: { kind: TrapKind; col: number; row: number } | null;
  /** Jaka część ekranu z lewej jest zasłonięta panelem. */
  covered: number;
  /** O ile pikseli podnieść widok z góry, żeby karta pułapki nie zasłaniała toru. */
  lift: number;
};

type Bit = Point & { vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color };
type TrapView = { trap: Trap; root: THREE.Group; body: THREE.Group; frame: THREE.Mesh; scorch: THREE.Mesh | null };
type Flop = { how: TrapKind | 'shove'; since: number };

const MAX_BITS = 220;
const INK = '#241f2b';
const GOLD = '#ffbf3a';

export class World {
  readonly art = new Art();
  private readonly track: Track;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
  private readonly sun = new THREE.DirectionalLight('#ffd9a8', 3.6);
  private readonly models: Record<TrapKind, TrapModel>;
  private readonly rails = railsModel();
  private figures: { figure: Figure; general: number }[] = [];
  private readonly traps = new Map<number, TrapView>();
  private readonly flops = new Map<number, Flop>();
  private readonly bits: Bit[] = [];
  private readonly smoke: THREE.InstancedMesh;
  private readonly marker: THREE.Mesh;
  private readonly ghost = new THREE.Group();
  private ghostKind: TrapKind | null = null;
  private readonly cross: THREE.Group;
  private readonly eye = new THREE.Vector3(-10, 8, 9);
  private readonly look = new THREE.Vector3(5, 0, 9);
  private fov = 55;
  private lift = 0;
  private settled = false;
  private size = { width: 1, height: 1 };
  private pixelRatio = 1;
  private slowTime = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement, track: Track) {
    this.track = track;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#aebdd3');
    this.scene.fog = new THREE.Fog('#aebdd3', 60, 220);
    this.scene.add(trackModel(track), new THREE.HemisphereLight('#a9c1ff', '#8b8791', 2.1), this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.bias = -0.0005;

    this.models = { mine: trapModel('mine'), wire: trapModel('wire'), ice: trapModel('ice'), kettle: trapModel('kettle') };
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 }), MAX_BITS);
    this.smoke.frustumCulled = false;
    this.smoke.count = 0;
    this.smoke.setColorAt(0, new THREE.Color());

    this.marker = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.6, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: GOLD, depthTest: false, toneMapped: false }));
    this.marker.renderOrder = 5;
    const bar = new THREE.BoxGeometry(2.4, 0.08, 0.34);
    const red = new THREE.MeshBasicMaterial({ color: '#c32633', depthTest: false });
    this.cross = new THREE.Group();
    for (const s of [-1, 1]) {
      const mesh = new THREE.Mesh(bar, red);
      mesh.rotation.y = (s * Math.PI) / 4;
      mesh.renderOrder = 6;
      this.cross.add(mesh);
    }
    this.scene.add(this.smoke, this.marker, this.ghost, this.cross);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
  }

  /** Na słabszym komputerze zmniejszamy rozdzielczość, bo płynność jest ważniejsza niż ostrość. */
  private keepSmooth(dt: number): void {
    this.slowTime = dt > 0.024 ? this.slowTime + dt : Math.max(0, this.slowTime - dt * 2);
    if (this.slowTime > 1.2 && this.pixelRatio > 0.75) {
      this.slowTime = 0;
      this.resize(this.size.width, this.size.height, Math.max(0.75, this.pixelRatio - 0.35));
    }
  }

  reset(): void {
    for (const view of this.traps.values()) this.scene.remove(view.root);
    this.traps.clear();
    this.flops.clear();
    // Następna partia może mieć mniej graczy.
    for (const { figure } of this.figures) this.scene.remove(figure.root);
    this.figures = [];
    this.bits.length = 0;
    this.settled = false;
  }

  /** Pole toru pod danym punktem ekranu. */
  cellAt(x: number, y: number): { col: number; row: number } | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!hit) return null;
    const col = Math.floor((hit.x * UNITS) / this.track.cell);
    const row = Math.floor((hit.z * UNITS) / this.track.cell);
    // Tuż poza torem też łapiemy, bo przy brzegu łatwo przestrzelić.
    if (row < -2 || row > this.track.rows + 1) return null;
    return { col: Math.max(0, Math.min(this.track.cols - 1, col)), row: Math.max(0, Math.min(this.track.rows - 1, row)) };
  }

  onEvents(events: readonly GameEvent[], state: RunState, time: number): void {
    for (const e of events) {
      if (e.type === 'go') this.flops.clear();
      if (e.type === 'caught' && e.kind !== 'wire') this.flops.set(e.victim, { how: e.kind, since: time });
      if (e.type === 'shoved') this.flops.set(e.victim, { how: 'shove', since: time });
      if (e.type === 'blast') {
        for (let i = 0; i < 22; i++) this.puff(e.x, e.y, 20, 6.5, i % 3 ? '#4c4a52' : '#ffb347', 0.9, 0.55);
        for (let i = 0; i < 12; i++) this.puff(e.x, e.y, 10, 4, '#eef2f8', 0.8, 0.3);
      }
      if (e.type === 'ditch') {
        const p = state.players[e.player]!;
        for (let i = 0; i < 8; i++) this.puff(p.x, p.y, -10, 2.6, '#eef2f8', 0.6, 0.28);
      }
      if (e.type === 'shove' || e.type === 'built') {
        const at = e.type === 'shove' ? state.players[e.player]! : this.middle(state.traps.find((t) => t.id === e.trap)!);
        for (let i = 0; i < 5; i++) this.puff(at.x, at.y, 20, 1.8, '#eef2f8', 0.45, 0.2);
      }
    }
    for (const p of state.players) if (state.phase === 'race' && p.landedAt === state.tick) for (let i = 0; i < 4; i++) this.puff(p.x, p.y, 4, 1.6, '#eef2f8', 0.4, 0.17);
  }

  private middle(trap: Trap): { x: number; y: number } {
    const { cols, rows } = TRAP_SIZE[trap.kind];
    return { x: (trap.col + cols / 2) * this.track.cell, y: (trap.row + rows / 2) * this.track.cell };
  }

  private puff(x: number, y: number, z: number, speed: number, color: string, life: number, size: number): void {
    if (this.bits.length >= MAX_BITS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x: x / UNITS, y: y / UNITS, z: z / UNITS, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: Math.random() * speed, life: total, total, size: size * (0.7 + Math.random() * 0.6), color: new THREE.Color(color) });
  }

  private moveBits(dt: number): void {
    const dummy = new THREE.Object3D();
    let n = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const drag = Math.exp(-dt * 3.2);
      b.vx *= drag;
      b.vy *= drag;
      b.vz *= drag;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const k = b.life / b.total;
      dummy.position.set(b.x, b.z, b.y);
      dummy.scale.setScalar(b.size * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.5) * (1.7 - k * 0.7));
      dummy.updateMatrix();
      this.smoke.setMatrixAt(n, dummy.matrix);
      this.smoke.setColorAt(n, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = this.smoke.count = n;
    this.smoke.instanceMatrix.needsUpdate = true;
    if (this.smoke.instanceColor) this.smoke.instanceColor.needsUpdate = true;
  }

  render(frame: Frame): void {
    const dt = Math.min(frame.dt, 0.05);
    this.keepSmooth(frame.dt);
    this.marker.visible = false;
    for (const p of frame.state.players) this.poseFigure(frame, p.id, dt);
    this.poseTraps(frame);
    this.poseGhost(frame);
    this.moveBits(dt);
    this.moveCamera(frame, dt);
    this.renderer.render(this.scene, this.camera);
  }

  private moveCamera(frame: Frame, dt: number): void {
    const { view, state } = frame;
    const width = (this.track.rows * this.track.cell) / UNITS;
    const length = (this.track.cols * this.track.cell) / UNITS;
    const eye = new THREE.Vector3();
    const look = new THREE.Vector3();
    let fov = 55;
    let reach = 30;
    if (view.kind === 'plan') {
      // Cały tor ma się zmieścić w szerokości okna, więc w wąskim kamera odjeżdża.
      fov = 30;
      const half = Math.tan((fov * Math.PI) / 360) * this.camera.aspect;
      const far = (length / 2 + 2) / half;
      look.set(length / 2, 0, width / 2);
      eye.set(length / 2, far * 0.86, width / 2 + far * 0.51);
      reach = length / 2 + 4;
    } else {
      const p = state.players[view.player]!;
      const at = this.between(frame, view.player);
      const x = at.x / UNITS;
      const z = at.y / UNITS;
      if (view.kind === 'finish') {
        const podium = this.podium();
        eye.set(podium.x - 6.5, 2.6, podium.z + 1.6);
        look.set(podium.x, 1.35, podium.z);
      } else {
        // Kamera tylko trochę jeździ na boki, żeby zawsze było widać całą szerokość toru.
        const side = width / 2 + (z - width / 2) * 0.72;
        eye.set(x - 8.8, 8.6, side);
        look.set(x + 5.2, 0.4, width / 2 + (z - width / 2) * 0.8);
        if (p.finishedAt >= 0) look.x = x;
      }
    }
    const pace = !this.settled || (this.calm && view.kind === 'plan') ? 1 : 1 - Math.exp(-dt * (view.kind === 'chase' ? 9 : 5));
    this.settled = true;
    this.eye.lerp(eye, pace);
    this.look.lerp(look, pace);
    this.fov += (fov - this.fov) * pace;
    this.lift += ((view.kind === 'plan' ? frame.lift : 0) - this.lift) * pace;
    this.camera.position.copy(this.eye);
    this.camera.fov = this.fov;
    this.camera.lookAt(this.look);
    // Panel menu zasłania lewą stronę, więc przesuwamy środek obrazu w prawo.
    const { width: w, height: h } = this.size;
    this.camera.setViewOffset(w, h, (-frame.covered * w) / 2, this.lift, w, h);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    this.sun.target.position.set(this.look.x, 0, width / 2);
    this.sun.position.set(this.look.x - 16, 24, width / 2 - 18);
    const box = this.sun.shadow.camera;
    if (box.right !== reach) {
      Object.assign(box, { left: -reach, right: reach, top: Math.min(reach, 34), bottom: -Math.min(reach, 34), near: 1, far: 90 });
      box.updateProjectionMatrix();
    }
  }

  /** Tu na koniec staje zwycięzca, nawet jeśli w ostatnim biegu utknął w połowie toru. */
  private podium(): THREE.Vector3 {
    return new THREE.Vector3((this.track.finishX + 90) / UNITS, 0, (this.track.rows * this.track.cell) / 2 / UNITS);
  }

  private between(frame: Frame, id: number): Point {
    const a = frame.previous[id]!;
    const b = frame.state.players[id]!;
    // Po powrocie na start albo z rowu gracz jest nagle gdzie indziej. Wtedy nie ciągniemy go przez tor.
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 60) return { x: b.x, y: b.y, z: b.z };
    const t = frame.alpha;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
  }

  private poseFigure(frame: Frame, id: number, dt: number): void {
    const { state, time } = frame;
    const general = frame.cast[id]!;
    let slot = this.figures[id];
    if (!slot || slot.general !== general) {
      if (slot) this.scene.remove(slot.figure.root);
      slot = this.figures[id] = { figure: new Figure(this.art, general, false), general };
      this.scene.add(slot.figure.root);
    }
    const p = state.players[id]!;
    const { root } = slot.figure;
    if (frame.view.kind === 'finish') {
      const won = id === frame.view.player;
      root.visible = won;
      root.position.copy(this.podium());
      root.rotation.set(0, -Math.PI / 2, 0);
      if (won) slot.figure.pose({ loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time, dt });
      return;
    }
    root.visible = true;
    const at = this.between(frame, id);
    const stunned = state.tick < p.stunnedUntil;
    const stuck = state.tick < p.stuckUntil;
    const speed = Math.hypot(p.vx, p.vy);
    root.position.set(at.x / UNITS, at.z / UNITS, at.y / UNITS);
    root.rotation.set(0, Math.atan2(p.faceX, p.faceY), 0);
    slot.figure.pose({
      loaded: false,
      // W powietrzu nogi stoją w rozkroku, a w zasiekach przebierają w miejscu.
      speed: stuck ? 4 : p.z > 0 ? 0 : speed,
      sideSpeed: -p.vx * p.faceY + p.vy * p.faceX,
      slope: 0,
      charging: state.tick > 0 && p.shoveReadyAt - state.tick > RULES.shoveCooldownTicks - 14,
      stunned: stunned || stuck,
      stack: [],
      time: time + id * 300,
      dt,
    });
    const flop = this.flops.get(id);
    if (flop && stunned) {
      const t = (time - flop.since) / 1000;
      if (flop.how === 'ice') {
        // Leży na plecach i sunie.
        root.rotation.x = -Math.min(1, t * 7) * 1.45;
        root.position.y += Math.min(1, t * 7) * 0.45;
      } else if (flop.how !== 'shove' && !this.calm) {
        root.rotation.x -= Math.min(t * 9, Math.PI * 2);
        if (at.z > 0) root.position.y += 0.5;
      } else root.rotation.x = 0.3;
    }
    if (id !== frame.human) return;
    this.marker.visible = true;
    this.marker.position.set(root.position.x, Math.max(0, at.z / UNITS) + 3.05 + Math.sin(time / 220) * 0.08, root.position.z);
    this.marker.scale.setScalar(frame.view.kind === 'plan' ? 2.4 : 1);
  }

  private outline(kind: TrapKind, color: string): THREE.Mesh {
    const w = (TRAP_SIZE[kind].cols * this.track.cell) / UNITS;
    const d = (TRAP_SIZE[kind].rows * this.track.cell) / UNITS;
    const shape = new THREE.Shape().moveTo(-w / 2, -d / 2).lineTo(w / 2, -d / 2).lineTo(w / 2, d / 2).lineTo(-w / 2, d / 2).closePath();
    const t = 0.14;
    shape.holes.push(new THREE.Path().moveTo(-w / 2 + t, -d / 2 + t).lineTo(-w / 2 + t, d / 2 - t).lineTo(w / 2 - t, d / 2 - t).lineTo(w / 2 - t, -d / 2 + t).closePath() as THREE.Path);
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color }));
    mesh.position.y = 0.03;
    return mesh;
  }

  private poseTraps(frame: Frame): void {
    const { state } = frame;
    for (const trap of state.traps) {
      let view = this.traps.get(trap.id);
      if (!view) {
        const model = this.models[trap.kind];
        const body = model.root.clone();
        const hat = this.art.hats[frame.cast[trap.owner]!]!.clone();
        hat.position.set(...model.hat);
        hat.scale.setScalar(1.25);
        // Na torze widać czapkę od tyłu biegnącego, więc orzeł ma patrzeć na start.
        hat.rotation.y = -Math.PI / 2;
        body.add(hat);
        const root = new THREE.Group();
        const at = this.middle(trap);
        root.position.set(at.x / UNITS, 0, at.y / UNITS);
        const outline = this.outline(trap.kind, trap.owner === frame.human ? GOLD : INK);
        root.add(body, outline);
        if (trap.kind === 'kettle') root.add(this.rails.clone());
        let scorch: THREE.Mesh | null = null;
        if (trap.kind === 'mine') {
          scorch = new THREE.Mesh(new THREE.CircleGeometry(1.05, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4c4a52' }));
          scorch.position.y = 0.02;
          root.add(scorch);
        }
        view = { trap, root, body, frame: outline, scorch };
        this.traps.set(trap.id, view);
        this.scene.add(root);
      }
      // Dopóki inni biegną, świeża pułapka to tylko ramka na śniegu, bo jeszcze nie działa.
      view.body.visible = !trap.spent && (trap.round <= state.round || state.phase === 'build');
      if (view.scorch) view.scorch.visible = trap.spent;
      if (trap.kind === 'kettle') {
        const now = kettleAt(this.track, trap, state.tick).y;
        const before = kettleAt(this.track, trap, state.tick + RULES.kettlePeriod - 1).y;
        view.body.position.z = (before + (now - before) * frame.alpha - this.middle(trap).y) / UNITS;
      }
    }
  }

  private poseGhost(frame: Frame): void {
    const { aim, state } = frame;
    this.ghost.visible = aim !== null;
    this.cross.visible = false;
    if (!aim) return;
    if (this.ghostKind !== aim.kind) {
      this.ghostKind = aim.kind;
      this.ghost.clear();
      this.ghost.add(this.models[aim.kind].root.clone(), this.outline(aim.kind, GOLD));
      if (aim.kind === 'kettle') this.ghost.add(this.rails.clone());
    }
    const block = footprint(this.track, aim.kind, aim.col, aim.row);
    const { cell } = this.track;
    const lift = 0.06 + (this.calm ? 0 : Math.abs(Math.sin(frame.time / 200)) * 0.25);
    this.ghost.position.set(((block.col + block.cols / 2) * cell) / UNITS, lift, ((block.row + block.rows / 2) * cell) / UNITS);
    this.cross.visible = !canBuild(this.track, state.traps, block);
    this.cross.position.set(this.ghost.position.x, 2.2, this.ghost.position.z);
  }
}

export const generalOf = (cast: readonly number[], player: number) => GENERALS[cast[player]!]!;
