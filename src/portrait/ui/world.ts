import * as THREE from 'three';
import { isTouch } from '../../ui/device.ts';
import { Art } from '../../ui/figure.ts';
import { Quality } from '../../ui/quality.ts';
import { RUN } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { checkedOf, partOf } from '../sim/portrait.ts';
import type { PortraitState } from '../sim/types.ts';
import { Dummy, portraitOf, thingsOf } from './dress.ts';
import { curtainModel, FRAME, frameModel, galleryModel, gateModel, LAMP } from './models.ts';

export type Frame = {
  state: PortraitState;
  /** Jaka część następnego ticku już minęła. */
  alpha: number;
  time: number;
  dt: number;
  /** Gracz, którego portret oglądamy z bliska, albo -1. */
  eye: number;
  /** Czy pokazać plecy portretu, bo właśnie o nie chodzi. */
  back: boolean;
  /** Jaka część ekranu z prawej jest zasłonięta szufladami. */
  right: number;
};
export type Spot = { x: number; y: number };

/** Izba z portretami stoi daleko od bramy, w tym samym świecie. */
const HALL = 100;
const FOV = 26;
const COLUMN = 2.74;
const ROW = 3.62;
const FIRST_ROW = 0.72;
/** Środek pierwszej kolumny ram od środka szpiega. */
const NEAR = 3.0;
const SPY_SIZE = 1.95;
const CURTAIN_MS = 420;

type Picture = { root: THREE.Group; dummy: Dummy; curtain: THREE.Group; open: number };

const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 80);
  private readonly key = new THREE.DirectionalLight('#ffffff', 2);
  private readonly rim = new THREE.DirectionalLight('#ffffff', 1);
  private readonly fill = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
  private readonly spot = new THREE.SpotLight('#fff0cc', 0, 0, 0.12, 0.35, 0);
  private readonly gate = gateModel();
  private readonly hall = new THREE.Group();
  private readonly spies = [new Dummy(), new Dummy()];
  private readonly frame = frameModel();
  private readonly cloth = curtainModel();
  private pictures: Picture[] = [];
  /** Która rama jest czyja. Własna wisi zawsze najbliżej szpiega. */
  private order: number[] = [];
  private size = { width: 1, height: 1 };
  private readonly at = { x: 0, y: 0, z: 0, right: 0, tilt: 0 };
  private place = '';
  private turn = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#1b2140');
    // Na ekranach dotykowych pomijamy dekoracyjny stożek. Reflektor nadal oświetla szpiega.
    this.gate.beam.visible = !isTouch;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.bias = -0.0008;
    Object.assign(this.key.shadow.camera, { left: -10, right: 10, top: 8, bottom: -7, near: 1, far: 50 });
    this.quality = new Quality(this.renderer, [this.key]);
    this.hall.add(galleryModel());
    this.hall.position.x = HALL;
    for (const { root } of this.spies) this.scene.add(root);
    this.scene.add(this.key, this.key.target, this.rim, this.rim.target, this.fill, this.spot, this.spot.target, this.gate.root, this.hall);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(players: number, human: number): void {
    this.art.refresh();
    for (const { root, dummy } of this.pictures) {
      dummy.clear();
      this.hall.remove(root);
    }
    this.order = [human, ...Array.from({ length: players }, (_, id) => id).filter((id) => id !== human)];
    this.pictures = Array.from({ length: players }, (_, id) => {
      const root = new THREE.Group();
      const dummy = new Dummy();
      const curtain = this.cloth.clone();
      curtain.position.set(-FRAME.width / 2, 0, FRAME.deep - 0.12);
      dummy.root.position.set(0, 0.05, 0.66);
      root.add(this.frame.clone(), dummy.root, curtain);
      const { x, y } = this.spotOf(id);
      root.position.set(x, y, 0);
      this.hall.add(root);
      return { root, dummy, curtain, open: 0 };
    });
    for (const spy of this.spies) spy.clear();
    this.place = '';
  }

  /** Miejsce ramy na ścianie: na przemian z lewej i z prawej, najpierw bliżej środka i wyżej. */
  private spotOf(player: number): { x: number; y: number } {
    const index = this.order.indexOf(player);
    const side = index % 2 ? 1 : -1;
    const place = Math.floor(index / 2);
    const last = Math.floor((this.order.length - 1 - (index % 2)) / 2);
    // Kto wisi w kolumnie sam, wisi pośrodku.
    const alone = place % 2 === 0 && place === last;
    return { x: side * (NEAR + Math.floor(place / 2) * COLUMN), y: FIRST_ROW + (alone ? ROW / 2 : place % 2 ? 0 : ROW) };
  }

  /** Punkt tuż pod ramą gracza albo nad głową szpiega, w pikselach. */
  plate(player: number): Spot {
    const spy = player < 0;
    const { x, y } = spy ? { x: 0, y: 6.3 } : this.spotOf(player);
    const point = new THREE.Vector3(HALL + x, spy ? y : y - FRAME.edge - 0.04, spy ? 1.35 : FRAME.deep + 0.1).project(this.camera);
    return { x: ((point.x + 1) / 2) * this.size.width, y: ((1 - point.y) / 2) * this.size.height };
  }

  render({ state, alpha, time, dt, eye, back, right }: Frame): void {
    const now = state.tick + alpha - 1;
    const outside = state.phase === 'countdown' || state.phase === 'show';
    if (outside) this.run(state, now, time, dt);
    else this.hang(state, now, time, dt, back);
    this.look(state, outside, eye, right, dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  /** Szpieg wbiega, staje w świetle, rozgląda się i ucieka. */
  private run(state: PortraitState, now: number, time: number, dt: number): void {
    const { showTicks } = RULES.rounds[state.round]!;
    const t = state.phase === 'show' ? (now - state.phaseAt - RULES.readyTicks) / showTicks : -1;
    const count = state.spies.length;
    this.spies.forEach((spy, i) => {
      const look = state.spies[i];
      spy.root.visible = look !== undefined && t > 0;
      if (!look) return;
      spy.wear(thingsOf(look));
      const middle = count > 1 ? (i ? RUN.apart : -RUN.apart) : 0;
      const start = ease(t / RUN.stop);
      const end = Math.max(0, (t - RUN.go) / (1 - RUN.go));
      const x = middle - (1 - start) * RUN.far + end * end * RUN.far * 1.15;
      const running = t < RUN.stop * 0.86 || t > RUN.go + 0.02;
      // Najpierw staje twarzą do światła, potem pokazuje jeden bok i drugi.
      const stand = (t - RUN.stop) / (RUN.go - RUN.stop);
      const facing = ease((t - RUN.stop * 0.8) / 0.09) * (1 - ease((t - RUN.go) / 0.05));
      spy.root.position.set(x, 0, 0.2);
      spy.root.scale.setScalar(1);
      spy.root.rotation.set(0, (Math.PI / 2) * (1 - facing) + facing * (Math.sin(Math.max(0, Math.min(1, stand)) * Math.PI * 2) * 0.75), 0);
      spy.pose(time, dt, running ? 6.5 : 0);
    });
    // Reflektor goni szpiega, a przedtem szuka go po murze.
    const seek = this.calm ? 0 : Math.sin(time / 700) * 3.4;
    const middle = this.spies[0]!.root.position.x + (count > 1 ? RUN.apart : 0);
    const found = t > 0 ? Math.max(-7, Math.min(7.6, middle)) : seek;
    this.aim.x += (found - this.aim.x) * (this.calm ? 1 : 1 - Math.exp(-dt * (t > 0 ? 16 : 5)));
    const spread = count > 1 ? 0.21 : 0.155;
    this.spot.angle = spread;
    this.spot.intensity = 7;
    this.spot.position.copy(LAMP);
    this.spot.target.position.set(this.aim.x, 1.1, 0);
    const length = LAMP.distanceTo(this.spot.target.position) + 1.5;
    this.gate.beam.scale.set(length * Math.tan(spread), length * Math.tan(spread), length);
    this.gate.beam.lookAt(this.spot.target.position);
    this.gate.lamp.lookAt(this.spot.target.position);
    (this.gate.beam.material as THREE.ShaderMaterial).uniforms.power!.value = 1;
  }

  private readonly aim = { x: 0 };

  /** Ściana z portretami. Do końca składania widać tylko własny. */
  private hang(state: PortraitState, now: number, time: number, dt: number, back: boolean): void {
    const shown = state.phase !== 'build';
    const gone = shown ? now - state.phaseAt : 0;
    const checked = checkedOf(state);
    const turned = state.phase === 'reveal' && checked > 0 && partOf(state, checked - 1) === 'back' && gone < RULES.reveal.open + RULES.reveal.each * state.parts.length;
    const aim = turned || (!shown && back) ? Math.PI + 0.45 : 0.22;
    this.turn += (aim - this.turn) * (this.calm ? 1 : 1 - Math.exp(-dt * 9));
    let sewn = false;
    this.pictures.forEach((picture, id) => {
      const mine = id === this.order[0];
      // Cudze portrety szyjemy dopiero na okazanie, po jednym na klatkę, za zasłoną.
      if ((mine || shown) && !sewn) sewn = picture.dummy.wear(portraitOf(state, id));
      const wait = 12 + this.order.indexOf(id) * 7;
      const open = mine ? 1 : shown ? Math.max(0, Math.min(1, ((gone - wait) / 60) * (1000 / CURTAIN_MS))) : 0;
      picture.curtain.visible = open < 1;
      picture.curtain.scale.x = Math.max(0.06, 1 - ease(open));
      picture.dummy.root.rotation.y = this.turn;
      picture.dummy.root.visible = mine || shown;
      picture.dummy.pose(this.calm ? 0 : time + id * 700, dt);
    });
    this.spies.forEach((spy, i) => {
      const target = i === state.target;
      spy.root.visible = target && shown;
      if (!spy.root.visible) return;
      spy.wear(thingsOf(state.spies[i]!));
      spy.root.position.set(HALL, 0.62, 1.35);
      spy.root.scale.setScalar(SPY_SIZE);
      spy.root.rotation.set(0, this.turn, 0);
      spy.pose(this.calm ? 0 : time, dt);
    });
  }

  private look(state: PortraitState, outside: boolean, eye: number, right: number, dt: number): void {
    const { width, height } = this.size;
    const close = !outside && eye >= 0 && state.phase === 'build';
    const place = outside ? 'gate' : 'hall';
    // Pasek z punktami zasłania górę, więc liczymy kadr bez niego.
    const w = Math.max(0.2, 1 - right) * width;
    const h = height - 60;
    const aspect = w / h;
    let x = 0;
    let y = 0;
    let wide = 0;
    let tall = 0;
    if (outside) {
      y = 1.62;
      wide = state.spies.length > 1 ? 6 : 4;
      tall = 4;
    } else if (close) {
      ({ x, y } = this.spotOf(eye));
      y += FRAME.height / 2 - 0.05;
      wide = 2.7;
      tall = 3.4;
    } else {
      const columns = Math.ceil(Math.ceil(this.order.length / 2) / 2);
      wide = 2 * (NEAR + (columns - 1) * COLUMN + COLUMN / 2);
      tall = ROW * 2 + 0.95;
      y = tall / 2 - 0.28;
    }
    const slope = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const z = Math.max(tall / 2 / slope, wide / 2 / slope / aspect) + (outside ? 0.6 : 1.25);
    const goal = { x: x + (outside ? 0 : HALL), y, z, right, tilt: outside ? 0.45 : 0.3 };
    const soft = this.calm || place !== this.place ? 1 : 1 - Math.exp(-dt * 5);
    for (const key of ['x', 'y', 'z', 'right', 'tilt'] as const) this.at[key] += (goal[key] - this.at[key]) * soft;
    if (place !== this.place) this.light(outside);
    this.place = place;
    this.gate.root.visible = outside;
    this.hall.visible = !outside;

    this.camera.aspect = width / height;
    this.camera.position.set(this.at.x, this.at.y + this.at.tilt, this.at.z);
    this.camera.lookAt(this.at.x, this.at.y, 0);
    // Kadr policzony dla wolnej części okna rozszerzamy na całe okno.
    const free = Math.max(0.2, 1 - this.at.right) * width;
    this.camera.aspect = free / h;
    this.camera.setViewOffset(free, h, 0, -60, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** Noc przy bramie albo żarówki w izbie. Liczba świateł zostaje ta sama, żeby karta nie budowała wszystkiego od nowa. */
  private light(outside: boolean): void {
    const at = outside ? 0 : HALL;
    this.key.color.set(outside ? '#8fa4ff' : '#ffe2b0');
    this.key.intensity = outside ? 1.1 : 2.9;
    this.key.position.set(at + (outside ? 7 : -5), outside ? 12 : 13, outside ? 10 : 15);
    this.key.target.position.set(at, outside ? 1.5 : 4, 0);
    this.rim.color.set(outside ? '#ffb46a' : '#9fb4ff');
    this.rim.intensity = outside ? 0.5 : 0.9;
    this.rim.position.set(at + (outside ? -6 : 8), 4, outside ? 4 : 9);
    this.rim.target.position.set(at, 1.5, 0);
    this.fill.color.set(outside ? '#7f8fd8' : '#fff4e0');
    this.fill.groundColor.set(outside ? '#4a4048' : '#8a6a50');
    this.fill.intensity = outside ? 1.15 : 1.5;
    if (!outside) this.spot.intensity = 0;
  }
}
