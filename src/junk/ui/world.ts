import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { cheer } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { glow } from '../../ui/yard.ts';
import { BITS, LOOK, THEMES } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { DARK, KINDS, LOOT, MORE, PLACES } from '../data/things.ts';
import { isHidden, isOut, modelAt, palAt, seekersOf, seeks } from '../sim/junk.ts';
import { bigOf, placeOf, roomOfStash, sightOf, stashOf } from '../sim/stash.ts';
import type { GameEvent, JunkState, Player } from '../sim/types.ts';
import { bootModel, hallModel, prizeModel, rackModel, shotgunModel, thingModel, type Hall } from './models.ts';

type Mode = 'menu' | 'photo' | 'gun' | 'behind' | 'show';
type Man = { plain: Figure; armed: Figure; boots: THREE.Object3D[]; walked: number; yaw: number; yell: number };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color; soft: boolean };
type Wobble = { since: number; x: number; y: number };

const MAX_BITS = 320;
const MAX_MEN = 16;
const MAX_LOOT = 20;
const { eye: EYE } = RULES.seeker;
const WHO = 1000;
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

/** Latarka kwatermistrza, gdy nie ma prądu: światło i smuga, którą widzą schowani. */
type Torch = { light: THREE.SpotLight; beam: THREE.Mesh };

/** Sala, graty, łup, generałowie i trzy sposoby patrzenia: z góry, z oczu kwatermistrza i zza grata. */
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
  /** Sale buduje się przy pierwszym wejściu. Numer to miejsce z `PLACES`, a dla dużej sali jeszcze o tyle dalej, ile jest miejsc. */
  private readonly halls: (Hall | undefined)[] = [];
  private hall: Hall;
  private site = -1;
  private big = 0;
  private readonly sun = new THREE.DirectionalLight('#fff0d2', 2.5);
  private readonly sky = new THREE.HemisphereLight('#eaf4ff', '#a99a82', 1.9);
  private readonly torches: Torch[];
  private readonly prizes: THREE.InstancedMesh[][];
  private readonly rings: THREE.InstancedMesh;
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
    const { sun } = this;
    sun.position.set(6, 15, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0008;
    this.quality = new Quality(this.renderer, [sun]);

    const many = (model: THREE.Group, most: number) => model.children.map((child) => {
      const { geometry, material, castShadow } = child as THREE.Mesh;
      const mesh = new THREE.InstancedMesh(geometry, material as THREE.Material, most);
      mesh.castShadow = mesh.receiveShadow = castShadow;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return mesh;
    });
    this.kinds = KINDS.map((_, kind) => many(thingModel(kind), Math.ceil(Math.max(...PLACES.map((place) => place.counts[kind]![1])) * MORE) + MAX_MEN));
    this.prizes = LOOT.map((_, kind) => many(prizeModel(kind), MAX_LOOT));
    this.rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.26, 0.33, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LOOK.gold, transparent: true, opacity: 0.85, depthWrite: false }), MAX_LOOT);
    this.rings.frustumCulled = false;
    this.torches = Array.from({ length: RULES.seekers(RULES.maxPlayers) }, () => {
      const light = new THREE.SpotLight('#ffe9b8', 95, 17, 0.44, 0.55, 1.5);
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.camera.near = 0.3;
      light.shadow.bias = -0.002;
      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.75, 5, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 2.5), new THREE.MeshBasicMaterial({ color: '#ffe9b8', transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      light.visible = beam.visible = false;
      this.scene.add(light, light.target, beam);
      return { light, beam };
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
    this.hall = this.enter(0, 0);
    this.scene.add(sun, this.sky, this.racks, this.ring, this.rings, this.dust, this.camera);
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
    this.glances.reset();
  }
  private readonly glances = new Glances();

  /** Pokazuje salę, w której jest ta runda, i zmienia światło. */
  private enter(site: number, big: number): Hall {
    if (site === this.site && big === this.big) return this.hall;
    if (this.site >= 0) this.hall.root.visible = false;
    this.site = site;
    this.big = big;
    const own = site + big * PLACES.length;
    let hall = this.halls[own];
    if (!hall) this.scene.add((hall = this.halls[own] = hallModel(site, big)).root);
    const k = big ? 1.3 : 1;
    Object.assign(this.sun.shadow.camera, { left: -15 * k, right: 15 * k, top: 12 * k, bottom: -12 * k, near: 2, far: 34 * k }).updateProjectionMatrix();
    hall.root.visible = true;
    const look = THEMES[site]!;
    this.sun.color.set(look.sun);
    this.sun.intensity = look.sunlight;
    this.sky.color.set(look.sky);
    this.sky.groundColor.set(look.ground);
    this.sky.intensity = look.fill;
    this.scene.background = new THREE.Color(look.back);
    return hall;
  }

  private lay(state: JunkState): void {
    if (state.stash === this.stash) return;
    this.stash = state.stash;
    this.hall = this.enter(placeOf(state.stash), bigOf(state.stash));
    for (const rack of this.racks.children) for (const mesh of rack.children) (mesh as THREE.Mesh).geometry.dispose();
    this.racks.clear();
    stashOf(state.stash).racks.forEach((rack, i) => this.racks.add(rackModel(rack, 11 + i * 7 + (state.stash % 89), THEMES[this.site]!.shelves)));
    this.wobbles.clear();
    this.bits.length = 0;
  }

  onEvents(events: readonly GameEvent[], state: JunkState, human: number): void {
    for (const e of events) {
      if (e.type === 'shot') {
        const p = state.players[e.player]!;
        this.men[e.player]!.armed.act('shoot', state.tick);
        const [x, y, z] = [p.x + p.lookX * e.far, EYE + p.tilt * e.far, p.y + p.lookY * e.far];
        for (let i = 0; i < 9; i++) this.spray(x, Math.max(0.05, y), z, 1.8, LOOK.smoke, 0.1, true);
        if (e.player === human) this.recoil = 1;
        else for (let i = 0; i < 6; i++) this.spray(p.x + p.lookX * 0.9, 1.3, p.y + p.lookY * 0.9, 1.2, LOOK.smoke, 0.12, true);
      }
      if (e.type === 'wrong') {
        const t = stashOf(state.stash).things[e.thing]!;
        this.burst(t.x, t.y, t.kind);
      }
      if (e.type === 'found' || e.type === 'pellet') {
        const shooter = state.players[e.player]!;
        const man = this.men[e.whom]!;
        const found = e.type === 'found';
        (found ? man.plain : man.armed).receiveHit(state.tick, shooter.lookX, shooter.lookY, found ? 0.92 : 0.5);
      }
      if (e.type === 'wrong') this.men[e.player]!.armed.feel('anger', 1.5);
      if (e.type === 'found') {
        this.men[e.player]!.armed.feel('joy', 1.8);
        const p = state.players[e.whom]!;
        for (let i = 0; i < 26; i++) this.spray(p.x, 0.4 + Math.random() * 0.8, p.y, 3.4, i % 2 ? LOOK.gold : LOOK.smoke, 0.1, i % 2 === 0);
        if (e.whom === human) this.shake = 1;
      }
      if (e.type === 'pellet' && e.whom === human) this.shake = 0.8;
      if (e.type === 'change') {
        const p = state.players[e.player]!;
        if (state.phase === 'hide' && seeks(state, human)) continue;
        for (let i = 0; i < 12; i++) this.spray(p.x, 0.3 + Math.random() * 0.7, p.y, 1.8, LOOK.smoke, 0.16, true);
      }
      if (e.type === 'kick') {
        const p = state.players[e.player]!;
        const at = state.players[e.whom]!;
        const far = Math.hypot(at.x - p.x, at.y - p.y) || 1;
        this.wobbles.set(WHO + e.whom, { since: state.tick, x: (at.x - p.x) / far, y: (at.y - p.y) / far });
        for (let i = 0; i < 5; i++) this.spray(at.x, 0.2, at.y, 1.6, LOOK.smoke, 0.11, true);
        if (e.whom === human) this.shake = 0.5;
      }
      if (e.type === 'noise') this.men[e.player]!.yell = 1;
      if (e.type === 'pick') {
        const p = state.players[e.player]!;
        for (let i = 0; i < 8; i++) this.spray(p.x, 0.15, p.y, 1.4, LOOK.gold, 0.05, false);
      }
      if (e.type === 'out') {
        const at = roomOfStash(state.stash).exits[e.exit]!;
        for (let i = 0; i < 20; i++) this.spray(at.x, 1 + Math.random() * 0.6, at.y, 2.6, i % 3 ? LOOK.gold : LOOK.smoke, 0.07, i % 3 === 0);
      }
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

  render({ state, alpha, time, dt, eye }: Look<JunkState>): void {
    this.lay(state);
    const over = state.phase === 'show' || state.phase === 'over';
    const mode: Mode = eye < 0 ? 'menu' : over ? 'show' : !seeks(state, eye) ? 'behind' : state.phase === 'hide' ? 'photo' : 'gun';
    const now = state.tick + (state.phase === 'over' ? 0 : alpha);
    const back = (alpha - 1) / 60;
    const at = (p: Player) => ({ x: p.x + p.vx * back, y: p.y + p.vy * back });
    this.used.length = 0;
    KINDS.forEach(() => this.used.push(0));
    const { things } = stashOf(state.stash);
    things.forEach((t, i) => state.gone.includes(i) || this.stand(t.kind, t.x, t.y, Math.atan2(t.dirX, t.dirY), 0, 0, i, now));
    this.people(state, at, now, time, dt, mode, eye);
    this.kinds.forEach((list, kind) => list.forEach((mesh) => {
      mesh.count = this.used[kind]!;
      mesh.instanceMatrix.needsUpdate = true;
    }));
    this.pointOut(state, eye, mode, at, now);
    this.lootOn(state, mode, now, time);
    this.lights(state, at, mode, eye);
    this.scatter(dt);
    this.shoot(state, at, mode, eye, time, dt);
    this.hall.lid.visible = mode === 'gun' || mode === 'behind';
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private readonly dummy = new THREE.Object3D();
  /** Stawia grat. Kopnięty chwieje się tak samo, czy jest prawdziwy, czy ktoś w nim siedzi. */
  private stand(kind: number, x: number, y: number, yaw: number, up: number, roll: number, key: number, now: number): void {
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

  private people(state: JunkState, at: (p: Player) => { x: number; y: number }, now: number, time: number, dt: number, mode: Mode, eye: number): void {
    const shown = state.phase === 'show' || state.phase === 'over';
    // W czasie szukania twarz pilnującego mówi, gdzie celuje, więc rozgląda się dopiero po rundzie.
    const faces = this.men.map((man, id) => (seeks(state, id) ? man.armed : man.plain));
    if (shown) this.glances.update(faces, dt, { range: 5 });
    else for (const figure of faces) figure.look = null;
    this.men.forEach((man, id) => {
      const p = state.players[id]!;
      const { x, y } = at(p);
      const speed = Math.hypot(p.vx, p.vy);
      const disguised = p.kind >= 0 && !shown;
      const boss = seeks(state, id);
      // Kwatermistrze czekają za drzwiami, znaleziony za oknem, a na zdjęciu sprzed inwentaryzacji nie ma nikogo.
      const away = mode === 'photo' || (boss && state.phase === 'hide') || (mode === 'gun' && id === eye) || isOut(state, id);
      const figure = boss ? man.armed : man.plain;
      (boss ? man.plain : man.armed).root.visible = false;
      figure.root.visible = !away && !disguised;
      const moving = disguised && speed > 0.25 && !away;
      man.yell = Math.max(0, man.yell - dt * 2.6);
      if (disguised && !away) {
        man.walked += dt * speed * 5.5;
        // Podniesiony grat kołysze się na boki.
        this.stand(p.kind, x, y, Math.atan2(p.dirX, p.dirY), moving ? 0.13 + Math.abs(Math.sin(man.walked)) * 0.05 : 0, moving ? Math.sin(man.walked) * 0.07 : 0, WHO + id, now);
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
      const front = shown ? 0 : Math.atan2(p.lookX, p.lookY);
      man.yaw += Math.atan2(Math.sin(front - man.yaw), Math.cos(front - man.yaw)) * (dt ? soft(dt, 16) : 1);
      const joy = shown && p.gained > 0 ? Math.abs(Math.sin(time / 180 + id)) * 0.22 : 0;
      figure.root.position.set(x, joy, y);
      figure.root.rotation.y = man.yaw;
      const side = -(p.vx * Math.cos(man.yaw) - p.vy * Math.sin(man.yaw));
      figure.pose({ loaded: true, calm: this.calm, act: figure.actAt(now), hands: shown && p.gained > 0 ? cheer(time / 1000 + id, this.calm) : undefined, mood: shown ? (p.gained > 0 ? { kind: 'joy' } : { kind: 'tired', power: 0.7 }) : !boss ? { kind: 'fear' } : undefined, hit: shown ? undefined : figure.hitAt(now),
        stunLeft: shown ? 0 : Math.max(0, p.stunUntil - now), speed: shown ? 0 : speed, sideSpeed: shown ? 0 : side, forward: p.vx * Math.sin(man.yaw) + p.vy * Math.cos(man.yaw), slope: boss ? p.tilt : 0, charging: false, stunned: !shown && now < p.stunUntil, stack: [], time: time + id * 300, dt });
    });
  }

  /** Obwódka na gracie, na który zadziała kliknięcie, i kółko pod własnym. */
  private pointOut(state: JunkState, eye: number, mode: Mode, at: (p: Player) => { x: number; y: number }, now: number): void {
    for (const outline of this.outlines) outline.visible = false;
    this.ring.visible = false;
    if (mode !== 'behind' || isOut(state, eye)) return;
    const me = state.players[eye]!;
    const spot = at(me);
    this.ring.visible = true;
    this.ring.position.set(spot.x, 0, spot.y);
    if (now < me.readyAt) return;
    const { things } = stashOf(state.stash);
    let target: { x: number; y: number; dirX: number; dirY: number; kind: number } | null = null;
    const pal = palAt(state, eye);
    if (me.foundAt >= 0) return;
    if (pal >= 0) target = { ...state.players[pal]!, ...at(state.players[pal]!) };
    else {
      const like = modelAt(state, eye);
      if (like >= 0 && things[like]!.kind !== me.kind) target = things[like]!;
    }
    if (!target) return;
    const outline = this.outlines[target.kind]!;
    outline.visible = true;
    outline.position.set(target.x, 0, target.y);
    outline.rotation.y = Math.atan2(target.dirX, target.dirY);
  }

  /** Łup leży na podłodze. Schowani widzą przy nim złote kółko, a kwatermistrz tylko to, co leży. */
  private lootOn(state: JunkState, mode: Mode, now: number, time: number): void {
    const { dummy } = this;
    const used = LOOT.map(() => 0);
    let rings = 0;
    for (const l of state.loot.slice(0, MAX_LOOT)) {
      // Nowa rzecz wyrasta z podłogi, zamiast pojawić się znikąd.
      const grown = Math.max(0, Math.min(1, (now - l.at + 20) / 20));
      if (!grown) continue;
      dummy.position.set(l.x, 0, l.y);
      dummy.rotation.set(0, l.x * 7 + l.y * 3, 0);
      dummy.scale.setScalar(grown);
      dummy.updateMatrix();
      const at = used[l.kind]!++;
      for (const mesh of this.prizes[l.kind]!) mesh.setMatrixAt(at, dummy.matrix);
      dummy.position.y = 0.025;
      dummy.scale.setScalar(grown * (this.calm ? 1 : 1 + Math.sin(time / 260 + l.x) * 0.09) * (l.kind === 2 ? 1.25 : 1));
      dummy.updateMatrix();
      this.rings.setMatrixAt(rings++, dummy.matrix);
    }
    dummy.scale.setScalar(1);
    this.prizes.forEach((list, kind) => list.forEach((mesh) => {
      mesh.count = used[kind]!;
      mesh.instanceMatrix.needsUpdate = true;
    }));
    this.rings.visible = mode === 'behind' || mode === 'menu';
    this.rings.count = rings;
    this.rings.instanceMatrix.needsUpdate = true;
  }

  /** Po ciemku kwatermistrze świecą latarkami, a schowani widzą trochę lepiej, bo inaczej nie znaleźliby drogi. */
  private lights(state: JunkState, at: (p: Player) => { x: number; y: number }, mode: Mode, eye: number): void {
    const night = this.site === DARK;
    const bosses = seekersOf(state);
    this.torches.forEach(({ light, beam }, i) => {
      const id = bosses[i] ?? -1;
      light.visible = night;
      const on = night && id >= 0 && state.phase === 'hunt';
      light.intensity = on ? 95 : 0;
      beam.visible = on && id !== eye;
      if (!on) return;
      const p = state.players[id]!;
      const { x, y } = at(p);
      // Własną latarkę widać z oczu, więc trochę obok lufy i tam, gdzie się patrzy w tej klatce.
      const own = mode === 'gun' && id === eye;
      const [lx, ly, tilt] = own ? [Math.sin(this.yaw), Math.cos(this.yaw), Math.tan(this.pitch)] : [p.lookX, p.lookY, p.tilt];
      light.position.set(x - ly * 0.15 + lx * (own ? 0.75 : 0.3), EYE - (own ? 0.1 : 0.22), y + lx * 0.15 + ly * (own ? 0.75 : 0.3));
      light.target.position.set(light.position.x + lx * 5, light.position.y + tilt * 5, light.position.z + ly * 5);
      beam.position.copy(light.position);
      beam.lookAt(light.target.position);
    });
    if (night) this.sky.intensity = THEMES[DARK]!.fill * (mode === 'gun' ? 0.62 : mode === 'behind' ? 1.5 : 1.9);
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

  private shoot(state: JunkState, at: (p: Player) => { x: number; y: number }, mode: Mode, eye: number, time: number, dt: number): void {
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
        const tall = state.players[eye]!.foundAt >= 0 ? 0.6 : Math.max(0, (KINDS[state.players[eye]!.kind]?.h ?? 1) - 1.1);
        const lift = Math.max(0.06, Math.min(1.25, 0.5 + tall * 0.3 - this.pitch * 0.9));
        const [dx, dz] = [-Math.sin(this.yaw) * Math.cos(lift), -Math.cos(this.yaw) * Math.cos(lift)];
        const { racks, room: { w: W, h: H } } = stashOf(state.stash);
        const most = Math.min(3.9, dx ? ((dx > 0 ? W : -W) - x) / dx - 0.25 / Math.abs(dx) : 9, dz ? ((dz > 0 ? H : -H) - y) / dz - 0.25 / Math.abs(dz) : 9);
        const seen = sightOf(racks, x, y, x + dx * 3.7, y + dz * 3.7);
        const room = Math.max(0.7, seen < 1 ? Math.min(most, seen * 3.7 - 0.25) : most);
        this.back += (room - this.back) * (fresh || room < this.back ? 1 : soft(dt, 5));
        // Pod ścianą nie ma miejsca za plecami, więc kamera idzie w górę i patrzy bardziej pod nogi.
        const tight = Math.max(0, 1 - this.back / 2.4);
        const ahead = 1.6 - tight * 0.9;
        from.set(x + dx * this.back, 0.75 + tall + Math.sin(lift) * 3.5 * Math.max(0.55, this.back / 3.5) + tight * 1.5, y + dz * this.back);
        to.set(x + Math.sin(this.yaw) * ahead, 0.85 + tall * 0.6 - tight * 0.5, y + Math.cos(this.yaw) * ahead);
      } else {
        const tilt = mode === 'photo' ? 0.1 : mode === 'show' ? 0.5 : 0.72;
        fov = 38;
        const span = Math.tan((fov * Math.PI) / 360) * 2;
        // Na zdjęciu po lewej leży spis, a dookoła jest ramka, więc magazyn musi się zmieścić w tym, co zostało.
        const edge = mode === 'photo' ? { left: 300, right: 40, top: 84, bottom: 74 } : { left: 8, right: 8, top: 74, bottom: 14 };
        const { w: W, h: H } = roomOfStash(state.stash);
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
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
