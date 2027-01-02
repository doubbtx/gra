import * as THREE from 'three';
import { skyDome } from '../../crew/ui/plots.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK } from '../data/look.ts';
import { CROWD, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { MONUMENT, SQUARE, STREETS, streetOf, windowSpot, type Post, type Street } from '../data/square.ts';
import { along, falseRouteOf, isDown, lookOf, ministerAt, personAt, roundTick, routeOf, type Person, type Route } from '../sim/crowd.ts';
import { eyeOf, gateAt, heightOf, isExposed, isJailed, isOnStreet, isPushed, shields, steadyOf } from '../sim/shots.ts';
import type { GameEvent, Player, Point, VipState } from '../sim/types.ts';
import { checkTicks, handTarget, isLunging, livesOf, OWN, pointed, raiseTicks, rangeOf } from '../sim/vip.ts';
import { agentKit, boxModel, canModel, guardRifle, holeModel, limoModel, Minister, Ribbon, sparkModel } from './models.ts';
import { People } from './people.ts';
import { buildSquare } from './square.ts';

export type Frame = {
  state: VipState;
  human: number;
  alpha: number;
  time: number;
  dt: number;
  /** Prawda w grze, a fałsz w menu i na wynikach. */
  playing: boolean;
  yaw: number;
  pitch: number;
  /** Mysz podczas ustawiania się przed rundą. */
  cursor: Spot;
};
export type Spot = { x: number; y: number };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color; stays: boolean };
type Agent = { figure: Figure; suit: THREE.Object3D; can: THREE.Object3D };

const MAX_BITS = 460;
const SUN = new THREE.Vector3(-22, 34, 15);
/** Kamera zza prawego ramienia. */
const CHASE = { back: 4.3, side: 0.7, up: 2.45, fov: 58 };
/** Kąt widzenia przez lunetę z okna i z dachu. */
const SCOPE = { window: 17, roof: 13 };
/** W tym kamera nie może się znaleźć: budki, orkiestra i krasnal. */
const wallsOf = ({ bakery, kiosk, band, grill }: Street): readonly Post[] => [{ ...bakery, r: 2.6 }, { ...kiosk, r: 2.4 }, { ...band, r: 2.4 }, { ...grill, r: 2 }, { ...MONUMENT, r: 1.7 }];
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Kiedy po trafieniu minister pada, znika w studzience i wychodzi z niej sobowtór. W tickach. */
const SWAP = { fell: 22, sink: 74, gone: 112, rise: 134, out: 200 };

type Body = { turn: number; gait: number; walk: number; wave: number; duck: number };

/** Gwiazdka odbitego światła. */
function starTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const glow = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.18, '#fff6c8');
  glow.addColorStop(0.42, '#ffd95a55');
  glow.addColorStop(1, '#ffd95a00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffffff';
  for (const turn of [0, Math.PI / 2]) {
    ctx.save();
    ctx.translate(64, 64);
    ctx.rotate(turn);
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.quadraticCurveTo(3, -5, 5, 0);
    ctx.quadraticCurveTo(3, 5, 0, 62);
    ctx.quadraticCurveTo(-3, 5, -5, 0);
    ctx.quadraticCurveTo(-3, -5, 0, -62);
    ctx.fill();
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class World {
  readonly art = new Art();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CHASE.fov, 1, 0.12, 420);
  private readonly sun = new THREE.DirectionalLight('#ffe9c4', 3.1);
  private readonly people = new People(CROWD + RULES.maxPlayers);
  private readonly minister = new Minister();
  private readonly hole = holeModel();
  private readonly limo = limoModel();
  private readonly ribbon = new Ribbon();
  private readonly boxes: { box: THREE.Group; spark: THREE.Group }[] = [];
  private readonly dots: readonly [THREE.InstancedMesh, THREE.InstancedMesh];
  private readonly dust: THREE.InstancedMesh;
  private readonly panes: THREE.InstancedMesh;
  private readonly decks: THREE.Mesh[];
  /** Ulica, która teraz stoi, i jej model. Dłuższa jest tylko dla dużej grupy, więc buduje się dopiero wtedy. */
  private street: Street = STREETS[0];
  private square: THREE.Group | null = null;
  private walls: readonly Post[] = [];
  private readonly glints: THREE.Sprite[];
  private readonly tracers: { mesh: THREE.Mesh; until: number }[];
  private readonly rings: Record<'mine' | 'target' | 'box', THREE.Mesh>;
  /** Ten sam generał z pustymi rękami i z karabinem, bo rola zmienia się co rundę. */
  private figures: { free: Agent; armed: Agent }[] = [];
  private readonly bodies: Body[] = Array.from({ length: CROWD + RULES.maxPlayers }, () => ({ turn: 0, gait: 0, walk: 0, wave: 0, duck: 0 }));
  /** Gdzie w tej klatce stoi każdy z tłumu i każdy gracz. */
  private spots: Person[] = [];
  private seats: Point[] = [];
  /** Skąd przed chwilą padł strzał. Kto jest blisko, ten się kuli. */
  private scares: { x: number; y: number; until: number }[] = [];
  private round = -1;
  private readonly bits: Bit[] = [];
  private readonly eye = new THREE.Vector3(0, 20, 20);
  private readonly look = new THREE.Vector3();
  private fov = CHASE.fov;
  private settled = false;
  private shake = 0;
  private size = { width: 1, height: 1 };
  /** Okno albo dach pod kursorem przy planowaniu. */
  private hover = -1;
  /** Od 0 do 1: jak bardzo oko jest już w lunecie. */
  zoom = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = skyDome();
    this.scene.fog = new THREE.Fog('#e8ecdf', 60, 210);
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.04;
    sun.shadow.bias = -0.0005;
    this.quality = new Quality(this.renderer, [sun]);
    const flat = (inner: number, outer: number, color: string, opacity: number) => {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      mesh.position.y = 0.05;
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.scene.add(mesh);
      return mesh;
    };
    this.rings = { mine: flat(0.46, 0.6, LOOK.gold, 0.95), target: flat(0.5, 0.68, '#ff4b3a', 0.95), box: flat(0.66, 0.84, LOOK.gold, 0.9) };
    const trail = (color: string) => {
      const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.19, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color }), 90);
      mesh.frustumCulled = false;
      mesh.position.y = 0.04;
      this.scene.add(mesh);
      return mesh;
    };
    this.dots = [trail('#ffffff'), trail('#ffffff')];
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), MAX_BITS);
    this.dust.frustumCulled = false;
    this.dust.count = 0;
    this.dust.setColorAt(0, new THREE.Color());
    // Znaczniki okien i dachów widać przez wszystko, bo wybiera się je z góry.
    this.panes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.85, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ depthTest: false, transparent: true }), Math.max(...STREETS.map((s) => s.windows.length)));
    this.panes.renderOrder = 8;
    this.panes.frustumCulled = false;
    for (let i = 0; i < this.panes.count; i++) this.panes.setColorAt(i, new THREE.Color('#ffffff'));
    this.decks = [-1, 1].map((side) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthTest: false }));
      mesh.position.set(0, 10.4, side * (SQUARE.h + 1.9));
      mesh.renderOrder = 7;
      return mesh;
    });
    const star = starTexture();
    this.glints = Array.from({ length: RULES.maxPlayers }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      sprite.visible = false;
      return sprite;
    });
    this.tracers = Array.from({ length: 10 }, () => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.9, fog: false }));
      mesh.visible = false;
      mesh.frustumCulled = false;
      return { mesh, until: 0 };
    });
    this.hole.visible = false;
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#e2efff', '#b7a184', 1.75), this.people.root, this.minister.root, this.hole, this.limo, this.ribbon.root, this.dust, this.panes, ...this.decks, ...this.glints, ...this.tracers.map((t) => t.mesh));
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  /** Stawia ulicę tej długości, jeśli stoi inna. */
  private pave(street: Street): void {
    if (this.square && this.street === street) return;
    this.square?.removeFromParent();
    this.square?.traverse((part) => (part as THREE.Mesh).geometry?.dispose());
    this.street = street;
    this.square = buildSquare(street);
    this.walls = wallsOf(street);
    this.panes.count = street.windows.length;
    for (const deck of this.decks) deck.scale.x = (street.w - 1.5) * 2;
    this.scene.add(this.square);
  }

  reset(cast: readonly number[], state: VipState): void {
    this.pave(streetOf(state));
    for (const { free, armed } of this.figures) this.scene.remove(free.figure.root, armed.figure.root);
    this.art.refresh();
    this.figures = cast.map((general, i) => {
      const agent = (gun: boolean): Agent => {
        const figure = new Figure(this.art, general, false);
        // Ubranie wisi na tułowiu, więc pochyla się razem z nim. Liczy się od ziemi, tak jak generał.
        const upper = figure.root.children.at(-1)!.children[0]!;
        const [suit, can] = [agentKit(general), canModel(general)];
        can.visible = state.players[i]!.fizz;
        upper.add(suit, can);
        if (gun) upper.add(guardRifle(general));
        figure.root.visible = false;
        this.scene.add(figure.root);
        return { figure, suit, can };
      };
      return { free: agent(false), armed: agent(true) };
    });
    this.round = -1;
    this.bits.length = 0;
    this.settled = false;
  }

  /** Limuzyna, wstęga i kropki na trasach nowej rundy. */
  private lay(state: VipState): void {
    this.round = state.round;
    this.spots = [];
    this.scares = [];
    this.bits.length = 0;
    this.bodies.forEach((b) => Object.assign(b, { gait: 0, wave: 0, duck: 0 }));
    for (const { free, armed } of this.figures) for (const { figure } of [free, armed]) {
      figure.flight = null;
      figure.root.visible = false;
      figure.root.rotation.set(0, 0, 0);
    }
    const route = routeOf(state);
    const [from, to] = [along(route, 0), along(route, route.length)];
    // Limuzyna staje bokiem do trasy, tuż za ministrem.
    this.limo.position.set(from.x - from.dirX * 1.7, 0, from.y - from.dirY * 1.7);
    this.limo.rotation.y = Math.atan2(from.dirX, from.dirY);
    this.ribbon.reset();
    this.ribbon.root.position.set(to.x + to.dirX * 0.9, 0, to.y + to.dirY * 0.9);
    this.ribbon.root.rotation.y = Math.atan2(-to.dirY, to.dirX);
    const spot = new THREE.Matrix4();
    const draw = (mesh: THREE.InstancedMesh, road: Route) => {
      const count = Math.min(90, Math.floor(road.length / 0.75));
      for (let i = 0; i < count; i++) {
        const { x, y } = along(road, i * 0.75 + 0.4);
        mesh.setMatrixAt(i, spot.makeTranslation(x, 0, y));
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    };
    draw(this.dots[0], route);
    draw(this.dots[1], falseRouteOf(state));
  }

  private project(x: number, y: number, z: number): Spot & { behind: boolean } {
    const p = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height, behind: p.z > 1 };
  }

  /** Miejsce nad głową: numer z tłumu, a dalej gracze. */
  overHead(who: number): (Spot & { behind: boolean }) | null {
    const at = who < CROWD ? this.spots[who] : this.seats[who - CROWD];
    return at ? this.project(at.x, 2.25 + ('z' in at ? at.z : 0), at.y) : null;
  }
  /** Gdzie stoi ktoś z tłumu albo gracz. */
  spotOf(who: number): Spot | undefined {
    return who < CROWD ? this.spots[who] : this.seats[who - CROWD];
  }
  /** Ile pikseli na środku ekranu ma tyle metrów na metr. Z tego wychodzi kółko rozrzutu w lunecie. */
  pixels(slope: number): number {
    return (slope / Math.tan((this.camera.fov * Math.PI) / 360)) * (this.size.height / 2);
  }

  private ray({ x, y }: Spot): THREE.Ray {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
    return ray.ray;
  }

  /** Co wskazuje kursor przy planowaniu: okno, dach albo miejsce na ulicy. */
  pickAt(state: VipState, human: number, cursor: Spot): Point {
    const p = state.players[human]!;
    const { origin, direction } = this.ray(cursor);
    const at = (high: number) => {
      const t = (high - origin.y) / Math.min(-0.01, direction.y);
      return { x: origin.x + direction.x * t, y: origin.z + direction.z * t };
    };
    this.hover = -1;
    if (p.guard) {
      const roof = at(10.4);
      if (Math.abs(roof.y) > SQUARE.h + 0.3 && Math.abs(roof.y) < SQUARE.h + 7 && Math.abs(roof.x) < this.street.w - 1.5) {
        this.hover = roof.y > 0 ? 1 : 0;
        return { ...roof, z: 10 };
      }
    } else {
      let least = Math.max(20, this.size.height * 0.032);
      this.street.windows.forEach((w, i) => {
        const { side } = windowSpot(this.street, i);
        const on = this.project(w.x, w.z + 1, side * (SQUARE.h - 0.9));
        const far = Math.hypot(on.x - cursor.x, on.y - cursor.y);
        if (far < least) [this.hover, least] = [i, far];
      });
      if (this.hover >= 0) return { ...windowSpot(this.street, this.hover) };
    }
    const ground = at(0);
    return { x: Math.max(-this.street.w, Math.min(this.street.w, ground.x)), y: Math.max(-SQUARE.h, Math.min(SQUARE.h, ground.y)), z: 0 };
  }

  /** Punkt, na który patrzy gracz. Obstawa na ulicy łapie wzrokiem najbliższą osobę na środku ekranu, więc sięga tam, gdzie widać obwódkę. */
  aimAt(state: VipState, human: number, yaw: number, pitch: number): Point {
    const p = state.players[human]!;
    if (p.window >= 0 || p.roof) {
      const { eye, way } = p.window >= 0 || p.scopeAt >= 0 ? this.inside(state, p, yaw, pitch) : this.behind(p.x, p.y, heightOf(state, p), yaw, pitch);
      return { x: eye.x + way.x * 50, y: eye.z + way.z * 50, z: eye.y + way.y * 50 };
    }
    const { eye, way } = this.behind(p.x, p.y, 0, yaw, pitch);
    const flat = Math.sqrt(way.x * way.x + way.z * way.z);
    if (p.guard) {
      let best: Spot | null = null;
      let least: number = RULES.mark.far;
      const check = (o: Spot) => {
        const [dx, dz] = [o.x - eye.x, o.y - eye.z];
        const far = (dx * way.x + dz * way.z) / flat;
        if (far < 1.5 || far > least) return;
        const side = Math.abs(dx * way.z - dz * way.x) / flat;
        const high = eye.y + (way.y / flat) * far;
        if (side < 0.42 && high > 0.1 && high < 2.1) [best, least] = [o, far];
      };
      this.spots.forEach(check);
      // Przed pierwszą klatką nikt jeszcze nie ma miejsca na ekranie.
      state.players.forEach((o, i) => i !== human && !o.guard && isOnStreet(state, o) && check(this.seats[i] ?? o));
      if (best) return { x: (best as Spot).x, y: (best as Spot).y, z: 0 };
    }
    const drop = way.y / flat;
    const far = drop < -0.012 ? Math.min(30, (1.35 - eye.y) / drop) : 30;
    return { x: eye.x + (way.x / flat) * far, y: eye.z + (way.z / flat) * far, z: 0 };
  }

  private static way(yaw: number, pitch: number): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  }

  /** Własne oczy: w oknie i przy lunecie. */
  private inside(state: VipState, p: Player, yaw: number, pitch: number): { eye: THREE.Vector3; way: THREE.Vector3 } {
    const eye = eyeOf(state, p);
    return { eye: new THREE.Vector3(eye.x, eye.z, eye.y), way: World.way(yaw, pitch) };
  }

  /** Oko i kierunek kamery zza ramienia. */
  private behind(x: number, y: number, z: number, yaw: number, pitch: number): { eye: THREE.Vector3; way: THREE.Vector3 } {
    const way = World.way(yaw, pitch);
    const eye = new THREE.Vector3();
    const most = z ? SQUARE.h + 4.2 : SQUARE.h - 0.25;
    // Budka albo ściana za plecami dosuwa kamerę, żeby w niej nie siedziała.
    for (let back = CHASE.back; back > 0.4; back -= 0.3) {
      eye.set(x - way.x * back - Math.cos(yaw) * CHASE.side, z + Math.max(0.5, CHASE.up - way.y * back), y - way.z * back + Math.sin(yaw) * CHASE.side);
      if (Math.abs(eye.z) < most && (z || !this.walls.some((w) => Math.hypot(eye.x - w.x, eye.z - w.y) < w.r))) break;
    }
    if (!z) eye.z = Math.max(-most, Math.min(most, eye.z));
    return { eye, way };
  }

  onEvents(events: readonly GameEvent[], state: VipState, human: number): void {
    const m = this.minister.root.position;
    for (const e of events) {
      if (e.type === 'shot') this.tracer(e.from, e.to, e.player === human, e.rifle);
      if (e.type === 'shot') this.scares.push({ x: e.to.x, y: e.to.y, until: state.tick + 110 });
      if (e.type === 'hit') {
        this.splash(m.x, 1.5, m.z, e.bomb ? 20 : 34, 4);
        this.shake = e.player === human ? 0.5 : 0.25;
      }
      if (e.type === 'civil') this.splash(e.x, 1.2, e.y, 18, 3);
      if (e.type === 'killed') {
        this.splash(e.x, e.z < 3 ? 1.3 : this.heightAt(state, e.whom, e.y) + 1.2, e.y, 26, 3.4);
        if (!state.players[e.whom]!.guard) this.throwOut(state, e.whom, e.x, e.y, state.players[e.player]!);
      }
      if (e.type === 'saved') this.splash(state.players[e.by]!.x, 1.2, state.players[e.by]!.y, 16, 3);
      if (e.type === 'blast') {
        for (let i = 0; i < 70; i++) this.puff(e.x, 0.6, e.y, 7.5, i % 4 ? LOOK.cream : i % 8 ? LOOK.sponge : LOOK.cherry, 1.9, 0.17, true);
        for (let i = 0; i < 46; i++) this.puff(e.x, 1, e.y, 5, ['#ffb02e', '#ff5a2c', '#5d5b66', '#2b2b33'][i % 4]!, 1.1, 0.34);
        this.scares.push({ x: e.x, y: e.y, until: state.tick + 150 });
        const p = state.players[human]!;
        this.shake = Math.max(this.shake, 2.4 / (1 + Math.hypot(p.x - e.x, p.y - e.y) * 0.18));
      }
      if (e.type === 'caught') {
        this.throwOut(state, e.whom, e.x, e.y, state.players[e.player]!);
        for (let i = 0; i < 18; i++) this.puff(e.x, 1.2, e.y, 3.4, [LOOK.gold, LOOK.white, '#7a8ca8'][i % 3]!, 0.7, 0.11);
        if (e.player === human || e.whom === human) this.shake = 0.5;
      }
      if (e.type === 'carried') for (let i = 0; i < 14; i++) this.puff(e.x, 0.5, e.y, 2.2, e.by >= 0 ? ['#5d5b66', LOOK.gold][i % 2]! : LOOK.cream, 0.7, 0.1);
      if (e.type === 'wrong') for (let i = 0; i < 12; i++) this.puff(e.x, 0.5, e.y, 2.4, '#d9cdb4', 0.6, 0.14);
      if (e.type === 'push') for (let i = 0; i < 16; i++) this.puff(m.x, 0.4, m.z, 3, '#d9cdb4', 0.7, 0.16);
      if (e.type === 'ribbon') {
        this.ribbon.cut(performance.now());
        if (e.clean) for (let i = 0; i < 160; i++) this.puff(m.x + (Math.random() - 0.5) * 9, 4.5 + Math.random() * 2.5, m.z + (Math.random() - 0.5) * 9, 1.6, [LOOK.red, LOOK.white, LOOK.gold][i % 3]!, 3.4, 0.09);
      }
    }
  }

  /** Na jakiej wysokości był ktoś, kogo właśnie zdjęto: po współrzędnej widać, czy siedział w oknie. */
  private heightAt(state: VipState, who: number, y: number): number {
    const p = state.players[who]!;
    return Math.abs(y) > SQUARE.h && !p.guard ? (this.seats[who]?.z ?? 4) : p.roof ? heightOf(state, p) : 0;
  }

  /** Zamachowiec wylatuje z płaszcza albo z okna i okazuje się generałem. */
  private throwOut(state: VipState, whom: number, x: number, y: number, by: Player): void {
    const { figure, suit, can } = this.figures[whom]!.free;
    const high = this.heightAt(state, whom, y);
    suit.visible = can.visible = false;
    const [dx, dy] = high ? [(Math.random() - 0.5) * 1.5, -Math.sign(y) * 4.2] : [x - by.x, y - by.y];
    const long = Math.hypot(dx, dy) || 1;
    figure.launch(x, high ? Math.sign(y) * (SQUARE.h - 0.3) : y, (dx / long) * 3.4, (dy / long) * 3.4);
    figure.flight!.z += high;
    figure.flight!.vz = high ? 2.6 : 4.6;
    figure.flight!.spin = 5;
    figure.flight!.life += high * 0.12;
  }

  private tracer(from: Point, to: Point, own: boolean, rifle: boolean): void {
    const t = this.tracers.find((x) => !x.mesh.visible) ?? this.tracers[0]!;
    // Własny strzał wychodzi spod oka, bo inaczej smuga byłaby kropką.
    const a = new THREE.Vector3(from.x, from.z - (own && rifle ? 0.3 : 0.05), from.y);
    const b = new THREE.Vector3(to.x, to.z, to.y);
    const long = a.distanceTo(b);
    t.mesh.position.copy(a).lerp(b, 0.5);
    t.mesh.lookAt(b);
    t.mesh.scale.set(rifle ? 0.05 : 0.035, rifle ? 0.05 : 0.035, long);
    t.mesh.visible = true;
    t.until = performance.now() + 130;
    if (!own || !rifle) for (let i = 0; i < 6; i++) this.puff(a.x, a.y, a.z, 1.6, i % 2 ? '#ffd95a' : '#d9d4cf', 0.35, 0.13);
    for (let i = 0; i < 5; i++) this.puff(b.x, b.y, b.z, 2, '#cfc8bc', 0.5, 0.08);
  }

  private splash(x: number, y: number, z: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) this.puff(x, y, z, speed, i % 5 ? '#b3202f' : '#e0454f', 1.4, 0.1, true);
  }

  private puff(x: number, y: number, z: number, speed: number, color: string, life: number, size: number, stays = false): void {
    if (this.bits.length >= MAX_BITS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.25 + Math.random() * 0.75);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (Math.random() - 0.15) * speed, life: total, total, size: size * (0.5 + Math.random() * 0.8), color: new THREE.Color(color), stays });
  }

  private moveBits(dt: number): void {
    const dummy = new THREE.Object3D();
    let n = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const drag = Math.exp(-dt * (b.y > 0.06 ? 1.2 : 12));
      b.vx *= drag;
      b.vz *= drag;
      b.vy -= dt * (b.stays ? 11 : 4);
      if (!b.stays) b.vy = Math.max(-1.4, b.vy);
      b.x += b.vx * dt;
      b.y = Math.max(0.04, b.y + b.vy * dt);
      b.z += b.vz * dt;
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.y > 0.05 ? b.life * 7 : 0, b.x * 5, 0);
      dummy.scale.setScalar(b.size * Math.min(1, (b.life / b.total) * 3));
      if (b.stays && b.y < 0.05) dummy.scale.set(b.size * 1.5, b.size * 0.3, b.size * 1.5);
      dummy.updateMatrix();
      this.dust.setMatrixAt(n, dummy.matrix);
      this.dust.setColorAt(n, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = this.dust.count = n;
    this.dust.instanceMatrix.needsUpdate = true;
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true;
  }

  render(frame: Frame): void {
    const { state, human, alpha, time, dt, playing, yaw, pitch } = frame;
    if (state.round !== this.round) this.lay(state);
    const now = state.tick - 1 + alpha;
    const clock = roundTick(state) - 1 + alpha;
    const walking = state.phase === 'play' && state.tick >= state.minister.waitUntil;
    const route = routeOf(state);
    const m = along(route, state.minister.walked - (walking ? ((1 - alpha) * RULES.minister.speed) / TICKS_PER_SECOND : 0));
    const out = state.phase === 'play' || state.phase === 'tally' || state.phase === 'over';
    const plan = playing && state.phase === 'plan';

    this.placeMinister(state, m, walking, out, now, time, dt);
    this.spots = Array.from({ length: this.street.people }, (_, who) => {
      const spot = personAt(state, who, clock, out ? m : null);
      // Kogo minister rozpycha w ostatniej chwili, ten odskakuje, a nie znika i pojawia się obok.
      const old = this.spots[who];
      const far = old ? Math.hypot(spot.x - old.x, spot.y - old.y) : 0;
      const most = 6 * dt;
      if (!old || far <= most || far > 3) return spot;
      return { ...spot, x: old.x + ((spot.x - old.x) / far) * most, y: old.y + ((spot.y - old.y) / far) * most };
    });
    this.seats = state.players.map((p) => ({ x: p.x - (p.vx / TICKS_PER_SECOND) * (1 - alpha), y: p.y - (p.vy / TICKS_PER_SECOND) * (1 - alpha), z: heightOf(state, p) }));
    this.scares = this.scares.filter((s) => s.until > state.tick);
    this.aimCamera(frame, m);
    this.placeCrowd(state, human, playing && state.phase === 'play' ? 9 : 2, m, out, now, time, dt);
    state.players.forEach((p, i) => this.placeGuard(state, p, i, human, now, time, dt));
    this.placeBoxes(state, human, playing, time);
    this.placeGlints(state, human, playing, now, time);
    this.placeRings(state, human, playing, yaw, pitch, time);
    this.placeMarks(state, human, plan);
    this.ribbon.move(time);
    for (const t of this.tracers) {
      if (!t.mesh.visible) continue;
      const left = (t.until - time) / 130;
      t.mesh.visible = left > 0;
      (t.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, left) * 0.9;
    }
    this.moveBits(dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  /** Planowanie: trasy, okna i dachy do wyboru. Obstawa widzi jedną trasę, a zamachowcy obie. */
  private placeMarks(state: VipState, human: number, plan: boolean): void {
    const me = state.players[human]!;
    this.dots[0].visible = plan;
    this.dots[1].visible = plan && !me.guard;
    this.panes.visible = plan && !me.guard;
    this.decks.forEach((d, i) => {
      d.visible = plan && me.guard;
      const own = me.roof && (me.y > 0 ? 1 : 0) === i;
      Object.assign(d.material as THREE.MeshBasicMaterial, { opacity: this.hover === i || own ? 0.85 : 0.45 }).color.set(own ? LOOK.gold : '#ffffff');
    });
    if (!this.panes.visible) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    this.street.windows.forEach((w, i) => {
      const { side } = windowSpot(this.street, i);
      const taken = state.players.findIndex((p) => p.window === i);
      dummy.position.set(w.x, w.z + 1, side * (SQUARE.h - 0.9));
      dummy.scale.setScalar(taken === human ? 1.25 : this.hover === i && taken < 0 ? 1.3 : taken >= 0 ? 0.6 : 1);
      dummy.updateMatrix();
      this.panes.setMatrixAt(i, dummy.matrix);
      this.panes.setColorAt(i, color.set(taken === human ? LOOK.gold : taken >= 0 ? '#7d7b86' : '#ffffff'));
    });
    this.panes.instanceMatrix.needsUpdate = true;
    this.panes.instanceColor!.needsUpdate = true;
  }

  private placeMinister(state: VipState, m: ReturnType<typeof ministerAt>, walking: boolean, out: boolean, now: number, time: number, dt: number): void {
    const { root } = this.minister;
    const { minister } = state;
    const t = minister.hitAt < 0 ? Infinity : now - minister.hitAt;
    const last = minister.hits >= livesOf(state);
    const swapping = t < RULES.minister.swapTicks || (last && t < Infinity);
    const pushed = isPushed(state);
    let [high, tilt] = [0, 0];
    if (swapping) {
      // Pada na plecy, wpada do studzienki, a po chwili wychodzi z niej następny.
      const ease = (from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
      tilt = -1.5 * ease(0, SWAP.fell) ** 2 + 1.2 * ease(SWAP.sink, SWAP.gone);
      high = 0.28 * ease(4, SWAP.fell) - 3 * ease(SWAP.sink, SWAP.gone) ** 2;
      if (t > SWAP.rise && !last) [tilt, high] = [0, -2.8 * (1 - ease(SWAP.rise, SWAP.out)) ** 2];
      else if (t > SWAP.gone) high = -4;
    } else if (pushed) [tilt, high] = [1.45, 0.34];
    root.visible = out && high > -3.5;
    root.position.set(m.x, high, m.y);
    const done = state.phase !== 'play' && minister.walked >= routeOf(state).length;
    root.rotation.order = 'YXZ';
    root.rotation.y += wrap(Math.atan2(m.dirX, m.dirY) - root.rotation.y) * (1 - Math.exp(-dt * 6));
    root.rotation.x = swapping ? tilt : root.rotation.x + (tilt - root.rotation.x) * (1 - Math.exp(-dt * 16));
    const act = (swapping && t < SWAP.rise) || pushed ? 'lie' : done ? 'cut' : !walking && state.phase === 'play' && !swapping ? 'shake' : 'wave';
    this.minister.pose({ moving: walking && !swapping, act, copy: t < SWAP.gone ? minister.hits - 1 : last ? minister.hits - 1 : minister.hits, time, dt });
    const open = Math.min(1, Math.max(0, (t - SWAP.sink + 16) / 12)) * (last ? 1 : Math.min(1, Math.max(0, (RULES.minister.swapTicks + 24 - t) / 14)));
    this.hole.visible = out && open > 0.01 && t < Infinity;
    this.hole.position.set(m.x, 0, m.y);
    this.hole.scale.set(open, 1, open);
  }

  private placeCrowd(state: VipState, human: number, blind: number, m: Spot, out: boolean, now: number, time: number, dt: number): void {
    const { people, bodies, camera } = this;
    const me = CROWD + human;
    const mate = state.players[human]!.guard;
    people.begin();
    const soft = 1 - Math.exp(-dt * 9);
    const near = (x: number, y: number) => out && (x - m.x) ** 2 + (y - m.y) ** 2 < 81;
    // Tak samo tego, kto wszedł między kamerę a gracza.
    const seat = this.seats[human]!;
    const [lx, lz] = [seat.x - camera.position.x, seat.y - camera.position.z];
    const length = lx * lx + lz * lz || 1;
    const between = (x: number, z: number) => {
      const t = ((x - camera.position.x) * lx + (z - camera.position.z) * lz) / length;
      return blind > 2 && !seat.z && t > 0 && t < 0.95 && (x - camera.position.x - lx * t) ** 2 + (z - camera.position.z - lz * t) ** 2 < 0.7;
    };
    type Extra = { lie?: number; gun?: number; fuss?: number; y?: number; rifle?: boolean };
    const draw = (id: number, x: number, z: number, look: number, walking: boolean, running: boolean, dirX: number, dirY: number, { lie = 0, gun = 0, fuss = 0, y = 0, rifle = false }: Extra = {}) => {
      const b = bodies[id]!;
      const watching = !walking && near(x, z) && !gun && !fuss && !rifle;
      const goal = watching ? Math.atan2(m.x - x, m.y - z) : Math.atan2(dirX, dirY);
      b.turn += wrap(goal - b.turn) * (rifle ? 1 : soft);
      b.gait += ((walking ? (running ? 1.5 : 0.8) : 0) - b.gait) * soft;
      b.walk += dt * (running ? 12.5 : 7.6);
      // Kto jest blisko strzału, ten się kuli, niewinny i winny tak samo.
      const scared = !y && !gun && this.scares.some((s) => (s.x - x) ** 2 + (s.y - z) ** 2 < 42);
      b.duck += ((scared ? 1 : 0) - b.duck) * soft * 1.4;
      // Kto stoi blisko ministra, czasem mu macha. Zamachowiec w przebraniu robi to samo.
      const cheers = watching && !lie && !scared && Math.sin(time / 1900 + id * 2.4) > 0.25;
      b.wave += ((cheers ? 1 : 0) - b.wave) * soft;
      // Kogoś, kto stoi tuż przed kamerą, nie rysujemy, bo zasłoniłby cały ekran.
      if (id !== me && !y && camera.position.y < 4 && ((x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < blind || between(x, z))) return;
      people.add({ x, z, y, turn: b.turn, look, walk: b.walk + id * 1.7, gait: b.gait, lie, gun, rifle, wave: b.wave, fuss, duck: b.duck, time });
    };
    this.spots.forEach((s, who) => {
      const b = state.bystanders.find((o) => o.who === who);
      let lie = 0;
      if (b && isDown(b, now)) lie = Math.max(0, Math.min(1, (now - b.fellAt) / 12, (b.fellAt + RULES.lunge.lieTicks - now) / 26));
      const agent = state.players.find((p) => p.checkAt >= 0 && p.checkWho === who);
      const fuss = agent ? 1 : 0;
      draw(who, s.x, s.y, lookOf(state, who), s.walking && !lie && !fuss, s.running, agent ? agent.x - s.x : s.dirX, agent ? agent.y - s.y : s.dirY, { lie, fuss });
    });
    state.players.forEach((p, i) => {
      if (p.guard && p.role !== 'plain') return;
      if ((isJailed(state, p) && state.phase === 'play') || p.stairsAt >= 0) return;
      const { x, y } = this.seats[i]!;
      if (p.window >= 0) {
        // W oknie widać tylko tego, kto mierzy. Swoi wiedzą, gdzie siedzi reszta, więc mają podpis.
        if (i === human || !isExposed(state, p)) return;
        return draw(CROWD + i, x, y - Math.sign(y) * 0.45, p.look, false, false, p.dirX, p.dirY, { y: heightOf(state, p) - 0.22, rifle: true });
      }
      const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      const down = p.downAt >= 0 && now < p.stuckUntil;
      const gun = p.outAt >= 0 ? Math.min(1, Math.max(0, now - p.outAt) / raiseTicks(p)) : 0;
      const checks = p.checkAt >= 0;
      // Kogo sprawdzają, ten też szuka po kieszeniach, dopóki nie zacznie uciekać.
      const asked = speed < 0.45 && state.players.some((o) => o.checkAt >= 0 && o.checkWho === CROWD + i);
      const lie = down ? Math.min(1, (now - p.downAt) / 12, (p.stuckUntil - now) / 20) : 0;
      // Tajniak na służbie wygląda jak tłum, a swoim pokazuje się podpisem.
      draw(CROWD + i, x, y, p.look, speed > 0.45, speed > RULES.walk * 1.4, p.dirX, p.dirY, { lie: Math.max(0, lie), gun: Math.max(gun, checks && (mate || i === human) ? 0 : 0), fuss: asked ? 1 : 0 });
    });
    people.end();
  }

  /** Czy ten obrońca zasłania widok: stoi przy samej kamerze albo na koniec rundy przed ministrem. */
  private isInWay(state: VipState, player: number, human: number): boolean {
    const { x, y, z } = this.seats[player]!;
    const { x: ex, y: ey, z: ez } = this.camera.position;
    const toEye = (x - ex) ** 2 + (y - ez) ** 2 + (z ? (z + 1.2 - ey) ** 2 : 0);
    if (state.phase === 'play') return player === human ? this.zoom > 0.25 : toEye < 8;
    if (state.phase !== 'tally' && state.phase !== 'over') return false;
    const m = ministerAt(state);
    const [dx, dy] = [ex - m.x, ez - m.y];
    const t = Math.min(1, Math.max(0, ((x - m.x) * dx + (y - m.y) * dy) / (dx * dx + dy * dy)));
    return (x - m.x - dx * t) ** 2 + (y - m.y - dy * t) ** 2 < 1.1;
  }

  private placeGuard(state: VipState, p: Player, player: number, human: number, now: number, time: number, dt: number): void {
    const { free, armed } = this.figures[player]!;
    if (!p.guard || p.role === 'plain') {
      armed.figure.root.visible = false;
      free.figure.root.visible = !!free.figure.flight && free.figure.tumble(dt);
      return;
    }
    const agent = p.role === 'roof' ? armed : free;
    (p.role === 'roof' ? free : armed).figure.root.visible = false;
    const { figure, suit, can } = agent;
    const { root } = figure;
    suit.visible = true;
    can.visible = p.fizz;
    root.visible = p.stairsAt < 0 && !this.isInWay(state, player, human);
    const { x, y, z } = this.seats[player]!;
    const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    root.rotation.order = 'YXZ';
    root.rotation.y += wrap(Math.atan2(p.dirX, p.dirY) - root.rotation.y) * (1 - Math.exp(-dt * 12));
    // Skok na szczupaka, a potem podnoszenie się z ziemi. Po kuli i przy ministrze leży się tak samo.
    let flat = 0;
    let high = 0;
    if (isLunging(state, p)) {
      const t = Math.min(1, Math.max(0, now - p.lungeAt) / RULES.lunge.ticks);
      flat = Math.min(1, t * 3.2);
      high = Math.sin(t * Math.PI) * 0.5 + 0.25;
    } else if (now < p.sorryUntil) flat = Math.min(1, Math.max(0, (p.sorryUntil - now - RULES.lunge.sorryTicks + 34) / 24));
    else if (now < p.stuckUntil && (p.lungeAt >= 0 || p.downAt >= 0 || (isPushed(state) && p.role === 'suit'))) flat = Math.min(1, (p.stuckUntil - now) / 22);
    root.rotation.x += (flat * 1.4 - root.rotation.x) * (1 - Math.exp(-dt * 20));
    root.position.set(x, z + high + Math.min(0.4, root.rotation.x * 0.3), y);
    const guards = state.phase === 'play' && shields(p, ministerAt(state)) && !flat;
    figure.pose({ loaded: false, speed: flat ? 0 : speed, sideSpeed: 0, slope: 0, charging: false, stunned: (now < p.sorryUntil && flat < 0.2) || (guards && speed < 0.3 && state.players.some((o) => isExposed(state, o))), stack: [], time, dt });
  }

  private placeBoxes(state: VipState, human: number, playing: boolean, time: number): void {
    const me = state.players[human]!;
    // Przed rundą obstawa nie widzi, kto co stawia. Potem wszystkie kartony są takie same.
    const shown = state.boxes.filter((b) => b.by < 0 || !playing || state.phase !== 'plan' || !me.guard);
    while (this.boxes.length < shown.length) {
      const [box, spark] = [boxModel(), sparkModel()];
      this.boxes.push({ box, spark });
      this.scene.add(box, spark);
    }
    this.boxes.forEach(({ box, spark }, i) => {
      const b = shown[i];
      box.visible = !!b;
      spark.visible = !!b && b.firedAt >= 0;
      if (!b) return;
      const jump = b.firedAt >= 0 ? Math.abs(Math.sin(time / 28)) * 0.1 : 0;
      box.position.set(b.x, jump, b.y);
      spark.position.copy(box.position);
      box.rotation.y = b.id * 1.3;
      spark.scale.setScalar(0.8 + Math.sin(time / 30) * 0.3);
    });
  }

  /** Błysk lunety. Strzelec w oknie błyszczy przez cały czas mierzenia. */
  private placeGlints(state: VipState, human: number, playing: boolean, now: number, time: number): void {
    this.glints.forEach((g, i) => {
      const p = state.players[i];
      const on = !!p && state.phase === 'play' && p.scopeAt >= 0 && !isJailed(state, p) && !(playing && i === human);
      g.visible = on;
      if (!on) return;
      const { x, y, z } = this.seats[i]!;
      const side = y < 0 ? -1 : 1;
      const window = p.window >= 0;
      g.position.set(x + p.dirX * 0.5, z + (window ? 1.5 : 1.4), window ? side * (SQUARE.h - 0.55) : y + p.dirY * 0.9);
      // Z daleka gwiazdka musi być większa, żeby w ogóle było ją widać.
      const far = this.camera.position.distanceTo(g.position) * Math.tan((this.camera.fov * Math.PI) / 360);
      const pulse = 0.75 + 0.25 * Math.sin(time / 90 + i) + 0.35 * steadyOf(state, p, now);
      g.scale.setScalar((0.5 + far * 0.13) * pulse * (window ? 1 : 0.6));
    });
  }

  /** Twoje kółko, obwódka pod tym, kogo dosięgniesz, i karton albo brama pod ręką. */
  private placeRings(state: VipState, human: number, playing: boolean, yaw: number, pitch: number, time: number): void {
    const { mine, target, box } = this.rings;
    const p = state.players[human]!;
    const plan = playing && state.phase === 'plan';
    const act = playing && state.phase === 'play' && isOnStreet(state, p);
    const seat = this.seats[human]!;
    mine.visible = (plan && p.window < 0) || act;
    mine.position.set(seat.x, seat.z + (plan && p.roof ? 1.2 : 0.05), seat.y);
    mine.scale.setScalar(plan ? 1.9 : 1);
    target.visible = box.visible = false;
    if (plan) {
      const own = state.boxes.find((b) => b.by === human);
      box.visible = !!own;
      if (own) box.position.set(own.x, 0.05, own.y);
      return;
    }
    if (!act) return;
    const on = handTarget(state, p, human);
    const gate = gateAt(state, p);
    const wave = 1 + Math.sin(time / 160) * 0.06;
    // Drugi tort można postawić w każdej chwili, więc o tym nie przypominamy.
    const first = on !== OWN || p.handAt >= 0 || !state.boxes.some((b) => b.by === human);
    if (on === OWN) box.position.set(p.x + p.dirX * 0.7, 0.06, p.y + p.dirY * 0.7);
    else if (on >= 0) {
      const b = state.boxes.find((o) => o.id === on)!;
      box.position.set(b.x, 0.06, b.y);
    } else if (gate >= 0 && (p.guard || p.role === 'window')) box.position.set(this.street.houses[gate]!.x, 0.06, this.street.houses[gate]!.side * (SQUARE.h - 0.5));
    box.visible = (on !== -1 && first) || (gate >= 0 && (p.guard || p.role === 'window'));
    box.scale.setScalar(wave);
    (box.material as THREE.MeshBasicMaterial).color.set(on >= 0 && p.guard && state.boxes.find((o) => o.id === on)!.by >= 0 ? '#ff4b3a' : LOOK.gold);

    const at = this.aimAt(state, human, yaw, pitch);
    const reach = p.role === 'suit' || p.role === 'roof' ? RULES.lunge.far : p.role === 'plain' ? RULES.check.reach : 0;
    const material = target.material as THREE.MeshBasicMaterial;
    if (!p.guard) {
      // Pistolet sięga tylko z bliska, więc minister dostaje obwódkę dopiero wtedy.
      const m = ministerAt(state);
      if (p.role !== 'gun' || Math.hypot(m.x - p.x, m.y - p.y) > rangeOf(p)) return;
      target.visible = true;
      target.position.set(m.x, 0.05, m.y);
      material.color.set('#ff4b3a');
      material.opacity = 0.95;
      return;
    }
    const inReach = p.checkAt >= 0 ? p.checkWho : pointed(state, p, at.x, at.y, reach, this.spots);
    const who = inReach >= 0 ? inReach : pointed(state, p, at.x, at.y, RULES.mark.far, this.spots);
    const spot = who < 0 ? null : who < CROWD ? this.spots[who] : this.seats[who - CROWD];
    if (!spot) return;
    target.visible = true;
    target.position.set(spot.x, 0.05, spot.y);
    material.color.set(inReach >= 0 ? '#ff4b3a' : '#ffffff');
    material.opacity = inReach >= 0 ? 0.95 : 0.45;
  }

  /** Ile z kontroli dokumentów już minęło, od 0 do 1. */
  static checked(p: Player, now: number): number {
    return p.checkAt < 0 ? 0 : Math.min(1, (now - p.checkAt) / checkTicks(p));
  }

  private aimCamera(frame: Frame, m: Spot): void {
    const { state, human, playing, dt, time, yaw, pitch } = frame;
    const p = state.players[human]!;
    let [eye, look, fov, pace] = [new THREE.Vector3(), new THREE.Vector3(), 40, 1 - Math.exp(-dt * 3.4)];
    const jailed = isJailed(state, p);
    const inside = playing && state.phase === 'play' && !jailed && p.stairsAt < 0;
    const scoped = inside && p.scopeAt >= 0;
    this.zoom += ((scoped ? 1 : 0) - this.zoom) * (1 - Math.exp(-dt * 18));
    if (Math.abs(this.zoom - (scoped ? 1 : 0)) < 0.01) this.zoom = scoped ? 1 : 0;
    if (inside) {
      const { x, y, z } = this.seats[human]!;
      const view = p.window >= 0 ? this.inside(state, p, yaw, pitch) : this.behind(x, y, z, yaw, pitch);
      eye = view.eye;
      // Schowany siedzi niżej i wygląda znad parapetu.
      if (p.window >= 0) eye.y -= 0.42 * (1 - this.zoom) * (state.tick < p.stuckUntil ? 2 : 1);
      else if (p.roof && this.zoom) eye.lerp(this.inside(state, p, yaw, pitch).eye, this.zoom);
      look = eye.clone().addScaledVector(view.way, 8);
      fov = CHASE.fov + (SCOPE[p.roof ? 'roof' : 'window'] - CHASE.fov) * this.zoom;
      // Po zmianie widoku kamera dojeżdża, a potem trzyma się pleców.
      const gap = this.eye.distanceTo(eye);
      pace = gap > 2.5 && gap < 80 ? 1 - Math.exp(-dt * 9) : 1;
    } else if (playing && state.phase === 'play' && p.stairsAt >= 0) {
      const house = this.street.houses[p.house]!;
      eye.set(house.x + 6, 4.2, house.side * (SQUARE.h - 11));
      look.set(house.x, 4.2, house.side * SQUARE.h);
      fov = 50;
      pace = 1 - Math.exp(-dt * 6);
    } else if (playing && (state.phase === 'plan' || state.phase === 'countdown')) {
      // Karta z rolami zasłania lewą część ekranu, więc ulica mieści się na prawo od niej.
      const free = Math.max(0.5, 1 - 385 / this.size.width);
      const half = Math.max(21.5, (this.street.w + 1.5) / (this.camera.aspect * free));
      const shift = -half * this.camera.aspect * (1 - free);
      eye.set(shift, 72, 9);
      look.set(shift, 4, -1.6);
      fov = 2 * Math.atan(half / 68) * (180 / Math.PI);
      pace = 1 - Math.exp(-dt * 6);
    } else if (state.phase === 'tally' || state.phase === 'over') {
      const end = along(routeOf(state), state.minister.walked);
      eye.set(m.x + end.dirX * 5 + end.dirY * 2.6, 2.6, Math.max(-SQUARE.h + 1, Math.min(SQUARE.h - 1, m.y + end.dirY * 5 - end.dirX * 2.6)));
      look.set(m.x, 1.35, m.y);
    } else {
      const a = this.calm ? 0.6 : time / 9000;
      const far = jailed && playing ? 9 : 10;
      eye.set(m.x + Math.sin(a) * far, jailed && playing ? 6 : 4.6, Math.max(-SQUARE.h + 1, Math.min(SQUARE.h - 1, m.y + Math.cos(a) * far)));
      look.set(m.x, 1, m.y);
    }
    if (!this.settled || (this.calm && pace < 1)) pace = 1;
    this.settled = true;
    this.eye.lerp(eye, pace);
    this.look.lerp(look, pace);
    this.fov += (fov - this.fov) * (inside ? 1 : pace);
    this.shake *= Math.exp(-dt * 7);
    const jolt = this.calm ? 0 : this.shake * 0.16 * (1 - this.zoom * 0.7);
    this.camera.position.set(this.eye.x + (Math.random() - 0.5) * jolt, this.eye.y + (Math.random() - 0.5) * jolt, this.eye.z + (Math.random() - 0.5) * jolt);
    this.camera.fov = this.fov;
    this.camera.lookAt(this.look);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    // Cień jest tam, gdzie się patrzy, a przy ustawianiu i z góry na całej ulicy.
    const wide = playing && (state.phase === 'plan' || state.phase === 'countdown' || (state.phase === 'play' && (p.window >= 0 || p.roof)));
    const reach = wide ? 30 : 18;
    const [cx, cz] = wide ? [0, 0] : inside ? [p.x + Math.sin(yaw) * 9, p.y + Math.cos(yaw) * 9] : [m.x, m.y];
    this.sun.target.position.set(cx, 0, cz);
    this.sun.position.set(cx + SUN.x, SUN.y, cz + SUN.z);
    const box = this.sun.shadow.camera;
    if (box.right !== reach) {
      Object.assign(box, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 100 });
      box.updateProjectionMatrix();
    }
  }
}
