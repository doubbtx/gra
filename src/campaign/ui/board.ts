import { SHOP_NAMES } from '../data/shop.ts';
import * as THREE from 'three';
import { GENERALS, OWN } from '../../data/generals.ts';
import { Figure, type Art } from '../../ui/figure.ts';
import { bake, group, part } from '../../ui/kit.ts';
import { Quality } from '../../ui/quality.ts';
import { mapOf } from '../sim/map.ts';
import type { CampaignState, Item } from '../sim/types.ts';
import { bridgeMesh, chuteMesh, crateMesh, fenceMesh, kayakMesh, landMesh, pedestalMesh, poleMesh, shieldMesh, shopMesh, tableMesh, trapMesh } from './props.ts';
import { arrow, center, MAP_SIZE, noise, outline, RIM, shapesOf, type Flat, type Shape } from './shape.ts';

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
  fence: THREE.Group | null;
  crate: THREE.Group | null;
  shop: THREE.Group | null;
  hat: THREE.Mesh | null;
  pole: THREE.Group;
  figure: Figure | null;
  marker: THREE.Group | null;
  lift: number;
  goal: number;
};

type Tween = { time: number; length: number; step: (k: number) => void; done: () => void };
export type Glow = 'open' | 'chosen';
export type Arrow = { from: number; to: number };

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
  private readonly crates = {} as Record<Item, THREE.Group>;
  private readonly bits: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
  private readonly plank = bake(part(new THREE.BoxGeometry(0.09, 0.32, 0.04), '#e9cf9c')).children[0] as THREE.Mesh;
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
    for (const item of ['shield', 'trap', 'drop', 'choice'] as const) this.crates[item] = crateMesh(item);
  }

  /** Kładzie na stół inną mapę i zdejmuje wszystko, co należało do poprzedniej. */
  private lay(map: number): void {
    this.plan([]);
    this.highlight(new Map());
    this.map = map;
    this.shapes = shapesOf(map);
    for (const tile of this.tiles) this.scene.remove(tile.root);
    // Kioski, skrzynie i czapki przydadzą się na nowej mapie, więc zwalniamy tylko to, co było zrobione na tamtą.
    const old = [...this.lands.values(), ...this.outlines.values(), ...this.water.children, ...this.tiles.flatMap((t) => (t.fence ? [t.fence, t.pole] : [t.pole]))];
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
      return { root, land: group(), paint: -2, owner: -1, fence: null, crate: null, shop: null, hat: null, pole, figure: null, marker: null, lift: 0, goal: 0 };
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
    for (const tile of this.tiles) if (tile.paint >= OWN) tile.paint = -2;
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
      if (tile.figure && (!capital || tile.owner !== capital.id || tile.paint !== cast[capital.id])) {
        tile.root.remove(tile.figure.root, ...tile.root.children.filter((c) => c.userData.pedestal));
        tile.figure = null;
      }
      this.setOwner(id, state.owner[id]!, Boolean(capital));
      if (capital && !tile.figure) this.addFigure(tile, id, cast[capital.id]!);
      this.setFence(id, state.fence[id]!);
      this.setCrate(id, state.crates.find((c) => c.province === id)?.item ?? null);
      this.setShop(id, state.shops.indexOf(id));
      this.setMarker(id, null);
    });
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

  setFence(id: number, on: boolean): void {
    const tile = this.tiles[id]!;
    if (on && !tile.fence) tile.root.add((tile.fence = fenceMesh(this.shapes[id]!)));
    if (!tile.fence) return;
    tile.fence.visible = on;
    tile.fence.scale.y = 1;
    tile.fence.position.y = 0;
  }

  setCrate(id: number, item: Item | null): void {
    const tile = this.tiles[id]!;
    if (tile.crate) tile.root.remove(tile.crate);
    tile.crate = null;
    if (!item) return;
    const spot = this.shapes[id]!.spots[1]!;
    tile.crate = this.crates[item].clone();
    tile.crate.position.set(spot.x, RIM + 0.1, spot.z);
    tile.root.add(tile.crate);
  }

  /** Własna tarcza albo pułapka, zanim zobaczą ją inni. */
  setMarker(id: number, item: 'shield' | 'trap' | null): void {
    this.dirty = true;
    const tile = this.tiles[id]!;
    if (tile.marker) tile.root.remove(tile.marker);
    tile.marker = null;
    if (!item) return;
    const { x, z } = this.shapes[id]!.spots[0]!;
    tile.marker = item === 'shield' ? shieldMesh() : trapMesh();
    tile.marker.position.set(x, RIM + 0.12, z + 0.62);
    tile.root.add(tile.marker);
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

  /** Strzałki zaplanowanych ataków. `from` mniejsze od zera to desant z nieba. */
  plan(arrows: readonly Arrow[]): void {
    this.arrows.clear();
    for (const { from, to } of arrows) {
      if (from < 0) continue;
      this.arrows.add(bake(group(...arrow(this.shapes[from]!.spots[0]!, this.shapes[to]!.spots[0]!, GOLD, INK)), { shadows: false }));
    }
  }

  private animate(seconds: number, step: (k: number) => void): Promise<void> {
    return new Promise((done) => this.tweens.push({ time: 0, length: seconds, step, done }));
  }

  wait(seconds: number): Promise<void> {
    return this.animate(seconds, () => {});
  }

  /** Czapka leci łukiem na cudzą albo pustą prowincję. Desant spada z góry na spadochronie. */
  private async fly(player: number, to: number, seconds: number): Promise<THREE.Group> {
    const near = mapOf(this.map).provinces[to]!.next.filter((id) => this.tiles[id]!.owner === player);
    const goal = this.hatSpot(to);
    const token = group(this.hat(this.cast[player]!));
    token.children[0]!.scale.setScalar(HAT * 1.25);
    this.scene.add(token);
    const start = near.length ? this.hatSpot(near[0]!) : goal.clone().setY(9);
    if (!near.length) {
      const chute = chuteMesh();
      token.add(chute);
      seconds *= 1.7;
    }
    const high = near.length ? 1.1 + start.distanceTo(goal) * 0.22 : 0;
    await this.animate(seconds, (k) => {
      const e = smooth(k);
      token.position.lerpVectors(start, goal, e);
      token.position.y += high * 4 * e * (1 - e);
      token.rotation.y = near.length ? e * Math.PI * 2 : Math.sin(k * 7) * 0.25;
    });
    return token;
  }

  async take(player: number, id: number, seconds: number): Promise<void> {
    const token = await this.fly(player, id, seconds);
    this.scene.remove(token);
    this.setOwner(id, player);
    this.burst(id, this.puff, 9);
    const { root } = this.tiles[id]!;
    void this.animate(0.25, (k) => (root.scale.y = 1 + Math.sin(k * Math.PI) * 0.25));
  }

  async breach(player: number, id: number, seconds: number): Promise<void> {
    const token = await this.fly(player, id, seconds);
    this.setFence(id, false);
    this.burst(id, this.plank, 16);
    await this.fallBack(token);
  }

  async blocked(player: number, id: number, seconds: number): Promise<void> {
    this.setMarker(id, 'shield');
    const token = await this.fly(player, id, seconds);
    await this.fallBack(token);
  }

  async trapped(player: number, id: number, seconds: number): Promise<void> {
    const token = await this.fly(player, id, seconds);
    this.setMarker(id, 'trap');
    const from = token.position.clone();
    this.burst(id, this.puff, 12);
    await this.animate(0.55, (k) => {
      token.position.y = from.y - k * k * 1.6;
      token.rotation.z = k * 2.5;
      token.scale.setScalar(1 - k * 0.7);
    });
    this.scene.remove(token);
  }

  private async fallBack(token: THREE.Group): Promise<void> {
    const from = token.position.clone();
    await this.animate(0.35, (k) => {
      token.position.set(from.x, from.y + Math.sin(k * Math.PI) * 1.1, from.z + k * 0.9);
      token.rotation.x = k * 5;
      token.scale.setScalar(1 - k * 0.8);
    });
    this.scene.remove(token);
  }

  async openCrate(id: number, seconds: number): Promise<void> {
    const crate = this.tiles[id]!.crate;
    if (!crate) return;
    const y = crate.position.y;
    await this.animate(seconds, (k) => {
      crate.position.y = y + smooth(k) * 1.7;
      crate.rotation.y = k * 5;
      crate.scale.setScalar(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.32);
    });
    this.setCrate(id, null);
  }

  async dropCrate(id: number, item: Item, seconds: number): Promise<void> {
    this.setCrate(id, item);
    const crate = this.tiles[id]!.crate!;
    const chute = chuteMesh();
    crate.add(chute);
    const y = crate.position.y;
    await this.animate(seconds, (k) => {
      crate.position.y = y + (1 - k) * 8;
      crate.rotation.y = Math.sin(k * 8) * 0.3 * (1 - k);
    });
    crate.remove(chute);
    this.burst(id, this.puff, 6, this.shapes[id]!.spots[1]);
  }

  async growFences(ids: readonly number[], seconds: number): Promise<void> {
    for (const id of ids) this.setFence(id, true);
    await this.animate(seconds, (k) => {
      for (const id of ids) {
        const { fence } = this.tiles[id]!;
        if (fence) fence.scale.y = Math.max(0.01, smooth(k));
        if (fence) fence.position.y = RIM * (1 - fence.scale.y);
      }
    });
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

  /** Miejsce prowincji na ekranie, `up` jednostek nad ziemią. */
  project(id: number, up = 0): { x: number; y: number } {
    const spot = this.shapes[id]!.spots[0]!;
    const p = new THREE.Vector3(spot.x, RIM + up + this.tiles[id]!.lift, spot.z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height };
  }

  /** Dopasowuje kamerę tak, żeby cała mapa zmieściła się między paskiem u góry a panelem na dole. */
  resize(width: number, height: number, ratio: number, top: number, bottom: number, left = 0): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
    const x = MAP_SIZE.width / 2 + 0.3;
    const z = MAP_SIZE.depth / 2 + 0.3;
    const edge = [[-x, 0, -z], [x, 0, -z], [-x, 0, z], [x, 0, z], [0, 2, -z], [-x * 0.6, 2, -z], [x * 0.6, 2, -z]].map(([a, b, c]) => new THREE.Vector3(a, b, c));
    const place = (distance: number) => {
      this.camera.clearViewOffset();
      this.camera.position.set(0, distance * 0.83, distance * 0.56);
      this.camera.lookAt(0, 0, 0);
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
      if (seen.right - seen.left < width - left - 12 && seen.bottom - seen.top < height - top - bottom - 12) far = middle;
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
