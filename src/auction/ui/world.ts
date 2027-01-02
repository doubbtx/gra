import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import type { Mood } from '../../ui/face.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { cheer, type Hands } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { THINGS } from '../data/things.ts';
import { dealNow, isDucking, isOpen, offersOf } from '../sim/auction.ts';
import type { AuctionState, GameEvent } from '../sim/types.ts';
import { benchModel, clerkModel, CRATE, crateModel, hallModel, lotModel, paddleModel, shoeModel } from './models.ts';

export type Spot = { x: number; y: number };
type Man = { root: THREE.Group; figure: Figure; paddle: THREE.Object3D; at: THREE.Vector3; raisedAt: number; low: number; daze: number };
type Box = { root: THREE.Group; lid: THREE.Group; prize: THREE.Group; item: number; bump: number };
/** But, który już kogoś trafił albo minął i spada. */
type Loose = { mesh: THREE.Object3D; v: THREE.Vector3; life: number };

/** Skrzynie stoją w jednym rzędzie co `STEP` metrów, a sprzedawcy za nimi na podeście. Reszta siedzi wyżej, z tyłu. */
const STEP = 3.7;
const FRONT = 3.2;
const BIG = 1.32;
const STAND = { y: 0.75, z: 1.35 };
const BACK = { y: 1.95, z: -2.4 };
const TURN = 0.06;
const RAISED = 50;
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.5, 70);
  private readonly boxes: Box[];
  private readonly clerk = clerkModel();
  private men: Man[] = [];
  private human = 0;
  private round = -1;
  /** Czyja skrzynia stoi na którym miejscu. Własna jest zawsze ostatnia. */
  private row: number[] = [];
  private readonly shoes: THREE.Object3D[] = [];
  private readonly falling: Loose[] = [];
  private readonly eye = new THREE.Vector3(0, 4, 10);
  private readonly aim = new THREE.Vector3(0, 1.4, 0);
  private size = { width: 1, height: 1 };
  private knock = 0;
  private shake = 0;
  private readonly glances = new Glances();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.sky);
    const sun = new THREE.DirectionalLight('#fff0d8', 2.9);
    sun.position.set(-5, 11, 11);
    sun.target.position.set(0, 0.5, 1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 9, bottom: -9, near: 1, far: 32 });
    this.quality = new Quality(this.renderer, [sun]);
    this.clerk.root.scale.setScalar(0.95);
    this.boxes = Array.from({ length: RULES.offers + 1 }, () => ({ ...crateModel(), prize: new THREE.Group(), item: -1, bump: 0 }));
    for (const { root, lid, prize } of this.boxes) {
      root.scale.setScalar(BIG);
      lid.scale.setScalar(BIG);
      this.scene.add(root, lid, prize);
    }
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#cfd9ee', '#8a7658', 1.6), hallModel(), benchModel(STAND, BACK), this.clerk.root);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[], state: AuctionState, human: number): void {
    this.art.refresh();
    for (const man of this.men) this.scene.remove(man.root);
    this.men = cast.map((general, id) => {
      const root = new THREE.Group();
      const figure = new Figure(this.art, general, false);
      const paddle = paddleModel(general, id);
      figure.palms[0].add(paddle);
      root.add(figure.root);
      this.scene.add(root);
      return { root, figure, paddle, at: new THREE.Vector3(), raisedAt: -999, low: 0, daze: 0 };
    });
    for (const loose of this.falling.splice(0)) this.scene.remove(loose.mesh);
    this.human = Math.max(0, human);
    this.round = -1;
    this.place(state);
    this.glances.reset();
  }

  /** Co rundę inni sprzedawcy stoją z przodu, a reszta siada z tyłu. */
  private place(state: AuctionState): void {
    if (this.round === state.round) return;
    this.round = state.round;
    this.row = [...offersOf(state, this.human), this.human];
    const back = this.men.map((_, id) => id).filter((id) => !this.row.includes(id));
    this.men.forEach((man, id) => {
      const front = this.row.indexOf(id);
      const k = front >= 0 ? front : back.indexOf(id);
      const gap = Math.min(STEP, (this.row.length * STEP - 1.2) / Math.max(1, back.length));
      const x = front >= 0 ? this.spotX(k) : (k - (back.length - 1) / 2) * gap;
      man.at.set(x, front >= 0 ? STAND.y : BACK.y, front >= 0 ? STAND.z : BACK.z);
      man.root.position.copy(man.at);
      man.root.rotation.y = -x * TURN;
      man.raisedAt = -999;
    });
    this.clerk.root.position.set(this.spotX(this.row.length - 1) + 2.9, -0.1, 0.9);
    this.clerk.root.rotation.y = -0.4;
    for (const box of this.boxes) box.bump = 0;
  }
  private spotX(k: number): number {
    return (k - (this.row.length - 1) / 2) * STEP;
  }

  onEvents(events: readonly GameEvent[], state: AuctionState, human: number): void {
    for (const e of events) {
      if ((e.type === 'start' || e.type === 'sold' || e.type === 'going') && (!('seller' in e) || this.row.includes(e.seller))) this.knock = 1;
      if (e.type === 'show') this.shake = 0.6;
      if (e.type === 'raise') this.men[e.player]!.raisedAt = state.tick;
      const box = e.type === 'check' && e.player === human ? this.boxes[e.side] : (e.type === 'choose' || e.type === 'ready') && e.player === human ? this.boxes[this.row.length - 1] : undefined;
      if (box) box.bump = 1;
      if (e.type === 'throw') {
        this.men[e.player]!.figure.act('throw', state.tick);
        this.men[e.player]!.figure.feel('anger', 0.8);
      }
      if (e.type !== 'hit' && e.type !== 'miss') continue;
      const target = this.men[e.to]!;
      const way = Math.sign(target.at.x - this.men[e.player]!.at.x) || 1;
      const mesh = shoeModel();
      mesh.position.set(target.at.x, target.at.y + 1.8, target.at.z + 0.35);
      this.scene.add(mesh);
      if (e.type === 'hit') {
        target.daze = 1;
        this.glances.notice(e.to, 1.6);
        if (e.to === human) this.shake = 1;
        this.falling.push({ mesh, v: new THREE.Vector3(-way * 1.5, 4, 3), life: 1.4 });
      } else this.falling.push({ mesh, v: new THREE.Vector3(way * 5, 1, -2.5), life: 1.2 });
    }
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height };
  }
  /** Środek przodu skrzyni numer `k` od lewej. Tam wisi etykieta. */
  front(k: number): Spot {
    return this.project(new THREE.Vector3(this.spotX(k), CRATE.h * BIG * 0.5, FRONT + (CRATE.d * BIG) / 2));
  }

  render({ state, alpha, time, dt, eye }: Look<AuctionState>): void {
    const now = state.tick + (state.phase === 'over' ? 0 : alpha);
    this.place(state);
    this.people(state, now, time, dt);
    this.crates(state, now, time, dt);
    this.boots(state, now, time, dt);
    this.knock = Math.max(0, this.knock - dt * 3.2);
    this.clerk.arm.rotation.x = -1.1 * Math.abs(Math.sin(this.knock * Math.PI * 1.5)) + 0.15;
    this.shoot(state, eye, time, dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private people(state: AuctionState, now: number, time: number, dt: number): void {
    const open = isOpen(state);
    const gains = state.players.map((_, id) => (open ? state.players.reduce((sum, { deal }) => sum + (deal.leader === id ? THINGS[deal.item]!.value - deal.price : 0), 0) : 0));
    // Patrzą na zmianę na skrzynie i na tego, kto ostatnio podbił.
    const last = this.men.reduce((best, man, id) => (man.raisedAt > this.men[best]!.raisedAt ? id : best), 0);
    this.glances.update(this.men.map((man) => man.figure), dt, {
      range: 9,
      also: this.row.map((_, k) => ({ x: this.spotX(k), y: 1.2, z: FRONT })),
      focus: (id) => {
        const turn = Math.floor(now / 110 + id * 0.37) % 3;
        if (turn === 1 && last !== id && now - this.men[last]!.raisedAt < 200) return last;
        return turn === 0 ? -1 : this.men.length + ((Math.floor(now / 110) + id) % this.row.length);
      },
    });
    state.players.forEach((p, id) => {
      const man = this.men[id]!;
      const up = now - man.raisedAt < RAISED;
      man.low += ((isDucking(state, p) ? 1 : 0) - man.low) * soft(dt, 22);
      man.daze = Math.max(0, man.daze - dt * 0.5);
      // Sprzedawca, który wcisnął kłamstwo, cieszy się tak samo jak kupiec, który trafił okazję.
      const happy = open && (gains[id]! > 0 || (gains[id]! === 0 && p.deal.leader >= 0 && p.deal.item !== p.deal.label));
      const cheated = gains[id]! < 0;
      man.root.position.y = man.at.y + (happy && !this.calm ? Math.abs(Math.sin(time / 170 + id)) * 0.2 : 0);
      man.root.scale.set(1 + man.low * 0.12, 1 - man.low * 0.42, 1 + man.low * 0.12);
      man.root.rotation.z = man.daze > 0 ? Math.sin(time / 60) * 0.12 * man.daze : 0;
      const mood: Mood | null = man.daze > 0.1 ? 'hurt' : man.low > 0.4 ? 'fear' : happy ? 'joy' : cheated ? 'anger' : null;
      const sway = this.calm ? 0 : Math.sin(time / 90 + id) * 0.05;
      const cover = { y: 1.9, z: 0.14, weight: man.low };
      // Tabliczka w prawej, a przed butem obie ręce na czapkę.
      const hands: Hands = man.low > 0.05 ? [{ x: -0.4, ...cover }, { x: 0.4, ...cover }] : happy ? cheer(time / 1000 + id, this.calm) : up ? [{ x: -0.84, y: 1.62 + sway, z: 0.34, pitch: sway }, null] : [null, null];
      man.figure.pose({ act: man.figure.actAt(now), hands, mood: mood ? { kind: mood } : undefined, loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: man.daze > 0.25, stack: [], time: time + id * 370, dt });
      man.paddle.visible = up;
    });
  }

  private crates(state: AuctionState, now: number, time: number, dt: number): void {
    const since = (now - state.phaseAt) / 60;
    const opened = state.phase === 'open' || state.phase === 'over' ? since - RULES.lidTicks / 60 : -1;
    const nerves = state.phase === 'open' && opened < 0 && !this.calm ? 1 + opened / (RULES.lidTicks / 60) : 0;
    this.boxes.forEach((box, k) => {
      const seller = this.row[k];
      box.root.visible = box.lid.visible = seller !== undefined;
      box.prize.visible = false;
      if (seller === undefined) return;
      const { item, ready } = dealNow(state, seller);
      const own = seller === this.human;
      box.bump = Math.max(0, box.bump - dt * 3);
      const x = this.spotX(k);
      const hop = this.calm ? 0 : Math.sin(box.bump * Math.PI) * 0.12;
      box.root.position.set(x + Math.sin(time / 19 + k) * 0.03 * nerves, hop, FRONT);
      box.root.rotation.z = Math.sin(time / 23 + k) * 0.02 * nerves;
      const top = CRATE.h * BIG + 0.07;
      box.lid.position.set(box.root.position.x, top + hop + Math.abs(Math.sin(time / 31 + k)) * 0.07 * nerves, FRONT);
      box.lid.rotation.set(0, 0, 0);
      const show = (y: number, size: number, turn: number) => {
        if (box.item !== item) {
          box.item = item;
          box.prize.clear();
          box.prize.add(lotModel(item));
        }
        box.prize.visible = true;
        box.prize.position.set(x, y, FRONT);
        box.prize.scale.setScalar(size);
        box.prize.rotation.y = turn;
      };
      // Własną skrzynię widać otwartą, dopóki wieko nie jest zabite. Wieko czeka oparte z boku.
      if (state.phase === 'pack' && own && !ready) {
        box.lid.position.set(x + 1.75, 0.95, FRONT + 0.2);
        box.lid.rotation.set(0, 0, 1.25);
        show(top + 0.05 + (this.calm ? 0 : Math.sin(time / 400) * 0.04), 1.15, time / 1400);
      }
      if (opened <= 0) return;
      const t = Math.min(state.phase === 'over' ? 9 : opened, 1.4);
      // Wieko leci do tyłu, za sprzedawcę, żeby nie spadło na sąsiednią skrzynię.
      box.lid.position.set(x + t * 0.5, Math.max(0.12, top + t * 6.2 - t * t * 5.2), FRONT - t * 3.4);
      box.lid.rotation.set(-t * 5, t, 0);
      box.lid.visible = t < 1.3;
      const grow = Math.min(1, opened / 0.5);
      const over = 1 + Math.sin(grow * Math.PI) * 0.25;
      show(0.6 + grow * (top - 0.5) * over, 0.35 + 1.05 * grow * over, -0.5 + Math.min(opened, 20) * 0.9);
    });
  }

  private boots(state: AuctionState, now: number, time: number, dt: number): void {
    state.shoes.forEach((shoe, i) => {
      const mesh = (this.shoes[i] ??= this.scene.add(shoeModel()).children.at(-1)!);
      const t = Math.min(1, Math.max(0, 1 - (shoe.landsAt - now) / RULES.flyTicks));
      const [a, b] = [this.men[shoe.from]!.at, this.men[shoe.to]!.at];
      mesh.visible = true;
      // Leci łukiem przed podestem, żeby było go widać nad głowami.
      mesh.position.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + 1.9 + Math.sin(t * Math.PI) * 1.3, a.z + (b.z - a.z) * t + 0.4 + Math.sin(t * Math.PI) * 1.4);
      mesh.rotation.set(time / 70, 0.5, time / 110);
      mesh.scale.setScalar(1.5);
    });
    for (let i = state.shoes.length; i < this.shoes.length; i++) this.shoes[i]!.visible = false;
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const { mesh, v } = this.falling[i]!;
      this.falling[i]!.life -= dt;
      v.y -= 13 * dt;
      mesh.position.addScaledVector(v, dt);
      if (mesh.position.y < 0.12) {
        mesh.position.y = 0.12;
        v.set(v.x * 0.4, Math.abs(v.y) * 0.3, v.z * 0.4);
      }
      mesh.rotation.x += dt * 9;
      mesh.scale.setScalar(1.35);
      if (this.falling[i]!.life > 0) continue;
      this.scene.remove(mesh);
      this.falling.splice(i, 1);
    }
  }

  private shoot(state: AuctionState, eye: number, time: number, dt: number): void {
    const { fov, aspect } = this.camera;
    const view = 2 * Math.tan((fov * Math.PI) / 360);
    // Skrzynie mają stać nad kartami, czyli w środku ekranu, a cały rząd ma się zmieścić na szerokość.
    const far = Math.max(12.6, (this.row.length * STEP + 1) / (view * aspect));
    const from = new THREE.Vector3(0, 4.3, FRONT + far);
    const to = new THREE.Vector3(0, 0.62, FRONT - 1);
    if (state.phase === 'pack' && eye >= 0) {
      const x = this.spotX(this.row.length - 1);
      from.set(x, 3.4, FRONT + 8.8);
      to.set(x, 0.72, FRONT - 1);
    } else if (eye < 0) from.x = Math.sin(time / 5000) * 1.4;
    // Nowe pakowanie zaczyna się od razu przy własnej skrzyni, bo inaczej etykieta przeleciałaby przez karty.
    const k = dt && !(state.phase === 'pack' && state.tick - state.phaseAt < 4) ? soft(dt, 3.4) : 1;
    this.eye.lerp(from, k);
    this.aim.lerp(to, k);
    this.camera.position.copy(this.eye);
    this.shake *= Math.exp(-dt * 6);
    if (!this.calm) this.camera.position.y += Math.sin(time / 17) * this.shake * 0.12;
    this.camera.lookAt(this.aim);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
