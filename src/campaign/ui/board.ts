import type { Reactions } from '../../online/reactions.ts';
import { SHOP_NAMES } from '../data/shop.ts';
import * as THREE from 'three';
import { GENERALS, OWN } from '../../data/generals.ts';
import { Figure, type Art } from '../../ui/figure.ts';
import { bake, group, part } from '../../ui/kit.ts';
import { Quality } from '../../ui/quality.ts';
import { mapOf } from '../sim/map.ts';
import type { Army, Building, CampaignState, Land } from '../sim/types.ts';
import { Desk, LINE, lineX, type Seat, type Thing } from './desk.ts';
import { armyMesh, bridgeMesh, buildingMesh, crowdOf, fortMesh, kayakMesh, landMesh, pedestalMesh, poleMesh, shopMesh, tableMesh } from './props.ts';
import { arrow, center, noise, outline, RIM, shapesOf, type Flat, type Shape } from './shape.ts';

const NEUTRAL = '#b9a67a';
const GOLD = '#ffbf3a';
const INK = '#241f2b';
const HAT = 0.86;
const FIGURE = 0.62;
/** O ile unosi się prowincja, którą można wskazać. */
const LIFT = 0.16;

type Tile = {
  root: THREE.Group;
  land: THREE.Group;
  paint: number;
  owner: number;
  fort: THREE.Group | null;
  building: { kind: Building; mesh: THREE.Group } | null;
  army: THREE.Group | null;
  crowd: string;
  shop: THREE.Group | null;
  hat: THREE.Mesh | null;
  pole: THREE.Group;
  figure: Figure | null;
  lift: number;
  goal: number;
};

type Tween = { time: number; length: number; step: (k: number) => void; done: () => void };
export type Glow = 'open' | 'chosen';
/** Strzałka marszu. Bez koloru jest złota, czyli moja. */
export type Arrow = { from: number; to: number; color?: string };

const smooth = (k: number) => k * k * (3 - 2 * k);

/** Gdzie stoi kamera: nad mapą, w menu, nad pustym suknem ze zdjęciami albo przed szeregiem w poczekalni. */
export type View = 'map' | 'menu' | 'photos' | 'room';
type Shot = { from: THREE.Vector3; turn: THREE.Quaternion; fov: number; shift: { x: number; y: number }; fog: readonly [near: number, far: number]; focus: THREE.Vector3 };
/** Ile sekund kamera jedzie po stole. */
export const GLIDE = 0.5;
const CLEAR = [150, 200] as const;
const VIEWS = {
  menu: { from: [0.2, 11.4, 23.6], to: [0.2, 0.2, 2.9], fov: 33, fog: [26, 46], focus: [0, 0, 3.4] },
  photos: { from: [0, 21, 31], to: [0, 0, 25], fov: 33, fog: CLEAR, focus: [0, 0, 3.4] },
  room: { from: [LINE.x, 5.2, LINE.z + 19.5], to: [LINE.x, 1.7, LINE.z], fov: 33, fog: [24, 58], focus: [LINE.x, 0, LINE.z] },
} as const;
const LAMP = new THREE.Vector3(-13, 15, 5);

/** Makieta na stole: rysuje stan kampanii i pokazuje, co się na niej dzieje. */
export class Board {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 120);
  private readonly art: Art;
  private tiles: Tile[] = [];
  /** Numer mapy, która leży na stole, i kształty jej prowincji. */
  private map = -1;
  private shapes: readonly Shape[] = [];
  /** Mosty i kajak, czyli to, co stoi na wodzie. */
  private readonly water = new THREE.Group();
  private readonly lands = new Map<string, THREE.Group>();
  private readonly outlines = new Map<string, THREE.Group>();
  private readonly glows = new Map<number, THREE.Group>();
  private readonly arrows = new THREE.Group();
  private readonly kiosks: THREE.Group[] = [];
  private readonly armies = new Map<string, THREE.Group>();
  private readonly buildings = { factory: buildingMesh('factory'), barracks: buildingMesh('barracks') };
  private readonly spark = bake(part(new THREE.IcosahedronGeometry(0.16, 0), '#ffb02e', 'glow'), { shadows: false }).children[0] as THREE.Mesh;
  private readonly bits: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
  /** Skąd dokąd sięga ląd tej mapy. Do niego dopasowuje się kamera. */
  private extent = { left: 0, right: 0, back: 0, front: 0 };
  private refit: () => void = () => {};
  private readonly rubble = bake(part(new THREE.BoxGeometry(0.16, 0.14, 0.14), '#a49d90')).children[0] as THREE.Mesh;
  private readonly puff = bake(part(new THREE.IcosahedronGeometry(0.13, 0), '#d8c9a4')).children[0] as THREE.Mesh;
  private tweens: Tween[] = [];
  private cast: readonly number[] = [];
  private size = { width: 1, height: 1 };
  private time = 0;
  private dirty = true;
  private readonly desk: Desk;
  private readonly lamp = new THREE.DirectionalLight('#ffc08a', 4.1);
  private readonly fog = new THREE.Fog('#1c1827', ...CLEAR);
  /** Druga kamera, która stoi już tam, dokąd ta prawdziwa dopiero jedzie. Według niej kładzie się napisy. */
  private readonly goal = new THREE.PerspectiveCamera(30, 1, 1, 120);
  private shots!: Record<View, Shot>;
  private view: View = 'map';
  private glide: { from: Shot; time: number } | null = null;
  /** Przyspieszenie pokazu. */
  speed = 1;
  calm = false;

  constructor(canvas: HTMLCanvasElement, art: Art) {
    this.art = art;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#1c1827');
    this.scene.fog = this.fog;
    this.desk = new Desk(art);

    // Ciepła lampa nad stołem z lewej, chłodne okno z prawej.
    const { lamp } = this;
    lamp.position.copy(LAMP);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.normalBias = 0.03;
    lamp.shadow.bias = -0.0006;
    lamp.shadow.radius = 2.5;
    Object.assign(lamp.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 1, far: 45 });
    // Cienie są najdroższe, a makieta przez większość czasu stoi. Liczymy je tylko, gdy coś się rusza.
    // Na mapie się czyta, a nie celuje, więc ostrość jest ważniejsza niż w minigrach.
    this.quality = new Quality(this.renderer, [lamp], 0, 0.8);
    const window = new THREE.DirectionalLight('#7f95ff', 1.5);
    window.position.set(12, 8, -9);
    this.scene.add(lamp, lamp.target, window, new THREE.HemisphereLight('#a9b4ff', '#7a5648', 1.55), tableMesh(), this.water, this.arrows, this.desk.menu, this.desk.line);
  }

  /** Kładzie na stół inną mapę i zdejmuje wszystko, co należało do poprzedniej. */
  private lay(map: number): void {
    this.plan([]);
    this.highlight(new Map());
    this.map = map;
    this.shapes = shapesOf(map);
    const rims = this.shapes.flatMap((shape) => shape.rim);
    const [xs, zs] = [rims.map((p) => p.x), rims.map((p) => p.z)];
    this.extent = { left: Math.min(...xs), right: Math.max(...xs), back: Math.min(...zs), front: Math.max(...zs) };
    this.refit();
    for (const tile of this.tiles) this.scene.remove(tile.root);
    // Kioski, budynki, wojsko i czapki przydadzą się na nowej mapie, więc zwalniamy tylko to, co było zrobione na tamtą.
    const old = [...this.lands.values(), ...this.outlines.values(), ...this.water.children, ...this.tiles.flatMap((t) => (t.fort ? [t.fort, t.pole] : [t.pole]))];
    for (const thing of old) thing.traverse((part) => part instanceof THREE.Mesh && part.geometry.dispose());
    this.water.clear();
    this.lands.clear();
    this.outlines.clear();
    this.glows.clear();

    const { provinces, bridges, kayak } = mapOf(map);
    this.tiles = provinces.map((_, id) => {
      const root = group();
      const pole = poleMesh();
      const spot = this.shapes[id]!.spots[0]!;
      pole.position.set(spot.x, RIM + 0.03, spot.z);
      pole.visible = false;
      root.add(pole);
      this.scene.add(root);
      return { root, land: group(), paint: -2, owner: -1, fort: null, building: null, army: null, crowd: '', shop: null, hat: null, pole, figure: null, lift: 0, goal: 0 };
    });
    for (const { from, to } of bridges) this.water.add(bridgeMesh(center(from), center(to)));
    const boat = kayakMesh();
    const at = center(kayak);
    boat.position.set(at.x, 0.13, at.z);
    boat.rotation.y = noise(map, 7) * Math.PI;
    this.water.add(boat);
  }

  /** Własny generał się przebrał albo weszli goście z własnymi: zdejmuje z makiety wszystko, co zrobiono po staremu. Potem trzeba zawołać `show`. */
  refresh(): void {
    if (!this.art.refresh()) return;
    this.desk.forget();
    for (const key of [...this.lands.keys()]) if (Number(key.split(':')[1]) >= OWN) this.lands.delete(key);
    for (const key of [...this.armies.keys()]) if (Number(key.split(':')[0]) >= OWN) this.armies.delete(key);
    for (const tile of this.tiles) if (tile.paint >= OWN) [tile.paint, tile.crowd] = [-2, ''];
  }

  /** Ustawia makietę dokładnie tak, jak mówi stan. Bez animacji. */
  show(state: CampaignState, cast: readonly number[]): void {
    this.cast = cast;
    this.dirty = true;
    this.tweens = [];
    if (state.map !== this.map) this.lay(state.map);
    for (const bit of this.bits.splice(0)) this.scene.remove(bit.mesh);
    this.tiles.forEach((tile, id) => {
      tile.root.scale.y = 1;
      const capital = state.players.find((p) => p.capital === id);
      if (tile.figure && (!capital || tile.paint !== cast[capital.id])) {
        tile.root.remove(tile.figure.root, ...tile.root.children.filter((c) => c.userData.pedestal));
        tile.figure = null;
      }
      const land = state.land[id]!;
      this.setOwner(id, land.owner, Boolean(capital));
      if (capital && !tile.figure) this.addFigure(tile, id, cast[capital.id]!);
      this.setShop(id, state.shops.indexOf(id));
      this.setLand(id, land);
    });
  }

  /** Wszystko, co stoi na prowincji: budynek, fortyfikacje i wojsko właściciela. */
  setLand(id: number, land: Land): void {
    this.setBuilding(id, land.building);
    this.setFort(id, land.fort);
    this.setArmy(id, land);
  }

  private setShop(id: number, index: number): void {
    const tile = this.tiles[id]!;
    if (tile.shop) tile.root.remove(tile.shop);
    tile.shop = null;
    if (index < 0) return;
    const spot = this.shapes[id]!.spots[1]!;
    tile.shop = this.kiosks[index] ??= shopMesh(SHOP_NAMES[index]!);
    tile.shop.position.set(spot.x, RIM + 0.06, spot.z);
    tile.root.add(tile.shop);
  }

  private addFigure(tile: Tile, id: number, general: number): void {
    const spot = this.shapes[id]!.spots[0]!;
    const g = GENERALS[general]!;
    const pedestal = pedestalMesh(g.trim, g.uniform);
    pedestal.position.set(spot.x, RIM + 0.05, spot.z);
    pedestal.userData.pedestal = true;
    tile.figure = new Figure(this.art, general, false);
    tile.figure.root.scale.setScalar(FIGURE);
    tile.figure.root.position.set(spot.x, RIM + 0.23, spot.z);
    tile.root.add(pedestal, tile.figure.root);
  }

  setOwner(id: number, owner: number, capital = this.tiles[id]!.figure !== null): void {
    const tile = this.tiles[id]!;
    const paint = owner < 0 ? -1 : this.cast[owner]!;
    if (tile.paint !== paint || !tile.land.parent) {
      const key = `${id}:${paint}:${capital}`;
      let land = this.lands.get(key);
      if (!land) this.lands.set(key, (land = landMesh(this.shapes[id]!, id, paint < 0 ? NEUTRAL : GENERALS[paint]!.uniform, capital)));
      tile.root.remove(tile.land);
      tile.root.add(land);
      tile.land = land;
      if (tile.hat) tile.root.remove(tile.hat);
      tile.hat = null;
    }
    tile.paint = paint;
    tile.owner = owner;
    tile.pole.visible = owner >= 0 && !capital;
    if (tile.pole.visible && !tile.hat) {
      tile.hat = this.hat(paint);
      tile.root.add(tile.hat);
      tile.hat.position.copy(this.hatSpot(id));
    }
  }

  private hat(general: number): THREE.Mesh {
    const hat = this.art.hats[general]!.clone();
    hat.scale.setScalar(HAT);
    hat.rotation.y = -0.25;
    return hat;
  }

  private hatSpot(id: number): THREE.Vector3 {
    const spot = this.shapes[id]!.spots[0]!;
    return new THREE.Vector3(spot.x, RIM + 0.62, spot.z);
  }

  setFort(id: number, on: boolean): void {
    const tile = this.tiles[id]!;
    if (tile.fort ? tile.fort.visible === on : !on) return;
    this.dirty = true;
    if (!tile.fort) tile.root.add((tile.fort = fortMesh(this.shapes[id]!)));
    tile.fort.visible = on;
    tile.fort.scale.y = 1;
  }

  setBuilding(id: number, kind: Building | null): void {
    const tile = this.tiles[id]!;
    if ((tile.building?.kind ?? null) === kind) return;
    this.dirty = true;
    if (tile.building) tile.root.remove(tile.building.mesh);
    tile.building = null;
    if (!kind) return;
    const mesh = this.buildings[kind].clone();
    const { x, z } = this.shapes[id]!.spots[1]!;
    mesh.position.set(x, RIM + 0.09, z);
    mesh.rotation.y = (noise(id, 3) - 0.5) * 0.5;
    tile.building = { kind, mesh };
    tile.root.add(mesh);
  }

  /** Figurki wojska. Dokładną liczbę mówi znaczek nad nimi, a tu widać tylko, że jest ich mało albo dużo. */
  setArmy(id: number, army: Army, general = this.tiles[id]!.paint): void {
    const tile = this.tiles[id]!;
    const [soldiers, tanks] = crowdOf(army.soldiers, army.tanks);
    const crowd = `${general}:${soldiers}:${tanks}`;
    if (tile.crowd === crowd) return;
    this.dirty = true;
    tile.crowd = crowd;
    if (tile.army) tile.root.remove(tile.army);
    tile.army = null;
    if (!soldiers && !tanks) return;
    tile.army = this.troop(general, army);
    const { x, z } = this.shapes[id]!.spots[2]!;
    tile.army.position.set(x, RIM + 0.1, z);
    tile.root.add(tile.army);
  }

  private troop(general: number, army: Army): THREE.Group {
    const [soldiers, tanks] = crowdOf(army.soldiers, army.tanks);
    const key = `${general}:${soldiers}:${tanks}`;
    let mesh = this.armies.get(key);
    if (!mesh) {
      const { uniform, trim } = GENERALS[general] ?? { uniform: NEUTRAL, trim: '#6f4527' };
      this.armies.set(key, (mesh = armyMesh(uniform, trim, soldiers, tanks)));
    }
    return mesh.clone();
  }

  /** Które prowincje świecą. Każda świecąca jest też uniesiona, więc nie trzeba polegać na kolorze. */
  highlight(glow: ReadonlyMap<number, Glow>): void {
    for (const [id, mesh] of this.glows) this.tiles[id]!.root.remove(mesh);
    this.glows.clear();
    this.tiles.forEach((tile, id) => {
      const kind = glow.get(id);
      tile.goal = kind ? LIFT : 0;
      if (!kind) return;
      const key = `${id}:${kind}`;
      let mesh = this.outlines.get(key);
      if (!mesh) this.outlines.set(key, (mesh = bake(kind === 'open' ? outline(this.shapes[id]!, '#fff3d6', 0.06) : outline(this.shapes[id]!, GOLD, 0.17), { shadows: false })));
      tile.root.add(mesh);
      this.glows.set(id, mesh);
    });
  }

  /** Strzałki marszów: złote, gdy planuje człowiek, a w pokazie w kolorach tych, którzy idą. */
  plan(arrows: readonly Arrow[]): void {
    for (const old of this.arrows.children) old.traverse((one) => one instanceof THREE.Mesh && one.geometry.dispose());
    this.arrows.clear();
    for (const { from, to, color = GOLD } of arrows) {
      const mesh = bake(group(...arrow(this.shapes[from]!.spots[0]!, this.shapes[to]!.spots[0]!, color, color === GOLD ? INK : '#fff3d6')), { shadows: false });
      Object.assign(mesh.userData, { to, color });
      this.arrows.add(mesh);
    }
  }

  /** Zdejmuje strzałkę bitwy, która właśnie się rozegrała. */
  unplan(to: number, color: string): void {
    const found = this.arrows.children.find((a) => a.userData.to === to && a.userData.color === color);
    if (found) this.arrows.remove(found);
  }

  private animate(seconds: number, step: (k: number) => void): Promise<void> {
    return new Promise((done) => this.tweens.push({ time: 0, length: seconds, step, done }));
  }

  wait(seconds: number): Promise<void> {
    return this.animate(seconds, () => {});
  }

  private armySpot(id: number): THREE.Vector3 {
    const { x, z } = this.shapes[id]!.spots[2]!;
    return new THREE.Vector3(x, RIM + 0.1, z);
  }

  /** Oddział idzie z prowincji do prowincji, skacząc jak pionek przestawiany ręką. */
  private async walk(player: number, army: Army, from: number, to: number, seconds: number): Promise<THREE.Group> {
    const token = this.troop(this.cast[player]!, army);
    const [start, goal] = [this.armySpot(from), this.armySpot(to)];
    const high = 0.5 + start.distanceTo(goal) * 0.13;
    this.scene.add(token);
    await this.animate(seconds, (k) => {
      const e = smooth(k);
      token.position.lerpVectors(start, goal, e);
      token.position.y += high * 4 * e * (1 - e);
      token.rotation.z = Math.sin(e * Math.PI * 2) * 0.12;
    });
    return token;
  }

  /** Wojsko przechodzi na swoją prowincję. */
  async move(player: number, army: Army, from: number, to: number, seconds: number): Promise<void> {
    this.scene.remove(await this.walk(player, army, from, to, seconds));
  }

  /** Bitwa: oddział wpada na prowincję, leci dym i ogień, a potem zostaje jedna strona. `onClash` to chwila zderzenia. */
  async battle({ player, parts, to, left, won, resisted }: { player: number; parts: readonly ({ from: number } & Army)[]; to: number; left: Army; won: boolean; resisted: boolean }, seconds: number, onClash: () => void): Promise<void> {
    const [token, ...more] = (await Promise.all(parts.map((army) => this.walk(player, army, army.from, to, seconds)))) as [THREE.Group, ...THREE.Group[]];
    // Drugi oddział dołącza do pierwszego.
    for (const other of more) this.scene.remove(other);
    const { root } = this.tiles[to]!;
    onClash();
    if (resisted) {
      this.burst(to, this.spark, 9, this.shapes[to]!.spots[2]);
      this.burst(to, this.puff, 12, this.shapes[to]!.spots[2]);
      await this.animate(seconds * 0.8, (k) => {
        const shake = Math.sin(k * 50) * 0.05 * (1 - k);
        root.position.x = shake;
        token.position.x = this.armySpot(to).x - shake * 2;
        token.rotation.z = shake * 2;
      });
      root.position.x = 0;
    }
    if (!won) {
      const at = token.position.clone();
      await this.animate(0.4, (k) => {
        token.position.set(at.x, at.y + Math.sin(k * Math.PI) * 0.8, at.z + k * 0.9);
        token.rotation.x = k * 5;
        token.scale.setScalar(1 - k * 0.8);
      });
      this.scene.remove(token);
      return this.setArmy(to, left);
    }
    this.scene.remove(token);
    if (this.tiles[to]!.fort?.visible) this.burst(to, this.rubble, 16);
    this.setFort(to, false);
    this.setOwner(to, player);
    this.setArmy(to, left);
    this.burst(to, this.puff, 7);
    void this.animate(0.25, (k) => (root.scale.y = 1 + Math.sin(k * Math.PI) * 0.25));
  }

  /** Budynki i mury wyrastają z ziemi, a rekruci wyskakują obok. */
  async raise(ids: readonly { id: number; land: Land }[], seconds: number): Promise<void> {
    const grown: THREE.Object3D[] = [];
    for (const { id, land } of ids) {
      const tile = this.tiles[id]!;
      const { building, army } = tile;
      const walled = tile.fort?.visible ?? false;
      this.setLand(id, land);
      const built = tile.building !== building && tile.building ? tile.building.mesh : null;
      if (built) grown.push(built);
      if (!walled && tile.fort?.visible) grown.push(tile.fort);
      if (tile.army && tile.army !== army) grown.push(tile.army);
      this.burst(id, this.puff, 6, this.shapes[id]!.spots[built ? 1 : 2]);
    }
    await this.animate(seconds, (k) => {
      const e = k < 0.7 ? smooth(k / 0.7) * 1.12 : 1.12 - ((k - 0.7) / 0.3) * 0.12;
      for (const thing of grown) thing.scale.y = Math.max(0.01, e);
      this.dirty = true;
    });
    for (const thing of grown) thing.scale.y = 1;
  }

  /** Generał w swojej stolicy podskakuje, gdy przychodzi jego kolej. */
  hop(player: number): void {
    const figure = this.tiles.find((t) => t.figure && t.owner === player)?.figure;
    if (!figure || this.calm) return;
    const y = figure.root.position.y;
    void this.animate(0.4, (k) => (figure.root.position.y = y + Math.sin(k * Math.PI) * 0.5 * (k < 1 ? 1 : 0)));
  }

  private burst(id: number, source: THREE.Mesh, count: number, at: Flat = this.shapes[id]!.spots[0]!): void {
    if (this.calm) return;
    for (let i = 0; i < count; i++) {
      const mesh = source.clone();
      const angle = (i / count) * Math.PI * 2;
      mesh.position.set(at.x + Math.sin(angle) * 0.6, RIM + 0.2, at.z + Math.cos(angle) * 0.6);
      this.bits.push({ mesh, vx: Math.sin(angle) * 1.9, vy: 2 + Math.random() * 2.2, vz: Math.cos(angle) * 1.9, life: 0.7 });
      this.scene.add(mesh);
    }
  }

  private ray(x: number, y: number): THREE.Raycaster {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
    return ray;
  }

  /** Co leży w menu pod wskaźnikiem. Kto celuje obok rzeczy, trafia w mapę albo w sam stół. */
  thing(x: number, y: number): Thing | 'map' | null {
    if (this.view !== 'menu' || this.glide) return null;
    return this.desk.pick(this.ray(x, y)) ?? (this.pick(x, y) < 0 ? null : 'map');
  }

  /** Generał gracza na cokole i szereg w poczekalni. */
  setHero(general: number): void {
    if (this.desk.setHero(general, this.calm)) this.dirty = true;
  }
  setLine(seats: readonly Seat[], reactions?: Reactions): void {
    if (this.desk.setLine(seats, reactions)) this.dirty = true;
  }

  /** Prowincja pod wskaźnikiem albo -1. */
  pick(x: number, y: number): number {
    const ray = this.ray(x, y);
    let best = -1;
    let distance = Infinity;
    this.tiles.forEach((tile, id) => {
      const hit = ray.intersectObject(tile.root, true)[0];
      if (hit && hit.distance < distance) [best, distance] = [id, hit.distance];
    });
    return best;
  }

  /** Środek prowincji na stole. */
  spot(id: number): Flat {
    return this.shapes[id]!.spots[0]!;
  }

  /** Miejsce prowincji na ekranie, `up` jednostek nad ziemią. `spot` 2 to plac, na którym stoi wojsko. */
  project(id: number, up = 0, at = 0): { x: number; y: number } {
    const spot = this.shapes[id]!.spots[at]!;
    const p = new THREE.Vector3(spot.x, RIM + up + this.tiles[id]!.lift, spot.z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height };
  }

  /** Środek strzałki marszu na ekranie. */
  middle(from: number, to: number): { x: number; y: number } {
    const [a, b] = [this.spot(from), this.spot(to)];
    const p = new THREE.Vector3((a.x + b.x) / 2, RIM + 0.95 + Math.hypot(a.x - b.x, a.z - b.z) * 0.16, (a.z + b.z) / 2).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height };
  }

  /** Dopasowuje kamerę tak, żeby cały ląd zmieścił się między paskiem u góry a panelem na dole. Woda i rama stołu mogą wystawać. */
  resize(width: number, height: number, ratio: number, top: number, bottom: number, left = 0): void {
    this.refit = () => this.resize(width, height, ratio, top, bottom, left);
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = this.goal.aspect = width / height;
    const { goal } = this;
    const { back, front } = this.extent;
    const edge = [this.extent.left, (this.extent.left + this.extent.right) / 2, this.extent.right].flatMap((x) => [new THREE.Vector3(x, 1.5, back), new THREE.Vector3(x, 0, front)]);
    const [midX, midZ] = [(this.extent.left + this.extent.right) / 2, (back + front) / 2];
    goal.fov = 30;
    const place = (distance: number) => {
      goal.clearViewOffset();
      goal.position.set(midX, distance * 0.83, midZ + distance * 0.56);
      goal.lookAt(midX, 0, midZ);
      goal.updateProjectionMatrix();
      goal.updateMatrixWorld();
      const points = edge.map((p) => p.clone().project(goal));
      const xs = points.map((p) => ((p.x + 1) / 2) * width);
      const ys = points.map((p) => ((1 - p.y) / 2) * height);
      return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
    };
    let near = 8;
    let far = 90;
    for (let i = 0; i < 24; i++) {
      const middle = (near + far) / 2;
      const seen = place(middle);
      if (seen.right - seen.left < width - left - 40 && seen.bottom - seen.top < height - top - bottom - 20) far = middle;
      else near = middle;
    }
    const seen = place(far);
    const shift = { x: (seen.left + seen.right) / 2 - (left + (width - left) / 2), y: (seen.top + seen.bottom) / 2 - (top + (height - top - bottom) / 2) };
    const map: Shot = { from: goal.position.clone(), turn: goal.quaternion.clone(), fov: 30, shift, fog: CLEAR, focus: new THREE.Vector3() };
    // W węższym oknie kamera odjeżdża, żeby na szerokość było widać tyle samo.
    const wider = Math.max(1, 16 / 9 / goal.aspect);
    const still = ({ from, to, fov, fog, focus }: (typeof VIEWS)[keyof typeof VIEWS]): Shot => {
      const target = new THREE.Vector3(...to);
      goal.position.set(from[0], from[1], from[2]).sub(target).multiplyScalar(wider).add(target);
      goal.lookAt(target);
      return { from: goal.position.clone(), turn: goal.quaternion.clone(), fov, shift: { x: 0, y: 0 }, fog: [fog[0] * wider, fog[1] * wider], focus: new THREE.Vector3(...focus) };
    };
    this.shots = { map, menu: still(VIEWS.menu), photos: still(VIEWS.photos), room: still(VIEWS.room) };
    this.aim(goal, this.shots[this.view]);
    if (!this.glide) this.settle();
  }

  private aim(camera: THREE.PerspectiveCamera, { from, turn, fov, shift }: Shot): void {
    const { width, height } = this.size;
    camera.position.copy(from);
    camera.quaternion.copy(turn);
    camera.fov = fov;
    camera.setViewOffset(width, height, shift.x, shift.y, width, height);
    camera.updateMatrixWorld();
  }

  private stage(shot: Shot): void {
    this.aim(this.camera, shot);
    [this.fog.near, this.fog.far] = shot.fog;
    this.lamp.target.position.copy(shot.focus);
    this.lamp.position.copy(LAMP).add(shot.focus);
    this.dirty = true;
  }

  /** Kamera dojechała: chowa to, czego stąd i tak nie widać. */
  private settle(): void {
    this.glide = null;
    this.desk.menu.visible = this.view === 'menu';
    this.desk.menu.position.z = 0;
    this.desk.line.visible = this.view === 'room';
    this.stage(this.shots[this.view]);
  }

  /** Kamera przejeżdża po stole w inne miejsce. */
  look(view: View): void {
    if (view === this.view) return;
    const { camera, fog, lamp } = this;
    const offset = camera.view;
    const from: Shot = { from: camera.position.clone(), turn: camera.quaternion.clone(), fov: camera.fov, shift: { x: offset?.offsetX ?? 0, y: offset?.offsetY ?? 0 }, fog: [fog.near, fog.far], focus: lamp.target.position.clone() };
    if (view === 'menu') this.desk.menu.visible = true;
    if (view === 'room') this.desk.line.visible = true;
    this.view = view;
    if (!this.shots) return;
    this.aim(this.goal, this.shots[view]);
    if (this.calm) this.settle();
    else this.glide = { from, time: 0 };
  }

  private slide(dt: number): void {
    if (!this.glide) return;
    const { from } = this.glide;
    const to = this.shots[this.view];
    this.glide.time += dt;
    const k = Math.min(1, this.glide.time / GLIDE);
    if (k === 1) return this.settle();
    const e = smooth(k);
    const mix = (a: number, b: number) => a + (b - a) * e;
    this.stage({
      from: from.from.clone().lerp(to.from, e),
      turn: from.turn.clone().slerp(to.turn, e),
      fov: mix(from.fov, to.fov),
      shift: { x: mix(from.shift.x, to.shift.x), y: mix(from.shift.y, to.shift.y) },
      fog: [mix(from.fog[0], to.fog[0]), mix(from.fog[1], to.fog[1])],
      focus: from.focus.clone().lerp(to.focus, e),
    });
    // Rzeczy z menu zsuwają się z dołu mapy, zamiast zniknąć w miejscu.
    this.desk.menu.position.z = this.view === 'map' ? 7 * e : 0;
  }

  /** Gdzie na ekranie jest punkt stołu, gdy kamera już dojedzie. */
  anchor(x: number, y: number, z: number): { x: number; y: number } {
    const p = new THREE.Vector3(x, y, z).project(this.goal);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height };
  }

  /** Miejsce w szeregu: pod cokołem albo na piersi generała. */
  seat(i: number, count: number, up: number): { x: number; y: number } {
    return this.anchor(LINE.x + lineX(i, count), up, LINE.z + (up > 0 ? 0 : 1.6));
  }

  update(dt: number): void {
    this.time += dt;
    this.slide(dt);
    if (this.desk.update(dt, this.calm)) this.dirty = true;
    const moving = this.dirty || this.tweens.length > 0 || this.bits.length > 0;
    this.dirty = false;
    const fast = dt * this.speed;
    for (const tween of [...this.tweens]) {
      tween.time += fast;
      const k = Math.min(1, tween.time / tween.length);
      tween.step(k);
      if (k < 1) continue;
      this.tweens.splice(this.tweens.indexOf(tween), 1);
      tween.done();
    }
    for (const bit of [...this.bits]) {
      bit.life -= fast;
      bit.vy -= 11 * fast;
      bit.mesh.position.x += bit.vx * fast;
      bit.mesh.position.y += bit.vy * fast;
      bit.mesh.position.z += bit.vz * fast;
      bit.mesh.rotation.x += fast * 9;
      bit.mesh.scale.setScalar(Math.min(1, Math.max(0.01, bit.life * 2.5)));
      if (bit.life > 0) continue;
      this.scene.remove(bit.mesh);
      this.bits.splice(this.bits.indexOf(bit), 1);
    }
    for (const tile of this.tiles) {
      if (Math.abs(tile.goal - tile.lift) > 0.002) this.dirty = true;
      tile.lift += (tile.goal - tile.lift) * Math.min(1, dt * 12);
      tile.root.position.y = tile.lift;
      tile.figure?.pose({ loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: this.calm ? 0 : this.time * 1000 + tile.owner * 400, dt });
    }
    this.quality.frame();
    if (moving || this.dirty) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }
}
