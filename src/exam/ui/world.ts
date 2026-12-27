import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art } from '../../ui/figure.ts';
import { bake, ball, group, limb } from '../../ui/kit.ts';
import { HEAD_TOP, HIP } from '../../ui/model.ts';
import { Quality } from '../../ui/quality.ts';
import { DESK, LOOK, ROW } from '../data/look.ts';
import type { ExamState } from '../sim/types.ts';
import { cardModel, deskModel, hallModel, spongeModel, type Desk, type Lamp } from './models.ts';

export type Frame = {
  state: ExamState;
  /** Jaka część następnego ticku już minęła. */
  alpha: number;
  time: number;
  dt: number;
  playing: boolean;
  /** Ile ticków od początku okazania widać już, kto miał rację. Ujemne, gdy jeszcze nie. */
  shown: number;
  /** Jaka część ekranu jest z lewej zasłonięta panelem. */
  left: number;
};
export type Spot = { x: number; y: number };

const FOV = 28;
const BAR = 60;
const GLOVE = '#f3eadb';
/** Tak wysoko nad podłogą kończą się najwyższe czapki. Wyżej wisi tablica. */
const CAPS = 2.62;

type Pupil = {
  root: THREE.Group;
  waist: THREE.Group;
  hat: THREE.Object3D;
  /** Prawa ręka z kartką i cztery kartki do wyboru. */
  arm: THREE.Group;
  cards: THREE.Object3D[];
  desk: Desk;
  sponge: THREE.Group;
  lift: number;
  lean: number;
};

const soft = (dt: number, speed: number): number => 1 - Math.exp(-dt * speed);

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 70);
  private readonly key = new THREE.DirectionalLight('#ffe9c4', 2.9);
  private readonly rim = new THREE.DirectionalLight('#9fb8ff', 1.2);
  private readonly cards = ['A', 'B', 'C', 'D'].map(cardModel);
  private readonly sponge = spongeModel();
  private readonly hall = hallModel();
  private pupils: Pupil[] = [];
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
    this.scene.add(this.camera, this.key, this.key.target, this.rim, new THREE.HemisphereLight('#fff3dc', '#7a5036', 1.35), this.hall.root);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[]): void {
    this.art.refresh();
    for (const { root } of this.pupils) this.scene.remove(root);
    this.pupils = cast.map((general, i) => {
      const pupil = this.seat(general);
      const x = (i - (cast.length - 1) / 2) * ROW.gap;
      pupil.root.position.set(x, 0, x * x * ROW.bend);
      pupil.root.rotation.y = -x * ROW.bend * 1.4;
      this.scene.add(pupil.root);
      return pupil;
    });
  }

  private seat(general: number): Pupil {
    const source = this.art.generals[general]!;
    const who = GENERALS[general]!;
    const root = new THREE.Group();
    const waist = new THREE.Group();
    waist.position.y = HIP;
    const upper = new THREE.Group();
    upper.position.y = -HIP;
    const arms: THREE.Object3D[] = [source.armed, source.empty, source.free];
    for (const child of source.upper.children) if (!arms.includes(child)) upper.add(child.clone());
    const hat = source.hat.clone();
    hat.position.set(0, HEAD_TOP, 0);
    // Lewa ręka zostaje zwykła, a prawa leży na blacie i podnosi kartkę.
    const wide = 0.75 * who.girth;
    const reach: [number, number, number] = [wide - 0.3, 0.02, 0.5];
    const cuff: [number, number, number] = [reach[0] * 0.84, 0.02, 0.42];
    const arm = group(bake(group(limb([0, 0, 0], reach, 0.105, who.uniform), limb(cuff, reach, 0.13, who.trim), ball(0.125, GLOVE, 'matte', [1, 0.85, 1.1], 1).translateX(reach[0]).translateY(reach[1]).translateZ(reach[2] + 0.07))));
    arm.position.set(-wide, 1.0, 0.08);
    const cards = this.cards.map((model) => {
      const card = model.clone();
      card.position.set(reach[0] - 0.16, 0.02, 0.62);
      card.rotation.x = Math.PI / 2;
      card.visible = false;
      arm.add(card);
      return card;
    });
    upper.add(hat, arm);
    waist.add(upper);
    const desk = deskModel(who.uniform);
    desk.root.position.z = DESK.at;
    const sponge = this.sponge.clone();
    sponge.visible = false;
    root.add(...source.legs.map((leg) => leg.clone()), waist, desk.root, sponge);
    return { root, waist, hat, arm, cards, desk, sponge, lift: 0, lean: 0 };
  }

  private toScreen(point: THREE.Vector3): Spot {
    point.project(this.camera);
    return { x: ((point.x + 1) / 2) * this.size.width, y: ((1 - point.y) / 2) * this.size.height };
  }

  /** Środek przodu ławki na ekranie. Tu wisi tabliczka z nazwiskiem. */
  plate(player: number): Spot {
    const { x, z } = this.pupils[player]!.root.position;
    return this.toScreen(new THREE.Vector3(x, 0.4, z + DESK.at + 0.26));
  }

  /** Miejsce na tablicę: od paska z punktami do czubków czapek. */
  get board(): { top: number; height: number } {
    const top = BAR + 10;
    return { top, height: this.toScreen(new THREE.Vector3(0, CAPS, 0.2)).y - top };
  }

  render({ state, alpha, time, dt, playing, shown, left }: Frame): void {
    this.look(left, playing, dt);
    this.hall.board.visible = !playing || state.phase === 'countdown';
    this.pupils.forEach((pupil, id) => this.act(pupil, state, id, shown + alpha, time, dt));
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private act(pupil: Pupil, state: ExamState, id: number, shown: number, time: number, dt: number): void {
    const p = state.players[id]!;
    const done = p.doneAt >= 0;
    const over = state.phase === 'reveal' || state.phase === 'over';
    const known = over && shown > 0;
    const lamp: Lamp = known ? (p.good ? 'green' : done ? 'red' : 'off') : done ? 'gold' : 'off';
    for (const kind of Object.keys(pupil.desk.lamps) as Lamp[]) pupil.desk.lamps[kind].visible = kind === lamp;

    // Kto myśli, ten się nachyla i kiwa. Kto skończył, prostuje się i patrzy na innych.
    const thinking = (state.phase === 'ask' || state.phase === 'vote') && !done;
    const sad = known && !p.good;
    pupil.lean += ((sad ? 0.16 : thinking ? 0.09 : -0.03) - pupil.lean) * soft(dt, 6);
    const sway = this.calm ? 0 : Math.sin(time / (thinking ? 520 : 900) + id * 1.7) * (thinking ? 0.045 : 0.015);
    const joy = known && p.good && !this.calm ? Math.abs(Math.sin(shown / 8 + id)) * Math.max(0, 1 - shown / 75) * 0.2 : 0;

    const lift = p.card >= 0 && state.phase === 'ask' ? 1 : 0;
    pupil.lift += (lift - pupil.lift) * (this.calm ? 1 : soft(dt, 12));
    pupil.arm.rotation.x = -1.25 * pupil.lift;
    pupil.cards.forEach((card, letter) => (card.visible = pupil.lift > 0.05 && p.card === letter));

    // Gąbka spada, uderza w czapkę i zsuwa się za ławkę.
    const fall = known && done && !p.good && state.phase === 'reveal' ? shown : -1;
    pupil.sponge.visible = fall >= 0 && fall < 70;
    const hit = 14;
    let squash = 0;
    if (pupil.sponge.visible) {
      const top = HEAD_TOP + 0.34;
      if (fall < hit) pupil.sponge.position.set(0, top + (1 - (fall / hit) ** 2) * 2.6, 0.05);
      else {
        const t = (fall - hit) / 60;
        pupil.sponge.position.set((id % 2 ? 1 : -1) * t * 1.1, top + 0.5 * t - 5 * t * t, 0.05 + t * 0.5);
        pupil.sponge.rotation.z = (id % 2 ? -1 : 1) * t * 3;
        squash = Math.max(0, 1 - (fall - hit) / 16);
      }
      if (fall < hit) pupil.sponge.rotation.z = 0;
    }
    pupil.waist.position.y = HIP + joy - squash * 0.12;
    pupil.waist.rotation.set(pupil.lean + squash * 0.1, sway, sway * 0.6);
    pupil.hat.position.y = HEAD_TOP - squash * 0.1;
  }

  private look(left: number, playing: boolean, dt: number): void {
    const { width, height } = this.size;
    const h = height - BAR;
    this.left += (left - this.left) * (this.calm ? 1 : soft(dt, 6));
    const free = Math.max(0.25, 1 - this.left) * width;
    const slope = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const half = ((this.pupils.length - 1) / 2) * ROW.gap + 0.9;
    // Cały rząd w szerokość, a w wysokość tyle, żeby nad czapkami zmieściła się tablica.
    const distance = Math.max(half / (slope * (free / h)) + half * half * ROW.bend, 5.7 / 2 / slope);
    const tall = 2 * slope * distance;
    const middle = playing ? tall / 2 - 0.2 : 2.6;
    this.camera.aspect = free / h;
    this.camera.position.set(0, middle + 0.5, distance + DESK.at);
    this.camera.lookAt(0, middle, 0);
    this.camera.setViewOffset(free, h, -this.left * width, -BAR, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
