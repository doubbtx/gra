import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art } from '../../ui/figure.ts';
import { bake, ball, group, limb, put } from '../../ui/kit.ts';
import { HEAD_TOP, HIP } from '../../ui/model.ts';
import { Quality } from '../../ui/quality.ts';
import { BENCH, benchHeight, BODY, LOOK, SOCKETS, TABLE, WAYS } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { angleFor, BULLET, isAlive, isArmed, isBuilding, isDark, isLoose, isWhole, moveOf, slideAt, twistOf, typeOf } from '../sim/assembly.ts';
import type { AssemblyState, GameEvent, Part } from '../sim/types.ts';
import { clothModel, flashModel, gripModel, handModel, lampModel, matModel, roomModel, shellModel, smokeModel, springModel, tableModel } from './models.ts';
import { adviceFor } from './guide.ts';
import { arrowModel, belowOf, bodyModel, bulletModel, gunOf, modelOf, seatOf } from './parts.ts';

export type Spot = { x: number; y: number };
export type Frame = {
  state: AssemblyState;
  human: number;
  /** Jaka część następnego ticku już minęła. */
  alpha: number;
  time: number;
  dt: number;
  playing: boolean;
  /** Jaka część ekranu jest z lewej zasłonięta panelem. */
  left: number;
  pointer: Spot;
};
/** Rysunek do instrukcji: obrazek, jego wysokość do szerokości i miejsca kolejnych części w ułamkach jego boków. */
export type Drawing = { url: string; height: number; spots: { x: number; y: number; r: number }[] };

const BAR = 60;
/** Tyle miejsca nad czapkami zajmują podpisy. */
const TAGS = 46;
const EYES = 2.15;
const SEAT = 3.1;
const CAPS = 2.72;
const DRAWING = { w: 880, h: 550 } as const;
const HALF_TURN = Math.PI / 2;

type Clerk = {
  root: THREE.Group;
  waist: THREE.Group;
  hat: THREE.Object3D;
  legs: THREE.Object3D[];
  hands: [left: THREE.Group, right: THREE.Group];
  /** Broń w rękach i robota na stole przed nim. */
  gun: THREE.Group;
  mat: THREE.Group;
  bench: THREE.Group;
  held: THREE.Group;
  key: string;
  heldKey: string;
  lean: number;
  turn: number;
  lift: number;
};
type Loose = { pivot: THREE.Group; at: THREE.Vector3; turn: number; size: number };
type Effect = { object: THREE.Object3D; from: number; long: number; move: (t: number) => void };

const soft = (dt: number, speed: number): number => 1 - Math.exp(-dt * speed);
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const empty = (holder: THREE.Object3D): void => void holder.clear();

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly hall = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.08, 60);
  private readonly key = new THREE.DirectionalLight('#ffe7b4', 2.9);
  private readonly sky = new THREE.HemisphereLight('#fff6e0', '#5b5a4a', 1.35);
  private readonly rim = new THREE.DirectionalLight('#9fd0ff', 0.9);
  private readonly lamp = lampModel();
  /** Płachta ma własny świat i własną kamerę, więc zawsze leży na dole ekranu, tak samo duża. */
  private readonly desk = new THREE.Scene();
  private readonly eye = new THREE.PerspectiveCamera(22, 1, 10, 900);
  private readonly bulb = new THREE.DirectionalLight('#ffe9bd', 2.8);
  private readonly fill = new THREE.HemisphereLight('#fff6e0', '#8a7f66', 1.5);
  private readonly work = new THREE.Group();
  private readonly loose: Loose[] = [];
  private readonly bullet = bulletModel();
  /** Zielony cień w miejscu, w które wchodzi trzymana część, i strzałka, która na nie pokazuje. */
  private readonly ghost = new THREE.MeshBasicMaterial({ color: '#4fd23c', transparent: true, depthWrite: false });
  private readonly shades: THREE.Group[] = [];
  private readonly loadShade = this.shadeOf(bulletModel());
  private readonly pointerArrow = arrowModel();
  private readonly hand = new THREE.Group();
  private readonly fist = new THREE.Group();
  /** Własna broń, gdy jest już w górze. */
  private readonly mine = new THREE.Group();
  private readonly grip = new THREE.Group();
  private readonly drawer = new THREE.WebGLRenderTarget(DRAWING.w, DRAWING.h, { samples: 4 });
  private readonly pen = new THREE.MeshNormalMaterial();
  private clerks: Clerk[] = [];
  private effects: Effect[] = [];
  private size = { width: 1, height: 1 };
  private angles: number[] = [];
  private players = 0;
  private human = 0;
  private now = 0;
  private light = 1;
  private down = 0;
  private open = 0;
  private split = 1;
  private slide = 0;
  private wasPlaying = false;
  private deskKey = '';
  private mineKey = '';
  private spun = -9999;
  private kick = 0;
  private pound = 0;
  private quake = 0;
  private target: Spot = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.autoClear = false;
    this.hall.background = new THREE.Color(LOOK.wall);
    this.key.position.set(-2.5, 9, 4);
    Object.assign(this.key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 20 });
    this.bulb.position.set(-60, 90, 150);
    Object.assign(this.bulb.shadow.camera, { left: -95, right: 95, top: 45, bottom: -45, near: 10, far: 400 });
    for (const light of [this.key, this.bulb]) {
      light.castShadow = true;
      light.shadow.mapSize.set(2048, 2048);
      light.shadow.bias = -0.0008;
    }
    this.key.shadow.normalBias = 0.03;
    this.bulb.shadow.normalBias = 0.25;
    this.rim.position.set(6, 5, 6);
    this.quality = new Quality(this.renderer, [this.key, this.bulb]);
    this.lamp.root.position.set(0, 4.05, -0.6);
    this.hall.add(this.camera, this.key, this.key.target, this.sky, this.rim, this.lamp.root, roomModel(), tableModel());
    this.camera.add(this.mine);
    const body = bodyModel();
    body.position.set(BENCH.gun.x, BENCH.gun.y, 3.2);
    this.bullet.scale.setScalar(0.92);
    this.loadShade.position.set(BENCH.gun.x, BENCH.gun.y + BODY.h * 0.2, 9);
    this.loadShade.scale.setScalar(1.15);
    this.work.add(body, this.bullet, this.loadShade, this.pointerArrow);
    this.desk.add(this.bulb, this.bulb.target, this.fill, clothModel(), this.work, this.hand, this.fist);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[], human: number): void {
    this.art.refresh();
    for (const { root, mat } of this.clerks) this.hall.remove(root, mat);
    for (const { object } of this.effects) object.removeFromParent();
    this.effects = [];
    this.players = cast.length;
    this.human = human;
    const rivals = cast.length - 1;
    const half = Math.min(1.24, (rivals - 1) * 0.25);
    this.angles = cast.map((_, id) => {
      const k = (id - human + cast.length) % cast.length;
      return k ? (rivals > 1 ? lerp(-half, half, (k - 1) / (rivals - 1)) : 0) : Math.PI;
    });
    this.clerks = cast.map((general, id) => this.stand(general, this.angles[id]!));
    const me = GENERALS[cast[human]!]!;
    empty(this.hand);
    empty(this.fist);
    empty(this.grip);
    // Najpierw zwykła ręka, a za nią ta w gumowej rękawicy.
    this.hand.add(...[false, true].map((rubber) => handModel(me.uniform, me.trim, false, rubber)));
    this.fist.add(...[false, true].map((rubber) => handModel(me.uniform, me.trim, true, rubber)));
    this.grip.add(gripModel(me.uniform, me.trim));
    this.deskKey = this.mineKey = '';
    this.spun = -9999;
    this.light = 1;
    this.down = this.open = 0;
    this.split = 1;
  }

  private place(angle: number, far: number): [x: number, z: number] {
    return [Math.sin(angle) * far, -Math.cos(angle) * far];
  }

  private stand(general: number, angle: number): Clerk {
    const source = this.art.generals[general]!;
    const who = GENERALS[general]!;
    const root = new THREE.Group();
    const waist = new THREE.Group();
    waist.position.y = HIP;
    const upper = new THREE.Group();
    upper.position.y = -HIP;
    const guns: THREE.Object3D[] = [source.armed, source.empty, source.free];
    for (const child of source.upper.children) if (!guns.includes(child)) upper.add(child.clone());
    const hat = source.hat.clone();
    hat.position.set(0, HEAD_TOP, 0);
    // Przedramiona sięgają od łokci do roboty na stole. Obracają się w łokciach.
    const hand = (side: number): THREE.Group => {
      const elbow = [side * 0.72 * who.girth, 1.04, 0.06] as const;
      const reach: [number, number, number] = [side * (0.16 - 0.72 * who.girth), 0.08, 0.6];
      return put(group(bake(group(limb([-side * 0.3 * who.girth, 0.2, -0.06], [0, 0, 0], 0.115, who.uniform), limb([0, 0, 0], reach, 0.105, who.uniform), limb([reach[0] * 0.84, 0.067, 0.5], reach, 0.13, who.trim), put(ball(0.125, LOOK.glove, 'matte', [1, 0.85, 1.1], 1), reach[0], reach[1], reach[2] + 0.07)))), ...elbow);
    };
    const hands: Clerk['hands'] = [hand(-1), hand(1)];
    const gun = put(new THREE.Group(), 0, 1.2, 0.72, 0, HALF_TURN, 0);
    gun.scale.setScalar(0.0135);
    const held = put(new THREE.Group(), 0, 1.24, 0.82);
    held.scale.setScalar(0.0135);
    upper.add(hat, ...hands, gun, held);
    waist.add(upper);
    const legs = source.legs.map((leg) => leg.clone());
    root.add(...legs, waist);
    const [x, z] = this.place(angle, TABLE.ring);
    root.position.set(x, 0, z);
    root.rotation.set(0, -angle, 0, 'YXZ');
    const bench = put(new THREE.Group(), 0, 0.17, 0, -0.62);
    bench.scale.setScalar(0.0128);
    const mat = group(matModel(), bench);
    this.hall.add(root, mat);
    return { root, waist, hat, legs, hands, gun, mat, bench, held, key: '', heldKey: '', lean: 0, turn: 0, lift: 0 };
  }

  private toScreen(point: THREE.Vector3, camera: THREE.Camera): Spot {
    point.project(camera);
    return { x: ((point.x + 1) / 2) * this.size.width, y: ((1 - point.y) / 2) * this.size.height };
  }

  /** Miejsce nad czapką rywala, na podpis. */
  tag(player: number, out: boolean): Spot {
    const [x, z] = this.place(this.angles[player]!, out ? TABLE.ring + 0.5 : TABLE.ring);
    return this.toScreen(new THREE.Vector3(x, out ? 1.5 : CAPS, z), this.camera);
  }

  /** W kogo z żywych celuje mysz: liczy się tylko, kto stoi najbliżej w poziomie. */
  targetAt({ x }: Spot, state: AssemblyState, human: number): number {
    let best = -1;
    let least = Infinity;
    state.players.forEach((p, id) => {
      if (id === human || !isAlive(p)) return;
      const off = Math.abs(this.tag(id, false).x - x);
      if (off < least) [best, least] = [id, off];
    });
    return best;
  }

  /** Punkt na płachcie pod tym miejscem ekranu, w centymetrach. */
  benchAt({ x, y }: Spot): Spot {
    const { width, height } = this.size;
    const far = new THREE.Vector3((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(this.eye).sub(this.eye.position);
    const t = -this.eye.position.z / (far.z || -1);
    return { x: this.eye.position.x + far.x * t, y: this.eye.position.y + far.y * t };
  }

  /** Co leży w tym miejscu płachty: numer części, nabój albo -1. Z broni da się zdjąć tylko to, na czym nic nie siedzi. */
  partAt(at: Spot, state: AssemblyState, human: number): number {
    const { bench } = state.players[human]!;
    let best = -1;
    let least = 11;
    state.parts.forEach((_, i) => {
      const on = bench.on.includes(i);
      if (i === bench.held || (on && !isLoose(state, bench, i))) return;
      const where = on ? this.seat(state, bench.on.map((k) => state.parts[k]!), i) : BENCH.places[bench.places[i]!]!;
      const off = Math.hypot(where.x - at.x, where.y - at.y) + (on ? 3 : 0);
      if (off < least) [best, least] = [i, off];
    });
    if (bench.held !== BULLET && Math.hypot(BENCH.bullet.x - at.x, BENCH.bullet.y - at.y) < Math.min(9, least)) return BULLET;
    return best;
  }

  /** Najbliższe gniazdo na korpusie albo na tym, co już z niego wystaje. Do właściwego trafia się z większej odległości. -1, gdy mysz jest daleko od broni. */
  socketAt(at: Spot, state: AssemblyState, human: number): number {
    const { bench } = state.players[human]!;
    const on = bench.on.map((i) => state.parts[i]!);
    const wanted = bench.held === BULLET ? 1 : bench.held < 0 ? -1 : typeOf(state.parts[bench.held]!).stack;
    let best = -1;
    let least = 13;
    SOCKETS.forEach((socket, stack) => {
      const end = seatOf(on.filter((part) => typeOf(part).stack === stack).sort((a, b) => typeOf(a).level - typeOf(b).level), stack);
      const way = WAYS[stack]!;
      // Liczy się cała linia od korpusu do końca tego, co już siedzi, i jeszcze trochę dalej.
      const long = (end.x - socket.x) * way.x + (end.y - socket.y) * way.y + 9;
      const [dx, dy] = [at.x - BENCH.gun.x - socket.x, at.y - BENCH.gun.y - socket.y];
      const along = Math.max(0, Math.min(long, dx * way.x + dy * way.y));
      const off = Math.hypot(dx - way.x * along, dy - way.y * along) - (stack === wanted ? 9 : 0);
      if (off < least) [best, least] = [stack, off];
    });
    return best;
  }

  /** To samo, ale w kolorze cienia. */
  private shadeOf(model: THREE.Object3D): THREE.Group {
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = this.ghost;
      o.castShadow = o.receiveShadow = false;
    });
    const shade = group(model);
    shade.visible = false;
    return shade;
  }

  /** Pokazuje, co teraz zrobić: gdzie wchodzi trzymana część, a na końcu, gdzie leży nabój i gdzie go włożyć. */
  private guide(state: AssemblyState, human: number, time: number): void {
    const p = state.players[human]!;
    const { bench } = p;
    const live = state.phase === 'build' && isAlive(p) && p.armedAt < 0 && p.down === 0;
    const advice = live ? adviceFor(state, bench) : null;
    const fitsIn = advice?.kind === 'put' || advice?.kind === 'turn';
    const beat = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(time / 170);
    this.ghost.opacity = 0.42 + beat * 0.3;
    this.ghost.color.set(advice?.kind === 'turn' ? '#ffbf3a' : '#4fd23c');
    this.loadShade.visible = fitsIn && bench.held === BULLET;
    const { pointerArrow: arrow } = this;
    arrow.visible = false;
    const point = (x: number, y: number, way: Spot, off: number) => {
      arrow.visible = true;
      arrow.position.set(x + way.x * (off + beat * 2.4), y + way.y * (off + beat * 2.4), 14);
      arrow.rotation.z = Math.atan2(-way.x, way.y);
    };
    this.shades.forEach((shade, i) => {
      shade.visible = fitsIn && bench.held === i;
      if (!shade.visible) return;
      const { x, y } = this.seat(state, bench.on.map((k) => state.parts[k]!), i);
      const { stack } = typeOf(state.parts[i]!);
      shade.position.set(x, y, 3.4);
      point(x, y, WAYS[stack]!, modelOf(state.parts[i]!).long / 2 + 3.5);
    });
    if (this.loadShade.visible) point(this.loadShade.position.x, this.loadShade.position.y, WAYS[1]!, 6);
    else if (live && bench.held < 0 && !bench.work && isWhole(state, bench)) point(BENCH.bullet.x, BENCH.bullet.y, WAYS[1]!, 8);
  }

  /** Środek części na jej miejscu w broni, na płachcie. */
  private seat(_state: AssemblyState, on: readonly Part[], i: number): Spot {
    const part = _state.parts[i]!;
    const at = seatOf(belowOf(on, part), typeOf(part).stack);
    const { centre } = modelOf(part);
    return { x: BENCH.gun.x + at.x + centre.x, y: BENCH.gun.y + at.y + centre.y };
  }

  /** Gdzie na płachcie i na ekranie jest część, którą gracz właśnie mocuje. */
  workAt(state: AssemblyState, human: number): { bench: Spot; screen: Spot } | null {
    const { work, on } = state.players[human]!.bench;
    if (!work) return null;
    const bench = this.seat(state, on.map((i) => state.parts[i]!), work.part);
    return { bench, screen: this.toScreen(new THREE.Vector3(bench.x, bench.y, 4), this.eye) };
  }

  /** Rysuje instrukcję: broń rozsuniętą na części, samymi kreskami. */
  drawing(state: AssemblyState): Drawing {
    const { w, h } = DRAWING;
    const { root, spots } = gunOf(state.parts.slice(0, state.size), 3.4);
    const box = new THREE.Box3().setFromObject(root);
    const middle = box.getCenter(new THREE.Vector3());
    const span = box.getSize(new THREE.Vector3());
    const tall = Math.max(span.y * 1.12, (span.x * 1.08 * h) / w);
    const wide = (tall * w) / h;
    const camera = new THREE.OrthographicCamera(-wide / 2, wide / 2, tall / 2, -tall / 2, 1, 200);
    camera.position.set(middle.x, middle.y, 100);
    const scene = new THREE.Scene();
    scene.overrideMaterial = this.pen;
    scene.add(root);
    const { renderer } = this;
    renderer.setRenderTarget(this.drawer);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    const raw = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(this.drawer, 0, 0, w, h, raw);
    renderer.setRenderTarget(null);

    // Obrazek kończy się tuż nad i pod bronią, żeby nie zabierał miejsca na płachcie.
    const low = Math.min(h, Math.ceil(((span.y * 1.12) / tall) * h));
    const cut = Math.floor((h - low) / 2);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = low;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(w, low);
    // Kreska jest tam, gdzie sąsiednie piksele patrzą w różne strony.
    for (let y = 2; y < h; y++) for (let x = 0; x < w - 2; x++) {
      const i = (y * w + x) * 4;
      let edge = 0;
      for (const j of [i + 8, i - w * 8]) edge = Math.max(edge, Math.abs(raw[i]! - raw[j]!) + Math.abs(raw[i + 1]! - raw[j + 1]!) + Math.abs(raw[i + 2]! - raw[j + 2]!) + Math.abs(raw[i + 3]! - raw[j + 3]!) * 1.4);
      const row = h - 1 - y - cut;
      if (row < 0 || row >= low) continue;
      const o = (row * w + x) * 4;
      image.data[o] = 44;
      image.data[o + 1] = 40;
      image.data[o + 2] = 72;
      image.data[o + 3] = Math.min(255, Math.max(edge > 46 ? edge * 1.3 : 0, raw[i + 3]! ? 26 + (255 - raw[i + 2]!) * 0.3 : 0));
    }
    ctx.putImageData(image, 0, 0);
    // Przerywane linie pokazują, co w co wchodzi.
    const px = (x: number, y: number): [number, number] => [((x - middle.x) / wide + 0.5) * w, (0.5 - (y - middle.y) / tall) * h - cut];
    ctx.globalCompositeOperation = 'destination-over';
    ctx.strokeStyle = '#2c284899';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 9]);
    SOCKETS.forEach((socket, stack) => {
      const parts = state.parts.slice(0, state.size).filter((part) => typeOf(part).stack === stack).sort((a, b) => typeOf(a).level - typeOf(b).level);
      if (!parts.length) return;
      const end = seatOf(parts.slice(0, -1), stack, 3.4);
      ctx.beginPath();
      ctx.moveTo(...px(socket.x, socket.y));
      ctx.lineTo(...px(end.x, end.y));
      ctx.stroke();
    });
    const places = spots.map((at) => {
      const [x, y] = px(at.x, at.y);
      return { x: x / w, y: y / low, r: 0.115 };
    });
    return { url: canvas.toDataURL(), height: low / w, spots: places };
  }

  onEvents(events: readonly GameEvent[], state: AssemblyState): void {
    for (const e of events) {
      if (e.type === 'show') this.spun = -9999;
      if (e.type === 'table') {
        this.spun = state.tick;
        this.slide = 1;
      }
      if (e.type === 'slam') {
        this.quake = Math.max(this.quake, e.player === this.human ? 1 : 0.6);
        if (e.player === this.human) this.pound = 1;
      }
      if (e.type === 'work' && e.player === this.human) this.pound = 1;
      if (e.type === 'spring') this.fly(springModel(), e.player, e.at, 22, 0.9, 1.4);
      if (e.type === 'flick') this.fly(shellModel(), e.player, e.at, 20, 0.7, 1);
      if (e.type === 'shot') this.bang(e.player, e.at);
      if (e.type === 'burst') this.bang(e.player, -1);
      if (e.type === 'shot' && e.player === this.human) this.kick = 1;
    }
  }

  /** Punkt mniej więcej na wysokości rąk albo głowy gracza. Własny jest tuż pod kamerą. */
  private spot(player: number, y: number, far: number = TABLE.ring - 0.5): THREE.Vector3 {
    if (player === this.human) return new THREE.Vector3(0.1, y - 0.1, SEAT - 0.5);
    const [x, z] = this.place(this.angles[player]!, far);
    return new THREE.Vector3(x, y, z);
  }

  private add(object: THREE.Object3D, long: number, move: (t: number) => void): void {
    this.hall.add(object);
    move(0);
    this.effects.push({ object, from: this.now, long, move });
  }

  /** Coś małego leci łukiem od jednej osoby do drugiej. */
  private fly(object: THREE.Group, from: number, to: number, long: number, arc: number, size: number): void {
    const a = this.spot(from, 1.2);
    const b = this.spot(to, 1.75);
    object.scale.setScalar(size);
    this.add(object, long, (t) => {
      object.position.lerpVectors(a, b, t);
      object.position.y += Math.sin(t * Math.PI) * arc;
      object.rotation.set(t * 17, t * 9, t * 13);
    });
  }

  /** Błysk, dym i smuga. Bez celu to wybuch w rękach. */
  private bang(from: number, to: number): void {
    const own = from === this.human;
    const a = own ? new THREE.Vector3(0.22, 1.78, SEAT - 1.35) : this.spot(from, 1.3, TABLE.ring - 1.1);
    const flash = flashModel();
    flash.position.copy(a);
    const big = to < 0 ? (own ? 1.2 : 2.4) : own ? 0.5 : 1;
    this.add(flash, 7, (t) => flash.scale.setScalar((0.4 + t) * big));
    const smoke = smokeModel();
    smoke.position.copy(a);
    this.add(smoke, 80, (t) => {
      smoke.position.y = a.y + t * 0.9;
      smoke.rotation.y = t * 2;
      smoke.scale.setScalar(Math.min(1, t * 8) * (1 + t) * (1 - t * t) * big);
    });
    if (to < 0) return;
    const b = this.spot(to, 1.5);
    const streak = bake(group(limb([0, 0, -0.5], [0, 0, 0.5], 0.018, '#fff2b8', 'glow')), { shadows: false });
    streak.lookAt(b.clone().sub(a));
    this.add(streak, 6, (t) => streak.position.lerpVectors(a, b, t));
  }

  render({ state, human, alpha, time, dt, playing, left, pointer }: Frame): void {
    this.now = state.tick + alpha;
    const me = state.players[human]!;
    if (playing !== this.wasPlaying) {
      this.wasPlaying = playing;
      this.split = 1;
      this.light = 1;
      this.down = 0;
    }
    this.light += ((isDark(state) ? 0.05 : 1) - this.light) * (this.calm ? 1 : soft(dt, 26));
    this.key.intensity = 2.9 * this.light;
    this.sky.intensity = 1.35 * Math.max(0.16, this.light);
    this.rim.intensity = 0.9 * Math.max(0.12, this.light);
    this.bulb.intensity = 2.8 * this.light;
    this.fill.intensity = 1.5 * Math.max(0.11, this.light);
    this.lamp.glow.visible = this.light > 0.5;
    this.kick *= 1 - soft(dt, 7);
    this.pound *= 1 - soft(dt, 11);
    this.quake *= 1 - soft(dt, 5);
    this.slide *= 1 - soft(dt, 4);

    for (const effect of this.effects) {
      const t = (this.now - effect.from) / effect.long;
      if (t >= 1 || t < 0) effect.object.removeFromParent();
      else effect.move(t);
    }
    this.effects = this.effects.filter(({ object }) => object.parent);
    this.lamp.root.rotation.z = this.calm ? 0 : Math.sin(time / 1300) * 0.03 + Math.sin(time / 90) * this.quake * 0.08;
    this.clerks.forEach((clerk, id) => this.act(clerk, state, id, time, dt, playing && id === human));

    const benching = playing && isBuilding(me) && state.phase !== 'tally' && state.phase !== 'over';
    this.look(state, human, benching, playing, left, dt, pointer);
    this.quality.frame();
    this.renderer.clear();
    this.renderer.render(this.hall, this.camera);
    if (!playing || this.split < 0.03 || this.down > 0.96) return;
    this.layDesk(state, human, time, dt, pointer);
    this.renderer.clearDepth();
    this.renderer.render(this.desk, this.eye);
  }

  private act(clerk: Clerk, state: AssemblyState, id: number, time: number, dt: number, hidden: boolean): void {
    const p = state.players[id]!;
    const armed = isArmed(p);
    const { root, waist, hat, hands, gun, mat, bench, held } = clerk;
    root.visible = !hidden;
    // Robota na stole. Przy obrocie jedzie od sąsiada.
    const count = this.players;
    const from = this.angles[(id + count - 1) % count]!;
    const to = this.angles[id]!;
    const turn = ease((this.now - this.spun) / 50);
    const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    const [mx, mz] = this.place(isBuilding(p) ? to - gap * (1 - turn) : to, TABLE.bench);
    mat.position.set(mx, TABLE.top + Math.abs(Math.sin(time / 30)) * this.quake * 0.04, mz);
    mat.rotation.y = Math.atan2(-mx, 6 - mz) * 0.8;
    mat.visible = !hidden && !armed;
    const on = p.bench.work ? [...p.bench.on, p.bench.work.part] : p.bench.on;
    const key = `${state.round}/${on.join()}/${armed || p.spentAt >= 0}`;
    if (key !== clerk.key) {
      clerk.key = key;
      empty(bench);
      empty(gun);
      const made = gunOf(on.map((i) => state.parts[i]!)).root;
      (armed || p.spentAt >= 0 ? gun : bench).add(made);
    }
    const heldKey = `${state.round}/${p.bench.held}`;
    if (heldKey !== clerk.heldKey) {
      clerk.heldKey = heldKey;
      empty(held);
      if (p.bench.held >= 0) held.add(p.bench.held === BULLET ? bulletModel() : modelOf(state.parts[p.bench.held]!).mesh.clone());
    }

    const out = p.outAt < 0 ? -1 : this.now - p.outAt;
    const down = p.outAt < 0 ? p.down / RULES.duck.hidden : 0;
    clerk.lift += ((armed ? 1 : 0) - clerk.lift) * soft(dt, 7);
    gun.visible = clerk.lift > 0.2 && p.outAt < 0;
    held.visible = p.outAt < 0 && !armed;
    const busy = state.phase === 'build' && isBuilding(p) && !p.down;
    const fuss = busy && !this.calm ? 1 : 0;
    // Celujący odwraca się do ofiary razem z lufą.
    let aim = 0;
    if (armed && p.aim >= 0) {
      const at = this.spot(p.aim, 1.5, TABLE.ring);
      aim = Math.atan2(at.x - root.position.x, at.z - root.position.z) + this.angles[id]!;
      aim = Math.max(-1.35, Math.min(1.35, Math.atan2(Math.sin(aim), Math.cos(aim))));
    }
    clerk.turn += (aim - clerk.turn) * soft(dt, 8);
    clerk.lean += ((armed ? 0.02 : busy ? 0.17 : 0.05) - clerk.lean) * soft(dt, 6);
    const fired = p.spentAt >= 0 && p.outAt < 0 ? Math.max(0, 1 - (this.now - p.spentAt) / 14) : 0;
    const sway = this.calm ? 0 : Math.sin(time / 760 + id * 1.9) * 0.025;
    const fall = out < 0 ? 0 : Math.min(1, out / 20) ** 2;
    const bounce = out > 20 && out < 44 ? Math.sin(((out - 20) / 24) * Math.PI) * 0.12 : 0;
    root.rotation.x = -fall * 1.42 + bounce;
    root.position.y = -1.2 * ease(down) + (out < 0 ? 0 : fall * 0.42);
    const back = out < 0 ? 0 : fall * 0.35;
    const [x, z] = this.place(this.angles[id]!, TABLE.ring + back);
    root.position.x = x;
    root.position.z = z;
    waist.rotation.set(clerk.lean - fired * 0.25, clerk.turn + sway * 0.6, sway);
    hat.position.y = HEAD_TOP + (out >= 0 && out < 40 ? Math.sin((out / 40) * Math.PI) * 0.7 : 0);
    clerk.legs.forEach((leg, i) => (leg.rotation.x = out >= 0 ? -0.5 * fall + (this.calm || out > 90 ? 0 : Math.sin(out / 5 + i * 2) * 0.35 * fall) : 0));
    hands.forEach((hand, i) => {
      const poke = fuss * Math.max(0, Math.sin(time / 130 + id * 2.1 + i * Math.PI)) * 0.16;
      hand.rotation.x = -clerk.lift * 0.18 - poke - (out >= 0 ? fall * 1.1 : 0) - (state.phase === 'tally' && p.outAt < 0 && !this.calm ? Math.abs(Math.sin(time / 160 + id)) * 0.7 : 0);
    });
  }

  private look(state: AssemblyState, human: number, benching: boolean, playing: boolean, left: number, dt: number, pointer: Spot): void {
    const { width, height } = this.size;
    const { camera } = this;
    const me = state.players[human]!;
    const quick = (speed: number) => (this.calm ? 1 : soft(dt, speed));
    this.down += ((playing && me.outAt < 0 ? me.down / RULES.duck.hidden : 0) - this.down) * soft(dt, 22);
    this.split += ((benching ? 1 : 0) - this.split) * quick(8);
    this.open += (left - this.open) * quick(6);
    let view: { f: number; cx: number; cy: number };
    if (!playing) {
      const free = Math.max(0.25, 1 - this.open) * width;
      camera.position.set(0, 3.5, 6.9);
      camera.rotation.set(-0.3, 0, 0);
      const far = 7.4;
      view = { f: Math.min(((free / 2) * far) / 4.3, (height - BAR) * 1.5), cx: this.open * width + free / 2, cy: BAR + (height - BAR) * 0.47 };
      this.mine.visible = false;
    } else {
      const bench = benchHeight(width, height);
      const room = height - BAR - bench;
      const edge = Math.max(...this.angles.map((a) => (a > 3 ? 0 : (Math.sin(Math.abs(a)) * TABLE.ring + 0.75) / (SEAT + Math.cos(a) * TABLE.ring))), 0.42);
      const wide = width / 2 / edge;
      const near = SEAT + Math.min(...this.angles.map((a) => (a > 3 ? 9 : Math.cos(a)))) * TABLE.ring;
      const above = (CAPS - EYES) / near;
      const below = (EYES - 0.95) / (SEAT + TABLE.bench);
      const f = lerp(Math.min(wide, (height - BAR - TAGS) / (above + below + 0.1), 900), Math.min(wide, (room - TAGS) / (above + below)), ease(this.split));
      const cy = lerp(BAR + TAGS + f * above + (height - BAR - bench * 0.6) * 0.08, BAR + TAGS + f * above, ease(this.split));
      view = { f, cx: width / 2, cy };
      camera.position.set(0, lerp(EYES, 0.5, ease(this.down)), SEAT);
      camera.rotation.set(0, 0, 0);
      const out = me.outAt < 0 ? -1 : this.now - me.outAt;
      if (out >= 0 && out < 90 && !this.calm) {
        // Leci się razem z krzesłem do tyłu, a potem patrzy już spokojnie z góry.
        const t = out < 55 ? ease(out / 20) : 1 - ease((out - 55) / 35);
        camera.position.y -= t * 0.9;
        camera.rotation.set(t * 0.55, 0, t * 0.35);
      }
      if (!this.calm) camera.position.y += Math.sin(this.now * 1.9) * this.quake * 0.035;
      this.holdGun(state, human, pointer, view.f, cy);
    }
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / 2 / view.f));
    camera.aspect = width / height;
    camera.setViewOffset(width, height, width / 2 - view.cx, height / 2 - view.cy, width, height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Własna broń w górze, zwrócona tam, gdzie mysz. */
  private holdGun(state: AssemblyState, human: number, pointer: Spot, f: number, cy: number): void {
    const p = state.players[human]!;
    const { mine } = this;
    const since = this.now - p.armedAt;
    mine.visible = p.armedAt >= 0 && p.outAt < 0 && (p.spentAt < 0 || this.now - p.spentAt < 45) && state.phase === 'build';
    if (!mine.visible) return;
    const key = `${state.round}/${p.bench.on.join()}`;
    if (key !== this.mineKey) {
      this.mineKey = key;
      empty(mine);
      const gun = gunOf(p.bench.on.map((i) => state.parts[i]!)).root;
      const turned = group(gun, this.grip);
      turned.rotation.y = -HALF_TURN;
      turned.scale.setScalar(0.0115);
      mine.add(turned);
    }
    const up = ease(since / RULES.aim.raise);
    const gone = p.spentAt < 0 ? 0 : ease((this.now - p.spentAt - 20) / 25);
    const dx = (pointer.x - this.size.width / 2) / f;
    const dy = (cy - pointer.y) / f;
    // Broń stoi zawsze na dole ekranu, niezależnie od tego, jak szeroko patrzy kamera.
    const bottom = (cy - this.size.height) / f;
    mine.position.set(0.2 + dx * 0.14, bottom * 0.72 + 0.11 - (1 - up) * 0.5 - gone * 0.6, -0.72 + this.kick * 0.12);
    mine.rotation.set(Math.max(-0.2, dy * 0.55 - bottom * 0.28) + this.kick * 0.35 - (1 - up) * 0.6, -dx * 0.75 + 0.1, 0);
  }

  /** Płachta: części, broń w środku i ręka z tym, co trzyma. */
  private layDesk(state: AssemblyState, human: number, time: number, dt: number, pointer: Spot): void {
    const { width, height } = this.size;
    const { eye } = this;
    const p = state.players[human]!;
    const { bench } = p;
    const tall = benchHeight(width, height);
    // Kamera patrzy na płachtę prawie z góry. Środek płachty trafia w środek dolnej części ekranu.
    const scale = Math.max(width / BENCH.width, tall / BENCH.height);
    const far = height / 2 / scale / Math.tan(THREE.MathUtils.degToRad(eye.fov / 2));
    eye.aspect = width / height;
    eye.position.set(0, 0, far);
    // Przy schodzeniu pod stół płachta ucieka w górę, a przy podnoszeniu broni w dół.
    const shift = (1 - ease(this.split)) * (tall + 60) - ease(this.down) * height * 1.2;
    eye.setViewOffset(width, height, 0, -(height / 2 - tall / 2) - shift, width, height);
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();

    const key = `${state.round}/${state.parts.map((part) => `${part.type}.${part.variant}`).join()}`;
    if (key !== this.deskKey) {
      this.deskKey = key;
      for (const { pivot } of this.loose) this.work.remove(pivot);
      this.loose.length = 0;
      this.work.remove(...this.shades.splice(0));
      state.parts.forEach((part, i) => {
        const { mesh, centre } = modelOf(part);
        const pivot = group(put(mesh.clone(), -centre.x, -centre.y, 0));
        const { x, y } = BENCH.places[bench.places[i]!]!;
        this.loose.push({ pivot, at: new THREE.Vector3(x, y, 3), turn: 0, size: BENCH.small });
        const shade = this.shadeOf(put(mesh.clone(), -centre.x, -centre.y, 0));
        this.shades.push(shade);
        this.work.add(pivot, shade);
      });
    }
    this.work.position.set(this.slide * 190 + Math.sin(time / 17) * this.quake * 0.8, Math.sin(time / 13) * this.quake * 0.7, 0);

    const mouse = this.benchAt(pointer);
    const on = bench.on.map((i) => state.parts[i]!);
    this.loose.forEach((item, i) => {
      const part = state.parts[i]!;
      const { stack, round } = typeOf(part);
      const way = WAYS[stack]!;
      const { pivot, at } = item;
      const turned = -bench.turns[i]! * HALF_TURN;
      let [x, y, z, size, turn, speed] = [0, 0, 3.2, 1, 0, 16];
      pivot.scale.setScalar(1);
      let spin = 0;
      const seated = bench.on.includes(i);
      const working = bench.work?.part === i;
      if (seated || working) {
        ({ x, y } = this.seat(state, on, i));
        speed = 30;
        if (working) {
          const work = bench.work!;
          const move = moveOf(part);
          let out = 0;
          if (move === 'screw') {
            const done = Math.min(1, work.amount / angleFor(state, p));
            out = 4.5 * (1 - done);
            spin = work.amount;
          }
          if (move === 'fist') out = 4 * (1 - work.amount / RULES.fist.hits);
          if (move === 'slide') {
            const off = slideAt(this.now, work) * 11;
            out = 1.4;
            x += way.y ? off : 0;
            y += way.x ? off : 0;
            speed = 60;
          }
          if (move === 'spring') {
            const squeeze = 1.7 - Math.min(1.1, work.amount) * 0.75 + (work.amount > 1 && !this.calm ? Math.sin(time / 14) * 0.06 : 0);
            pivot.scale.set(way.x ? squeeze : 1, way.y ? squeeze : 1, 1);
            out = ((squeeze - 1) * modelOf(part).long) / 2;
            speed = 60;
          }
          x += way.x * out;
          y += way.y * out;
        }
      } else if (bench.held === i) {
        ({ x, y } = mouse);
        x -= this.work.position.x;
        [z, turn, speed] = [11, turned, 60];
      } else {
        ({ x, y } = BENCH.places[bench.places[i]!]!);
        // Każda leży trochę krzywo, ale po obrocie nadal widać, w którą stronę patrzy.
        [size, turn, speed] = [BENCH.small, turned + (round ? 0.12 : 0.1) * (i % 2 ? 1 : -1), 9];
      }
      const pull = this.calm ? 1 : soft(dt, speed);
      const gone = Math.hypot(at.x - x, at.y - y);
      at.set(lerp(at.x, x, pull), lerp(at.y, y, pull), lerp(at.z, z + (speed === 9 ? Math.min(14, gone * 0.5) : 0), pull));
      item.size = lerp(item.size, size, this.calm ? 1 : soft(dt, 16));
      item.turn += Math.atan2(Math.sin(turn - item.turn), Math.cos(turn - item.turn)) * (this.calm ? 1 : soft(dt, 20));
      pivot.position.copy(at);
      pivot.scale.multiplyScalar(item.size);
      pivot.rotation.set(way.x ? spin : 0, way.y ? spin : 0, item.turn);
    });

    this.guide(state, human, time);

    const loaded = p.armedAt >= 0;
    const whole = isWhole(state, bench);
    this.bullet.visible = !loaded;
    if (bench.held === BULLET) this.bullet.position.set(mouse.x - this.work.position.x, mouse.y, 11);
    else this.bullet.position.set(BENCH.bullet.x, BENCH.bullet.y, 2.6 + (whole && !this.calm ? Math.abs(Math.sin(time / 190)) * 5 : 0));
    this.bullet.rotation.set(0, 0, bench.held === BULLET ? 0 : -0.5);

    // Ręka chodzi za myszą. Przy wbijaniu zaciska się w pięść.
    const fisting = !!bench.work && moveOf(state.parts[bench.work.part]!) === 'fist';
    const away = state.phase !== 'build' || state.tick < p.readyAt - 30;
    this.hand.visible = !fisting && !away;
    this.fist.visible = fisting && !away;
    const rubber = twistOf(state) === 'gloves';
    for (const { children } of [this.hand, this.fist]) children.forEach((hand, i) => (hand.visible = !!i === rubber));
    const pressed = !!bench.work && !fisting;
    this.hand.position.set(mouse.x + (bench.held >= 0 ? 2 : 0), mouse.y - (bench.held >= 0 ? 2 : 0), (bench.held >= 0 ? 6 : 1) - (pressed ? 2 : 0));
    this.target = bench.work ? this.seat(state, on, bench.work.part) : mouse;
    const way = bench.work ? WAYS[typeOf(state.parts[bench.work.part]!).stack]! : WAYS[1]!;
    const lift = 12 * (1 - this.pound);
    this.fist.position.set(this.target.x + way.x * lift, this.target.y + way.y * lift, 7);
  }
}
