import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import type { Look } from '../../game/shell.ts';
import { Art } from '../../ui/figure.ts';
import { bake, ball, box, group, limb, put, tube } from '../../ui/kit.ts';
import { Quality } from '../../ui/quality.ts';
import { BALL, COIL, DRILL, ENGINE, FLAME, FRONT, GUN, HARPOON, HOVER, MAGNET, MORTAR, PROD, RACE, REAR, ROOF, SAW, SIDES, SOUP, WATER } from '../data/parts.ts';
import { RULES as R } from '../data/rules.ts';
import { bare, fullHp, gap, halfOf, has, isIn, mortarAt, smokeAt, wholeOf } from '../sim/scrap.ts';
import type { GameEvent, Junk, Player, ScrapState } from '../sim/types.ts';
import { MACHINES, LIFT, YARDS } from '../data/yards.ts';
import { machinesOf } from '../sim/machines.ts';
import { Beams, Bits } from './bits.ts';
import { Car, EYE } from './cars.ts';
import { ballModel, flank, gearOf, linkModel } from './gears.ts';
import { liftOf } from './machines.ts';
import { MOODS } from './moods.ts';
import { JUNK, Yard } from './yard.ts';

export type Spot = { x: number; y: number; seen: boolean };
type Seat = {
  car: Car;
  /** Kąt auta i to, o ile się obróciło w ostatnim ticku. */
  tick: number;
  angle: number;
  swing: number;
  speed: number;
  lean: number;
  nod: number;
  hood: boolean;
  burnt: boolean;
  /** Ile razy na sekundę sypie drobinami, licznik na każde źródło. */
  dust: number;
  smoke: number;
  recoil: number;
  /** Pięść: jedynka to chwila ciosu. Szczypce: jedynka to szeroko otwarte. */
  punch: number;
  jaw: number;
  /** Jak wysoko nad ziemią jest teraz. */
  high: number;
  /** Jak bardzo zgniotła je zgniatarka. */
  flat: number;
};
type Loose = { root: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; until: number; sink: number };
type Flash = { from: THREE.Vector3; to: THREE.Vector3; life: number };
/** Piorun z cewki, który idzie po kolei przez te auta. */
type Bolt = { player: number; path: readonly number[]; life: number };

const FOV = 74;
const FIRE = ['#ffe07a', '#ff9a2e', '#ff5a1f', '#c9331a'] as const;
const SPARK = ['#fff3c4', '#ffd25a', '#ff9a2e'] as const;
const DUST = ['#c3a079', '#b18d68', '#d4b48c'] as const;
const WATERY = ['#d8f3ff', '#8fd3f4', '#bfe9fb'] as const;
const PEAS = ['#c9a640', '#b0913a', '#8fa03c', '#e0c368'] as const;
const SOOT = ['#4a434d', '#36313a', '#5d5560'] as const;
const CHARRED = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#51464a' });
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
/** Symulacja ma plac w `x` i `y`, a scena w `x` i `z`. */
const at = (spot: { x: number; y: number }, high = 0, to = new THREE.Vector3()) => to.set(spot.x, high, -spot.y);
const around = (size: number) => (Math.random() - 0.5) * 2 * size;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

const mineModel = () => bake(group(put(tube(0.5, 0.58, 0.2, '#55604a', 'matte', 14), 0, 0.1, 0), put(tube(0.16, 0.16, 0.12, '#2f2b36', 'matte', 8), 0, 0.24, 0), ...[0, 1, 2, 3].map((i) => put(box(0.12, 0.08, 0.2, '#2f2b36'), Math.sin(i * 1.571) * 0.42, 0.2, Math.cos(i * 1.571) * 0.42, 0, i * 1.571))));
const hookModel = () => bake(group(limb([0, 0, -0.7], [0, 0, 0.2], 0.05, '#98a0aa', 'shiny'), put(tube(0, 0.14, 0.4, '#f4eee2', 'shiny', 6), 0, 0, 0.36, Math.PI / 2), limb([0.02, 0, 0.14], [0.26, 0, -0.12], 0.04, '#f4eee2', 'shiny'), limb([-0.02, 0, 0.14], [-0.26, 0, -0.12], 0.04, '#f4eee2', 'shiny')));
const shellModel = () => bake(group(put(tube(0.17, 0.17, 0.46, '#d9a441', 'shiny', 10), 0, 0, -0.1, Math.PI / 2), put(ball(0.17, '#2f2b36', 'matte', [1, 1, 1.7]), 0, 0, 0.14)));
const soupModel = () => bake(group(put(ball(0.3, '#c9a640', 'matte', [1, 0.9, 1.5]), 0, 0, 0), put(ball(0.13, '#8fa03c'), 0.16, 0.12, 0.1), put(ball(0.12, '#8fa03c'), -0.14, -0.06, 0.22), put(tube(0.1, 0.1, 0.08, '#a8503a', 'matte', 8), 0.04, 0.2, -0.16)));
/** Pocisk z moździerza leci nosem w dół. */
const bombModel = () => bake(group(put(ball(0.34, '#2f2b36', 'matte', [1, 1.5, 1]), 0, 0, 0), put(tube(0.35, 0.35, 0.14, '#f2b632', 'matte', 12), 0, 0.06, 0), put(tube(0.1, 0.16, 0.5, '#55604a', 'matte', 8), 0, 0.66, 0), ...[0, 1, 2, 3].map((i) => put(box(0.34, 0.3, 0.05, '#c32633'), Math.cos(i * 1.571) * 0.2, 0.8, Math.sin(i * 1.571) * 0.2, 0, -i * 1.571))));
/** Magnes dźwigu na linie, nad placem. */
const clawModel = () => bake(group(put(tube(1.5, 1.6, 0.5, '#f2b632', 'matte', 16), 0, 0, 0), put(tube(1.3, 1.3, 0.16, '#2f2b36', 'matte', 16), 0, -0.3, 0), put(tube(0.5, 0.8, 0.5, '#2f2b36', 'matte', 10), 0, 0.45, 0), limb([0, 0.6, 0], [0, 40, 0], 0.07, '#2f2b36')), { shadows: false });

/** Kleks z falistym brzegiem: olej, ogień i cień. */
function blob(r: number, seed: number): THREE.CircleGeometry {
  const shape = new THREE.CircleGeometry(r, 26);
  const spots = shape.getAttribute('position');
  for (let i = 1; i < spots.count; i++) {
    const a = (i / 26) * Math.PI * 2;
    const k = 0.9 + 0.1 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 5 + seed * 2);
    spots.setXY(i, spots.getX(i) * k, spots.getY(i) * k);
  }
  return shape.rotateX(-Math.PI / 2) as THREE.CircleGeometry;
}

export class World {
  readonly art = new Art();
  calm = false;
  /** Dokąd patrzy kierowca względem maski: w prawo na plus, i w górę. */
  gaze = { turn: 0, pitch: 0 };
  /** Gdzie mysz celuje dźwigiem, jako część połowy placu. */
  aim = { x: 0, y: 0 };
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.08, 420);
  private readonly sun = new THREE.DirectionalLight();
  private readonly fill = new THREE.HemisphereLight();
  private readonly dome = new THREE.Mesh(new THREE.SphereGeometry(330, 20, 12), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  private readonly disc = new THREE.Mesh(new THREE.CircleGeometry(13, 28), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false }));
  private readonly fog = new THREE.Fog('#f3cf9c', 80, 210);
  private mood = -1;
  private readonly yard = new Yard();
  private readonly bits = new Bits();
  private readonly beams = new Beams();
  private readonly back = new THREE.PerspectiveCamera(46, 3.5, 0.3, 420);
  private readonly mirror: THREE.WebGLRenderTarget;
  private readonly glass: THREE.Group;
  private seats: Seat[] = [];
  private loose: Loose[] = [];
  private flashes: Flash[] = [];
  private bolts: Bolt[] = [];
  private readonly pool = new Map<string, { root: THREE.Object3D; used: boolean }>();
  private readonly blobs = [0, 1, 2, 3].map((seed) => blob(1, seed * 1.7));
  private readonly puff = new THREE.IcosahedronGeometry(1, 1);
  private readonly mats = {
    oil: new THREE.MeshStandardMaterial({ color: '#17131c', roughness: 0.15, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    ash: new THREE.MeshBasicMaterial({ color: '#3a2420', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    shade: new THREE.MeshBasicMaterial({ color: '#17131c', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }),
    ring: new THREE.MeshBasicMaterial({ color: '#e2231a', transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
    own: new THREE.MeshBasicMaterial({ color: '#ffbf3a', transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
    smoke: new THREE.MeshLambertMaterial({ color: '#d9d3d6', emissive: '#6d6870', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
    lamp: new THREE.MeshBasicMaterial({ color: '#ff4b3e' }),
  };
  private readonly hoop = new THREE.RingGeometry(0.86, 1, 36).rotateX(-Math.PI / 2);
  private readonly lamp = new THREE.SphereGeometry(0.11, 8, 6);
  private readonly models = { mine: mineModel(), hook: hookModel(), shell: shellModel(), claw: clawModel(), soup: soupModel(), bomb: bombModel(), ball: ballModel(), link: linkModel(), junk: JUNK.map((make) => make()) };
  private readonly eye = new THREE.Vector3(0, 30, 50);
  private readonly target = new THREE.Vector3();
  private shake = 0;
  private frames = 0;
  private shown = '';
  private size = { width: 1, height: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const { sun, scene } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0006;
    this.quality = new Quality(this.renderer, [sun]);
    scene.fog = this.fog;
    this.dome.renderOrder = -2;
    this.disc.renderOrder = -1;
    scene.add(sun, this.fill, this.dome, this.disc, this.yard.root, this.bits.mesh, this.beams.root);

    this.mirror = new THREE.WebGLRenderTarget(560, 160, { colorSpace: THREE.SRGBColorSpace });
    const { texture } = this.mirror;
    texture.wrapS = THREE.RepeatWrapping;
    texture.repeat.x = -1;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.143), new THREE.MeshBasicMaterial({ map: texture, fog: false }));
    plane.position.z = 0.014;
    this.glass = group(bake(group(put(box(0.53, 0.173, 0.02, '#2f2b36'), 0, 0, 0), limb([0, 0.07, -0.02], [0, 0.34, -0.05], 0.012, '#2f2b36')), { shadows: false }), plane);
    this.glass.rotation.set(-0.2, Math.PI, 0, 'YXZ');
    this.glass.position.set(0, 2.235, 0.14);
  }

  /** Niebo, słońce i mgła tego placu. */
  private light(yard: number): void {
    if (this.mood === yard) return;
    this.mood = yard;
    const { top, low, fog, sun, power, from, sky, earth, fill } = MOODS[yard % MOODS.length]!;
    // Cienie obejmują cały plac i trybuny, więc na dużym sięgają dalej.
    const far = YARDS[yard]!.half + 14;
    Object.assign(this.sun.shadow.camera, { left: -far, right: far, top: far, bottom: -far, near: 10, far: 170 }).updateProjectionMatrix();
    const spots = this.dome.geometry.getAttribute('position');
    const paint = new THREE.BufferAttribute(new Float32Array(spots.count * 3), 3);
    const [a, b] = [new THREE.Color(low), new THREE.Color(top)];
    for (let i = 0; i < spots.count; i++) a.clone().lerp(b, THREE.MathUtils.clamp(spots.getY(i) / 170, 0, 1)).toArray(paint.array, i * 3);
    this.dome.geometry.setAttribute('color', paint);
    this.fog.color.set(low);
    [this.fog.near, this.fog.far] = fog;
    this.sun.color.set(sun);
    this.sun.intensity = power;
    this.sun.position.set(...from);
    this.fill.color.set(sky);
    this.fill.groundColor.set(earth);
    this.fill.intensity = fill;
    this.disc.material.color.set(sun).lerp(new THREE.Color('#ffffff'), 0.5);
    this.disc.position.set(...from).setLength(310);
    this.disc.lookAt(0, 0, 0);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[]): void {
    this.art.refresh();
    for (const { car } of this.seats) this.scene.remove(car.root);
    this.seats = cast.map((general) => {
      const { uniform, trim } = GENERALS[general]!;
      const car = new Car(this.art, general, uniform, trim);
      this.scene.add(car.root);
      return { car, tick: -1, angle: 0, swing: 0, speed: 0, lean: 0, nod: 0, hood: true, burnt: false, dust: 0, smoke: 0, recoil: 0, punch: 0, jaw: 0.6, flat: 0, high: 0 };
    });
    this.sweep();
    this.shown = '';
  }

  /** Sprząta plac przed następną bitwą. */
  private sweep(): void {
    for (const { root } of this.loose) this.scene.remove(root);
    for (const { root } of this.pool.values()) this.scene.remove(root);
    this.loose = [];
    this.pool.clear();
    this.flashes = [];
    this.bolts = [];
    this.bits.clear();
    for (const seat of this.seats) seat.hood = true;
  }

  private throwOff(root: THREE.Object3D, from: THREE.Object3D, v: readonly [number, number, number], seconds = 9): void {
    from.updateWorldMatrix(true, false);
    from.matrixWorld.decompose(root.position, root.quaternion, root.scale);
    this.scene.add(root);
    this.loose.push({ root, v: new THREE.Vector3(...v), w: new THREE.Vector3(around(6), around(5), around(6)), until: performance.now() + seconds * 1000, sink: 0 });
    if (this.loose.length > 26) this.scene.remove(this.loose.shift()!.root);
  }

  onEvents(events: readonly GameEvent[], state: ScrapState, human: number): void {
    const spot = new THREE.Vector3();
    const me = state.players[human];
    for (const e of events) {
      // Cudza bójka daleko sypie połową iskier, a na drugim końcu placu ledwo co. Własną widać w całości.
      const own = ('player' in e && e.player === human) || ('by' in e && e.by === human) || ('other' in e && e.other === human);
      const where = 'player' in e ? state.players[e.player] : 'x' in e ? e : undefined;
      this.bits.share = own || !me || !where || me.how !== 'drive' ? 1 : Math.max(0.3, Math.min(1, 1.35 - gap(me, where) / 30));
      if (e.type === 'pick' || e.type === 'done') {
        if (e.type === 'pick') {
          const seat = this.seats[e.player]!;
          seat.nod = 0.05;
          this.bits.burst(at(state.players[e.player]!, 1.2, spot), 14, 4, SPARK, { from: 0.09, up: 1 });
        }
        continue;
      }
      if (e.type === 'ready') this.sweep();
      if (e.type === 'fire') {
        const seat = this.seats[e.player]!;
        const p = state.players[e.player]!;
        seat.car.muzzle(ROOF, spot);
        if (e.roof === GUN) this.bits.add(spot, [p.ax * 2, 0.5, -p.ay * 2], '#ffe07a', { life: 0.06, from: 0.2, to: 0.05, fall: 0 });
        else {
          seat.recoil = 1;
          const up = e.roof === MORTAR ? 8 : 0;
          for (let i = 0; i < 12; i++) this.bits.add(spot, [p.ax * (4 + Math.random() * 9) + around(1.6), up + around(1.6), -p.ay * (4 + Math.random() * 9) + around(1.6)], e.roof === SOUP ? PEAS[i % 4]! : i < 5 ? FIRE[i % 4]! : '#e8dfd2', { life: 0.4, from: 0.16, to: e.roof === SOUP ? 0.1 : 0.5, fall: e.roof === SOUP ? 8 : -1, drag: 4 });
          if (e.player === human) this.shake = Math.max(this.shake, 0.3);
        }
      }
      if (e.type === 'punch') {
        const p = state.players[e.player]!;
        this.seats[e.player]!.punch = 1;
        this.bits.burst(new THREE.Vector3(p.x + p.hx * 4, 1, -(p.y + p.hy * 4)), 10, 5, ['#f4eee2', '#ffe07a'], { from: 0.14, life: 0.3 });
        if (e.player === human) this.shake = Math.max(this.shake, 0.4);
      }
      if (e.type === 'grab') this.bits.burst(at(state.players[e.player]!, 1, spot), 16, 5, SPARK, { from: 0.1, up: 1 });
      if (e.type === 'arc') {
        this.bolts.push({ player: e.player, path: e.path, life: 0.24 });
        for (const id of e.path) this.bits.burst(at(state.players[id]!, 1.4, spot), 10, 5, ['#dff3ff', '#8fdcff', '#ffffff'], { from: 0.1, life: 0.35, up: 1 });
        if (e.path.includes(human)) this.shake = Math.max(this.shake, 0.35);
      }
      if (e.type === 'splat') {
        this.bits.burst(at(e, 1.3, spot), 34, 7, PEAS, { from: 0.26, to: 0.08, life: 0.9, up: 0.9 });
        if (e.player === human) this.shake = Math.max(this.shake, 0.4);
      }
      if (e.type === 'fix') this.bits.burst(at(state.players[e.player]!, 1.5, spot), 20, 4, SPARK, { from: 0.09, up: 1.4, life: 0.7 });
      if (e.type === 'clang') {
        this.bits.burst(at(e, 0.9, spot), 14 + e.power * 30, 6 + e.power * 10, SPARK, { from: 0.13, up: 1, life: 0.5 });
        if (e.player === human) this.shake = Math.max(this.shake, Math.min(0.9, e.power * 2.4));
      }
      if (e.type === 'ray') {
        const from = this.seats[e.player]!.car.muzzle(ROOF, new THREE.Vector3());
        const to = new THREE.Vector3(e.tx, 1.1, -e.ty);
        this.flashes.push({ from, to, life: 0.05 });
        this.bits.burst(to, e.hit ? 3 : 2, 4, e.hit ? SPARK : DUST, { from: 0.08, life: 0.25 });
      }
      if (e.type === 'rear') {
        this.seats[e.player]!.car.muzzle(REAR, spot);
        this.bits.burst(spot, 8, 3, e.rear === 3 ? ['#d9d3d6'] : SOOT, { from: 0.2, to: 0.5, fall: 1, life: 0.5 });
        if (e.player === human && e.rear === 1) this.shake = Math.max(this.shake, 0.35);
      }
      if (e.type === 'hit' && e.cause !== 'fire' && e.cause !== 'water' && e.cause !== 'flame') {
        const count = Math.min(22, 2 + e.damage * 0.5);
        this.bits.burst(at(e, 1, spot), count, 3 + Math.min(8, e.damage * 0.2), SPARK, { from: 0.1, life: 0.45, up: 1 });
        if (e.player === human) this.shake = Math.max(this.shake, Math.min(0.8, e.damage * 0.022));
      }
      if (e.type === 'hit' && e.tank) {
        const p = state.players[e.player]!;
        at({ x: p.x - p.hx * 2.1, y: p.y - p.hy * 2.1 }, 1.1, spot);
        this.bits.burst(spot, Math.min(26, 3 + e.damage * 0.35), 4 + Math.min(7, e.damage * 0.1), FIRE, { from: 0.4, to: 0.08, fall: -2, life: 0.5, up: 1 });
      }
      if (e.type === 'bump') {
        this.bits.burst(at(e, 0.5, spot), 8 + e.power * 30, 4 + e.power * 12, DUST, { from: 0.16, to: 0.4, fall: 3, life: 0.6 });
        if (e.player === human || e.other === human) this.shake = Math.max(this.shake, Math.min(0.9, e.power * 2.2));
      }
      if (e.type === 'boom') {
        const big = e.what === 'wreck' ? 1.6 : e.what === 'barrel' ? 1.5 : e.what === 'mortar' ? 1.3 : e.what === 'mine' ? 1.1 : 0.9;
        if (e.what === 'wreck') this.yard.cheer(0.9);
        at(e, 0.9, spot);
        this.bits.burst(spot, 26 * big, 13 * big, FIRE, { from: 0.55 * big, to: 0.1, fall: 4, life: 0.55, up: 0.9 });
        this.bits.burst(spot, 16 * big, 7 * big, SOOT, { from: 0.4, to: 1.3 * big, fall: -2, life: 1.3, up: 1, drag: 2 });
        if (me) this.shake = Math.max(this.shake, Math.max(0, 0.9 * big - gap(me, e) / 22));
      }
      if (e.type === 'slam') {
        const machine = machinesOf(state)[e.machine]!;
        for (let i = 0; i < 26; i++) this.bits.add(at(machine, 0.3, spot).add(new THREE.Vector3(around(3.4), 0, around(3.4))), [around(7), 2, around(7)], DUST[i % 3]!, { life: 0.8, from: 0.3, to: 0.8, fall: 1, drag: 2 });
        if (me) this.shake = Math.max(this.shake, Math.max(0, 1 - gap(me, machine) / 26));
      }
      if (e.type === 'crush') this.seats[e.player]!.flat = 1;
      if (e.type === 'land') {
        this.bits.burst(at(state.players[e.player]!, 0.3, spot), 30, 10, DUST, { from: 0.35, to: 0.9, fall: 2, life: 0.9, drag: 2 });
        this.seats[e.player]!.flat = 0.7;
        if (me) this.shake = Math.max(this.shake, Math.max(0, 1 - gap(me, state.players[e.player]!) / 20));
      }
      if (e.type === 'ignite') this.bits.burst(at(e, 0.3, spot), 24, 7, FIRE, { from: 0.5, to: 0.1, fall: -3, life: 0.7 });
      if (e.type === 'tear') {
        const p = state.players[e.player]!;
        const seat = this.seats[e.player]!;
        const old = seat.car.gears[e.slot];
        // Boki odpadają osobno, każdy w swoją stronę. Po lewej ręce kierowcy jest dodatnie `x`.
        const both = e.slot === SIDES;
        for (const side of both ? [1, -1] : [Math.random() < 0.5 ? -1 : 1]) {
          const copy = both ? flank(p.car[SIDES]!, side) : gearOf(e.slot, p.car[e.slot]!).root;
          const far = both ? 7 : 3;
          const away = both ? ([-p.hy * side * far, -p.hx * side * far] as const) : ([e.vy * side * far, e.vx * side * far] as const);
          this.throwOff(copy, old?.root ?? seat.car.body, [e.vx * 4 + p.vx * 50 + away[0], 8 + Math.random() * 3, -e.vy * 4 - p.vy * 50 + away[1]]);
          copy.scale.setScalar(1);
          this.bits.burst(both ? at(p, 1, spot) : copy.position, 18, 7, SPARK, { from: 0.12, up: 1.2, life: 0.7 });
        }
      }
      if (e.type === 'zap') this.seats[e.player]!.nod = 0.08;
      if (e.type === 'junk') {
        this.bits.burst(at(e, 0.3, spot), 34, 11, DUST, { from: 0.35, to: 0.9, fall: 2, life: 0.9, drag: 2 });
        if (me) this.shake = Math.max(this.shake, Math.max(0, 0.8 - gap(me, e) / 20));
      }
    }
    this.bits.share = 1;
  }

  /** Gdzie na ekranie jest ten punkt placu. */
  spot(p: { x: number; y: number }, lift = 0): Spot {
    const v = at(p, lift);
    const ahead = v.clone().sub(this.camera.position).dot(this.camera.getWorldDirection(new THREE.Vector3())) > 0.5;
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, seen: ahead && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
  }

  /** Jak wysoko trzeba zawiesić podpis nad tym autem. */
  over(id: number): number {
    return 3.5 + (this.seats[id]?.high ?? 0);
  }

  /** W którą stronę trzeba się obrócić, żeby to zobaczyć. Zero to przed siebie, w prawo na plus. */
  bearing(p: { x: number; y: number }): number {
    const v = at(p).sub(this.camera.position).applyQuaternion(this.camera.quaternion.clone().invert());
    return Math.atan2(v.x, -v.z);
  }

  render({ state, alpha, time, dt, eye }: Look<ScrapState>): void {
    const ahead = state.phase === 'fight' || state.phase === 'rest' ? alpha : 0;
    this.light(state.yard);
    this.beams.start(this.camera.position);
    const mine = this.seats[eye];
    this.yard.update(state, time, dt, this.bits, this.beams, state.phase === 'build' && mine ? { from: this.eye, to: mine.car.root.position } : null);
    state.players.forEach((p, id) => this.drive(state, p, id, ahead, time, dt, id === eye));
    this.things(state, ahead, time, eye);
    this.flashes = this.flashes.filter((f) => (f.life -= dt) > 0);
    for (const { from, to } of this.flashes) this.beams.line(from, to, 0.03, '#fff0b0');
    this.bolts = this.bolts.filter((b) => (b.life -= dt) > 0);
    for (const { player, path } of this.bolts) {
      let from = this.seats[player]!.car.muzzle(ROOF, new THREE.Vector3());
      for (const id of path) {
        const to = at(state.players[id]!, 1.3 + this.seats[id]!.high);
        const wild = Math.max(0.3, Math.min(1, from.distanceTo(to) * 0.09));
        for (let i = 0; i < 3; i++) this.beams.arc(from, to, i ? 0.025 : 0.055, i ? '#8fdcff' : '#ffffff', wild);
        from = to;
      }
    }
    this.beams.end();
    this.tumble(dt);
    this.bits.draw(dt, this.camera.position);
    this.shoot(state, eye, ahead, dt, time);
    this.quality.frame();
    this.reflect(state, eye);
    this.renderer.render(this.scene, this.camera);
  }

  /** Jedno auto: gdzie stoi, jak się przechyla i co z niego leci. */
  private drive(state: ScrapState, p: Player, id: number, ahead: number, time: number, dt: number, own: boolean): void {
    const seat = this.seats[id]!;
    const { car } = seat;
    const { tick } = state;
    const inside = own && p.how === 'drive' && (state.phase === 'fight' || state.phase === 'rest' || (state.phase === 'ready' && state.phaseEndsAt - tick < R.readyTicks - CLIMB));
    if (car.inside !== inside) car.inside = inside;
    car.wear(p.car, p.parts);
    car.root.visible = p.how !== 'crane';
    if (seat.burnt !== (p.how !== 'drive')) this.char(seat, p.how !== 'drive');
    if (!car.root.visible) return;

    const angle = Math.atan2(p.hx, -p.hy);
    if (seat.tick !== tick) {
      seat.swing = tick - seat.tick < 4 ? wrap(angle - seat.angle) / Math.max(1, tick - seat.tick) : 0;
      seat.angle = angle;
      seat.tick = tick;
    }
    const along = p.vx * p.hx + p.vy * p.hy;
    const side = p.vx * p.hy - p.vy * p.hx;
    const speed = along * 60;
    const push = dt ? (speed - seat.speed) / dt : 0;
    seat.speed = speed;
    seat.lean += (THREE.MathUtils.clamp(seat.swing * Math.abs(along) * 9 + side * 0.25, -0.14, 0.14) - seat.lean) * soft(dt, 9);
    seat.nod += (THREE.MathUtils.clamp(-push * 0.0022, -0.07, 0.07) - seat.nod) * soft(dt, 8);
    seat.recoil = Math.max(0, seat.recoil - dt * 5);
    seat.punch = Math.max(0, seat.punch - dt * 2.6);
    seat.jaw += ((p.grab >= 0 ? 0.05 : p.front ? 0.35 : 0.8) - seat.jaw) * soft(dt, 16);
    const { root, body } = car;
    root.position.set(p.x + p.vx * ahead, 0, -(p.y + p.vy * ahead));
    root.rotation.y = angle + seat.swing * ahead;
    const floating = p.car[0] === HOVER && p.how === 'drive' ? 0.14 + Math.sin(time / 330 + id * 2) * 0.05 : 0;
    let roll = seat.lean;
    let high = floating + Math.abs(Math.sin(time / 47 + id)) * Math.min(0.02, Math.abs(along) * 0.06);
    if (tick < p.tipped) {
      const left = p.tipped - tick - ahead;
      const gone = R.wedge.ticks - left;
      const over = gone < 32 ? gone / 32 : left < 24 ? 2 - left / 24 : 1;
      roll = Math.PI * over;
      high = gone < 32 ? Math.sin((gone / 32) * Math.PI) * 2.2 : left < 24 ? Math.sin((left / 24) * Math.PI) * 0.8 : 0;
    }
    let pitch = seat.nod;
    let leap = 0;
    if (tick < p.airUntil && p.hop) {
      const k = Math.min(1, (tick - p.airAt + ahead) / R.spring.ticks);
      high += R.spring.high * 4 * k * (1 - k);
      pitch += (k - 0.5) * 0.5;
      leap = k < 0.14 ? k / 0.14 : Math.max(0, 1 - (k - 0.14) * 2.4);
    } else if (tick < p.airUntil) {
      // Na elektromagnesie kołysze się i powoli kręci.
      high += liftOf(tick - p.airAt + ahead, MACHINES[LIFT]!.on);
      roll += Math.sin(time / 420 + id) * 0.12;
    }
    seat.high = high;
    seat.flat = Math.max(0, seat.flat - dt * 0.55);
    if (p.how === 'wreck') {
      const gone = tick - p.since + ahead;
      roll = Math.min(0.25, gone * 0.03);
      high = gone > 42 ? ((gone - 42) / 33) ** 2 * 26 : Math.max(0, Math.sin((Math.min(gone, 26) / 26) * Math.PI)) * 1.5;
      if (gone > 30) {
        this.need('claw' + id, this.models.claw, (claw) => claw.position.set(root.position.x, Math.max(high + 2.9, 2.9 + Math.max(0, 42 - gone) * 1.2), root.position.z));
      }
    }
    body.rotation.set(pitch, 0, roll);
    body.position.set(Math.sin(roll) * 1.1, 1.1 - Math.cos(roll) * 1.1 + high, 0);
    // Zgniecione auto jest płaskie i szersze, a po chwili sprężyny prostują je z powrotem.
    const flat = Math.min(1, seat.flat * 1.6) * (inside ? 0.25 : 0.55);
    body.scale.set(1 + flat * 0.3, 1 - flat, 1 + flat * 0.2);
    const aim = Math.atan2(p.ax, -p.ay);
    const yaw = own && inside ? -this.gaze.turn : wrap(aim - angle);
    car.move({ roll: along * (dt * 60), steer: THREE.MathUtils.clamp(seat.swing * -24, -1, 1), yaw, saw: p.front, gun: p.roof, punch: seat.punch > 0.8 ? (1 - seat.punch) * 5 : seat.punch / 0.8, jaw: seat.jaw, leap, dt });
    car.turret.rotation.x = own && inside ? -this.gaze.pitch * 0.7 : 0;
    car.turret.rotation.order = 'YXZ';
    if (car.gears[ROOF]) car.gears[ROOF].root.position.z = (inside ? 0.34 : 0) - seat.recoil * 0.3;

    const life = p.hp / fullHp(p);
    if (seat.hood && life < 0.6 && state.phase === 'fight' && p.how === 'drive' && car.hood) {
      seat.hood = false;
      this.throwOff(car.hood.clone(), car.hood, [p.vx * 30 + around(2), 9, -p.vy * 30 + around(2)], 7);
    }
    car.hooded = seat.hood;
    if (state.phase === 'build' || !dt) return;
    this.effects(state, p, seat, life, along, side, dt, inside);
  }

  private char(seat: Seat, on: boolean): void {
    seat.burnt = on;
    seat.car.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.userData.clean ??= object.material;
      object.material = on ? CHARRED : (object.userData.clean as THREE.Material);
    });
  }

  private effects(state: ScrapState, p: Player, seat: Seat, life: number, along: number, side: number, dt: number, inside: boolean): void {
    const { tick } = state;
    const { car } = seat;
    const { bits } = this;
    const world = (x: number, y: number, z: number) => car.body.localToWorld(new THREE.Vector3(x, y, z));
    car.root.updateMatrixWorld(true);
    // Kurz spod kół: im bardziej zarzuca, tym go więcej.
    seat.dust += dt * (Math.abs(along) * 40 + Math.abs(side) * 190);
    while (seat.dust > 1) {
      seat.dust -= 1;
      bits.add(world(around(1), 0.2, -1.3 + around(0.5)), [around(1) - p.vx * 12, 0.8 + Math.random(), around(1) + p.vy * 12], tick < p.oily ? '#2a242f' : DUST[Math.floor(Math.random() * 3)]!, { life: 0.7, from: 0.14, to: 0.62, fall: -0.4, drag: 2 });
    }
    const choked = p.parts[ENGINE]! <= 0 || p.stall > 0;
    if (p.how === 'wreck' || life < 0.3 || choked) {
      seat.smoke += dt * (p.how === 'wreck' ? 34 : 15);
      while (seat.smoke > 1) {
        seat.smoke -= 1;
        // Od środka dym leci bokiem, żeby nie zasłonić wszystkiego.
        bits.add(world(inside ? (Math.random() < 0.5 ? -0.7 : 0.7) : around(0.5), 1.2, 1.1 + around(0.4)), [around(0.6), 2.4, around(0.6)], p.how === 'wreck' && Math.random() < 0.4 ? FIRE[Math.floor(Math.random() * 4)]! : SOOT[Math.floor(Math.random() * 3)]!, { life: 1.1, from: 0.16, to: inside ? 0.4 : 0.85, fall: -1.5 });
      }
    }
    // Z gołego baku kapie.
    if (bare(p) && p.how === 'drive' && Math.random() < dt * 22) bits.add(world(around(0.5), 0.9, -2), [around(0.4), 0.4, around(0.4)], '#e0a021', { life: 0.5, from: 0.1, to: 0.05, fall: 9 });
    if (tick < p.burning) for (let i = 0; i < 2; i++) bits.add(world(inside ? (Math.random() < 0.5 ? -0.85 : 0.85) : around(0.9), 0.9 + Math.random() * 0.5, (inside ? 1.5 : 0) + around(inside ? 0.6 : 1.5)), [around(0.7), 2.6, around(0.7)], FIRE[Math.floor(Math.random() * 4)]!, { life: 0.42, from: inside ? 0.17 : 0.34, to: 0.05, fall: -4 });
    if (tick < p.wet && Math.random() < dt * 26) bits.add(world(around(1), 1.1, around(1.6)), [0, 0, 0], '#8fd3f4', { life: 0.5, from: 0.07, to: 0.05 });
    if (p.how !== 'drive') return;
    const from = new THREE.Vector3();
    const ride = [p.vx * 60, -p.vy * 60] as const;
    if (p.front && has(p, FRONT, FLAME)) {
      car.muzzle(FRONT, from);
      for (let i = 0; i < 4; i++) {
        const k = 14 + Math.random() * 7;
        bits.add(from, [ride[0] + p.hx * k + around(2.2), 0.4 + around(1), ride[1] - p.hy * k + around(2.2)], FIRE[Math.floor(Math.random() * 4)]!, { life: 0.42, from: 0.12, to: 0.72, fall: -3, drag: 1.4 });
      }
    }
    if (p.front && has(p, FRONT, PROD)) {
      const tips = [-0.34, 0.34].map((x) => world(x, 0.78, 2.92));
      this.beams.arc(tips[0]!, tips[1]!, 0.025, '#bfeaff', 0.3);
    }
    if (p.front && (has(p, FRONT, SAW) || has(p, FRONT, DRILL)) && Math.random() < (p.grind > 4 ? 0.9 : 0.3)) bits.add(world(around(0.1), 0.7, 3.1), [around(2), 2, around(2)], '#ffd25a', { life: 0.25, from: 0.05 });
    if (p.roof && has(p, ROOF, WATER)) {
      car.muzzle(ROOF, from);
      for (let i = 0; i < 5; i++) {
        const k = 25 + Math.random() * 6;
        bits.add(from, [ride[0] + p.ax * k + around(1.1), 1.6 + around(0.7), ride[1] - p.ay * k + around(1.1)], WATERY[i % 3]!, { life: 0.6, from: 0.1, to: 0.26, fall: 7 });
      }
    }
    if (p.roof && has(p, ROOF, COIL)) {
      car.muzzle(ROOF, from);
      for (let i = 0; i < 2; i++) this.beams.arc(from, from.clone().add(new THREE.Vector3(p.ax * 2 + around(1.6), around(0.9), -p.ay * 2 + around(1.6))), 0.016, i ? '#8fdcff' : '#ffffff', 0.5);
    }
    // Z rur wyścigowego silnika strzela ogień, kiedy jedzie na całego.
    if (has(p, ENGINE, RACE) && along > 0.2 && Math.random() < dt * 30) bits.add(world(Math.random() < 0.5 ? 0.78 : -0.78, 1.24, 0.8 + around(0.3)), [around(0.6) - p.vx * 20, 0.8, around(0.6) + p.vy * 20], FIRE[Math.floor(Math.random() * 3)]!, { life: 0.16, from: 0.13, to: 0.03, fall: -2 });
    if (p.roof && has(p, ROOF, MAGNET)) {
      car.muzzle(ROOF, from);
      const held = state.players[p.held];
      const to = held ? at(held, 1.1) : new THREE.Vector3(p.x + p.ax * 11, 1.3, -(p.y + p.ay * 11));
      for (let i = 0; i < (held ? 4 : 1); i++) this.beams.arc(from, to, held ? 0.045 : 0.02, i % 2 ? '#ff6a7a' : '#8fb8ff', held ? 1.1 : 0.7);
    }
    if (tick < p.boost) {
      car.muzzle(REAR, from);
      for (let i = 0; i < 5; i++) bits.add(from, [ride[0] - p.hx * 15 + around(2), around(1.5), ride[1] + p.hy * 15 + around(2)], FIRE[i % 4]!, { life: 0.35, from: 0.42, to: 0.1, fall: -1 });
    }
    if (tick < p.stun) {
      const a = world(around(1), 1.3, around(1.6));
      this.beams.arc(a, world(around(1), 0.7, around(1.6)), 0.02, '#bfeaff', 0.5);
    }
    const hooked = state.players[p.hooked];
    if (hooked && has(p, ROOF, HARPOON)) this.beams.line(car.muzzle(ROOF, from), at(hooked, 1.1), 0.045, '#3a3440');
  }

  /** Rzecz na placu: bierze bryłę z pamięci i ustawia ją. Nieużyte w tej klatce znikają. */
  private need(key: string, model: THREE.Object3D | (() => THREE.Object3D), place: (root: THREE.Object3D) => void): void {
    let one = this.pool.get(key);
    if (!one) {
      one = { root: typeof model === 'function' ? model() : model.clone(), used: true };
      this.pool.set(key, one);
      this.scene.add(one.root);
    }
    one.used = true;
    place(one.root);
  }

  private things(state: ScrapState, ahead: number, time: number, eye: number): void {
    const { tick } = state;
    const { mats } = this;
    for (const s of state.spots) {
      const key = `${s.kind}:${s.since}:${s.by}:${s.x.toFixed(1)}`;
      const age = tick - s.since + ahead;
      const fresh = Math.min(1, age / 14);
      const fade = Math.min(1, (s.until - tick) / 30);
      const look = Math.abs(Math.round(s.x * 7 + s.y)) % 4;
      if (s.kind === 'oil' || s.kind === 'fire') this.need(key, () => new THREE.Mesh(this.blobs[look], s.kind === 'oil' ? mats.oil : mats.ash), (root) => {
        root.position.set(s.x, 0.07, -s.y);
        root.scale.setScalar(Math.max(0.01, s.r * (s.kind === 'oil' ? fresh : 1) * fade));
      });
      if (s.kind === 'fire') for (let i = 0; i < 2; i++) {
        const [a, far] = [Math.random() * 6.3, Math.sqrt(Math.random()) * s.r * 0.9];
        this.bits.add(new THREE.Vector3(s.x + Math.sin(a) * far, 0.2, -s.y + Math.cos(a) * far), [around(0.4), 2 + Math.random() * 1.5, around(0.4)], FIRE[Math.floor(Math.random() * 4)]!, { life: 0.55, from: 0.42, to: 0.08, fall: -3 });
      }
      if (s.kind === 'mine') this.need(key, () => group(this.models.mine.clone(), put(new THREE.Mesh(this.lamp, mats.lamp), 0, 0.33, 0)), (root) => {
        root.position.set(s.x, 0, -s.y);
        root.children[1]!.visible = age > R.mines.arm ? Math.sin(time / 90 + s.since) > -0.2 : false;
      });
      if (s.kind === 'smoke') this.need(key, () => group(...Array.from({ length: 11 }, (_, i) => {
        const puff = new THREE.Mesh(this.puff, mats.smoke);
        const a = i * 2.4;
        const far = Math.sqrt(i / 11) * s.r * 0.78;
        puff.scale.set(2.3 + (i % 3) * 0.5, 1.9 + (i % 4) * 0.35, 2.3 + (i % 2) * 0.6);
        return put(puff, Math.sin(a) * far, 1.3 + (i % 3) * 0.7, Math.cos(a) * far);
      })), (root) => {
        root.position.set(s.x, 0, -s.y);
        root.rotation.y = time / 5200;
        root.scale.setScalar(Math.max(0.01, Math.min(1, age / 22) * fade));
      });
    }
    state.shots.forEach((shot) => {
      const key = `${shot.kind}:${shot.by}`;
      const x = shot.x + shot.vx * ahead;
      const y = shot.y + shot.vy * ahead;
      this.need(key, this.models[shot.kind], (root) => {
        root.position.set(x, 1.5, -y);
        root.rotation.y = Math.atan2(shot.vx, -shot.vy);
      });
      if (shot.kind === 'shell') this.bits.add(new THREE.Vector3(x, 1.5, -y), [around(0.5), 0.3, around(0.5)], '#cfc4b6', { life: 0.5, from: 0.14, to: 0.34, fall: -0.5 });
      else if (shot.kind === 'soup') this.bits.add(new THREE.Vector3(x, 1.5, -y), [around(1), 0.4, around(1)], PEAS[Math.floor(Math.random() * 4)]!, { life: 0.5, from: 0.13, to: 0.05, fall: 8 });
      else this.beams.line(this.seats[shot.by]!.car.muzzle(ROOF, new THREE.Vector3()), new THREE.Vector3(x, 1.5, -y), 0.04, '#3a3440');
    });
    for (const junk of state.junk) {
      if (junk.look < 0) {
        this.bomb(junk, tick + ahead);
        continue;
      }
      const left = Math.max(0, junk.at - tick - ahead);
      const key = `junk:${junk.by}:${junk.at}`;
      this.need(`${key}:cień`, () => group(new THREE.Mesh(this.blobs[0], mats.shade), new THREE.Mesh(this.hoop, mats.ring)), (root) => {
        root.position.set(junk.x, 0.09, -junk.y);
        root.children[0]!.scale.setScalar(R.crane.r * (1.15 - (left / R.crane.fall) * 0.75));
        root.children[1]!.scale.setScalar(R.crane.r + 0.3);
      });
      this.need(key, this.models.junk[junk.look % 4]!, (root) => {
        root.position.set(junk.x, 1 + (left / R.crane.fall) ** 1.6 * 34, -junk.y);
        root.rotation.set(left * 0.02, junk.look + left * 0.03, left * 0.015);
      });
    }
    this.balls(state, ahead);
    const me = state.players[eye];
    // Własny moździerz pokazuje, gdzie spadnie pocisk.
    if (me && state.phase === 'fight' && isIn(me) && has(me, ROOF, MORTAR) && tick >= me.waits[ROOF]!) {
      const goal = mortarAt(state, eye);
      this.need('moździerz', () => new THREE.Mesh(this.hoop, mats.own), (root) => {
        root.position.set(goal.x, 0.09, -goal.y);
        root.scale.setScalar(R.mortar.r * (0.94 + Math.sin(time / 130) * 0.05));
      });
    }
    state.players.forEach((p, id) => {
      if (p.how !== 'crane' || state.phase !== 'fight') return;
      const ready = tick >= p.waits[ROOF]!;
      this.need(`dźwig:${id}`, () => group(new THREE.Mesh(this.blobs[1], mats.shade), new THREE.Mesh(this.hoop, id === eye ? mats.own : mats.ring)), (root) => {
        root.position.set(p.x, 0.08, -p.y);
        root.children[0]!.scale.setScalar(R.crane.r);
        root.children[1]!.scale.setScalar(R.crane.r + 0.3);
        root.children[1]!.visible = id === eye || ready;
      });
      if (id !== eye) this.need(`hak:${id}`, this.models.claw, (root) => root.position.set(p.x, 15, -p.y));
      if (id !== eye && ready) this.need(`ładunek:${id}`, this.models.junk[id % 4]!, (root) => root.position.set(p.x, 13.4, -p.y));
    });
    for (const [key, one] of this.pool) {
      if (one.used) one.used = false;
      else {
        this.scene.remove(one.root);
        this.pool.delete(key);
        // Złom, który spadł, zostaje na chwilę na placu.
        if (/^junk:\d+:\d+$/.test(key)) {
          this.scene.add(one.root);
          this.loose.push({ root: one.root, v: new THREE.Vector3(around(2), 4, around(2)), w: new THREE.Vector3(around(2), around(2), around(2)), until: performance.now() + 2600, sink: 0 });
        }
      }
    }
  }

  /** Pocisk z moździerza: najpierw idzie w niebo z lufy, a potem spada na swój cień. */
  private bomb(junk: Junk, now: number): void {
    const left = Math.max(0, junk.at - now);
    const key = `pocisk:${junk.by}:${junk.at}`;
    const gone = 1 - left / R.mortar.fall;
    this.need(`${key}:cień`, () => group(new THREE.Mesh(this.blobs[2], this.mats.shade), new THREE.Mesh(this.hoop, this.mats.ring)), (root) => {
      root.position.set(junk.x, 0.09, -junk.y);
      root.children[0]!.scale.setScalar(R.mortar.r * (0.3 + gone * 0.7));
      root.children[1]!.scale.setScalar(R.mortar.r);
    });
    this.need(key, this.models.bomb, (root) => {
      const rising = gone < 0.35;
      const from = this.seats[junk.by]!.car.root.position;
      if (rising) root.position.set(from.x + (junk.x - from.x) * gone * 0.5, 3 + (gone / 0.35) * 44, from.z + (-junk.y - from.z) * gone * 0.5);
      else root.position.set(junk.x, 0.6 + (left / R.mortar.fall / 0.65) ** 1.3 * 46, -junk.y);
      root.rotation.set(rising ? Math.PI : 0, gone * 9, 0);
      this.bits.add(root.position, [around(0.4), 0.3, around(0.4)], '#cfc4b6', { life: 0.5, from: 0.2, to: 0.42, fall: -0.4 });
    });
  }

  /** Kule na łańcuchach, razem z ogniwami do zaczepu. */
  private balls(state: ScrapState, ahead: number): void {
    if (state.phase !== 'fight' && state.phase !== 'rest') return;
    const hook = new THREE.Vector3();
    state.players.forEach((p, id) => {
      if (!isIn(p) || !has(p, REAR, BALL)) return;
      const seat = this.seats[id]!;
      const where = new THREE.Vector3(p.ball.x + p.ball.vx * ahead, R.ball.r + seat.high * 0.7, -(p.ball.y + p.ball.vy * ahead));
      seat.car.muzzle(REAR, hook);
      this.need(`kula:${id}`, () => group(this.models.ball.clone(), ...Array.from({ length: LINKS }, () => this.models.link.clone())), (root) => {
        const [iron, ...links] = root.children;
        iron!.position.copy(where);
        iron!.lookAt(hook);
        links.forEach((link, i) => {
          const k = (i + 0.5) / LINKS;
          link.position.lerpVectors(hook, where, k * 0.84);
          link.position.y -= Math.sin(k * Math.PI) * 0.16;
          link.lookAt(where);
          link.rotateZ(i % 2 ? Math.PI / 2 : 0);
        });
      });
      const speed = Math.hypot(p.ball.vx, p.ball.vy);
      if (speed > 0.1 && seat.high < 0.5 && Math.random() < speed * 1.6) this.bits.add(where.clone().setY(0.15), [around(1.4), 1 + Math.random(), around(1.4)], DUST[Math.floor(Math.random() * 3)]!, { life: 0.6, from: 0.14, to: 0.5, fall: 0, drag: 2 });
    });
  }

  /** Oderwane części i maski: lecą, toczą się, a po chwili zapadają w błoto. */
  private tumble(dt: number): void {
    const now = performance.now();
    this.loose = this.loose.filter((one) => {
      const { root, v, w } = one;
      if (now > one.until) one.sink += dt;
      v.y -= 22 * dt;
      root.position.addScaledVector(v, dt);
      root.rotation.x += w.x * dt;
      root.rotation.y += w.y * dt;
      root.rotation.z += w.z * dt;
      const floor = 0.3 - one.sink * 1.6;
      if (root.position.y < floor) {
        root.position.y = floor;
        if (v.y < 0) v.y *= -0.34;
        v.x *= 0.72;
        v.z *= 0.72;
        w.multiplyScalar(0.62);
      }
      if (one.sink < 1.2) return true;
      this.scene.remove(root);
      return false;
    });
  }

  /** Kamera: przy składaniu krąży wokół auta, w bitwie siedzi w głowie kierowcy, a po rozbiciu wisi na dźwigu. */
  private shoot(state: ScrapState, eye: number, ahead: number, dt: number, time: number): void {
    const { camera, size } = this;
    const me = state.players[eye];
    const seat = this.seats[eye];
    camera.clearViewOffset();
    let fov = FOV;
    const wanted = new THREE.Vector3();
    const target = new THREE.Vector3();
    let mode = 'menu';
    const t = state.phase === 'ready' ? R.readyTicks - (state.phaseEndsAt - state.tick) + ahead : 0;
    if (!me || !seat) {
      const a = time / 14000;
      wanted.set(Math.sin(a) * 30, 15, Math.cos(a) * 30);
      fov = 52;
    } else if (state.phase === 'build' || (state.phase === 'ready' && t < CLIMB)) {
      mode = 'garage';
      const k = state.phase === 'build' ? 0 : THREE.MathUtils.smoothstep(t, 0, CLIMB);
      const front = Math.atan2(me.hx, -me.hy);
      const a = front + 0.62 + Math.sin(time / 3400) * 0.5;
      const far = 11.2 - k * 7.6;
      const { position } = seat.car.root;
      wanted.set(position.x + Math.sin(a) * far, 4.3 - k * 0.6, position.z + Math.cos(a) * far);
      target.set(position.x, 1.15 + k * 0.5, position.z);
      fov = 42;
      // Auto stoi w prawej połowie, bo lewą zajmuje półka z częściami.
      if (state.phase === 'build') camera.setViewOffset(size.width, size.height, -size.width * 0.2, -size.height * 0.02, size.width, size.height);
    } else if (me.how === 'drive') {
      mode = 'cabin';
      const { body, root } = seat.car;
      root.updateMatrixWorld(true);
      camera.position.copy(body.localToWorld(new THREE.Vector3(...EYE)));
      const tilt = this.calm ? new THREE.Quaternion().setFromEuler(new THREE.Euler(0, root.rotation.y, 0)) : body.getWorldQuaternion(new THREE.Quaternion());
      if (this.calm) camera.position.set(root.position.x + Math.sin(root.rotation.y) * EYE[2], EYE[1], root.position.z + Math.cos(root.rotation.y) * EYE[2]);
      camera.quaternion.copy(tilt).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.gaze.pitch, Math.PI - this.gaze.turn, 0, 'YXZ')));
      fov = FOV + (this.calm ? 0 : Math.min(16, Math.max(0, Math.abs(seat.speed) - 8) * 0.7) + (state.tick < me.boost ? 6 : 0));
    } else if (me.how === 'wreck') {
      mode = 'wreck';
      target.set(me.x, 2, -me.y);
      wanted.set(me.x * 0.72 - me.hx * 3, 15, -me.y * 0.72 + 15 + me.hy * 3);
      fov = 52;
    } else {
      mode = 'crane';
      const whole = wholeOf(state);
      const k = halfOf(state) / whole;
      target.set(me.x * 0.55, 0, -me.y * 0.55);
      wanted.set(target.x, (26 + 20 * k) * (whole / 34), target.z + 15);
      fov = 56;
    }
    if (mode !== 'cabin') {
      const cut = this.shown !== mode && (this.shown === '' || mode === 'garage' || mode === 'menu');
      const k = cut ? 1 : soft(dt, mode === 'garage' ? 6 : 4);
      if (this.shown === 'cabin') this.eye.copy(camera.position);
      this.eye.lerp(wanted, k);
      this.target.lerp(target, cut ? 1 : soft(dt, 6));
      camera.position.copy(this.eye);
      camera.lookAt(this.target);
    } else {
      this.eye.copy(camera.position);
      this.target.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(6));
    }
    this.shown = mode;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    if (!this.calm && this.shake > 0) {
      const k = this.shake * this.shake * (mode === 'cabin' ? 0.07 : 0.03);
      camera.rotateX(Math.sin(time / 21) * k);
      camera.rotateY(Math.sin(time / 17 + 2) * k);
      camera.rotateZ(Math.sin(time / 26 + 4) * k);
    }
    const aspect = size.width / size.height;
    // Na wąskim ekranie trzeba szerzej, inaczej nic by się nie zmieściło po bokach.
    const wide = aspect < 1.5 ? fov * (1.5 / aspect) ** 0.6 : fov;
    if (Math.abs(camera.fov - wide) > 0.01) camera.fov += (wide - camera.fov) * (mode === 'cabin' ? soft(dt, 7) : 1);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  /** Lusterko: drugi, mały obraz z kamery nad tylną blachą. Co drugą klatkę, bo to i tak szybciej niż w prawdziwym. */
  private reflect(state: ScrapState, eye: number): void {
    const seat = this.seats[eye];
    const on = this.shown === 'cabin' && seat;
    const { glass } = this;
    if (!on) {
      glass.removeFromParent();
      return;
    }
    if (glass.parent !== seat.car.body) seat.car.body.add(glass);
    if (this.frames++ % 2 && state.tick > 2) return;
    const { body } = seat.car;
    this.back.position.copy(body.localToWorld(new THREE.Vector3(0, 2.5, -1)));
    this.back.quaternion.copy(body.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.11, 0, 0)));
    glass.visible = false;
    this.renderer.setRenderTarget(this.mirror);
    this.renderer.render(this.scene, this.back);
    this.renderer.setRenderTarget(null);
    glass.visible = true;
  }

  /** Czy widać to auto przez dym. */
  hidden(state: ScrapState, id: number, from: number): boolean {
    const p = state.players[id]!;
    return !isIn(p) || Boolean(smokeAt(state, p)) || Boolean(smokeAt(state, state.players[from]!));
  }
}

/** Ile ogniw ma łańcuch. */
const LINKS = 9;
/** Ile ticków kamera wsiada do auta przed bitwą. */
const CLIMB = 56;
