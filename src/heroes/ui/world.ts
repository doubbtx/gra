import * as THREE from 'three';
import { puffGeometry } from '../../airdrop/ui/models.ts';
import { GENERALS } from '../../data/generals.ts';
import type { Look } from '../../game/shell.ts';
import { burstModel, fistModel } from '../../swap/ui/models.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { bake, ball, box, group, limb, put } from '../../ui/kit.ts';
import { Quality } from '../../ui/quality.ts';
import { ARMS, BALL, BLINK, CLAP, FIST, GIANT, LASER, REGROW, REWIND, TWINS } from '../data/powers.ts';
import { RULES } from '../data/rules.ts';
import { has, isBig, isDashing, isGhost, isRunning, powerOf, twinAt } from '../sim/heroes.ts';
import { look as rayTown, type Vec } from '../sim/town.ts';
import type { GameEvent, HeroesState, Player } from '../sim/types.ts';
import { Cape, dress, outline } from './costume.ts';
import { thingModel, TownView } from './town.ts';

export type Spot = { x: number; y: number; seen: boolean; ahead: boolean };
type Bit = { p: THREE.Vector3; v: THREE.Vector3; fall: number; grow: number; life: number; total: number; size: number; color: string; kind: 'dust' | 'glow' | 'blood' };
type Ring = { mesh: THREE.Mesh; life: number; total: number; size: number };
type Actor = {
  holder: THREE.Group;
  figure: Figure;
  fists: [THREE.Group, THREE.Group];
  arm: THREE.Object3D;
  giant: THREE.Group;
  /** Urwana ręka w lewej dłoni i krwawy kikut po prawej. */
  club: THREE.Object3D;
  stump: THREE.Object3D;
  /** Rozciągnięte ręce, od barków do trzymanego rywala. */
  rubber: THREE.Group[];
  /** Kopie z Rozdwojenia. Powstają przy pierwszym użyciu. */
  twins: Actor[];
  general: number;
  seat: number;
  /** Ile razy jest teraz większy. */
  size: number;
  cape: Cape;
  beams: THREE.Mesh[];
  life: number;
  /** Gdzie był w poprzedniej klatce, żeby umieć zostawić dym po skoku. */
  was: THREE.Vector3;
  tilt: THREE.Quaternion;
  spin: number;
  left: boolean;
  swung: number;
  /** Lot za horyzont: kierunek i czas, który już trwa. */
  off: { from: THREE.Vector3; way: THREE.Vector3; time: number } | null;
};

/** Generałowie są tu trochę więksi niż w życiu, bo inaczej z daleka nic by nie było widać. */
const SCALE = 1.6;
const FEET = RULES.field.ground;
const MAX_BITS = 380;
const SPLATS = 70;
const FOV = 66;

const TUBE = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
const dummy = new THREE.Object3D();
const color = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const AHEAD = new THREE.Vector3(0, 0, 1);
const turn = new THREE.Quaternion();
const lean = new THREE.Quaternion();
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
/** Symulacja ma wysokość w `z`, a scena w `y`. */
const at = (spot: Vec, to = new THREE.Vector3()) => to.set(spot.x, spot.z, -spot.y);
const rand = (size: number) => (Math.random() - 0.5) * size;

/** Światło i niebo obu połów: południe i zachód słońca. */
const SKIES = [
  { top: '#3f9fe8', low: '#cdeeff', sun: '#fff4d8', power: 2.9, fill: 2.1, ground: '#b8c9a0', at: [-60, 110, 50] },
  { top: '#6a3f9c', low: '#ffb070', sun: '#ffb46a', power: 3.1, fill: 1.7, ground: '#a06a80', at: [-120, 46, 30] },
] as const;

export class World {
  readonly art = new Art();
  calm = false;
  /** Kierunek myszy. Kamera słucha go od razu, bez czekania na tick. */
  way: Vec = { x: 0, y: 1, z: 0 };
  /** Klatka uderzenia: do kiedy i w jakim kolorze. */
  private flash = { until: 0, last: -9999, paint: '#ffe14d' };
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.4, 900);
  private readonly sun = new THREE.DirectionalLight('#fff', 3);
  private readonly fill = new THREE.HemisphereLight('#dff0ff', '#b5c7a7', 2);
  private readonly sky: THREE.Mesh;
  private readonly town = new TownView();
  private readonly dust: THREE.InstancedMesh;
  private readonly glow: THREE.InstancedMesh;
  private readonly blood: THREE.InstancedMesh;
  private readonly splats: THREE.InstancedMesh;
  private readonly shades: THREE.InstancedMesh;
  private readonly marks: THREE.InstancedMesh;
  private readonly bits: Bit[] = [];
  private readonly rings: Ring[] = [];
  private readonly bursts: { root: THREE.Group; life: number; size: number }[] = [];
  private stains = 0;
  private actors: Actor[] = [];
  private things: { key: string; root: THREE.Group; used: boolean }[] = [];
  private readonly eye = new THREE.Vector3(0, 40, 90);
  private readonly look = new THREE.Vector3(0, 10, 0);
  private readonly gaze = new THREE.Vector3(0, 0, -1);
  private riding = '';
  private shake = 0;
  private half = -1;
  private size = { width: 1, height: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const { sun, scene } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.06;
    sun.shadow.bias = -0.0006;
    Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 320 });
    this.quality = new Quality(this.renderer, [sun]);
    scene.fog = new THREE.Fog('#cdeeff', 130, 520);

    const dome = new THREE.SphereGeometry(700, 24, 12);
    dome.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dome.getAttribute('position').count * 3), 3));
    this.sky = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));

    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.frustumCulled = false;
      mesh.setColorAt(0, color.set('#ffffff'));
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    this.dust = instanced(puffGeometry(), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.16, flatShading: true }), MAX_BITS);
    this.glow = instanced(puffGeometry(), new THREE.MeshBasicMaterial({ fog: false }), MAX_BITS);
    this.blood = instanced(puffGeometry(), new THREE.MeshBasicMaterial(), MAX_BITS);
    const disc = new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2);
    const flat = (paint: string, opacity: number, offset: number) => new THREE.MeshBasicMaterial({ color: paint, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
    this.splats = instanced(disc, flat('#a3121c', 0.92, -3), SPLATS);
    this.shades = instanced(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), flat('#2a2430', 0.4, -5), RULES.maxPlayers);
    this.marks = instanced(new THREE.RingGeometry(0.82, 1, 32).rotateX(-Math.PI / 2), flat('#e2231a', 0.95, -6), RULES.maxPlayers);

    scene.add(sun, sun.target, this.fill, this.sky, this.town.root);
    this.town.onFall = (spot, paint) => {
      for (let i = 0; i < 7; i++) this.puff(spot.clone().add(new THREE.Vector3(rand(6), rand(5), rand(6))), i % 3 ? '#efe6da' : paint, 1.15, 7, 0.8, { up: 5, fall: -1, grow: 1.1 });
    };
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  /** Niebo i światło połowy. */
  private light(half: number): void {
    if (this.half === half) return;
    this.half = half;
    const sky = SKIES[half % SKIES.length]!;
    const [top, low] = [new THREE.Color(sky.top), new THREE.Color(sky.low)];
    const spots = this.sky.geometry.getAttribute('position');
    const paint = this.sky.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < spots.count; i++) color.copy(low).lerp(top, THREE.MathUtils.clamp(spots.getY(i) / 330, 0, 1)).toArray(paint.array, i * 3);
    paint.needsUpdate = true;
    this.scene.fog!.color.set(sky.low);
    this.sun.color.set(sky.sun);
    this.sun.intensity = sky.power;
    this.fill.intensity = sky.fill;
    this.fill.groundColor.set(sky.ground);
    this.stains = 0;
    this.splats.count = 0;
  }

  reset(cast: readonly number[]): void {
    this.art.refresh();
    for (const actor of this.actors.flatMap((one) => [one, ...one.twins])) this.scene.remove(actor.holder, actor.cape.mesh, ...actor.beams, ...actor.rubber);
    this.bits.length = 0;
    this.half = -1;
    this.actors = cast.map((general, seat) => this.make(general, seat));
    this.riding = '';
  }

  private make(general: number, seat: number): Actor {
    const g = GENERALS[general]!;
    const figure = new Figure(this.art, general, false);
    dress(figure, general, seat);
    const upper = figure.root.getObjectByName('hat')!.parent!;
    const fists = [fistModel(g.uniform, g.trim), fistModel(g.uniform, g.trim)] as [THREE.Group, THREE.Group];
    fists.forEach((fist, i) => {
      fist.position.set((i ? 0.41 : -0.41) * g.girth, 1.23, 0.05);
      fist.visible = false;
      upper.add(fist);
    });
    const club = clubModel(g.uniform, g.trim);
    fists[1].add(club);
    const stump = put(ball(0.16, '#c8141f'), -0.43 * g.girth, 1.2, 0);
    upper.add(stump);
    club.visible = stump.visible = false;
    const giant = giantFist(g.uniform, g.trim);
    giant.visible = false;
    outline(figure.root, 0.026);
    outline(giant, 0.05);
    const holder = new THREE.Group();
    holder.add(figure.root, giant);
    const cape = new Cape(g.uniform, g.trim, seat);
    const beams = [-1, 1].map(() => {
      const beam = new THREE.Mesh(TUBE, new THREE.MeshBasicMaterial({ color: '#ff2a1c', fog: false }));
      beam.visible = beam.frustumCulled = false;
      return beam;
    });
    beams.push(new THREE.Mesh(TUBE, new THREE.MeshBasicMaterial({ color: '#fff2c0', fog: false })));
    beams[2]!.visible = beams[2]!.frustumCulled = false;
    const rubber = [0, 1].map(() => {
      const sleeve = new THREE.Mesh(TUBE, new THREE.MeshLambertMaterial({ color: g.uniform }));
      const hand = ball(0.62, '#f7f1e4', 'matte', [1, 1, 1.1]);
      hand.name = 'hand';
      const arm = group(sleeve, hand);
      sleeve.castShadow = true;
      sleeve.frustumCulled = arm.visible = false;
      return arm;
    });
    this.scene.add(holder, cape.mesh, ...beams, ...rubber);
    return { holder, figure, fists, arm: figure.root.getObjectByName('arm')!, giant, club, stump, rubber, twins: [], general, seat, size: 1, cape, beams, life: -1, was: new THREE.Vector3(), tilt: new THREE.Quaternion(), spin: 0, left: false, swung: -1, off: null };
  }

  onEvents(events: readonly GameEvent[], state: HeroesState, human: number): void {
    for (const e of events) {
      if (e.type === 'crater') {
        this.ring(new THREE.Vector3(e.x, 0.3, -e.y), 9, '#fff6dc');
        for (let i = 0; i < 16; i++) this.puff(new THREE.Vector3(e.x + rand(3), 0.5, -e.y + rand(3)), i % 2 ? '#8d7a68' : '#d8cfc4', 1.3, 16, 0.9, { up: 14, fall: 26 });
        if (e.player === human) this.shake = 1;
      }
      if (e.type === 'smash') {
        const spot = at(e);
        this.star(spot, 3);
        this.ring(spot, 9, '#fff6dc');
        for (let i = 0; i < 16; i++) this.puff(spot, i % 3 ? '#efe6da' : e.car ? '#3a3540' : '#c9604a', 1.2, 18, 0.8, { up: 11, fall: 18 });
      }
      if (e.type === 'pop') {
        this.star(at(e), 2);
        for (let i = 0; i < 14; i++) this.puff(at(e), i % 3 ? '#ffffff' : '#7fd0ee', 1, 10, 0.6, { fall: -2 });
        continue;
      }
      if (!('player' in e)) continue;
      const p = state.players[e.player]!;
      const actor = this.actors[e.player]!;
      const spot = actor.holder.position;
      if (e.type === 'hit') {
        const mine = e.player === human || e.by === human;
        this.bleed(spot, e.heavy ? 16 : 5, e.heavy ? 20 : 11, this.actors[e.by]?.holder.position);
        this.star(spot, e.heavy ? 2.5 : 1.3);
        if (e.heavy) this.ring(spot, 11, '#ffffff');
        if (mine) this.shake = Math.max(this.shake, e.heavy ? 1.15 : 0.35);
        if (mine && e.heavy) this.impact(e.player === human ? '#ff3b2e' : '#ffe14d');
      }
      if (e.type === 'clash') {
        this.star(spot, 3.6);
        this.ring(spot, 18, '#ffe14d');
        if (e.player === human || e.by === human) this.impact('#ffffff');
      }
      if (e.type === 'ko') {
        this.bleed(spot, 34, 26);
        this.star(spot, 3);
        const way = new THREE.Vector3(e.vx, Math.max(0.42, e.vz), -e.vy).normalize();
        actor.off = { from: spot.clone(), way, time: 0 };
        if (e.player === human || e.by === human) this.impact(e.player === human ? '#ff3b2e' : '#ffe14d');
      }
      if (e.type === 'land') {
        this.ring(at(p), 13, '#ffb52e');
        for (let i = 0; i < 26; i++) this.puff(at(p).add(new THREE.Vector3(rand(5), rand(2), rand(5))), i % 3 ? '#d8cfc4' : '#ffb52e', 1.8, 24, 1, { up: 12, fall: 14 });
        if (e.player === human) this.shake = 1.1;
      }
      if (e.type === 'dash') for (let i = 0; i < 6; i++) this.puff(spot, '#ffffff', 0.6, 8, 0.35, { fall: 0 });
      if (e.type === 'crash') this.star(spot, 3);
      if (e.type === 'soup') for (let i = 0; i < 12; i++) this.puff(spot, i % 2 ? '#e8c04a' : '#7fd06a', 0.6, 9, 0.7, { up: 9, fall: -4, kind: 'glow' });
      if (e.type === 'steal') for (let i = 0; i < 14; i++) this.puff(spot, i % 2 ? '#4d4456' : '#c9b8f0', 0.8, 12, 0.6, { kind: 'glow', fall: 0 });
      if (e.type === 'blast') {
        const ahead = at({ x: p.ax, y: p.ay, z: p.az });
        if (e.power === CLAP) for (let i = 1; i < 5; i++) this.wave(spot.clone().addScaledVector(ahead, i * 4), ahead, 3 + i * 4.4, 0.3 + i * 0.07);
        if (e.power === FIST) this.ring(spot.clone().addScaledVector(ahead, 6), 14, '#ffd353');
        if (e.player === human) this.shake = 0.8;
      }
      if (e.type === 'power' && e.power === REGROW) this.bleed(spot, 26, 14);
      if (e.type === 'power' && (e.power === GIANT || e.power === BALL)) this.ring(spot, 12, e.power === GIANT ? '#b8e08a' : '#ffb52e');
      if (e.type === 'power' && e.power === BALL) for (let i = 0; i < 18; i++) this.puff(spot, i % 2 ? '#59606e' : '#d8cfc4', 1.5, 13, 0.8, { up: 6, fall: -2 });
      if (e.type === 'power' && e.power === TWINS) for (let i = 0; i < 20; i++) this.puff(spot.clone().add(new THREE.Vector3(rand(12), rand(3), rand(12))), i % 3 ? '#ffffff' : '#7fd0ee', 1, 6, 0.5, { fall: 0 });
      if (e.type === 'power' && (e.power === BLINK || e.power === REWIND)) {
        const paint = e.power === BLINK ? '#a06af0' : '#6a8cff';
        for (const from of [actor.was, at(p)]) for (let i = 0; i < 16; i++) this.puff(from.clone().add(new THREE.Vector3(rand(2.4), rand(3), rand(2.4))), i % 3 ? paint : '#ffffff', 0.9, 7, 0.55, { kind: 'glow', fall: 0 });
      }
    }
  }

  /** Jedna klatka jak z komiksu: czarne sylwetki na jednym kolorze. Nie częściej niż raz na sekundę, żeby nie migało. */
  private impact(paint: string): void {
    const now = performance.now();
    if (this.calm || now - this.flash.last < 1000) return;
    this.flash = { until: now + 75, last: now, paint };
  }

  private bleed(spot: THREE.Vector3, count: number, speed: number, from?: THREE.Vector3): void {
    const away = from ? spot.clone().sub(from).normalize().multiplyScalar(speed * 0.7) : new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      this.puff(spot, i % 4 ? '#c8141f' : '#8d0d16', 0.32, speed, 1.5, { up: speed * 0.7, fall: 30, grow: 0, kind: 'blood' });
      this.bits.at(-1)!.v.add(away);
    }
  }

  private star(spot: THREE.Vector3, size: number): void {
    const root = burstModel();
    root.position.copy(spot);
    root.scale.setScalar(0.01);
    root.rotation.z = Math.random() * 3;
    this.scene.add(root);
    this.bursts.push({ root, life: 0.2, size });
  }

  private ring(spot: THREE.Vector3, size: number, paint: string): void {
    this.wave(spot, UP, size, 0.42, paint);
  }

  private wave(spot: THREE.Vector3, normal: THREE.Vector3, size: number, life: number, paint = '#ffffff'): void {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.026, 5, 40), new THREE.MeshBasicMaterial({ color: paint, transparent: true, fog: false }));
    mesh.position.copy(spot);
    mesh.quaternion.setFromUnitVectors(AHEAD, normal);
    this.scene.add(mesh);
    this.rings.push({ mesh, life, total: life, size });
  }

  private puff(spot: THREE.Vector3, paint: string, size: number, speed: number, life: number, { up = 3, fall = 9, grow = 0.7, kind = 'dust' as Bit['kind'] } = {}): void {
    if (this.bits.length >= MAX_BITS) this.bits.shift();
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.7) * speed;
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ p: spot.clone(), v: new THREE.Vector3(Math.cos(a) * s, (Math.random() * 1.4 - 0.4) * up, Math.sin(a) * s), fall, grow, life: total, total, size: size * (0.6 + Math.random() * 0.8), color: paint, kind });
  }

  /** Gdzie na ekranie jest miejsce w powietrzu. `ahead` mówi, czy w ogóle jest przed kamerą. */
  spot(p: Vec, lift = 0): Spot {
    const v = new THREE.Vector3(p.x, p.z + lift, -p.y);
    const ahead = v.clone().sub(this.camera.position).dot(this.camera.getWorldDirection(new THREE.Vector3())) > 0.5;
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, ahead, seen: ahead && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
  }

  /** W którą stronę ekranu trzeba się obrócić: kąt, w górę to zero. */
  bearing(p: Vec): number {
    const v = new THREE.Vector3(p.x, p.z, -p.y).sub(this.camera.position).applyQuaternion(this.camera.quaternion.clone().invert());
    return Math.atan2(v.x, v.z > 0 ? v.y * 0.3 : v.y);
  }

  render({ state, alpha, time, dt, eye }: Look<HeroesState>): void {
    this.light(state.half);
    const ahead = state.phase === 'play' ? alpha : 0;
    this.town.update(state, dt, time);
    state.players.forEach((p, id) => this.pose(this.actors[id]!, p, id, state, ahead, time, dt, id === eye));
    this.props(state, ahead, time);
    this.shoot(state, eye, dt, time);
    this.particles(state, dt);
    const sky = SKIES[state.half % SKIES.length]!;
    this.sun.position.copy(this.look).add(new THREE.Vector3(...sky.at));
    this.sun.target.position.copy(this.look);
    this.sky.position.copy(this.camera.position);
    this.quality.frame();
    if (performance.now() < this.flash.until) {
      // Same czarne sylwetki, bez miasta.
      const { background } = this.scene;
      this.scene.overrideMaterial = SILHOUETTE;
      this.scene.background = color.set(this.flash.paint).clone();
      this.sky.visible = this.town.root.visible = this.shades.visible = false;
      this.renderer.render(this.scene, this.camera);
      this.sky.visible = this.town.root.visible = this.shades.visible = true;
      this.scene.overrideMaterial = null;
      this.scene.background = background;
      return;
    }
    this.renderer.render(this.scene, this.camera);
  }

  private pose(actor: Actor, p: Player, id: number, state: HeroesState, ahead: number, time: number, dt: number, own: boolean): void {
    const { holder, figure, giant, cape, beams } = actor;
    const ghost = isGhost(state, p);
    const fresh = p.how === 'fly' && state.phase === 'play' && state.tick < p.safe;
    actor.was.copy(holder.position);
    this.copy(actor, p, id, state, ahead, time, dt);
    const grown = state.phase === 'play' && isBig(state, p) ? RULES.giant.size : 1;
    actor.size += (grown - actor.size) * soft(dt, 9);
    figure.root.scale.setScalar(SCALE * actor.size);
    figure.root.position.y = -FEET * actor.size;
    if (actor.life !== p.life) {
      actor.life = p.life;
      actor.off = null;
    }
    if (p.how === 'gone') {
      const { off } = actor;
      holder.visible = cape.mesh.visible = Boolean(off && off.time < 1.5);
      for (const beam of beams) beam.visible = false;
      if (!off) return;
      const before = off.time;
      off.time += dt;
      holder.position.copy(off.from).addScaledVector(off.way, off.time * 150);
      actor.spin += dt * 14;
      holder.quaternion.setFromUnitVectors(UP, off.way).multiply(turn.setFromAxisAngle(new THREE.Vector3(1, 0, 0), actor.spin));
      // Na końcu zostaje gwiazdka na niebie.
      if (before < 1.45 && off.time >= 1.45) {
        this.star(holder.position, 13);
        this.wave(holder.position, UP, 20, 0.5);
      }
      this.wear(actor, time, dt);
      return;
    }
    holder.visible = cape.mesh.visible = !fresh || Math.floor(state.tick / 6) % 2 === 0;
    figure.root.visible = !ghost;
    at({ x: p.x + p.vx * ahead, y: p.y + p.vy * ahead, z: Math.max(p.z + p.vz * ahead, FEET * actor.size) }, holder.position);
    // Kto wleciał w kamerę, zasłoniłby cały ekran.
    if (!own && holder.position.distanceTo(this.camera.position) < 4.6) holder.visible = cape.mesh.visible = false;
    const speed = Math.hypot(p.vx, p.vy, p.vz);
    const grounded = p.z < RULES.field.ground + 0.15;
    const yaw = Math.atan2(p.ax, -p.ay);
    turn.setFromAxisAngle(UP, yaw);
    const quick = p.how === 'drop' || isDashing(state, p) || isRunning(state, p) || state.tick < p.lunge;
    const cannon = has(state, p, BALL) && p.how === 'fly';
    if (p.how === 'flung' || cannon) {
      actor.spin += dt * (4 + speed * 8);
      actor.tilt.setFromUnitVectors(UP, at({ x: p.vx, y: p.vy, z: p.vz }).normalize()).multiply(lean.setFromAxisAngle(new THREE.Vector3(1, 0, 0), actor.spin));
      holder.quaternion.slerp(actor.tilt, soft(dt, 20));
    } else if (p.how === 'down') {
      holder.quaternion.slerp(actor.tilt.copy(turn).multiply(lean.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)), soft(dt, 14));
      holder.position.y = 0.75;
    } else {
      // Leci głową naprzód, tym bardziej poziomo, im szybciej.
      const flat = Math.hypot(p.vx, p.vy);
      const tilt = grounded && speed < 0.3 ? 0 : Math.min(1.45, (speed / RULES.fly.speed) * (quick ? 1.5 : 0.72));
      actor.tilt.copy(turn);
      if (speed > 0.03 && tilt > 0) {
        const axis = flat > 0.01 ? new THREE.Vector3(-p.vy / flat, 0, -p.vx / flat).negate() : new THREE.Vector3(1, 0, 0);
        const forward = new THREE.Vector3(p.vx, 0, -p.vy).normalize();
        axis.crossVectors(UP, forward);
        const climb = Math.atan2(p.vz, flat);
        if (axis.lengthSq() > 0.01) actor.tilt.premultiply(lean.setFromAxisAngle(axis.normalize(), Math.max(0, tilt - climb * Math.min(1, tilt))));
      }
      holder.quaternion.slerp(actor.tilt, soft(dt, quick ? 22 : 11));
      if (!grounded) holder.position.y += Math.sin(time / 420 + id * 1.7) * 0.14 * Math.max(0, 1 - speed * 3);
    }
    const walk = grounded && p.how === 'fly' ? speed * 26 : 0;
    figure.pose({ loaded: false, speed: walk, sideSpeed: 0, slope: 0, charging: false, stunned: state.tick < p.stun || p.how === 'flung', stack: [], time: time + id * 300, dt });
    if (!grounded || p.how !== 'fly') {
      // W powietrzu nogi zwisają albo ciągną się z tyłu.
      const kick = p.how === 'flung' ? Math.sin(time / 60) * 0.8 : 0.12 + Math.min(0.35, speed * 0.6);
      figure.root.children.slice(0, 2).forEach((leg, i) => (leg.rotation.x = kick * (i ? 1 : p.how === 'flung' ? -1 : 0.55) + Math.sin(time / 380 + i) * 0.08));
    }
    this.punch(actor, state, p, time, quick);

    const power = powerOf(state, p);
    const winding = power === FIST && state.tick < p.on;
    const struck = power === FIST && state.tick >= p.on && state.tick - p.on < 14;
    giant.visible = (winding || struck) && p.how === 'fly';
    if (giant.visible) {
      const t = winding ? 1 - (p.on - state.tick) / RULES.fist.windup : 1;
      const out = struck ? 1 + (state.tick - p.on) * 0.75 : -1.4 * t;
      giant.scale.setScalar(0.4 + t * 2.3);
      giant.quaternion.copy(holder.quaternion).invert().multiply(aimed(p));
      giant.position.copy(at({ x: p.ax, y: p.ay, z: p.az }).multiplyScalar(out).add(new THREE.Vector3(0, 0.8, 0)).applyQuaternion(holder.quaternion.clone().invert()));
    }
    // Laser: dwa promienie i jasny środek, od oczu do tego, w co trafił.
    const lasing = power === LASER && state.tick - p.on < 2 && p.how === 'fly';
    beams.forEach((beam, i) => {
      beam.visible = lasing;
      if (!lasing) return;
      const right = new THREE.Vector3(p.ay, 0, p.ax).normalize();
      const eyes = holder.position.clone().addScaledVector(right, i === 2 ? 0 : i ? 0.24 : -0.24).add(new THREE.Vector3(0, 1.15, 0));
      const end = holder.position.clone().addScaledVector(at({ x: p.ax, y: p.ay, z: p.az }), p.reach);
      beam.position.copy(eyes);
      beam.lookAt(end);
      const wide = (i === 2 ? 0.1 : 0.2) + Math.random() * 0.06;
      beam.scale.set(wide, wide, eyes.distanceTo(end));
      if (i === 2) for (let k = 0; k < 2; k++) this.puff(end, k ? '#ffb52e' : '#ff4a2e', 0.6, 12, 0.35, { kind: 'glow', up: 9, fall: 14 });
    });
    const held = has(state, p, ARMS) && p.how === 'fly' ? state.players.findIndex((q) => q.tow === id) : -1;
    actor.rubber.forEach((arm, i) => {
      arm.visible = held >= 0 && !p.twins;
      if (!arm.visible) return;
      const to = this.actors[held]!.holder.position;
      const right = new THREE.Vector3(p.ay, 0, p.ax).normalize().multiplyScalar(i ? 0.75 : -0.75);
      arm.position.copy(holder.position).add(right).add(new THREE.Vector3(0, 0.5, 0));
      const end = to.clone().addScaledVector(right, 0.9).add(new THREE.Vector3(0, 0.4 + Math.sin(time / 50 + i * 2) * 0.12, 0));
      arm.lookAt(end);
      const far = arm.position.distanceTo(end);
      // Im dalej, tym cieńsza, jak guma.
      const thick = Math.max(0.16, 0.4 - far * 0.012);
      arm.children[0]!.scale.set(thick, thick, far);
      arm.children[1]!.position.z = far;
    });
    if (cannon) for (let i = 0; i < 3; i++) this.puff(holder.position.clone().add(new THREE.Vector3(rand(1.4), rand(1.4), rand(1.4))), ['#59606e', '#ffb52e', '#d8cfc4'][i]!, 1.1, 2, 0.5, { kind: i === 1 ? 'glow' : 'dust', fall: -2 });
    if (has(state, p, REGROW) && Math.random() < 0.3) this.puff(holder.position.clone().add(new THREE.Vector3(rand(1), 0.6, rand(1))), '#c8141f', 0.24, 4, 0.8, { up: 5, fall: 24, grow: 0, kind: 'blood' });
    if (state.tick < p.bonus || (p.charge > 0 && Math.random() < 0.7)) this.puff(holder.position.clone().add(new THREE.Vector3(rand(2.6), rand(2.4), rand(2.6))), state.tick < p.bonus ? '#a06af0' : p.charge >= RULES.heavy.most ? '#ff5a2e' : '#ffd353', 0.25 + p.charge * 0.006, 3, 0.35, { kind: 'glow', fall: -8, up: 4 });
    if (isRunning(state, p)) for (let i = 0; i < 3; i++) this.puff(holder.position.clone().add(new THREE.Vector3(rand(1.6), rand(2.4), rand(1.6))), i ? '#ffe14d' : '#ffffff', 0.7, 2, 0.32, { kind: 'glow', fall: 0 });
    if (p.how === 'drop') for (let i = 0; i < 3; i++) this.puff(holder.position.clone().add(new THREE.Vector3(rand(2), 1.6, rand(2))), ['#ffef9a', '#ffb52e', '#ff5a2e'][i]!, 1.5, 3, 0.45, { kind: 'glow', fall: -18 });
    if (p.how === 'flung' && speed > 0.6 && Math.random() < 0.8) this.puff(holder.position, '#ffffff', 0.55, 2, 0.35, { fall: 0 });
    if (p.tow >= 0 && state.tick % 4 === 0) this.wave(holder.position, at({ x: p.vx, y: p.vy, z: p.vz }).normalize(), 2.6, 0.25, '#ff5a7a');
    if (Math.abs(holder.position.x - actor.was.x) + Math.abs(holder.position.z - actor.was.z) > 9) this.shift(actor, holder.position);
    this.wear(actor, time, dt);
  }

  /** Kopie z Rozdwojenia: ten sam generał, w tej samej pozie, trochę dalej. */
  private copy(actor: Actor, p: Player, id: number, state: HeroesState, ahead: number, time: number, dt: number): void {
    for (const k of [1, 2]) {
      const spot = p.twins && state.phase === 'play' ? twinAt(state, p, k) : null;
      if (spot && !actor.twins[k - 1]) while (actor.twins.length < k) actor.twins.push(this.make(actor.general, actor.seat));
      const twin = actor.twins[k - 1];
      if (!twin) continue;
      if (spot) this.pose(twin, { ...p, ...spot, twins: 0 }, id, state, ahead, time + k * 170, dt, false);
      else twin.holder.visible = twin.cape.mesh.visible = false;
    }
  }

  /** Kawały domów i auta: nad głową rzucającego albo w locie. */
  private props(state: HeroesState, ahead: number, time: number): void {
    for (const thing of this.things) thing.used = false;
    for (const { by, car, paint, go, x, y, z, vx, vy, vz } of state.phase === 'play' ? state.thrown : []) {
      const key = `${car}:${paint}`;
      let thing = this.things.find((one) => !one.used && one.key === key);
      if (!thing) {
        const root = thingModel(car, paint);
        outline(root, 0.07);
        this.scene.add(root);
        this.things.push((thing = { key, root, used: false }));
      }
      thing.used = true;
      if (state.tick < go) thing.root.position.copy(this.actors[by]!.holder.position).add(new THREE.Vector3(0, RULES.toss.high * 0.86, 0));
      else at({ x: x + vx * ahead, y: y + vy * ahead, z: z + vz * ahead }, thing.root.position);
      const grow = Math.min(1, 0.3 + (state.tick - go + RULES.toss.windup) / 9);
      thing.root.scale.setScalar(grow);
      thing.root.rotation.set(state.tick < go ? 0 : (state.tick + ahead - go) * 0.16, by + time / 900, state.tick < go ? Math.sin(time / 60) * 0.06 : 0.3);
      if (state.tick >= go) this.puff(thing.root.position, '#efe6da', 0.9, 2, 0.4, { fall: 0 });
    }
    for (const { root, used } of this.things) root.visible = used;
  }

  private shift(actor: Actor, to: THREE.Vector3): void {
    actor.cape.reset(to.clone().add(new THREE.Vector3(0, 1.4, 0)));
  }

  /** Ręce: na zmianę prawa i lewa, przy zrywie obie do przodu, a przy ładowaniu prawa daleko w tył. */
  private punch(actor: Actor, state: HeroesState, p: Player, time: number, quick: boolean): void {
    const { fists, arm } = actor;
    if (p.swung !== actor.swung) {
      actor.swung = p.swung;
      actor.left = !actor.left;
    }
    const { club, stump, rubber } = actor;
    const torn = has(state, p, REGROW);
    const lifting = state.thrown.some((thing) => state.tick < thing.go && state.players[thing.by] === p);
    if (torn) actor.left = true;
    club.visible = torn;
    stump.visible = torn && p.until - state.tick > 70;
    const t = state.tick - p.swung;
    const out = t < 14 ? Math.sin(Math.min(1, t / 5) * (Math.PI / 2)) * (t < 6 ? 1 : 1 - (t - 6) / 8) : 0;
    const charging = p.charge > 0;
    const fly = quick && t >= 14 && p.how === 'fly';
    const right = fists[0];
    const left = fists[1];
    right.visible = !torn && ((out > 0 && !actor.left) || charging || fly || lifting || p.how === 'drop');
    left.visible = (out > 0 && actor.left) || torn || lifting || p.how === 'drop';
    arm.visible = !right.visible && !stump.visible && !rubber[0]!.visible;
    // Nowa ręka rośnie w ostatniej sekundzie.
    arm.scale.setScalar(torn ? Math.max(0.1, 1 - (p.until - state.tick) / 70) : 1);
    if (charging) {
      const k = p.charge / RULES.heavy.most;
      right.scale.set(1 + k * 0.9, 1 + k * 0.9, 0.7 + k * 0.25);
      right.rotation.set(-0.5, Math.PI + 0.5, Math.sin(time / 20) * 0.12 * k);
      return;
    }
    const pose = (fist: THREE.Group, side: number) => {
      if (lifting) {
        fist.scale.set(1.2, 1.2, 1.3);
        fist.rotation.set(-1.5, side * 0.2, 0);
        return;
      }
      if (torn) {
        // Pałką macha się z góry na dół.
        fist.scale.setScalar(1.1);
        fist.rotation.set(-1.1 + out * 1.5 + Math.sin(time / 260) * 0.08, -0.25, 0);
        return;
      }
      const over = fly || p.how === 'drop';
      fist.scale.set(1.15, 1.15, over ? 1.05 : 0.5 + out * (p.blow > 0 ? 1.4 : 0.95));
      // Tułów leci poziomo, więc „do przodu” to dla niego w górę.
      fist.rotation.set(over ? -1.35 : -0.15 - (quick ? 1.1 : 0), side * -0.12, 0);
    };
    pose(right, -1);
    pose(left, 1);
  }

  private wear(actor: Actor, time: number, dt: number): void {
    const { holder, cape, figure } = actor;
    holder.updateMatrixWorld();
    const upper = figure.root.getObjectByName('hat')!.parent!;
    const point = (x: number) => upper.localToWorld(new THREE.Vector3(x, 1.41, -0.26));
    const back = new THREE.Vector3(0, 0, -1).transformDirection(upper.matrixWorld);
    cape.update(point(-0.55), point(0.55), back, time, dt, SCALE * actor.size);
  }

  /** Kamera zza pleców. Gdy generała nie ma, patrzy, jak odlatuje, a potem wraca z nim z nieba. */
  private shoot(state: HeroesState, eye: number, dt: number, time: number): void {
    const { camera, gaze } = this;
    const p = state.players[eye];
    const watching = !p || state.phase === 'pick' || state.phase === 'rest' || state.phase === 'over';
    let fov = FOV;
    if (watching) {
      // Menu i wybór mocy: powolny lot dookoła miasteczka.
      const a = time / 9000;
      this.eye.set(Math.sin(a) * 82, 40 + Math.sin(time / 5200) * 8, Math.cos(a) * 82);
      this.look.set(0, 11, 0);
      this.riding = '';
    } else {
      const actor = this.actors[eye]!;
      const spot = actor.holder.position;
      const key = `${eye}:${p.life}`;
      const cut = this.riding !== key;
      this.riding = key;
      const way = at(this.way);
      if (cut) gaze.copy(way);
      gaze.lerp(way, soft(dt, 26)).normalize();
      if (p.how === 'gone') {
        const { off } = actor;
        if (off && off.time < 1.5) {
          this.look.lerp(spot, soft(dt, 9));
        } else {
          this.eye.lerp(new THREE.Vector3(0, 118, 30), soft(dt, 2.4));
          this.look.lerp(new THREE.Vector3(0, 0, 0), soft(dt, 4));
        }
      } else if (p.how === 'drop') {
        const flat = new THREE.Vector3(way.x, 0, way.z).normalize();
        this.eye.lerp(spot.clone().addScaledVector(flat, -9).add(new THREE.Vector3(0, 17, 0)), cut ? 1 : soft(dt, 14));
        this.look.lerp(spot.clone().addScaledVector(flat, 5).add(new THREE.Vector3(0, -22, 0)), cut ? 1 : soft(dt, 14));
      } else {
        const right = new THREE.Vector3(-gaze.z, 0, gaze.x).normalize();
        const big = 1 + (actor.size - 1) * 0.55;
        const head = spot.clone().add(new THREE.Vector3(0, 2.3 * big, 0)).addScaledVector(right, 2.4 * big);
        const back = gaze.clone().negate();
        const wall = rayTown(state, { x: head.x, y: -head.z, z: head.y }, { x: back.x, y: -back.z, z: back.y }, 10.5 * big);
        const far = Math.max(1.2, wall ? wall.far - 0.7 : 9.8 * big);
        // Przyciśnięty do ściany generał zasłoniłby wszystko, więc na ten czas znika.
        if (far < 3.6) actor.figure.root.visible = false;
        const want = head.clone().addScaledVector(back, far);
        want.y = Math.max(0.7, want.y);
        // W locie po ciosie kamera zostaje trochę z tyłu, żeby było widać, jak daleko się leci.
        const pace = cut ? 1 : p.how === 'flung' ? soft(dt, 11) : soft(dt, 32);
        this.eye.lerp(want, pace);
        this.look.lerp(head.clone().addScaledVector(gaze, 40), cut ? 1 : soft(dt, p.how === 'flung' ? 14 : 40));
        fov += Math.min(20, Math.max(0, Math.hypot(p.vx, p.vy, p.vz) - 0.45) * 15) - (p.charge / RULES.heavy.most) * 7;
      }
    }
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const jolt = this.calm ? 0 : this.shake * this.shake * 0.7;
    camera.position.copy(this.eye).add(new THREE.Vector3(rand(jolt), rand(jolt), rand(jolt)));
    camera.lookAt(this.look);
    camera.fov += (fov - camera.fov) * soft(dt, 9);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  private particles(state: HeroesState, dt: number): void {
    const counts = { dust: 0, glow: 0, blood: 0 };
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.life -= dt;
      b.v.y -= b.fall * dt;
      b.v.multiplyScalar(1 - dt * (b.kind === 'blood' ? 0.4 : 2));
      b.p.addScaledVector(b.v, dt);
      if (b.kind === 'blood' && b.p.y < 0.1) {
        this.stain(b.p, b.size);
        b.life = 0;
      }
      if (b.life <= 0) {
        this.bits.splice(i, 1);
        continue;
      }
      const mesh = this[b.kind];
      const part = b.life / b.total;
      dummy.position.copy(b.p);
      dummy.rotation.set(i, part * 4, 0);
      // Tuż przed kamerą kłęby maleją, bo zasłoniłyby cały ekran.
      const near = Math.min(1, Math.max(0, b.p.distanceTo(this.camera.position) - 4) / 18);
      dummy.scale.setScalar(b.size * (1 + (1 - part) * b.grow) * Math.min(1, part * 2.4) * near);
      dummy.updateMatrix();
      mesh.setMatrixAt(counts[b.kind], dummy.matrix);
      mesh.setColorAt(counts[b.kind]++, color.set(b.color));
    }
    for (const kind of ['dust', 'glow', 'blood'] as const) finish(this[kind], counts[kind]);

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i]!;
      ring.life -= dt;
      const t = 1 - ring.life / ring.total;
      ring.mesh.scale.setScalar(Math.max(0.01, ring.size * (1 - (1 - t) * (1 - t))));
      (ring.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t * t);
      if (ring.life > 0) continue;
      this.scene.remove(ring.mesh);
      ring.mesh.geometry.dispose();
      this.rings.splice(i, 1);
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const star = this.bursts[i]!;
      star.life -= dt;
      star.root.quaternion.copy(this.camera.quaternion);
      star.root.scale.setScalar(star.size * Math.min(1, (0.2 - star.life) * 14 + 0.3) * Math.min(1, star.root.position.distanceTo(this.camera.position) / 14));
      if (star.life > 0) continue;
      this.scene.remove(star.root);
      this.bursts.splice(i, 1);
    }

    // Cień prosto pod każdym mówi, jak wysoko wisi. Czerwone koło: tu ktoś zaraz spadnie.
    let shades = 0;
    let marks = 0;
    state.players.forEach((p, id) => {
      if (p.how === 'gone' || isGhost(state, p)) return;
      const spot = this.actors[id]!.holder.position;
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(spot.x, 0.06, spot.z);
      dummy.scale.setScalar(1.5 + spot.y * 0.03);
      dummy.updateMatrix();
      this.shades.setMatrixAt(shades++, dummy.matrix);
      if (p.how !== 'drop') return;
      dummy.position.y = 0.12;
      dummy.scale.setScalar(RULES.drop.reach * (1 + Math.sin(state.tick / 4) * 0.05));
      dummy.updateMatrix();
      this.marks.setMatrixAt(marks++, dummy.matrix);
    });
    finish(this.shades, shades);
    finish(this.marks, marks);
  }

  private stain(spot: THREE.Vector3, size: number): void {
    dummy.position.set(spot.x, 0.05 + (this.stains % 7) * 0.004, spot.z);
    dummy.rotation.set(0, spot.x, 0);
    dummy.scale.set(size * 1.5, 1, size * (1 + (this.stains % 3) * 0.4));
    dummy.updateMatrix();
    this.splats.setMatrixAt(this.stains++ % SPLATS, dummy.matrix);
    finish(this.splats, Math.min(SPLATS, this.stains));
  }
}

const SILHOUETTE = new THREE.MeshBasicMaterial({ color: '#17131c', fog: false });

/** Obrót, przy którym +z patrzy tam, gdzie gracz. */
const aimed = (p: Player) => new THREE.Quaternion().setFromUnitVectors(AHEAD, at({ x: p.ax, y: p.ay, z: p.az }).normalize());

/** Własna urwana ręka, trzymana za łokieć. */
function clubModel(sleeve: string, cuff: string): THREE.Group {
  return bake(group(
    limb([0, 0, 0.95], [0.04, 0.1, 1.55], 0.13, sleeve), limb([0.04, 0.1, 1.5], [0, 0.02, 2.1], 0.13, sleeve), limb([0, 0.02, 2.06], [0, 0.01, 2.18], 0.17, cuff),
    put(ball(0.24, '#f7f1e4', 'matte', [1, 0.9, 1.1]), 0, 0, 2.36), ...[-0.12, 0, 0.12].map((x) => limb([x, 0.02, 2.45], [x * 1.5, 0.06, 2.72], 0.05, '#f7f1e4')), put(ball(0.15, '#c8141f'), 0, 0, 0.86),
  ), { vary: 0.02 });
}

function giantFist(sleeve: string, cuff: string): THREE.Group {
  const glove = '#f7f1e4';
  return bake(group(
    limb([0, 0, -1.7], [0, 0, -0.4], 0.34, sleeve), limb([0, 0, -0.5], [0, 0, -0.3], 0.44, cuff), put(ball(0.62, glove, 'matte', [1, 0.95, 1], 2), 0, 0, 0.2),
    ...[-0.36, -0.12, 0.12, 0.36].map((x) => put(ball(0.21, glove, 'matte', [0.8, 1.5, 1], 1), x, 0.05, 0.72)), put(box(0.7, 0.2, 0.3, glove), 0.1, -0.4, 0.6, 0, 0, 0.2),
  ), { vary: 0.02 });
}

function finish(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}
