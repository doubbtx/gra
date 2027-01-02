import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { HEAD_TOP } from '../../ui/model.ts';
import type { Mood } from '../../ui/face.ts';
import { Glances } from '../../ui/gaze.ts';
import { cheer, type Hands } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK, TABLE } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { seenBy } from '../sim/liar.ts';
import type { GameEvent, LiarState, Seen } from '../sim/types.ts';
import { type CardArt, drawCards } from './cards.ts';
import { flashModel, gunModel, lampModel, roomModel, smokeModel, tableModel } from './models.ts';

export type Spot = { x: number; y: number };
/** Karta na stole albo w ręce. Każda leci tam, gdzie teraz jest jej miejsce, więc rozdawanie i zbieranie robi się samo. */
type Piece = { mesh: THREE.Mesh; player: number; slot: number; lay: number; k: number; at: THREE.Vector3; turn: THREE.Quaternion; size: number; hop: number };
type Man = {
  root: THREE.Group;
  figure: Figure;
  hat: THREE.Object3D;
  /** Kąt przy stole. Zero to miejsce naprzeciwko. */
  angle: number;
  turn: number;
  lean: number;
  toss: number;
  jolt: number;
  joy: number;
  sigh: number;
  fall: number;
};

const FOV = 40;
/** Wysokość paska u góry i ręki z kartami na dole, w pikselach okna wysokiego na 720. */
const BAR = 60;
const HAND = 176;
const CARDS = 5;
const SPREAD = 2.5;
/** Generałowie z boku siedzą trochę przodem do kamery, żeby było im widać twarze. */
const FACE = 0.7;
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** Liczba od -1 do 1, zawsze taka sama dla tej samej karty. */
const mess = (n: number) => ((((n * 7919 + 13) * 104729) % 2003) / 1001.5) - 1;
const FLAT = new THREE.Euler();
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();

export class World {
  readonly art = new Art();
  readonly cards: CardArt = drawCards();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.4, 40);
  private readonly sun = new THREE.DirectionalLight('#ffe2b8', 2.7);
  private readonly sky = new THREE.HemisphereLight('#d9d3e6', '#7a5a45', 1.35);
  private readonly beam = new THREE.SpotLight('#ffd9a0', 0, 12, 0.34, 0.7, 1.4);
  private readonly lamp = lampModel();
  private readonly gun = gunModel();
  private readonly flash = flashModel();
  private readonly smoke = smokeModel();
  /** Wszyscy poza graczem, a w `men` tylko ci, którzy siedzą teraz z nim przy stole. */
  private all: (Man | null)[] = [];
  private men: (Man | null)[] = [];
  private seats: readonly number[] = [];
  /** Która to przesiadka. Gdy się zmieni, siada się od nowa. */
  private shift = 0;
  private pieces: Piece[] = [];
  private human = 0;
  private size = { width: 1, height: 1 };
  private dealt = -1;
  private taken = 0;
  private dark = 0;
  private quake = 0;
  private bang = -1;
  private spin = 0;
  private down = 0;
  private readonly aim = new THREE.Vector3();
  private readonly gunAt = new THREE.Vector3();
  private gunTurn = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.dark);
    const { sun } = this;
    sun.position.set(-1.6, 9, 4.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 1, far: 18 });
    this.quality = new Quality(this.renderer, [sun]);
    this.lamp.root.position.set(0, 4.35, -0.6);
    this.flash.visible = this.smoke.visible = false;
    this.scene.add(sun, sun.target, this.sky, this.beam, this.beam.target, roomModel(), tableModel(), this.lamp.root, this.gun.root, this.flash, this.smoke);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[], state: LiarState, human: number): void {
    this.art.refresh();
    this.human = human;
    for (const man of this.all) if (man) this.scene.remove(man.root, man.hat);
    this.all = cast.map((general, id) => {
      if (id === human) return null;
      const root = new THREE.Group();
      const figure = new Figure(this.art, general, false);
      root.add(figure.root);
      this.scene.add(root);
      const hat = figure.root.getObjectByName('hat')!.clone();
      hat.visible = false;
      this.scene.add(hat);
      return { root, figure, hat, angle: 0, turn: 0, lean: 0, toss: 0, jolt: 0, joy: 0, sigh: 0, fall: 0 };
    });
    this.sit(state);
  }

  /** Sadza przy stole tych, z którymi gracz teraz gra, i kładzie świeżą talię. */
  private sit(state: LiarState): void {
    const { human } = this;
    const { seats } = seenBy(state, human);
    this.seats = seats;
    this.shift = state.seated.length;
    const others = seats.length - 1;
    this.men = this.all.map((man, id) => {
      if (!man) return null;
      const here = seats.includes(id);
      man.root.visible = here;
      man.hat.visible = false;
      if (!here) return null;
      // Kolejka idzie zgodnie z zegarem, więc po graczu kładzie osoba po jego lewej.
      const k = this.turnOf(id) - 1;
      const angle = others === 1 ? 0 : (k / (others - 1) - 0.5) * SPREAD * Math.min(1, 0.45 + others * 0.09);
      const [x, z] = this.place(angle, TABLE.ring);
      man.root.position.set(x, 0, z);
      return Object.assign(man, { angle, turn: 0, lean: 0, toss: 0, jolt: 0, joy: 0, sigh: 0, fall: state.players[id]!.out ? 1 : 0 });
    });
    for (const { mesh } of this.pieces) this.scene.remove(mesh);
    this.pieces = seats.flatMap((player) => Array.from({ length: CARDS }, (_, slot): Piece => {
      const mesh = new THREE.Mesh(this.cards.blank, this.cards.material);
      mesh.castShadow = true;
      this.scene.add(mesh);
      mesh.position.set(0, TABLE.top + 0.1, -0.3);
      mesh.rotation.set(Math.PI / 2, 0, 0);
      return { mesh, player, slot, lay: -1, k: 0, at: new THREE.Vector3(), turn: new THREE.Quaternion(), size: 1, hop: 0 };
    }));
    this.glances.reset();
    this.dealt = -1;
    this.taken = 0;
    this.dark = this.quake = this.down = 0;
    this.bang = -1;
    this.gunAt.set(1.95, TABLE.top, 0.95);
    this.gunTurn = -1.9;
    this.aim.set(0, 1.1, -0.6);
  }

  /** Który z kolei po graczu siedzi ten ktoś. */
  private turnOf(id: number): number {
    const { length } = this.seats;
    return (this.seats.indexOf(id) - this.seats.indexOf(this.human) + length) % length;
  }

  private readonly glances = new Glances();
  private place(angle: number, far: number): [number, number] {
    return [Math.sin(angle) * far * TABLE.wide, -Math.cos(angle) * far];
  }

  onEvents(events: readonly GameEvent[], whole: LiarState, human: number): void {
    const state = seenBy(whole, this.human);
    for (const e of events) {
      if (e.table >= 0 && whole.tables[e.table]?.seats !== state.seats) continue;
      if (e.type === 'lay' && this.men[e.player]) {
        this.men[e.player]!.toss = 1;
        this.men[e.player]!.figure.act('reach', state.tick);
      }
      if (e.type === 'doubt' && e.on && this.men[e.player]) this.men[e.player]!.jolt = Math.max(this.men[e.player]!.jolt, 0.45);
      if (e.type === 'call') {
        if (this.men[e.player]) this.men[e.player]!.joy = 1;
        // „Sprawdzam!” i pięścią w stół.
        this.men[e.player]?.figure.act('swing', state.tick);
        this.quake = 0.6;
      }
      if (e.type === 'verdict') {
        const glad = this.men[e.lie ? e.by : e.on];
        if (glad) glad.joy = 1;
      }
      if (e.type === 'click' && this.men[e.player]) this.men[e.player]!.sigh = 1;
      if (e.type === 'shot') {
        this.bang = 0;
        this.quake = 1.4;
      }
      if (e.type !== 'kick') continue;
      if (this.men[e.on]) this.men[e.on]!.jolt = 1;
      if (e.on === human) this.quake = 1;
      // Podskakuje cały stół, więc karty też.
      for (const piece of this.pieces) if (piece.lay === state.pile.length - 1 || piece.player === e.on) piece.hop = 1;
    }
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height };
  }

  /** Miejsce na tabliczkę: na brzegu stołu przed generałem. Gdy na stole leżą odkryte karty, tabliczka odsuwa się na jego brzuch. */
  plate(player: number, back: boolean): Spot {
    const man = this.men[player];
    if (!man) return { x: this.size.width / 2, y: this.size.height };
    const [x, z] = this.place(man.angle, TABLE.radius + (back ? 0.4 : -0.3));
    return this.project(V.set(x, TABLE.top + (back ? 0.2 : 0), z));
  }

  /** Miejsce nad czapką. */
  crown(player: number): Spot {
    const man = this.men[player];
    if (!man) return { x: this.size.width / 2, y: this.size.height * 0.66 };
    const [x, z] = this.place(man.angle, TABLE.ring);
    return this.project(V.set(x, 2.35, z));
  }

  /** Generał pod myszą albo -1. */
  whoAt(x: number, y: number): number {
    let best = -1;
    let near = this.size.height * 0.15;
    this.men.forEach((man, id) => {
      if (!man || man.fall > 0.2) return;
      const [mx, mz] = this.place(man.angle, TABLE.ring);
      const spot = this.project(V.set(mx, 1.5, mz));
      const far = Math.hypot(spot.x - x, (spot.y - y) * 0.62);
      if (far < near) [near, best] = [far, id];
    });
    return best;
  }

  render({ state: whole, alpha, time, dt, eye }: Look<LiarState>): void {
    if (this.shift !== whole.seated.length) this.sit(whole);
    const state = seenBy(whole, this.human);
    const now = state.tick + (state.phase === 'over' ? 0 : alpha);
    this.lights(state, now, dt);
    this.people(state, now, time, dt);
    this.lay(state, now, dt);
    this.arm(state, now, time, dt);
    this.shoot(state, eye, now, time, dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  /** Kto teraz jest najważniejszy: przegrany, sprawdzany albo ten, czyj ruch. */
  private focus(state: Seen, now: number): number {
    if (state.phase !== 'check') return state.phase === 'turn' ? state.turn : -1;
    return now - state.phaseAt < RULES.check.verdict ? state.check!.on : state.check!.loser;
  }

  private lights(state: Seen, now: number, dt: number): void {
    const at = now - state.phaseAt;
    const { dark, shot } = RULES.check;
    const off = state.phase === 'check' && at > dark && at < shot + 34;
    this.dark += ((off ? 1 : 0) - this.dark) * soft(dt, off ? 26 : 7);
    this.sun.intensity = 2.7 * (1 - this.dark * 0.97);
    this.sky.intensity = 1.35 * (1 - this.dark * 0.86);
    this.lamp.glow.visible = this.dark < 0.5;
    this.beam.intensity = this.dark * 46;
    if (state.check) {
      const man = this.men[state.check.loser];
      const [x, z] = man ? this.place(man.angle, TABLE.ring - 0.35) : [0, 1.5];
      this.beam.position.set(x * 0.72, 5.4, z * 0.72 + 0.7);
      this.beam.target.position.set(x, 1.1, z);
    }
  }

  private people(state: Seen, now: number, time: number, dt: number): void {
    const focus = this.focus(state, now);
    const checking = state.phase === 'check';
    // Wszyscy patrzą na tego, o kogo teraz chodzi. Gracz siedzi tam, gdzie kamera.
    const { x: ex, y: ey, z: ez } = this.camera.position;
    this.glances.update(this.men.map((man) => man?.figure), dt, { range: 12, focus, eye: { id: this.human, x: ex, y: ey, z: ez } });
    this.men.forEach((man, id) => {
      if (!man) return;
      const p = state.players[id]!;
      man.root.visible = !p.away;
      const mine = state.phase === 'turn' && state.turn === id;
      const late = mine ? Math.max(0, 1 - (state.phaseEndsAt - now) / 150) : 0;
      const victim = checking && state.check!.loser === id && now - state.phaseAt > RULES.check.gun;
      for (const key of ['toss', 'jolt', 'joy', 'sigh'] as const) man[key] = Math.max(0, man[key] - dt * { toss: 3.2, jolt: 2.6, joy: 0.9, sigh: 0.7 }[key]);
      // Pod stół spada się dopiero po strzale, a zdejmuje z niego czapkę.
      man.fall = p.out ? Math.min(1, man.fall + dt * 1.7) : 0;
      let aim = 0;
      if (focus >= 0 && focus !== id) {
        const target = this.men[focus];
        const [x, z] = target ? this.place(target.angle, TABLE.ring) : [0, TABLE.ring];
        aim = Math.atan2(x - man.root.position.x, z - man.root.position.z) + man.angle * FACE;
        aim = Math.atan2(Math.sin(aim), Math.cos(aim)) * 0.55;
      }
      man.turn += (aim - man.turn) * soft(dt, 6);
      man.lean += ((victim ? -0.16 : mine ? 0.13 : 0.03) - man.lean) * soft(dt, 7);
      const nerves = this.calm ? 0 : (victim && this.dark > 0.3 ? 0.035 : late * 0.03) * Math.sin(time / 28 + id);
      const joy = Math.abs(Math.sin(man.joy * Math.PI * 3)) * Math.min(1, man.joy * 2);
      const [x, z] = this.place(man.angle, TABLE.ring + man.fall * 0.25);
      man.root.position.set(x + nerves, joy * 0.2 + Math.sin(man.jolt * Math.PI) * 0.34 - ease(man.fall * 1.25 - 0.1) * 2.6 - Math.sin(man.sigh * Math.PI) * 0.09, z);
      man.root.rotation.set(man.lean - Math.sin(man.toss * Math.PI) * -0.16 - Math.sin(Math.min(1, man.fall * 2) * Math.PI) * 0.4, -man.angle * FACE + man.turn, nerves + Math.sin(time / 760 + id * 1.9) * 0.02 + man.jolt * Math.sin(time / 40) * 0.08, 'YXZ');
      const mood: Mood | null = man.jolt > 0.1 ? 'hurt' : victim || p.out || late > 0.25 ? 'fear' : man.joy > 0.05 ? 'joy' : man.sigh > 0.05 ? 'tired' : null;
      const holds = p.hand.some((card) => card >= 0) && !p.out;
      // Lewa trzyma wachlarz od dołu, prawa z boku. Gdy gracz wybiera karty, prawa przebiera palcami po wachlarzu.
      const pick = holds && p.touch ? 0.06 + (this.calm ? 0 : Math.sin(time / 120 + id) * 0.04) : 0;
      const hands: Hands | undefined = joy > 0.1 && !holds ? cheer(time / 1000, this.calm) : holds ? [{ x: -0.3 + pick, y: 1.04 + pick, z: 0.74 }, { x: 0.12, y: 0.98, z: 0.76 }] : undefined;
      man.figure.pose({ act: man.figure.actAt(now), hands, mood: mood ? { kind: mood } : undefined, loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: man.jolt > 0.4, bare: p.out, stack: [], time: time + id * 370, dt });
      // Czapka wylatuje w górę i zostaje na stole.
      man.hat.visible = p.out;
      const u = Math.min(1, man.fall * 1.2);
      const [hx, hz] = this.place(man.angle, TABLE.ring - 0.95 * u);
      man.hat.position.set(hx, HEAD_TOP * (1 - u) + (TABLE.top + 0.05) * u + 4 * u * (1 - u) * 0.8, hz);
      man.hat.rotation.set(4 * u * (1 - u) * 1.4, -man.angle, u * 0.35);
    });
  }

  /** Ustawia każdą kartę: na stosie, w ręce, na środku stołu albo przewróconą na suknie. */
  private lay(state: Seen, now: number, dt: number): void {
    const { past, pile, players, phase } = state;
    const since = now - state.phaseAt;
    const showing = !!past && (phase === 'done' || (phase === 'deal' && since < RULES.showTicks));
    const over = phase === 'over';
    // Nowe rozdanie zaczyna się od odkrycia starych kart, więc dopiero potem wracają do talii.
    if (!showing && this.dealt !== state.deal) {
      this.dealt = state.deal;
      this.taken = 0;
      for (const piece of this.pieces) piece.lay = -1;
    }
    if (this.dealt === state.deal)
      for (; this.taken < pile.length; this.taken++) {
        const { player, cards } = pile[this.taken]!;
        const free = this.pieces.filter((q) => q.player === player && q.lay < 0 && players[player]!.hand[q.slot] === -1);
        // Bez kart w ręce, na przykład po powrocie do karty, bierze się pierwsze wolne.
        cards.forEach((_, k) => free[k] && Object.assign(free[k], { lay: this.taken, k }));
      }
    const shown = showing || over ? past!.pile : pile;
    const { flip, each, gun } = RULES.check;
    const start = phase === 'deal' ? since - (past ? RULES.showTicks : 0) : RULES.dealTicks;
    const k = soft(dt, 13);
    this.pieces.forEach((piece, n) => {
      const { mesh, player, slot, at, turn } = piece;
      const p = players[player]!;
      piece.hop = Math.max(0, piece.hop - dt * 2.6);
      let face = -1;
      let size = 1;
      let quick = k;
      let hidden = false;
      const man = this.men[player];
      const lay = piece.lay >= 0 ? shown[piece.lay] : undefined;
      const order = (slot * this.seats.length + this.turnOf(player)) * 1.9;
      if (lay) {
        const last = piece.lay === shown.length - 1;
        const side = piece.k - (lay.cards.length - 1) / 2;
        const height = TABLE.top + 0.012 + piece.lay * 0.011 + piece.k * 0.004;
        if (showing || over) {
          // Wszystkie karty rozdania leżą odkryte, każdy ruch przed swoim właścicielem.
          const [x, z] = man ? [Math.sin(man.angle) * TABLE.wide * 1.5, 0.05 - Math.cos(man.angle) * 0.72] : [0, 1.1];
          const row = shown.slice(0, piece.lay).filter((l) => l.player === lay.player).length;
          at.set(x + side * 0.3, TABLE.top + 0.12 + piece.k * 0.01, z + row * 0.34);
          turn.setFromEuler(FLAT.set(-Math.PI / 2 + 0.62, 0, side * -0.08));
          face = lay.cards[piece.k]!;
          size = 1.25;
        } else if (last && phase === 'check' && since < gun + 6) {
          // Sprawdzane karty wstają i odwracają się po jednej.
          const t = ease((since - 6) / 20);
          const f = ease((since - flip - piece.k * each + 6) / 12);
          at.set(side * (0.3 + 0.36 * t), TABLE.top + 0.05 + t * 0.62, 0.45 + t * 0.55);
          turn.setFromEuler(FLAT.set(Math.PI / 2 - t * (Math.PI / 2 + 0.3), 0, 0)).multiply(Q.setFromEuler(FLAT.set(0, Math.PI * (t - f), 0)));
          if (f > 0.02) face = lay.cards[piece.k]!;
          size = 1 + t * 0.85;
          quick = soft(dt, 24);
        } else if (last && lay.bare === piece.k && phase === 'turn') {
          at.set(side * 0.36, TABLE.top + 0.13, 0.72);
          turn.setFromEuler(FLAT.set(-Math.PI / 2 + 0.75, 0, 0.1));
          face = lay.cards[piece.k]!;
          size = 1.3;
        } else if (last) {
          at.set(side * 0.36, height + 0.01, 0.42);
          const open = phase === 'check';
          turn.setFromEuler(FLAT.set(open ? -Math.PI / 2 : Math.PI / 2, 0, side * 0.12));
          if (open) face = lay.cards[piece.k]!;
          size = 1.08;
        } else {
          at.set(mess(piece.lay * 3 + piece.k) * 0.2, height, -0.28 + mess(piece.lay * 5 + piece.k + 9) * 0.13);
          turn.setFromEuler(FLAT.set(Math.PI / 2, 0, mess(piece.lay * 7 + piece.k + 4) * 1.5));
        }
      } else if (showing || (phase === 'deal' && start < order) || over) {
        // Talia na środku stołu.
        at.set(0, TABLE.top + 0.02 + n * 0.006, -0.35);
        turn.setFromEuler(FLAT.set(Math.PI / 2, 0, 0));
        hidden = p.out || p.away || showing || over;
      } else if (p.out || (p.hand[slot] ?? -1) < 0) hidden = true;
      else if (!man) {
        // Własne karty leżą na ekranie, a nie w świecie.
        at.set((slot - 2) * 0.2, 1.1, 3.6);
        turn.setFromEuler(FLAT.set(Math.PI / 2, 0, 0));
        hidden = start > order + 22;
      } else {
        const bare = p.bare.some((b) => b.slot === slot);
        const spot = 2 - slot;
        const picked = p.touch & (1 << slot) ? 1 : p.over === slot + 1 ? 0.35 : 0;
        // Wachlarz w ręce, odwrotami do reszty stołu. Zaznaczona karta wystaje, więc widać, po co kto sięga, a po kopniaku jedna stoi przodem do wszystkich.
        const a = -man.angle * FACE + man.turn * 0.5;
        V.set(spot * 0.155, 0, 0.7 - Math.abs(spot) * 0.012 + slot * 0.006 + (bare ? 0.12 : 0)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a);
        at.set(man.root.position.x + V.x, 1.21 - spot * spot * 0.014 + (bare ? 0.2 : picked * 0.17) + man.root.position.y, man.root.position.z + V.z);
        turn.setFromEuler(FLAT.set(-0.16, a, -spot * (bare ? 0.05 : 0.13), 'YXZ')).multiply(Q.setFromEuler(FLAT.set(0, bare ? 0 : Math.PI, 0, 'XYZ')));
        if (bare) [face, size] = [p.hand[slot]!, 1.3];
      }
      mesh.visible = !hidden;
      mesh.geometry = face >= 0 ? this.cards.faces[face]! : this.cards.blank;
      const step = dt ? quick : 1;
      mesh.position.lerp(at, step);
      mesh.quaternion.slerp(turn, step);
      piece.size += (size - piece.size) * step;
      mesh.scale.setScalar(piece.size);
      if (piece.hop) mesh.position.y += Math.sin(piece.hop * Math.PI) * 0.04;
    });
  }

  /** Rewolwer: zwykle leży z boku, a po wyroku jedzie do przegranego i odwraca się do niego lufą. */
  private arm(state: Seen, now: number, time: number, dt: number): void {
    const { root, drum } = this.gun;
    const at = now - state.phaseAt;
    const { gun, dark, shot } = RULES.check;
    const called = state.phase === 'check' && at > gun;
    let [x, z, turn] = [1.95, 0.95, -1.9];
    if (called) {
      const man = this.men[state.check!.loser];
      if (man) {
        [x, z] = this.place(man.angle, 1.25);
        turn = Math.atan2(man.root.position.x - x, man.root.position.z - z);
      } else [x, z, turn] = [0, 1.2, 0];
    }
    // Obraca się najkrótszą drogą, z jednym pełnym obrotem po drodze.
    const k = dt ? soft(dt, called ? 9 : 5) : 1;
    this.gunAt.lerp(V.set(x, TABLE.top, z), k);
    const way = Math.atan2(Math.sin(turn - this.gunTurn), Math.cos(turn - this.gunTurn));
    this.gunTurn += way * k;
    const spin = state.phase === 'check' && at > dark && at < shot ? Math.max(0, 1 - (at - dark) / (shot - dark - 16)) : 0;
    this.spin += dt * spin * 34;
    drum.rotation.z = this.spin;
    if (this.bang >= 0) this.bang += dt;
    const kick = this.bang >= 0 && this.bang < 0.5 ? Math.exp(-this.bang * 9) : 0;
    const tick = state.phase === 'check' && at > shot && at < shot + 14 ? Math.sin(((at - shot) / 14) * Math.PI) * 0.05 : 0;
    const slide = called ? Math.exp(-(at - gun) / 7) * 5 : 0;
    root.position.set(this.gunAt.x - Math.sin(turn) * kick * 0.5, this.gunAt.y + kick * 0.3 + tick + (this.calm ? 0 : Math.sin(time / 21) * 0.004 * spin), this.gunAt.z - Math.cos(turn) * kick * 0.5);
    root.rotation.set(-kick * 0.7, this.gunTurn + slide, 0, 'YXZ');
    root.scale.setScalar(1.12);
    const muzzle = V.set(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(1);
    this.flash.visible = this.bang >= 0 && this.bang < 0.09;
    this.smoke.visible = this.bang >= 0 && this.bang < 1.2;
    if (this.smoke.visible) {
      this.flash.position.copy(this.gunAt).add(muzzle).setY(TABLE.top + 0.3);
      this.flash.scale.setScalar(1.5);
      this.smoke.position.copy(this.flash.position).setY(TABLE.top + 0.35 + this.bang * 0.9);
      this.smoke.scale.setScalar((0.5 + this.bang * 1.6) * Math.max(0, 1 - this.bang / 1.2) ** 0.5);
    }
  }

  private shoot(state: Seen, eye: number, now: number, time: number, dt: number): void {
    const { camera } = this;
    const { width, height } = this.size;
    const out = eye >= 0 && state.players[this.human]!.out;
    this.down += ((out ? 1 : 0) - this.down) * (dt ? soft(dt, 3) : 1);
    // Obraz mierzy się tak, żeby zmieścili się skrajni generałowie i żeby stół nie wchodził pod własne karty.
    const bottom = eye < 0 ? 0 : (HAND * (1 - this.down * 0.85) * height) / 720;
    const room = height - BAR - bottom;
    const wide = 0.86;
    const f = Math.min(width / 2 / wide, room * 1.56);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / 2 / f));
    camera.aspect = width / height;
    camera.setViewOffset(width, height, 0, height / 2 - (BAR + room * 0.44), width, height);
    const focus = this.focus(state, now);
    const man = focus >= 0 ? this.men[focus] : null;
    const checking = state.phase === 'check';
    const [x, z] = man ? this.place(man.angle, TABLE.ring) : [0, -0.6];
    const pull = checking ? 0.11 : 0.04;
    this.aim.lerp(V.set(x * pull, 1.24, -0.5 + (z + 0.5) * pull), dt ? soft(dt, 3) : 1);
    const close = checking && !this.calm ? ease((now - state.phaseAt - RULES.check.gun) / 90) : 0;
    this.quake *= Math.exp(-dt * 6);
    const shake = this.calm ? 0 : Math.sin(time / 17) * this.quake * 0.05;
    camera.position.set((eye < 0 ? Math.sin(time / 5000) * 0.5 : 0) + this.aim.x * 0.5, 3.35 - this.down * 1.1 - close * 0.3 + shake, 4.85 - close * 0.5);
    camera.lookAt(this.aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
