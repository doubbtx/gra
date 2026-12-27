import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art } from '../../ui/figure.ts';
import { HEAD_TOP, HIP } from '../../ui/model.ts';
import { Quality } from '../../ui/quality.ts';
import { BELT, DESK, FILM, HALL, LOOK, SMALL } from '../data/look.ts';
import { BOTTLES, CASE, RULES, TURNS } from '../data/rules.ts';
import { BOOZE } from '../data/things.ts';
import { bottlesOf, isSnowy, ownerOf, shownPart } from '../sim/smuggle.ts';
import type { Place, SmuggleState } from '../sim/types.ts';
import { beltModel, caseFilm, caseModel, deskModel, gloveModel, hallModel, podiumModel, screenModel, thingFilm, thingModel, type Case, type Screen } from './models.ts';
import { homeOf, type Packing } from './packing.ts';

export type Frame = {
  state: SmuggleState;
  /** Jaka część następnego ticku już minęła. */
  alpha: number;
  time: number;
  dt: number;
  /** Jaka część ekranu jest z lewej zasłonięta panelem. */
  left: number;
  /** Stół do pakowania, gdy gracz przy nim siedzi. Bez niego widać halę. */
  packing: Packing | null;
};
export type Spot = { x: number; y: number };

const FOV = 28;
const BAR = 60;
/** Tyle jeszcze jedzie walizka, gdy maszyna już ją puściła. */
const OUT = 0.4;

type Clerk = {
  root: THREE.Group;
  waist: THREE.Group;
  hat: THREE.Object3D;
  luggage: Case;
  home: THREE.Vector3;
  /** Od 0 na swoim miejscu do 1 przy otwartej walizce. */
  near: number;
  lean: number;
};

const soft = (dt: number, speed: number): number => 1 - Math.exp(-dt * speed);
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Sprężyna, która wyskakuje i jeszcze chwilę drga. */
const spring = (t: number): number => (t <= 0 ? 0 : 1 - Math.exp(-t * 7) * Math.cos(t * 19));
const turnY = (angle: number): number => (-angle * Math.PI * 2) / TURNS;

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly hall = new THREE.Scene();
  private readonly desk = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 90);
  private readonly key = new THREE.DirectionalLight('#fff1d6', 2.7);
  private readonly lamp = new THREE.DirectionalLight('#fff1d6', 2.9);
  /** Osobny świat, w którym leżą same cienie. Jego zdjęcie wyświetla monitor. */
  private readonly film = new THREE.Scene();
  private readonly eye = new THREE.OrthographicCamera(-FILM.w / 2, FILM.w / 2, FILM.h / 2, -FILM.h / 2, 0.1, 40);
  private readonly target = new THREE.WebGLRenderTarget(960, 640, { samples: 4, type: THREE.HalfFloatType });
  private readonly shadows = new THREE.Group();
  private readonly big: Screen;
  private readonly small: Screen;
  private readonly belt = beltModel();
  private readonly podiums: THREE.Group[];
  private readonly glove = gloveModel();
  /** Rzeczy na stole i w otwartej walizce, po jednej na miejsce. */
  private readonly loose = new THREE.Group();
  private readonly inside = new THREE.Group();
  private mine: Case | null = null;
  private clerks: Clerk[] = [];
  private size = { width: 1, height: 1 };
  private left = 0;
  private zoom = 0;
  private roll = 0;
  private filmKey = '';
  private heapKey = '';
  private insideKey = '';
  private desking = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    for (const [light, x, y, z, area] of [[this.key, -5, 10, 11, 9], [this.lamp, -7, 20, 5, 11]] as const) {
      light.position.set(x, y, z);
      light.castShadow = true;
      light.shadow.mapSize.set(2048, 2048);
      light.shadow.normalBias = 0.03;
      light.shadow.bias = -0.0006;
      Object.assign(light.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 1, far: 40 });
    }
    this.key.target.position.set(0, 2, 0);
    this.quality = new Quality(this.renderer, [this.key, this.lamp]);
    const rim = new THREE.DirectionalLight('#a9d4ff', 1.1);
    rim.position.set(8, 5, 5);
    this.hall.background = new THREE.Color(LOOK.wall);
    this.desk.background = new THREE.Color(LOOK.table[1]);
    this.film.background = new THREE.Color(1, 1, 1);
    this.eye.position.set(0, 20, 0);
    this.eye.up.set(0, 0, -1);
    this.eye.lookAt(0, 0, 0);
    this.film.add(caseFilm(), this.shadows);
    this.big = screenModel(this.target.texture, HALL.screen.w, HALL.screen.h);
    this.big.root.position.set(0, HALL.screen.y, HALL.screen.z);
    this.small = screenModel(this.target.texture, DESK.screen.w, DESK.screen.h);
    this.small.root.rotation.x = -Math.PI / 2;
    this.small.root.position.set(DESK.screen.x, 0.35, DESK.screen.y);
    for (const part of [this.belt.root, this.belt.slats, this.belt.machine]) part.position.z = BELT.at;
    this.podiums = [-1, 1].map((s) => {
      const podium = podiumModel(HALL.gap * 2 + 0.5);
      podium.position.set(s * (HALL.near + HALL.gap / 2), 0, HALL.back);
      return podium;
    });
    this.glove.visible = false;
    this.hall.add(this.key, this.key.target, rim, new THREE.HemisphereLight('#fffaf0', '#6f7d74', 1.4), hallModel(), this.big.root, this.belt.root, this.belt.slats, this.belt.machine, ...this.podiums, this.glove, this.inside);
    this.desk.add(this.lamp, this.lamp.target, new THREE.HemisphereLight('#fffaf0', '#8a7a68', 1.5), deskModel(), this.small.root, this.loose);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[], me: number): void {
    this.art.refresh();
    for (const { root, luggage } of this.clerks) this.hall.remove(root, luggage.root);
    if (this.mine) this.desk.remove(this.mine.root);
    const front = (side: number, n: number) => new THREE.Vector3(side * (HALL.near + (n % 2) * HALL.gap), n < 2 ? 0 : HALL.step, n < 2 ? HALL.front : HALL.back);
    this.clerks = cast.map((general, i) => {
      const clerk = this.stand(general, i, front(i % 2 ? 1 : -1, Math.floor(i / 2)));
      this.hall.add(clerk.root, clerk.luggage.root);
      return clerk;
    });
    this.podiums.forEach((podium, i) => (podium.visible = cast.length > 4 + i));
    this.mine = caseModel(GENERALS[cast[me]!]!.uniform, me);
    this.mine.lid.visible = false;
    this.mine.root.position.set(DESK.case.x, 0, DESK.case.y);
    this.desk.add(this.mine.root);
    this.filmKey = this.heapKey = this.insideKey = '';
    this.zoom = 0;
  }

  private stand(general: number, i: number, home: THREE.Vector3): Clerk {
    const source = this.art.generals[general]!;
    const waist = new THREE.Group();
    waist.position.y = HIP;
    const upper = new THREE.Group();
    upper.position.y = -HIP;
    for (const child of source.upper.children) if (child !== source.armed && child !== source.empty) upper.add(child.clone());
    const hat = source.hat.clone();
    hat.position.set(0, HEAD_TOP, 0);
    upper.add(hat);
    waist.add(upper);
    const root = new THREE.Group();
    root.add(...source.legs.map((leg) => leg.clone()), waist);
    const luggage = caseModel(GENERALS[general]!.uniform, i);
    luggage.root.scale.setScalar(SMALL);
    luggage.root.visible = false;
    return { root, waist, hat, luggage, home, near: 0, lean: 0 };
  }

  private toScreen(point: THREE.Vector3): Spot {
    point.project(this.camera);
    return { x: ((point.x + 1) / 2) * this.size.width, y: ((1 - point.y) / 2) * this.size.height };
  }

  /** Miejsce nad czapką gracza, w którym wisi jego plakietka. */
  above(player: number): Spot {
    const { root } = this.clerks[player]!;
    return this.toScreen(new THREE.Vector3(root.position.x, root.position.y + HEAD_TOP + 0.42, root.position.z));
  }

  /** Prostokąt monitora na ekranie: w hali duży, na stole mały. */
  get screen(): { left: number; top: number; right: number; bottom: number } {
    const [a, b] = this.desking
      ? [new THREE.Vector3(DESK.screen.x - DESK.screen.w / 2, 0.35, DESK.screen.y - DESK.screen.h / 2), new THREE.Vector3(DESK.screen.x + DESK.screen.w / 2, 0.35, DESK.screen.y + DESK.screen.h / 2)]
      : [new THREE.Vector3(-HALL.screen.w / 2, HALL.screen.y + HALL.screen.h / 2, HALL.screen.z), new THREE.Vector3(HALL.screen.w / 2, HALL.screen.y - HALL.screen.h / 2, HALL.screen.z)];
    const [p, q] = [this.toScreen(a), this.toScreen(b)];
    return { left: p.x, top: p.y, right: q.x, bottom: q.y };
  }

  /** Punkt stołu pod wskaźnikiem, w centymetrach od rogu walizki. */
  onDesk(x: number, y: number, height = 0.35): Spot {
    const ray = new THREE.Vector3((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2, 0.5).unproject(this.camera).sub(this.camera.position);
    const t = (height - this.camera.position.y) / ray.y;
    return { x: (this.camera.position.x + ray.x * t - DESK.case.x) * 10 + CASE.w / 2, y: (this.camera.position.z + ray.z * t - DESK.case.y) * 10 + CASE.h / 2 };
  }

  render(frame: Frame): void {
    const { state, time, dt, packing } = frame;
    this.desking = packing !== null;
    this.left += (frame.left - this.left) * (this.calm ? 1 : soft(dt, 6));
    for (const { look } of [this.big, this.small]) look.time.value = this.calm ? 0 : time / 1000;
    if (packing) this.pack(state, packing, dt);
    else this.scan(frame);
    // Zdjęcie na monitor robi się tylko wtedy, gdy coś się na nim ruszyło.
    const places = packing ? packing.places : (state.players[ownerOf(state)]?.places ?? []);
    const key = `${state.round}/${places.map((p) => `${p.inside ? 1 : 0},${p.x},${p.y},${p.angle}`).join(';')}`;
    if (key !== this.filmKey) {
      this.filmKey = key;
      this.shadows.clear();
      places.forEach((place, slot) => {
        if (place.inside) this.shadows.add(this.lay(thingFilm(this.thing(state, slot)), place));
      });
      this.renderer.setRenderTarget(this.target);
      this.renderer.render(this.film, this.eye);
      this.renderer.setRenderTarget(null);
    }
    this.quality.frame();
    this.renderer.render(packing ? this.desk : this.hall, this.camera);
  }

  private thing(state: SmuggleState, slot: number): number {
    return slot < BOTTLES ? BOOZE : state.piles[state.round]![slot - BOTTLES]!;
  }

  private lay<T extends THREE.Object3D>(object: T, { x, y, angle }: Pick<Place, 'x' | 'y' | 'angle'>, up = 0): T {
    object.position.set((x - CASE.w / 2) / 10, up, (y - CASE.h / 2) / 10);
    object.rotation.y = turnY(angle);
    return object;
  }

  /** Stół do pakowania. */
  private pack(state: SmuggleState, packing: Packing, dt: number): void {
    const key = `${state.round}/${state.piles[state.round]!.join()}`;
    if (key !== this.heapKey) {
      this.heapKey = key;
      this.loose.clear();
      packing.places.forEach((_, slot) => {
        const thing = thingModel(this.thing(state, slot));
        const home = homeOf(slot);
        this.lay(thing, home);
        thing.scale.setScalar(home.scale);
        this.loose.add(thing);
      });
      this.loose.position.set(DESK.case.x, 0, DESK.case.y);
    }
    const quick = this.calm ? 1 : soft(dt, 22);
    packing.order.forEach((slot, depth) => {
      const thing = this.loose.children[slot];
      const place = packing.places[slot]!;
      if (!thing) return;
      const home = homeOf(slot);
      const held = packing.held?.slot === slot ? packing.held : null;
      const at = held ?? (place.inside ? place : home);
      const up = held ? 2.2 : place.inside ? 0.14 + depth * 0.07 : packing.hover === slot && !packing.held ? 0.25 : 0.02;
      const scale = held || place.inside ? 1 : home.scale * (packing.hover === slot && !packing.held ? 1.08 : 1);
      const goal = { x: (at.x - CASE.w / 2) / 10, z: (at.y - CASE.h / 2) / 10 };
      const fast = held ? 1 : quick;
      thing.position.x += (goal.x - thing.position.x) * fast;
      thing.position.z += (goal.z - thing.position.z) * fast;
      thing.position.y += (up - thing.position.y) * quick;
      thing.scale.setScalar(thing.scale.x + (scale - thing.scale.x) * quick);
      // Obrót idzie krótszą drogą.
      const turn = turnY(place.angle) - thing.rotation.y;
      thing.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * quick;
    });
    this.small.look.slide.value = this.small.look.snow.value = this.small.look.found.value = 0;
    this.small.look.left.value = -1;
    const { left, right, top, bottom } = DESK.half;
    const free = Math.max(0.25, 1 - this.left) * this.size.width;
    const h = this.size.height - BAR;
    const slope = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const distance = Math.max((right - left) / 2 / (slope * (free / h)), (bottom - top) / 2 / slope);
    const [x, y] = [(left + right) / 2, (top + bottom) / 2];
    this.aim(free, h, new THREE.Vector3(x, distance, y + 1.4), new THREE.Vector3(x, 0, y));
  }

  /** Hala: maszyna, monitor i wszyscy, którzy się na niego gapią. */
  private scan({ state, alpha, time, dt }: Frame): void {
    const now = state.tick + alpha;
    const since = (now - state.phaseAt) / 60;
    const owner = ownerOf(state);
    const scanning = state.phase === 'scan';
    const verdict = state.phase === 'verdict';
    const leaving = scanning ? ease((now - (state.phaseEndsAt - RULES.leaveTicks)) / RULES.leaveTicks) : 0;
    const kick = scanning && state.kickAt >= 0 ? Math.max(0, 1 - (now - state.kickAt) / 26) : 0;
    const jolt = this.calm ? 0 : Math.sin(time / 17) * kick;

    const { look, root } = this.big;
    look.slide.value = scanning ? shownPart(state) - 1 : verdict ? 0 : -1;
    look.snow.value = isSnowy(state) ? 0.94 : 0;
    look.found.value = verdict ? Math.min(1, since * 3) * (this.calm ? 1 : 0.75 + 0.25 * Math.sin(time / 90)) : 0;
    look.left.value = scanning ? Math.max(0, (state.phaseEndsAt - now) / Math.max(1, state.phaseEndsAt - state.phaseAt)) : -1;
    root.position.x = jolt * 0.06;
    root.rotation.z = jolt * 0.012;
    this.belt.machine.position.x = jolt * 0.05;

    const moving = scanning || (verdict && since < OUT);
    this.roll = (this.roll + (moving ? dt * 1.2 : 0)) % 0.39;
    this.belt.slats.position.x = this.roll;
    const stop = HALL.machine / 2 + 1.05;
    this.clerks.forEach((clerk, id) => {
      const { root, lid } = clerk.luggage;
      const place = state.queue.indexOf(id);
      const ahead = place - state.at;
      root.visible = (scanning || verdict) && place >= 0 && ahead >= -1 && ahead < 4;
      if (!root.visible) return;
      // Pod maszyną, w kolejce z lewej albo już za nią.
      const enter = scanning ? ease(since / (RULES.enterTicks / 60)) : 1;
      const shift = verdict ? ease(since / OUT) : 0;
      const wait = (n: number) => -HALL.machine / 2 - 1 - (n - 1) * 1.72;
      const x = ahead > 0 ? wait(ahead + 1) + (wait(ahead) - wait(ahead + 1)) * enter : ahead < 0 ? stop + enter * 7 : wait(1) * (1 - enter) + stop * shift + leaving * 0.1;
      const loud = !this.calm && moving && bottlesOf(state.players[id]!) > 0 && ahead <= 0;
      root.position.set(x, BELT.top + (loud ? Math.abs(Math.sin(time / 36 + id)) * 0.012 : 0), BELT.at);
      const opened = verdict && ahead === 0 && state.by >= 0 ? since - OUT : -1;
      lid.rotation.x = -1.9 * spring(opened * 0.8);
      if (ahead < 0 && state.by < 0) lid.rotation.x = 0;
    });
    this.unpack(state, owner, verdict && state.by >= 0 ? since - OUT : -1, stop);
    this.clerks.forEach((clerk, id) => this.act(clerk, state, id, since, time, dt, stop));
    this.look(verdict && state.by >= 0 ? 1 : 0, dt);
  }

  /** Otwarta walizka: butelki wyskakują na wierzch, a z pustej wystrzeliwuje rękawica. */
  private unpack(state: SmuggleState, owner: number, since: number, x: number): void {
    const shown = since > 0;
    this.inside.visible = shown;
    this.glove.visible = shown && !bottlesOf(state.players[owner]!);
    if (!shown) return;
    const { places } = state.players[owner]!;
    const key = `${state.round}/${state.at}`;
    if (key !== this.insideKey) {
      this.insideKey = key;
      this.inside.clear();
      places.forEach((place, slot) => {
        if (place.inside) this.inside.add(Object.assign(this.lay(thingModel(this.thing(state, slot)), place), { name: slot < BOTTLES ? 'booze' : '' }));
      });
      this.inside.scale.setScalar(SMALL);
      this.inside.position.set(x, BELT.top, BELT.at);
    }
    let [low, high] = [0, 0];
    const pop = this.calm ? 1 : spring(since * 0.9);
    for (const thing of this.inside.children) {
      const booze = thing.name === 'booze';
      const n = booze ? high++ : low++;
      thing.position.y = 0.14 + n * 0.09 + (booze ? pop * (3.4 + n * 0.5) : 0);
      // Butelki stają nad walizką jedna obok drugiej, żeby było widać, ile ich jest.
      if (booze) {
        thing.position.x += ((n - 1) * 1.7 - thing.position.x) * pop;
        thing.position.z += (0.6 - thing.position.z) * pop;
        thing.rotation.set(0, thing.rotation.y * (1 - pop), pop * 1.25);
        thing.scale.setScalar(1 + pop * 0.35);
      }
    }
    this.glove.position.set(x + 0.1, BELT.top + 0.12, BELT.at - 0.1);
    this.glove.rotation.set(-0.35, 0, -0.62 + (this.calm ? 0 : Math.sin(since * 13) * 0.12 * Math.exp(-since * 1.8)));
    this.glove.scale.setScalar(0.35 + 0.95 * pop);
  }

  private act(clerk: Clerk, state: SmuggleState, id: number, since: number, time: number, dt: number, stop: number): void {
    const owner = ownerOf(state);
    const verdict = state.phase === 'verdict';
    const checked = verdict && state.by >= 0;
    const booze = verdict && bottlesOf(state.players[owner]!) > 0;
    const after = since - (checked ? OUT + 0.08 : 0);
    let [joy, squash, lean] = [0, 0, 0];
    // Przy otwartej walizce stają obaj: właściciel z lewej, kontroler z prawej.
    const goal = checked && (id === owner || id === state.by) ? 1 : 0;
    clerk.near += (goal - clerk.near) * (this.calm ? 1 : soft(dt, 13));
    const by = new THREE.Vector3(stop + (id === owner ? -1.15 : 1.25), 0.1, BELT.at - 0.95);
    clerk.root.position.lerpVectors(clerk.home, by, clerk.near);
    clerk.root.position.y += Math.sin(Math.min(1, clerk.near) * Math.PI) * 0.7;
    clerk.root.rotation.y = -Math.sign(clerk.home.x) * 0.32 * (1 - clerk.near) + (id === owner ? 0.45 : -0.45) * clerk.near;
    if (verdict && after > 0 && after < 2.2) {
      const won = id === owner ? (checked ? !booze : booze) : id === state.by && booze;
      const lost = id === owner ? checked && booze : id === state.by && !booze;
      if (won) joy = Math.abs(Math.sin(after * 8)) * Math.max(0, 1 - after / 2.2) * 0.26;
      if (lost) lean = 0.24;
      if (lost && id === state.by) squash = Math.max(0, 1 - after * 0.8);
    }
    if (state.phase === 'scan') {
      if (id === owner && state.kickAt >= 0 && since - (state.kickAt - state.phaseAt) / 60 < 0.4) lean = -0.3;
      else lean = 0.09;
    }
    clerk.lean += (lean - clerk.lean) * soft(dt, 8);
    const sway = this.calm ? 0 : Math.sin(time / 700 + id * 1.7);
    clerk.waist.position.y = HIP + (this.calm ? 0 : joy) - squash * 0.16;
    clerk.waist.rotation.set(clerk.lean - squash * 0.55, sway * 0.04, sway * 0.02 - squash * 0.25);
    // Od rękawicy czapka leci w górę.
    clerk.hat.position.y = HEAD_TOP + (this.calm ? 0 : Math.sin(Math.min(1, squash ? (1 - squash) * 1.3 : 0) * Math.PI) * 0.55);
    clerk.hat.rotation.z = squash ? (1 - squash) * -3 * (this.calm ? 0 : 1) : 0;
  }

  private look(near: number, dt: number): void {
    this.zoom += (near - this.zoom) * (this.calm ? 1 : soft(dt, 5.5));
    const h = this.size.height - BAR;
    const free = Math.max(0.25, 1 - this.left) * this.size.width;
    const slope = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    // Cały monitor razem z generałami, a przy kontroli walizka z bliska.
    const fit = (half: number, tall: number) => Math.max(half / (slope * (free / h)), tall / 2 / slope);
    const wide = fit(HALL.half, HALL.tall);
    const room = 2 * slope * wide - HALL.tall;
    const far = { x: 0, y: 2.72 - room * 0.1, d: wide };
    const close = { x: HALL.machine / 2 + 1.05, y: 1.72, d: fit(2.7, 3.5) };
    const mix = (a: number, b: number) => a + (b - a) * this.zoom;
    const [x, y, d] = [mix(far.x, close.x), mix(far.y, close.y), mix(far.d, close.d)];
    this.aim(free, h, new THREE.Vector3(x, y + mix(0.5, 1.5), d + BELT.at * this.zoom), new THREE.Vector3(x, y, BELT.at * this.zoom));
  }

  private aim(free: number, h: number, from: THREE.Vector3, at: THREE.Vector3): void {
    const { width, height } = this.size;
    this.camera.aspect = free / h;
    this.camera.position.copy(from);
    this.camera.lookAt(at);
    this.camera.setViewOffset(free, h, -this.left * width, -BAR, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
