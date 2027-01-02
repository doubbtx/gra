import { Performer } from './gesture.ts';
import type { Reactions } from '../online/reactions.ts';
import * as THREE from 'three';
import { GENERALS } from '../data/generals.ts';
import { Art, Figure } from './figure.ts';
import { bake, box, group, put, sign } from './kit.ts';
import { Glances } from './gaze.ts';
import type { Mood } from './face.ts';
import { cheer, type Hands } from './moves.ts';
import { Quality } from './quality.ts';
import { Synth } from './synth.ts';

/** Pudło pod każdym z pierwszej trójki: wysokość i kolor. Remis daje dwa takie same. */
const BLOCKS = [
  { high: 1.5, color: '#ffbf3a' },
  { high: 1.02, color: '#cfd4dc' },
  { high: 0.62, color: '#c98550' },
] as const;
/** Gdzie stoi kolejny z klasyfikacji, w metrach od środka. Najlepsza trójka na podium, reszta na ziemi po bokach. */
const SEATS = [0, -2.05, 2.05, -3.95, 3.95, -5.45, 5.45, -6.95] as const;
/** Przy więcej niż ośmiu osobach reszta stoi gęściej, a kadr jest szerszy. */
const CROWD = { from: 3.75, gap: 1.28 } as const;
/** Ile metrów ma objąć kadr, żeby zmieścili się wszyscy. */
const wideFor = (count: number): number => (count <= SEATS.length ? 16.4 : Math.max(16.4, 2 * (CROWD.from + Math.floor((count - 4) / 2) * CROWD.gap + 1.5)));
const seatOf = (rank: number, count: number): number =>
  rank < 3 || count <= SEATS.length ? SEATS[rank]! : (rank % 2 ? -1 : 1) * (CROWD.from + Math.floor((rank - 3) / 2) * CROWD.gap);
/** Kiedy który ląduje: najpierw trzeci, na końcu zwycięzca. */
const LANDS = [1.15, 0.72, 0.34] as const;
const FALL = 0.32;
const FROM = 8;
/** Ile metrów widać od podłogi w górę i ile zostaje pod nią na podpisy. */
const SKY = 6.5;
const GROUND = 3.35;
const FOV = 24;
const FLAKES = 150;

const POSE = { loaded: false, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [] };
type Place = (spots: readonly { x: number; y: number }[]) => void;
type Person = { performer: Performer; id: number; figure: Figure; x: number; y: number; land: number; rank: number; landed: boolean };

/** Podium w 3D na koniec minigry. Jedno na całą grę: następna minigra dostaje to samo płótno. */
class Podium {
  readonly canvas = document.createElement('canvas');
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60);
  private readonly quality: Quality;
  private readonly art = new Art();
  private readonly sound = new Synth();
  private readonly blocks = BLOCKS.map(({ high, color }, i) => {
    const plate = put(sign(0.95, 0.62, color, '#241f2b', [[String(i + 1), 0.86]], false), 0, high - 0.36, 0.9);
    const block = bake(group(put(box(1.86, high, 1.7, color), 0, high / 2, 0), put(box(2, 0.13, 1.84, '#f7eedf'), 0, high - 0.03, 0), plate), { vary: 0.03 });
    return block;
  });
  private readonly spare: THREE.Group[] = [];
  private readonly stage = new THREE.Group();
  private readonly floor: THREE.Object3D;
  private readonly flakes: THREE.InstancedMesh;
  private readonly flying: { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number }[] = [];
  private people: Person[] = [];
  private readonly glances = new Glances();
  private reactions?: Reactions;
  private clearance: { badge: HTMLElement; players: number[] }[] = [];
  private start = 0;
  private last = 0;
  private calm = false;
  private running = 0;
  private place: Place = () => {};

  constructor() {
    this.canvas.className = 'podium';
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.4;
    this.renderer.shadowMap.enabled = true;
    const sun = new THREE.DirectionalLight('#ffd9a8', 3.4);
    sun.position.set(-5, 11, 9);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -12.5, right: 12.5, top: 8, bottom: -3, near: 1, far: 30 });
    sun.shadow.bias = -0.0006;
    const back = new THREE.DirectionalLight('#7f8dff', 1.5);
    back.position.set(6, 5, -8);
    // Kubik deski: szara podłoga z biało-czerwonym brzegiem, żeby nikt nie wisiał w powietrzu.
    const floor = group(put(box(17.2, 0.3, 4.2, '#4a5f54'), 0, -0.15, -0.1));
    for (let i = 0; i < 22; i++) floor.add(put(box(0.79, 0.3, 0.06, i % 2 ? '#f7eedf' : '#c32633'), -8.2 + i * 0.782, -0.15, 2.02));
    this.floor = bake(floor, { vary: 0.02 });
    this.stage.add(this.floor);
    this.flakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), FLAKES);
    this.flakes.frustumCulled = false;
    this.scene.add(sun, sun.target, back, new THREE.HemisphereLight('#c3ccff', '#7a5a4a', 1.5), this.stage, this.flakes);
    this.quality = new Quality(this.renderer, [sun]);
    addEventListener('resize', () => this.canvas.isConnected && this.resize());
  }

  private resize(): void {
    const [w, h] = [innerWidth, innerHeight];
    this.quality.resize(w, h, Math.min(2, devicePixelRatio || 1));
    this.camera.aspect = w / h;
    // Wszyscy mają się zmieścić na szerokość, a podpisy pod podłogą.
    const crowd = this.people.length > SEATS.length;
    const wide = wideFor(this.people.length);
    this.floor.scale.x = wide / 16.4;
    const tall = Math.max(SKY + GROUND, wide / this.camera.aspect);
    const far = tall / 2 / Math.tan((FOV * Math.PI) / 360);
    const middle = tall / 2 - GROUND * (tall / (SKY + GROUND));
    this.camera.position.set(0, middle + 1.4, far);
    this.camera.lookAt(0, middle, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    const spot = new THREE.Vector3();
    this.place(this.people.map(({ x, rank }) => {
      // W tłoku podpisy wiszą na dwóch wysokościach, żeby się nie stykały.
      spot.set(x, crowd && rank > 2 && Math.floor((rank - 3) / 2) % 2 ? -0.3 - tall * 0.062 : -0.3, 2).project(this.camera);
      return { x: ((spot.x + 1) / 2) * w, y: ((1 - spot.y) / 2) * h };
    }));
    // Wylicz raz po ułożeniu orderów, które z nich mogłyby zasłonić tor czapki.
    const badges = this.canvas.parentElement?.querySelectorAll<HTMLElement>('.honours .commend') ?? [];
    this.clearance = [...badges].map((badge) => {
      const box = badge.getBoundingClientRect();
      const players = this.people.filter((p) => {
        spot.set(p.x, p.y + 3.95, 0.6).project(this.camera);
        const x = (spot.x + 1) * w / 2;
        const radius = h * 0.85 / tall;
        return x + radius > box.left && x - radius < box.right && (1 - spot.y) * h / 2 < box.bottom + 12;
      }).map((p) => p.id);
      return { badge, players };
    });
  }

  /** Ustawia wszystkich i zaczyna pokaz. `order` to gracze od pierwszego do ostatniego. `place` dowiaduje się, gdzie na ekranie stoją, w pikselach, także po zmianie okna. */
  show(host: HTMLElement, order: readonly number[], places: readonly number[], cast: readonly number[], calm: boolean, reactions: Reactions, place: Place): void {
    this.reactions = reactions;
    this.place = place;
    this.art.refresh();
    this.calm = calm;
    this.clearPeople();
    this.glances.reset();
    for (const block of [...this.blocks, ...this.spare]) this.stage.remove(block);
    this.spare.length = 0;
    this.people = order.map((id, rank) => {
      const place = places[id]! - 1;
      const x = seatOf(rank, order.length);
      const onTop = rank < 3 && place < 3;
      if (onTop) {
        // Przy remisie ten sam klocek stoi dwa razy.
        const own = this.blocks[place]!;
        const block = own.parent ? own.clone() : own;
        if (block !== own) this.spare.push(block);
        block.position.set(x, 0, 0);
        this.stage.add(block);
      }
      const figure = new Figure(this.art, cast[id]!, false);
      this.stage.add(figure.root);
      return { performer: new Performer(figure.root, cast[id]!), id, figure, x, y: onTop ? BLOCKS[place]!.high + 0.04 : 0, land: onTop && !calm ? LANDS[rank]! : 0, rank, landed: !onTop || calm };
    });
    this.dress(GENERALS[cast[order[0]!]!]!.uniform);
    host.append(this.canvas);
    this.start = this.last = performance.now();
    this.resize();
    this.frame(this.start);
    const run = ++this.running;
    const loop = (now: number) => {
      if (run !== this.running) return;
      if (!this.canvas.isConnected) return this.stop();
      this.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private clearPeople(): void {
    for (const { figure, performer } of this.people) {
      performer.dispose();
      this.stage.remove(figure.root);
    }
    this.people = [];
    this.clearance = [];
  }

  stop(): void {
    this.clearPeople();
    this.reactions = undefined;
    this.running++;
    this.canvas.remove();
  }

  /** Konfetti w kolorach zwycięzcy, na razie poza kadrem. */
  private dress(uniform: string): void {
    this.flying.length = 0;
    const color = new THREE.Color();
    for (let i = 0; i < FLAKES; i++) {
      const angle = Math.random() * Math.PI * 2;
      const push = 1 + Math.random() * 4.5;
      this.flying.push({ x: 0, y: -50, z: 0.6, vx: Math.cos(angle) * push, vy: 5 + Math.random() * 6, vz: Math.sin(angle) * push * 0.5, spin: Math.random() * 9 });
      this.flakes.setColorAt(i, color.set([uniform, uniform, '#ffbf3a', '#f7eedf'][i % 4]!));
    }
    this.flakes.instanceColor!.needsUpdate = true;
  }

  private frame(now: number): void {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const t = (now - this.start) / 1000;
    // Nie zasłaniaj twarzy zwycięzcy ani czapki. Order wraca zaraz po lądowaniu.
    this.flakes.visible = !this.reactions?.current(this.people[0]!.id, now);
    for (const { badge, players } of this.clearance) {
      badge.classList.toggle('hat-flight', players.some((id) => {
        const action = this.reactions?.current(id, now);
        return action?.gesture === 4 && (this.calm || (now - action.at >= 380 && now - action.at < 1650));
      }));
    }
    let shake = 0;
    // Przegrani zerkają na zwycięzcę, ale co chwilę wracają do kamery, bo po to jest zdjęcie.
    const { x: cx, y: cy, z: cz } = this.camera.position;
    const star = this.people.findIndex((p) => this.reactions?.current(p.id, now));
    this.glances.update(this.people.map((p) => p.figure), dt, {
      range: 0, also: [{ x: cx, y: cy, z: cz }],
      focus: (i) => (star >= 0 && star !== i ? star : i && (t + i * 1.37) % 4.6 < 1.7 ? 0 : this.people.length),
    });
    for (const p of this.people) {
      const since = t - p.land;
      const { root } = p.figure;
      const last = this.people.length - 1;
      const mood: Mood | null = !p.landed ? 'fear' : since < 0.35 && p.land ? 'hurt' : !p.rank ? 'joy' : p.rank === last ? 'tired' : p.rank < 3 ? (p.rank === 1 ? 'anger' : 'joy') : p.rank % 2 ? 'anger' : 'tired';
      // Drugie miejsce boli najbardziej. Trzeci się cieszy, że w ogóle stoi na pudle.
      const wave: Hands = [{ x: -0.72, y: 1.84, z: 0.2 + (this.calm ? 0 : Math.sin(t * 7) * 0.06) }, null];
      const hands = !p.landed || since < 0.35 ? undefined : !p.rank ? cheer(since, this.calm) : p.rank === 2 && p.rank !== last && (since + 1) % 4 < 2 ? wave : undefined;
      p.figure.pose({ hands, calm: this.calm, landing: p.land ? since / 0.34 : undefined, mood: { kind: mood, power: !p.rank || !p.landed ? 1 : 0.75 }, ...POSE, speed: 0, time: now + p.rank * 700, dt });
      const fall = p.landed || since >= 0 ? 0 : Math.max(0, -since / FALL);
      if (!p.landed && since >= 0) {
        p.landed = true;
        this.sound.effect(p.rank ? 'cue_row' : 'cue_first', 0.7);
        this.sound.effect('podium_land', 0.5);
        if (!p.rank) this.sound.effect('crowd_cheer', 0.7, { delay: 0.2 });
        if (!p.rank) this.sound.grunt(p.id, 'cheer', 0.8);
        if (!p.rank) this.burst(p.y);
      }
      root.visible = fall <= 1;
      const squash = this.calm || !p.land || since < 0 ? 0 : Math.max(0, 1 - since / 0.22);
      // Zwycięzca podskakuje z radości, a reszta ma to w nosie albo patrzy na niego spode łba.
      const reaction = this.reactions?.current(p.id, now);
      p.performer.update(reaction, now, this.calm);
      const hop = reaction || this.calm || p.rank || since < 0.5 ? 0 : Math.abs(Math.sin((since - 0.5) * 5.2));
      root.position.set(p.x, p.y + FROM * (1 - (1 - fall) ** 2) + hop * 0.34, p.rank < 3 ? 0 : 0.35);
      root.scale.set(1 + squash * 0.16, 1 - squash * 0.24 + hop * 0.03, 1 + squash * 0.16);
      const turn = p.rank ? THREE.MathUtils.clamp(-p.x * 0.11, -0.6, 0.6) : this.calm ? 0 : Math.sin(Math.max(0, since - 0.5) * 2.6) * 0.45;
      root.rotation.set(p.rank === this.people.length - 1 && !this.calm ? 0.1 + Math.sin(now / 900) * 0.02 : 0, reaction ? turn * 0.3 : turn, 0);
      if (!p.rank && !this.calm && since >= 0) shake = Math.max(0, 1 - since / 0.35) * 0.09;
    }
    this.stage.position.set(Math.sin(now / 14) * shake, Math.cos(now / 11) * shake, 0);
    this.fly(dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private burst(height: number): void {
    if (this.calm) return;
    for (const f of this.flying) f.y = height + 1.4;
  }

  private fly(dt: number): void {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const [at, one] = [new THREE.Vector3(), new THREE.Vector3(1, 1, 1)];
    this.flying.forEach((f, i) => {
      if (f.y > -9) {
        f.vy = Math.max(-1.7, f.vy - 11 * dt);
        const drag = Math.exp(-dt * 1.3);
        f.vx *= drag;
        f.vz *= drag;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;
        f.spin += dt * 7;
      }
      m.compose(at.set(f.x + Math.sin(f.spin * 0.6) * 0.12, f.y, f.z), q.setFromEuler(e.set(f.spin, f.spin * 0.7, f.spin * 0.3)), one);
      this.flakes.setMatrixAt(i, m);
    });
    this.flakes.instanceMatrix.needsUpdate = true;
  }
}

let shared: Podium | null = null;
/** Powstaje dopiero przy pierwszych wynikach. */
export const podium = (): Podium => (shared ??= new Podium());
export const stopPodium = (): void => shared?.stop();
