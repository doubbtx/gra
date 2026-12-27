import { SHOP_NAMES } from '../data/shop.ts';
import * as THREE from 'three';
import { GENERALS, OWN } from '../../data/generals.ts';
import { Figure, type Art } from '../../ui/figure.ts';
import { bake, group, part } from '../../ui/kit.ts';
import { Quality } from '../../ui/quality.ts';
import { mapOf } from '../sim/map.ts';
import type { Army, Building, CampaignState, Land } from '../sim/types.ts';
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

    // Ciepła lampa nad stołem z lewej, chłodne okno z prawej.
    const lamp = new THREE.DirectionalLight('#ffc08a', 4.1);
    lamp.position.set(-13, 15, 5);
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
    this.scene.add(lamp, window, new THREE.HemisphereLight('#a9b4ff', '#7a5648', 1.55), tableMesh(), this.water, this.arrows);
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

  /** Prowincja pod wskaźnikiem albo -1. */
  pick(x: number, y: number): number {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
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
    this.camera.aspect = width / height;
    const { back, front } = this.extent;
    const edge = [this.extent.left, (this.extent.left + this.extent.right) / 2, this.extent.right].flatMap((x) => [new THREE.Vector3(x, 1.5, back), new THREE.Vector3(x, 0, front)]);
    const [midX, midZ] = [(this.extent.left + this.extent.right) / 2, (back + front) / 2];
    const place = (distance: number) => {
      this.camera.clearViewOffset();
      this.camera.position.set(midX, distance * 0.83, midZ + distance * 0.56);
      this.camera.lookAt(midX, 0, midZ);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld();
      const points = edge.map((p) => p.clone().project(this.camera));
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
    const dx = (seen.left + seen.right) / 2 - (left + (width - left) / 2);
    const dy = (seen.top + seen.bottom) / 2 - (top + (height - top - bottom) / 2);
    this.camera.setViewOffset(width, height, dx, dy, width, height);
    this.camera.updateMatrixWorld();
  }

  update(dt: number): void {
    this.time += dt;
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
