import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Quality } from '../../ui/quality.ts';
import { glow } from '../../ui/yard.ts';
import { BITS, LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { KINDS } from '../data/things.ts';
import { footAt, isHidden, modelAt, seekerOf } from '../sim/junk.ts';
import { sightOf, stashOf } from '../sim/stash.ts';
import type { GameEvent, JunkState, Player } from '../sim/types.ts';
import { bootModel, hallModel, rackModel, shotgunModel, thingModel } from './models.ts';

type Mode = 'menu' | 'win' | 'photo' | 'gun' | 'behind' | 'show';
type Man = { plain: Figure; armed: Figure; boots: THREE.Object3D[]; walked: number; yaw: number; yell: number };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color; soft: boolean };
type Wobble = { since: number; x: number; y: number };

const MAX_BITS = 320;
const MAX_MEN = 8;
const { eye: EYE } = RULES.seeker;
const { w: W, h: H } = RULES.hall;
const WHO = 1000;
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

/** Magazyn, graty, generałowie i trzy sposoby patrzenia: z góry, z oczu kwatermistrza i zza grata. */
export class World {
  readonly art = new Art();
  calm = false;
  /** Dokąd patrzy gracz. Ustawia to sterowanie przed każdą klatką. */
  yaw = Math.PI / 2;
  pitch = -0.1;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.05, 70);
  private readonly hall = hallModel();
  private readonly racks = new THREE.Group();
  /** Każdy rodzaj grata to jedna partia brył. Przebrani generałowie są w tej samej partii, więc niczym się nie różnią. */
  private readonly kinds: THREE.InstancedMesh[][];
  private readonly used: number[] = [];
  private readonly outlines: THREE.Mesh[];
  private readonly ring = new THREE.Group();
  private readonly gun = new THREE.Group();
  private readonly flash = glow('#ffd58a', 0.9);
  private readonly dust: THREE.InstancedMesh;
  private readonly bits: Bit[] = [];
  private readonly wobbles = new Map<number, Wobble>();
  private men: Man[] = [];
  private stash = -1;
  private mode: Mode | null = null;
  private readonly eye = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private covered = 0;
  private shake = 0;
  private recoil = 0;
  private bob = 0;
  private back = 3;
  private size = { width: 1, height: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.dark);
    // Dach nie rzuca cienia, więc światło wpada jak przez świetlik.
    const sun = new THREE.DirectionalLight('#fff0d2', 2.5);
    sun.position.set(6, 15, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 12, bottom: -12, near: 2, far: 34 });
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0008;
    this.quality = new Quality(this.renderer, [sun]);

    this.kinds = KINDS.map((k, kind) => {
      const model = thingModel(kind);
      return model.children.map((child) => {
        const { geometry, material, castShadow } = child as THREE.Mesh;
        const mesh = new THREE.InstancedMesh(geometry, material as THREE.Material, k.count[1] + MAX_MEN);
        mesh.castShadow = mesh.receiveShadow = castShadow;
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        return mesh;
      });
    });
    const gold = new THREE.MeshBasicMaterial({ color: LOOK.gold, side: THREE.BackSide });
    this.outlines = this.kinds.map(([mesh], kind) => {
      const outline = new THREE.Mesh(mesh!.geometry, gold);
      // Obwódka rośnie od środka grata, a nie od ziemi.
      outline.geometry = mesh!.geometry.clone().translate(0, -KINDS[kind]!.h / 2, 0).scale(1.12, 1.07, 1.12).translate(0, KINDS[kind]!.h / 2, 0);
      outline.visible = false;
      this.scene.add(outline);
      return outline;
    });
    const flat = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LOOK.gold, transparent: true, opacity: 0.75, depthWrite: false }));
    flat.position.y = 0.02;
    this.ring.add(flat);
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), MAX_BITS);
    this.dust.frustumCulled = false;
    this.dust.count = 0;
    this.dust.setColorAt(0, new THREE.Color());
    this.flash.position.set(0, 0.03, -0.84);
    this.flash.visible = false;
    this.gun.add(shotgunModel(), this.flash);
    this.camera.add(this.gun);
    this.scene.add(sun, new THREE.HemisphereLight('#eaf4ff', '#a99a82', 1.9), this.hall.root, this.racks, this.ring, this.dust, this.camera);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[]): void {
    for (const man of this.men) this.scene.remove(man.plain.root, man.armed.root, ...man.boots);
    this.art.refresh();
    this.men = cast.map((general) => {
      const [plain, armed] = [new Figure(this.art, general, false), new Figure(this.art, general)];
      const boots = [bootModel(), bootModel()];
      this.scene.add(plain.root, armed.root, ...boots);
      return { plain, armed, boots, walked: 0, yaw: Math.PI / 2, yell: 0 };
    });
    this.bits.length = 0;
    this.wobbles.clear();
    this.stash = -1;
    this.mode = null;
  }

  private lay(state: JunkState): void {
    if (state.stash === this.stash) return;
    this.stash = state.stash;
    for (const rack of this.racks.children) for (const mesh of rack.children) (mesh as THREE.Mesh).geometry.dispose();
    this.racks.clear();
    stashOf(state.stash).racks.forEach((rack, i) => this.racks.add(rackModel(rack, 11 + i * 7 + (state.stash % 89))));
    this.wobbles.clear();
    this.bits.length = 0;
  }

  onEvents(events: readonly GameEvent[], state: JunkState, human: number): void {
    for (const e of events) {
      if (e.type === 'shot') {
        const p = state.players[e.player]!;
        const [x, y, z] = [p.x + p.lookX * e.far, EYE + p.tilt * e.far, p.y + p.lookY * e.far];
        for (let i = 0; i < 9; i++) this.spray(x, Math.max(0.05, y), z, 1.8, LOOK.smoke, 0.1, true);
        if (e.player === human) this.recoil = 1;
        else for (let i = 0; i < 6; i++) this.spray(p.x + p.lookX * 0.9, 1.3, p.y + p.lookY * 0.9, 1.2, LOOK.smoke, 0.12, true);
      }
      if (e.type === 'wrong') {
        const t = stashOf(state.stash).things[e.thing]!;
        this.burst(t.x, t.y, t.kind);
      }
      if (e.type === 'found') {
        const p = state.players[e.whom]!;
        for (let i = 0; i < 26; i++) this.spray(p.x, 0.4 + Math.random() * 0.8, p.y, 3.4, i % 2 ? LOOK.gold : LOOK.smoke, 0.1, i % 2 === 0);
        if (e.whom === human) this.shake = 1;
      }
      if (e.type === 'pellet' && e.whom === human) this.shake = 0.8;
      if (e.type === 'change') {
        const p = state.players[e.player]!;
        if (state.phase === 'hide' && human === seekerOf(state)) continue;
        for (let i = 0; i < 12; i++) this.spray(p.x, 0.3 + Math.random() * 0.7, p.y, 1.8, LOOK.smoke, 0.16, true);
      }
      if (e.type === 'kick') {
        const p = state.players[e.player]!;
        const at = e.whom >= 0 ? state.players[e.whom]! : stashOf(state.stash).things[e.thing]!;
        const far = Math.hypot(at.x - p.x, at.y - p.y) || 1;
        this.wobbles.set(e.whom >= 0 ? WHO + e.whom : e.thing, { since: state.tick, x: (at.x - p.x) / far, y: (at.y - p.y) / far });
        for (let i = 0; i < 5; i++) this.spray(at.x, 0.2, at.y, 1.6, LOOK.smoke, 0.11, true);
      }
      if (e.type === 'noise') this.men[e.player]!.yell = 1;
      if (e.type === 'show' && state.phase === 'show') state.players.forEach((p, id) => isHidden(state, id) && Array.from({ length: 14 }, () => this.spray(p.x, 0.3 + Math.random() * 0.9, p.y, 2.4, LOOK.smoke, 0.17, true)));
    }
  }

  private burst(x: number, z: number, kind: number): void {
    for (let i = 0; i < 24; i++) this.spray(x, 0.15 + Math.random() * KINDS[kind]!.h, z, 4, BITS[kind]!, 0.09, false);
    for (let i = 0; i < 9; i++) this.spray(x, 0.4, z, 1.6, LOOK.smoke, 0.2, true);
  }

  private spray(x: number, y: number, z: number, speed: number, color: string, size: number, cloud: boolean): void {
    if (this.bits.length >= MAX_BITS) this.bits.shift();
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.25 + Math.random() * 0.75);
    const total = cloud ? 0.5 + Math.random() * 0.4 : 0.8 + Math.random() * 0.6;
    this.bits.push({ x, y, z, vx: Math.cos(a) * v, vy: cloud ? Math.random() * 0.8 : 1.5 + Math.random() * 3, vz: Math.sin(a) * v, life: total, total, size: size * (0.6 + Math.random() * 0.9), color: new THREE.Color(color), soft: cloud });
  }

  /** Miejsce w magazynie na ekranie, w pikselach. Null, gdy jest za plecami. */
  spot(x: number, y: number, up: number): { x: number; y: number } | null {
    const v = new THREE.Vector3(x, up, y).applyMatrix4(this.camera.matrixWorldInverse);
    if (v.z > -0.1) return null;
    v.applyMatrix4(this.camera.projectionMatrix);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height };
  }

  /** Czy z miejsca gracza widać ten punkt nad regałami. Z góry widać wszystko. */
  sees(state: JunkState, x: number, y: number): boolean {
    return this.mode !== 'gun' && this.mode !== 'behind' ? true : sightOf(stashOf(state.stash).racks, this.eye.x, this.eye.z, x, y) === 1;
  }

  render({ state, alpha, time, dt, eye, winner, covered }: Look<JunkState>): void {
    this.lay(state);
    const seeker = seekerOf(state);
    const over = state.phase === 'show' || state.phase === 'over';
    const mode: Mode = winner >= 0 ? 'win' : eye < 0 ? 'menu' : over ? 'show' : eye !== seeker ? 'behind' : state.phase === 'hide' ? 'photo' : 'gun';
    const now = state.tick + (state.phase === 'over' ? 0 : alpha);
    const back = (alpha - 1) / 60;
    const at = (p: Player) => ({ x: p.x + p.vx * back, y: p.y + p.vy * back });
    this.used.length = 0;
    KINDS.forEach(() => this.used.push(0));
    const { things } = stashOf(state.stash);
    things.forEach((t, i) => state.gone.includes(i) || this.place(t.kind, t.x, t.y, Math.atan2(t.dirX, t.dirY), 0, 0, i, now));
    this.people(state, at, now, time, dt, mode, eye, winner);
    this.kinds.forEach((list, kind) => list.forEach((mesh) => {
      mesh.count = this.used[kind]!;
      mesh.instanceMatrix.needsUpdate = true;
    }));
    this.pointOut(state, eye, mode, at, now);
    this.scatter(dt);
    this.shoot(state, at, mode, eye, winner, covered, time, dt);
    this.hall.lid.visible = mode === 'gun' || mode === 'behind';
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private readonly dummy = new THREE.Object3D();
  /** Stawia grat. Kopnięty chwieje się tak samo, czy jest prawdziwy, czy ktoś w nim siedzi. */
  private place(kind: number, x: number, y: number, yaw: number, up: number, roll: number, key: number, now: number): void {
    const { dummy } = this;
    dummy.position.set(x, up, y);
    dummy.rotation.set(0, yaw, 0);
    const wobble = this.wobbles.get(key);
    const since = wobble ? (now - wobble.since) / 60 : 9;
    if (since < 0.7 && wobble) {
      const lean = Math.sin(since * 15) * 0.32 * (1 - since / 0.7);
      dummy.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(wobble.y, 0, -wobble.x), lean));
      dummy.position.y += Math.max(0, Math.sin(since * 9)) * 0.07 * (1 - since / 0.7);
    }
    if (roll) dummy.rotateZ(roll);
    dummy.updateMatrix();
    const index = this.used[kind]!++;
    for (const mesh of this.kinds[kind]!) mesh.setMatrixAt(index, dummy.matrix);
  }

  private people(state: JunkState, at: (p: Player) => { x: number; y: number }, now: number, time: number, dt: number, mode: Mode, eye: number, winner: number): void {
    const seeker = seekerOf(state);
    const shown = state.phase === 'show' || state.phase === 'over';
    this.men.forEach((man, id) => {
      const p = state.players[id]!;
      const { x, y } = at(p);
      const speed = Math.hypot(p.vx, p.vy);
      const disguised = p.kind >= 0 && !shown;
      // Kwatermistrz czeka za drzwiami, a na zdjęciu sprzed inwentaryzacji nie ma nikogo.
      const away = mode === 'photo' || (id === seeker && state.phase === 'hide') || (mode === 'gun' && id === eye) || (mode === 'win' && id !== winner);
      const figure = id === seeker ? man.armed : man.plain;
      (id === seeker ? man.plain : man.armed).root.visible = false;
      figure.root.visible = !away && !disguised;
      const moving = disguised && speed > 0.25 && !away;
      man.yell = Math.max(0, man.yell - dt * 2.6);
      if (disguised && !away) {
        man.walked += dt * speed * 5.5;
        // Podniesiony grat kołysze się na boki.
        this.place(p.kind, x, y, Math.atan2(p.dirX, p.dirY), moving ? 0.13 + Math.abs(Math.sin(man.walked)) * 0.05 : 0, moving ? Math.sin(man.walked) * 0.07 : 0, WHO + id, now);
      }
      man.boots.forEach((boot, i) => {
        boot.visible = moving;
        if (!moving) return;
        const s = i ? 1 : -1;
        const yaw = Math.atan2(p.vx, p.vy);
        const stride = Math.sin(man.walked) * s;
        boot.position.set(x + Math.cos(yaw) * 0.13 * s + Math.sin(yaw) * stride * 0.17, Math.max(0, Math.cos(man.walked) * s) * 0.09, y - Math.sin(yaw) * 0.13 * s + Math.cos(yaw) * stride * 0.17);
        boot.rotation.y = yaw;
      });
      if (!figure.root.visible) return;
      const front = mode === 'win' || shown ? 0 : Math.atan2(p.lookX, p.lookY);
      man.yaw += Math.atan2(Math.sin(front - man.yaw), Math.cos(front - man.yaw)) * (dt ? soft(dt, 16) : 1);
      const joy = mode === 'win' || (shown && p.foundAt < 0 && id !== seeker) ? Math.abs(Math.sin(time / 180 + id)) * 0.22 : 0;
      figure.root.position.set(x, joy, y);
      figure.root.rotation.y = man.yaw;
      const side = -(p.vx * Math.cos(man.yaw) - p.vy * Math.sin(man.yaw));
      figure.pose({ loaded: true, speed: shown ? 0 : speed, sideSpeed: shown ? 0 : side, forward: p.vx * Math.sin(man.yaw) + p.vy * Math.cos(man.yaw), slope: id === seeker ? p.tilt : 0, charging: false, stunned: !shown && now < p.stunUntil, stack: [], time: time + id * 300, dt });
    });
  }

  /** Obwódka na gracie, na który zadziała kliknięcie, i kółko pod własnym. */
  private pointOut(state: JunkState, eye: number, mode: Mode, at: (p: Player) => { x: number; y: number }, now: number): void {
    for (const outline of this.outlines) outline.visible = false;
    this.ring.visible = false;
    if (mode !== 'behind') return;
    const me = state.players[eye]!;
    const spot = at(me);
    this.ring.visible = true;
    this.ring.position.set(spot.x, 0, spot.y);
    if (now < me.readyAt) return;
    const { things } = stashOf(state.stash);
    let target: { x: number; y: number; dirX: number; dirY: number; kind: number } | null = null;
    if (me.foundAt >= 0) {
      const { thing, whom } = footAt(state, eye);
      target = whom >= 0 ? { ...state.players[whom]!, ...at(state.players[whom]!) } : (things[thing] ?? null);
    } else {
      const like = modelAt(state, eye);
      if (like >= 0 && things[like]!.kind !== me.kind) target = things[like]!;
    }
    if (!target) return;
    const outline = this.outlines[target.kind]!;
    outline.visible = true;
    outline.position.set(target.x, 0, target.y);
    outline.rotation.y = Math.atan2(target.dirX, target.dirY);
  }

  private scatter(dt: number): void {
    const { dummy } = this;
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.life -= dt;
      if (b.life <= 0) {
        this.bits.splice(i, 1);
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.soft) {
        const slow = Math.exp(-dt * 3);
        b.vx *= slow;
        b.vz *= slow;
      } else {
        b.vy -= 13 * dt;
        if (b.y < b.size && b.vy < 0) Object.assign(b, { y: b.size, vy: -b.vy * 0.35, vx: b.vx * 0.6, vz: b.vz * 0.6 });
      }
    }
    this.bits.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.life * 7, b.life * 5, 0);
      dummy.scale.setScalar(b.size * (b.soft ? (0.5 + (1 - b.life / b.total)) * Math.min(1, (b.life / b.total) * 3) : Math.min(1, b.life * 4)));
      dummy.updateMatrix();
      this.dust.setMatrixAt(i, dummy.matrix);
      this.dust.setColorAt(i, b.color);
    });
    dummy.scale.setScalar(1);
    this.dust.count = this.bits.length;
    this.dust.instanceMatrix.needsUpdate = true;
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true;
  }

  private shoot(state: JunkState, at: (p: Player) => { x: number; y: number }, mode: Mode, eye: number, winner: number, covered: number, time: number, dt: number): void {
    const { camera } = this;
    const { width, height } = this.size;
    const fresh = mode !== this.mode;
    this.mode = mode;
    this.recoil *= Math.exp(-dt * 9);
    this.shake *= Math.exp(-dt * 5);
    this.gun.visible = mode === 'gun';
    let fov = 60;
    if (mode === 'gun') {
      const me = state.players[eye]!;
      const { x, y } = at(me);
      const speed = Math.hypot(me.vx, me.vy);
      this.bob += dt * speed * 2.1;
      const sway = this.calm ? 0 : Math.min(1, speed / 4);
      this.eye.set(x, EYE + Math.sin(this.bob * 2) * 0.022 * sway, y);
      camera.position.copy(this.eye);
      camera.rotation.set(this.pitch + (this.calm ? 0 : this.recoil * 0.045), this.yaw + Math.PI, 0, 'YXZ');
      this.gun.position.set(0.17 + Math.sin(this.bob) * 0.012 * sway, -0.19 + Math.abs(Math.cos(this.bob)) * 0.012 * sway, -0.2 + this.recoil * 0.11);
      this.gun.rotation.set(this.recoil * 0.16, 0.035, 0);
      this.flash.visible = this.recoil > 0.6;
      fov = 66;
    } else {
      const from = new THREE.Vector3();
      const to = new THREE.Vector3();
      if (mode === 'behind') {
        const { x, y } = at(state.players[eye]!);
        // Kamera krąży wokół grata i nie wchodzi w regały ani w ściany.
        // Za generałem jest wyżej niż za gratem, bo generał zasłania to, co kopie.
        const tall = state.players[eye]!.foundAt >= 0 ? 0.6 : 0;
        const lift = Math.max(0.06, Math.min(1.25, 0.5 + tall * 0.3 - this.pitch * 0.9));
        const [dx, dz] = [-Math.sin(this.yaw) * Math.cos(lift), -Math.cos(this.yaw) * Math.cos(lift)];
        const { racks } = stashOf(state.stash);
        const most = Math.min(3.9, dx ? ((dx > 0 ? W : -W) - x) / dx - 0.25 / Math.abs(dx) : 9, dz ? ((dz > 0 ? H : -H) - y) / dz - 0.25 / Math.abs(dz) : 9);
        const seen = sightOf(racks, x, y, x + dx * 3.7, y + dz * 3.7);
        const room = Math.max(0.7, seen < 1 ? Math.min(most, seen * 3.7 - 0.25) : most);
        this.back += (room - this.back) * (fresh || room < this.back ? 1 : soft(dt, 5));
        from.set(x + dx * this.back, 0.75 + tall + Math.sin(lift) * 3.5 * Math.max(0.55, this.back / 3.5), y + dz * this.back);
        to.set(x + Math.sin(this.yaw) * 1.6, 0.85 + tall * 0.6, y + Math.cos(this.yaw) * 1.6);
      } else if (mode === 'win') {
        const { x, y } = state.players[winner]!;
        from.set(x + Math.sin(time / 3000) * 0.8, 1.9, Math.min(H + 3, y + 5));
        to.set(x, 1.05, y);
        fov = 40;
      } else {
        const tilt = mode === 'photo' ? 0.1 : mode === 'show' ? 0.5 : 0.72;
        fov = 38;
        const span = Math.tan((fov * Math.PI) / 360) * 2;
        // Na zdjęciu po lewej leży spis, a dookoła jest ramka, więc magazyn musi się zmieścić w tym, co zostało.
        const edge = mode === 'photo' ? { left: 300, right: 40, top: 84, bottom: 74 } : { left: 8, right: 8, top: 74, bottom: 14 };
        const [wide, high] = [width - edge.left - edge.right, height - edge.top - edge.bottom];
        const scale = Math.max(4, Math.min(wide / (2 * W + 1.2), high / (2 * H + 0.4))) * (mode === 'menu' ? 1.08 : mode === 'show' ? 0.98 : 1);
        const far = height / scale / span;
        const slide = mode === 'menu' ? 0 : (edge.right - edge.left) / 2 / scale;
        const down = (edge.bottom - edge.top) / 2 / scale;
        const turn = mode === 'menu' && !this.calm ? Math.sin(time / 7000) * 0.35 : 0;
        from.set(slide + Math.sin(turn) * Math.sin(tilt) * far, Math.cos(tilt) * far, Math.cos(turn) * Math.sin(tilt) * far + down);
        to.set(slide, 0, down);
      }
      const k = fresh || !dt ? 1 : mode === 'behind' ? soft(dt, 22) : soft(dt, 5);
      this.eye.lerp(from, k);
      this.aim.lerp(to, k);
      camera.position.copy(this.eye);
      if (!this.calm) camera.position.y += Math.sin(time / 15) * this.shake * 0.12;
      camera.up.set(0, 1, 0);
      camera.lookAt(this.aim);
    }
    camera.fov = fov;
    this.covered += (covered - this.covered) * (dt ? soft(dt, 6) : 1);
    if (this.covered > 0.002) camera.setViewOffset(width, height, (-this.covered * width) / 2, 0, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
