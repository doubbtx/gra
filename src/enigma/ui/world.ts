import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art } from '../../ui/figure.ts';
import { bake, ball, group, limb, put } from '../../ui/kit.ts';
import { HEAD_TOP, HIP } from '../../ui/model.ts';
import { Quality } from '../../ui/quality.ts';
import { DESK, deskHeight, LOOK, ROW, tapeHeight } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { isFake, victimsOf } from '../sim/enigma.ts';
import type { EnigmaState } from '../sim/types.ts';
import { bunkerModel, noseModel, smokeModel, stationModel, type Lamp, type Station } from './models.ts';

export type Frame = {
  state: EnigmaState;
  /** Jaka część następnego ticku już minęła. */
  alpha: number;
  time: number;
  dt: number;
  playing: boolean;
  /** Jaka część ekranu jest z lewej zasłonięta panelem. */
  left: number;
};
export type Spot = { x: number; y: number };

const FOV = 28;
const BAR = 60;
const GLOVE = '#f3eadb';
/** Tak wysoko nad podłogą kończą się najwyższe czapki. Wyżej wiszą taśmy z próbami. */
const CAPS = 2.62;
/** Od tej wysokości w dół biurko zasłania własna maszyna gracza. */
const EDGE = 0.7;
/** Miejsce nosa w głowie generała. */
const NOSE = { y: 1.7, z: 0.36 };

type Clerk = {
  root: THREE.Group;
  waist: THREE.Group;
  hat: THREE.Object3D;
  /** Ręce, które stukają w klawisze. */
  hands: [left: THREE.Group, right: THREE.Group];
  station: Station;
  nose: THREE.Group;
  smoke: THREE.Group;
  lean: number;
  spin: number;
};

const soft = (dt: number, speed: number): number => 1 - Math.exp(-dt * speed);

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 70);
  private readonly key = new THREE.DirectionalLight('#ffe6b8', 2.7);
  private readonly rim = new THREE.DirectionalLight('#7fe0c8', 1.5);
  private readonly nose = noseModel();
  private readonly smoke = smokeModel();
  private readonly bunker = bunkerModel();
  private clerks: Clerk[] = [];
  private size = { width: 1, height: 1 };
  private left = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.wall);
    this.key.position.set(-5, 9, 12);
    this.key.target.position.set(0, 1, 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.bias = -0.0006;
    Object.assign(this.key.shadow.camera, { left: -10, right: 10, top: 7, bottom: -6, near: 1, far: 32 });
    this.rim.position.set(8, 5, 5);
    this.quality = new Quality(this.renderer, [this.key]);
    this.scene.add(this.camera, this.key, this.key.target, this.rim, new THREE.HemisphereLight('#e9fff4', '#3f5552', 1.25), this.bunker.root);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[]): void {
    this.art.refresh();
    for (const { root } of this.clerks) this.scene.remove(root);
    this.clerks = cast.map((general, i) => {
      const clerk = this.seat(general);
      const x = (i - (cast.length - 1) / 2) * ROW.gap;
      clerk.root.position.set(x, 0, x * x * ROW.bend);
      clerk.root.rotation.y = -x * ROW.bend * 1.4;
      this.scene.add(clerk.root);
      return clerk;
    });
  }

  private seat(general: number): Clerk {
    const source = this.art.generals[general]!;
    const who = GENERALS[general]!;
    const root = new THREE.Group();
    const waist = new THREE.Group();
    waist.position.y = HIP;
    const upper = new THREE.Group();
    upper.position.y = -HIP;
    const guns: THREE.Object3D[] = [source.armed, source.empty];
    for (const child of source.upper.children) if (!guns.includes(child)) upper.add(child.clone());
    const hat = source.hat.clone();
    hat.position.set(0, HEAD_TOP, 0);
    const nose = this.nose.clone();
    nose.position.set(0, NOSE.y, NOSE.z);
    nose.visible = false;
    // Trochę w bok, bo prosto w kamerę nie byłoby widać, jaki jest długi.
    nose.rotation.set(-0.12, this.clerks.length % 2 ? -0.95 : 0.95, 0);
    // Przedramiona sięgają od łokci do klawiszy. Zwykłe chowają się za blatem.
    const hand = (side: number): THREE.Group => {
      const elbow = [side * 0.75 * who.girth, 0.99, 0.08] as const;
      const reach: [number, number, number] = [side * (0.2 - 0.75 * who.girth), 0.1, 0.56];
      const cuff: [number, number, number] = [reach[0] * 0.84, 0.084, 0.47];
      return put(group(bake(group(limb([0, 0, 0], reach, 0.105, who.uniform), limb(cuff, reach, 0.13, who.trim), put(ball(0.125, GLOVE, 'matte', [1, 0.85, 1.1], 1), reach[0], reach[1], reach[2] + 0.07)))), ...elbow);
    };
    const hands: Clerk['hands'] = [hand(-1), hand(1)];
    upper.add(hat, nose, ...hands);
    waist.add(upper);
    const station = stationModel(who.uniform);
    station.root.position.z = DESK.at;
    const smoke = this.smoke.clone();
    smoke.visible = false;
    root.add(...source.legs.map((leg) => leg.clone()), waist, station.root, smoke);
    return { root, waist, hat, hands, station, nose, smoke, lean: 0, spin: 0 };
  }

  private toScreen(point: THREE.Vector3): Spot {
    point.project(this.camera);
    return { x: ((point.x + 1) / 2) * this.size.width, y: ((1 - point.y) / 2) * this.size.height };
  }

  /** Dolny brzeg taśmy gracza: nad jego czapką. */
  strip(player: number): Spot {
    const { x, z } = this.clerks[player]!.root.position;
    return { x: this.toScreen(new THREE.Vector3(x, CAPS, z)).x, y: this.caps };
  }

  private get caps(): number {
    return this.toScreen(new THREE.Vector3(0, CAPS, 0)).y - 4;
  }

  /** Ile miejsca ma jedna taśma. */
  get strips(): { width: number; height: number } {
    const [a, b] = [0, 1].map((i) => this.toScreen(new THREE.Vector3(i * ROW.gap, CAPS, 0)).x);
    return { width: Math.floor(Math.min(176, b! - a! - 8)), height: Math.floor(Math.min(tapeHeight(this.size.height), this.caps - BAR - 8)) };
  }

  render({ state, alpha, time, dt, playing, left }: Frame): void {
    this.look(left, playing, dt);
    this.bunker.title.visible = !playing || state.phase === 'countdown';
    this.clerks.forEach((clerk, id) => this.act(clerk, state, id, state.tick - state.phaseAt + alpha, time, dt));
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private act(clerk: Clerk, state: EnigmaState, id: number, since: number, time: number, dt: number): void {
    const p = state.players[id]!;
    const { station, nose, smoke } = clerk;
    const lamp: Lamp = p.cracked ? 'green' : !p.left && p.tries.length ? 'red' : state.phase === 'crack' && state.tick >= p.readyAt ? 'gold' : 'off';
    for (const kind of Object.keys(station.lamps) as Lamp[]) station.lamps[kind].visible = kind === lamp;

    const last = p.tries.at(-1);
    const fresh = last ? state.tick - last.at : Infinity;
    // Wirniki ruszają po każdej próbie i zwalniają jeden po drugim.
    if (!this.calm && state.phase === 'crack' && state.tick < p.readyAt) clerk.spin += dt * Math.min(9, (p.readyAt - state.tick) / 12);
    station.rotors.forEach((rotor, i) => (rotor.rotation.x = clerk.spin * (1 + i * 0.6)));

    // Kto łamie szyfr, ten wisi nad maszyną. Kto skończył, prostuje się i zagląda innym.
    const thinking = state.phase === 'crack' && p.left > 0 && !p.cracked;
    const lies = state.phase === 'reveal' || state.phase === 'over' ? (state.phase === 'over' ? 999 : since - RULES.liesAt) : -1;
    clerk.lean += ((thinking ? 0.13 : p.cracked ? -0.06 : 0.02) - clerk.lean) * soft(dt, 6);
    const sway = this.calm ? 0 : Math.sin(time / (thinking ? 460 : 900) + id * 1.7) * (thinking ? 0.04 : 0.02);
    const joy = p.cracked && !this.calm && fresh < 90 ? Math.abs(Math.sin(fresh / 7)) * (1 - fresh / 90) * 0.24 : 0;
    const punch = !this.calm && fresh < 14 ? Math.sin((fresh / 14) * Math.PI) * 0.12 : 0;

    // Kłamcy rośnie nos, a temu, kto uwierzył, maszyna dymi w twarz.
    const lied = lies >= 0 && p.tries.some(isFake);
    nose.visible = lied;
    if (lied) nose.scale.set(1, 1, 0.12 + 0.8 * Math.min(1, lies / 40) * (this.calm ? 1 : 1 + Math.sin(lies / 5) * 0.08 * Math.max(0, 1 - lies / 120)));
    const duped = lies >= 0 && lies < 150 && state.players.some((_, liar) => victimsOf(state, liar).includes(id));
    smoke.visible = duped && lies > 10;
    if (smoke.visible) {
      const t = (lies - 10) / 140;
      smoke.position.set(0, DESK.top + 0.35 + t * 1.1, DESK.at - 0.1 - t * 0.2);
      smoke.scale.setScalar(Math.min(1, t * 6) * (1 + t * 0.7) * Math.min(1, (1 - t) * 3));
      smoke.rotation.y = t * 2;
    }
    // Kto myśli, ten stuka: raz jedną ręką, raz drugą.
    clerk.hands.forEach((hand, i) => (hand.rotation.x = p.cracked && fresh < 90 && !this.calm ? -1.5 : thinking && !this.calm ? Math.max(0, Math.sin(time / 170 + id * 2.3 + i * Math.PI)) * -0.13 : 0));
    const cough = duped && !this.calm ? Math.sin(lies / 3) * 0.05 * (1 - lies / 150) : 0;
    clerk.waist.position.y = HIP + joy;
    clerk.waist.rotation.set(clerk.lean + punch + cough, sway, sway * 0.5);
    clerk.hat.position.y = HEAD_TOP + joy * 0.5;
  }

  private look(left: number, playing: boolean, dt: number): void {
    const { width, height } = this.size;
    const h = height - BAR;
    this.left += (left - this.left) * (this.calm ? 1 : soft(dt, 6));
    const free = Math.max(0.25, 1 - this.left) * width;
    const slope = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const half = ((this.clerks.length - 1) / 2) * ROW.gap + 0.86;
    const desk = playing ? deskHeight(height) : 0;
    // Tyle pikseli na metr, żeby zmieścił się cały rząd, a nad czapkami taśmy z próbami.
    const room = playing ? (h - desk - tapeHeight(height) - 16) / (CAPS - EDGE) : h / 5.9;
    // Skrajne biurka stoją bliżej kamery, więc zajmują trochę więcej miejsca.
    const scale = Math.min(free / (2 * half * 1.08), room);
    const tall = h / scale;
    const distance = tall / 2 / slope;
    const middle = playing ? EDGE - desk / scale + tall / 2 : 2.75;
    this.camera.aspect = free / h;
    this.camera.position.set(0, middle + 0.3, distance);
    this.camera.lookAt(0, middle, 0);
    this.camera.setViewOffset(free, h, -this.left * width, -BAR, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
