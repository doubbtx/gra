import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK, WEATHER } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { birdsOf, isTumbling, lateOf } from '../sim/airdrop.ts';
import type { AirdropState, GameEvent, Player } from '../sim/types.ts';
import { flatMesh, landscape, randomFrom } from './ground.ts';
import { canGeometry, canopyModel, circleModel, gooseGeometry, gooseWingGeometry, holeModel, packModel, planeModel, puffGeometry } from './models.ts';

export type Spot = { x: number; y: number; seen: boolean };
type Bit = { p: THREE.Vector3; v: THREE.Vector3; fall: number; grow: number; life: number; total: number; size: number; color: string };
type Man = {
  root: THREE.Group;
  figure: Figure;
  arm: THREE.Object3D | undefined;
  hat: THREE.Object3D | undefined;
  pack: THREE.Object3D;
  canopy: THREE.Group;
  /** Wygładzone: pochylenie, przechył w bok i obrót przy koziołkowaniu. */
  pitch: number;
  roll: number;
  spin: number;
  /** Od 0 do 1: jak bardzo rozwinął się spadochron. */
  spread: number;
  kick: number;
};

/** Generałowie są trochę więksi niż w życiu, bo ogląda się ich z daleka. */
const SIZE = 1.3;
/** Środek ciała nad podeszwami. Wokół niego się obraca. */
const CENTRE = 1;
/** Na brzuchu, z głową w głąb ekranu, i głową w dół. */
const PRONE = 1.45;
const DIVE = 2.55;
const MAX_BITS = 260;
const SPECKS = 110;
/** Bok sześcianu powietrza, który jedzie razem z kamerą. */
const AIR = 70;
const SMOKES = 26;
/** Wszystkie gęsi z kluczy, te na plecach i te, które właśnie odlatują. */
const MAX_GEESE = Math.max(...RULES.geese.flocks) * RULES.geese.birds + RULES.maxPlayers * 3;

const dummy = new THREE.Object3D();
const hinge = new THREE.Object3D();
const held = new THREE.Matrix4();
const perched = new THREE.Matrix4();
const color = new THREE.Color();
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 1, 3600);
  private readonly sun = new THREE.DirectionalLight('#ffffff', 3);
  private readonly fill = new THREE.HemisphereLight('#ffffff', '#ffffff', 1.5);
  private readonly circle = circleModel();
  private readonly mark: THREE.Mesh;
  private readonly plane = planeModel(RULES.maxPlayers * RULES.row + 4);
  private readonly cans: THREE.InstancedMesh;
  private readonly gold: THREE.Mesh;
  private readonly geese: THREE.InstancedMesh;
  private readonly wings: THREE.InstancedMesh;
  private flap = 0;
  /** Gęsi, które ktoś strząsnął: lecą swoją drogą, aż znikną. */
  private readonly strays: { p: THREE.Vector3; way: number; left: number }[] = [];
  private readonly dust: THREE.InstancedMesh;
  private readonly smoke: THREE.InstancedMesh;
  private readonly clouds: THREE.InstancedMesh;
  private readonly specks: THREE.InstancedMesh;
  private readonly speckAt: THREE.Vector3[];
  private readonly deck: THREE.Mesh;
  private readonly bits: Bit[] = [];
  private readonly holes: { root: THREE.Group; hat: THREE.Object3D; since: number }[] = [];
  private men: Man[] = [];
  private cast: readonly number[] = [];
  private jump = -1;
  private readonly eye = new THREE.Vector3(0, 40, 60);
  private readonly aim = new THREE.Vector3();
  private readonly looked = new THREE.Vector3();
  /** Z kim jedzie kamera, albo -1, gdy stoi. Wtedy `eye` i `aim` to zwykłe miejsca, a tak liczą się od gracza. */
  private riding = -1;
  private shake = 0;
  private covered = 0;
  private size = { width: 1, height: 1 };
  /** Kiedy samolot zostaje z tyłu. */
  private left = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color();
    this.scene.fog = new THREE.Fog('#ffffff', 500, 2700);
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0006;
    Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 420 });
    this.quality = new Quality(this.renderer, [sun]);

    const plain = () => new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.16 });
    this.cans = new THREE.InstancedMesh(canGeometry(false), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.1 }), 32);
    this.gold = new THREE.Mesh(canGeometry(true), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffb020', emissiveIntensity: 0.25 }));
    const feathers = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.12, side: THREE.DoubleSide });
    this.geese = new THREE.InstancedMesh(gooseGeometry(), feathers, MAX_GEESE);
    this.wings = new THREE.InstancedMesh(gooseWingGeometry(), feathers, MAX_GEESE * 2);
    this.dust = new THREE.InstancedMesh(puffGeometry(), plain(), MAX_BITS);
    this.smoke = new THREE.InstancedMesh(puffGeometry(), plain(), SMOKES);
    this.clouds = cloudMesh();
    this.specks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 1, 0.035), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, fog: false }), SPECKS);
    const random = randomFrom(9);
    this.speckAt = Array.from({ length: SPECKS }, () => new THREE.Vector3(random() * AIR, random() * AIR, random() * AIR));
    for (const mesh of [this.cans, this.geese, this.wings, this.dust, this.smoke, this.specks]) mesh.frustumCulled = false;
    this.dust.setColorAt(0, color);
    for (let i = 0; i < SMOKES; i++) this.smoke.setColorAt(i, color.set(LOOK.smoke).lerp(new THREE.Color('#fff2e0'), (i % 3) * 0.12 + (i / SMOKES) * 0.35));
    this.deck = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#eef3f5', side: THREE.DoubleSide }));
    this.mark = flatMesh(new THREE.RingGeometry(1.5, 2, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, fog: false }), 40);
    this.scene.add(sun, sun.target, this.fill, landscape(), this.circle, this.mark, this.plane.root, this.cans, this.gold, this.geese, this.wings, this.dust, this.smoke, this.clouds, this.specks, this.deck);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[], state: AirdropState): void {
    this.art.refresh();
    for (const man of this.men) this.scene.remove(man.root);
    this.cast = cast;
    this.men = cast.map((general, id) => {
      const root = new THREE.Group();
      const figure = new Figure(this.art, general, false);
      figure.root.position.y = -CENTRE;
      const pack = packModel(state.players[id]!.rated);
      pack.position.y = -CENTRE;
      const canopy = canopyModel(general, state.players[id]!.rated);
      canopy.position.y -= CENTRE;
      const lean = new THREE.Group();
      lean.add(figure.root, pack);
      root.add(lean, canopy);
      root.scale.setScalar(SIZE);
      this.scene.add(root);
      return { root, figure, arm: figure.root.getObjectByName('arm'), hat: figure.root.getObjectByName('hat'), pack, canopy, pitch: 0, roll: 0, spin: 0, spread: 0, kick: 0 };
    });
    this.jump = -1;
    this.bits.length = 0;
  }

  /** Nowy skok: inna pora dnia, inne miejsce koła, a dziury z poprzedniego ktoś już zasypał. */
  private board(state: AirdropState): void {
    this.jump = state.jump;
    this.left = 0;
    const look = WEATHER[state.jump % WEATHER.length]!;
    (this.scene.background as THREE.Color).set(look.sky);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(look.haze);
    this.sun.color.set(look.sun);
    this.sun.intensity = look.power;
    this.fill.color.set(look.fill);
    this.fill.groundColor.set(look.ground);
    this.fill.intensity = look.fillPower;
    this.renderer.toneMappingExposure = look.exposure;
    this.circle.position.set(state.spot.x, 0, state.spot.y);
    this.deck.visible = look.deck !== null;
    this.deck.position.y = look.deck ?? 0;
    for (const { root, hat } of this.holes) this.scene.remove(root, hat);
    this.holes.length = 0;
    this.strays.length = 0;
    for (const man of this.men) Object.assign(man, { pitch: 0, roll: 0, spin: 0, spread: 0, kick: 0 });
  }

  onEvents(events: readonly GameEvent[], state: AirdropState, human: number, now: number): void {
    if (this.jump !== state.jump) this.board(state);
    for (const e of events) {
      if (e.type === 'jump') this.left = now;
      if (e.type === 'can') {
        for (let i = 0; i < 9; i++) this.puff(e.x, e.z, e.y, e.worth > 1 ? LOOK.gold : LOOK.white, 0.5, 7, 0.5);
      }
      if (e.type === 'kick') {
        this.men[e.player]!.kick = 1;
        const p = state.players[e.whom]!;
        for (let i = 0; i < 6; i++) this.puff(p.x, p.z, p.y, LOOK.white, 0.4, 9, 0.35);
        if (e.whom === human) this.shake = 1;
      }
      if (e.type === 'goose' || e.type === 'peck' || e.type === 'shoo') {
        const p = state.players[e.player]!;
        for (let i = 0; i < (e.type === 'peck' ? 4 : 10); i++) this.puff(p.x, p.z + 1, p.y, i % 3 ? '#fbf7ee' : '#8f8a86', 0.28, 6, 0.8);
        if (e.type === 'goose' && e.player === human) this.shake = Math.max(this.shake, 0.6);
        if (e.type === 'shoo') this.strays.push({ p: new THREE.Vector3(p.x, p.z + 1.4, p.y), way: Math.random() * Math.PI * 2, left: 2.4 });
      }
      if (e.type === 'swing') this.men[e.player]!.kick = 1;
      if (e.type === 'land') {
        const p = state.players[e.player]!;
        for (let i = 0; i < 8; i++) this.puff(p.x, 0.4, p.y, '#cdb27a', 0.7, 4, 0.7);
      }
      if (e.type === 'crash') this.dig(state.players[e.player]!, e.player, now);
    }
  }

  private dig(p: Player, player: number, now: number): void {
    const root = holeModel();
    root.position.set(p.x, 0, p.y);
    const hat = this.art.hats[this.cast[player]!]!.clone();
    hat.scale.setScalar(SIZE * 1.15);
    this.scene.add(root, hat);
    this.holes.push({ root, hat, since: now });
    for (let i = 0; i < 34; i++) this.puff(p.x, 0.6, p.y, i % 3 ? LOOK.dirt : '#cdb27a', 1.5, 15, 1.2, 14);
    this.shake = Math.max(this.shake, 0.6);
  }

  private puff(x: number, y: number, z: number, paint: string, size: number, speed: number, life: number, up = 3): void {
    if (this.bits.length >= MAX_BITS) this.bits.shift();
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    this.bits.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(Math.cos(a) * v, Math.random() * up, Math.sin(a) * v), fall: 9, grow: 0.6, life, total: life, size: size * (0.6 + Math.random() * 0.8), color: paint });
  }

  /** Gdzie na ekranie jest miejsce w powietrzu albo na ziemi. */
  spot(x: number, y: number, z: number): Spot {
    const v = new THREE.Vector3(x, z, y).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, seen: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
  }

  /** Czy z miejsca kamery widać ziemię, czy zasłaniają ją chmury. */
  get above(): boolean {
    return this.deck.visible && this.camera.position.y > this.deck.position.y;
  }

  render({ state, alpha, time, dt, eye, winner, covered }: Look<AirdropState>): void {
    if (this.jump !== state.jump) this.board(state);
    const ahead = state.phase === 'fall' ? alpha / 60 : 0;
    const spots = state.players.map((p) => new THREE.Vector3(p.x + p.vx * ahead, Math.max(0, p.z - p.fall * ahead), p.y + p.vy * ahead));
    state.players.forEach((p, id) => this.pose(this.men[id]!, p, spots[id]!, state, id, time, dt, winner));
    this.fly(state, time, dt);
    this.honk(state, time, dt, ahead);
    this.lights(state, spots, eye);
    this.shoot(state, spots, eye, winner, covered, time, dt);
    this.air(state);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private pose(man: Man, p: Player, at: THREE.Vector3, state: AirdropState, id: number, time: number, dt: number, winner: number): void {
    const { root, figure, canopy, pack } = man;
    const lean = figure.root.parent!;
    const champion = winner === id;
    root.visible = champion || (winner < 0 && !(p.how === 'down' && p.crashed));
    if (!root.visible) return;
    const flying = p.how === 'air' && !champion;
    const tumbling = flying && isTumbling(state, p);
    const k = soft(dt, 7);
    man.pitch += ((flying ? (p.diving ? DIVE : PRONE) : 0) - man.pitch) * k;
    man.roll += ((flying ? -p.vx * 0.028 : p.how === 'chute' ? -p.vx * 0.03 : 0) - man.roll) * k;
    man.spin = tumbling ? man.spin + dt * 13 : man.spin * Math.exp(-dt * 6);
    man.kick = Math.max(0, man.kick - dt * 3.5);
    const hanging = p.how === 'chute' && !champion;
    const late = lateOf(p);
    const opened = hanging ? Math.min(1, Math.max(0, state.tick - p.openTick - late * 0.35) / 26) : 0;
    man.spread += ((hanging ? opened : 0) - man.spread) * soft(dt, hanging ? 16 : 5);

    // Na ziemi i na skrzydle stoi, w powietrzu obraca się wokół środka ciała.
    root.position.copy(champion ? new THREE.Vector3(state.spot.x, 0, state.spot.y) : at);
    root.position.y += CENTRE * SIZE;
    if (flying) root.position.y -= CENTRE * SIZE * 0.4 * Math.min(1, man.pitch / PRONE);
    const facing = p.how === 'wing' || champion ? 0 : p.how === 'down' ? 0.4 * (id - 3) : Math.PI - Math.max(-0.7, Math.min(0.7, p.vx * 0.03));
    lean.rotation.order = 'YXZ';
    lean.rotation.set(man.pitch + man.spin, facing, man.roll + man.spin * 0.4 + (hanging ? Math.sin(time / 420 + id) * 0.07 : 0));
    const bounce = champion || (p.how === 'down' && p.inside && state.phase !== 'over') ? Math.abs(Math.sin(time / 190 + id)) * 0.45 : 0;
    lean.position.y = bounce;
    figure.pose({ loaded: false, speed: flying ? 2.2 : 0, sideSpeed: 0, slope: 0, charging: false, stunned: tumbling, stack: [], time: time + id * 300, dt });
    if (man.arm) {
      // Jedna pięść do przodu, jak na plakacie. Przy nurkowaniu ręka idzie wzdłuż ciała, a przy kopniaku na bok.
      const reach = p.tugWhom >= 0 ? -1.9 + Math.sin(time / 45) * 0.4 : flying ? (p.diving ? 0.2 : -2.5 + Math.sin(time / 130 + id) * 0.12) : hanging ? -2.7 : bounce > 0 ? -2.6 : 0;
      man.arm.rotation.x = reach;
    }
    if (man.kick > 0 && flying) lean.rotation.z += Math.sin(man.kick * Math.PI) * 1.5;
    pack.visible = !hanging && p.how !== 'down' && !champion;
    // Na ziemi czasza opada za plecy i znika.
    canopy.visible = man.spread > 0.03;
    const open = man.spread;
    canopy.scale.set(0.12 + 0.88 * open, 0.5 + 0.5 * Math.min(1, open * 1.6), 0.12 + 0.88 * open);
    canopy.rotation.set(-p.vy * 0.018 + (p.how === 'down' ? (1 - open) * 1.4 : 0), 0, -p.vx * 0.018 + Math.sin(time / 520 + id) * 0.04);
  }

  private fly(state: AirdropState, time: number, dt: number): void {
    const { root, prop } = this.plane;
    const gone = this.left && state.phase !== 'ready' ? (time - this.left) / 1000 : 0;
    root.visible = state.phase === 'ready' || gone < 7;
    root.position.set(0, RULES.from + 0.1 + gone * gone * 3 + Math.sin(time / 700) * 0.12, RULES.before - 0.2 - gone * 46);
    root.rotation.set(-gone * 0.05, 0, Math.sin(time / 900) * 0.012 + gone * 0.05);
    prop.rotation.z += dt * 38;

    let n = 0;
    let gold = false;
    for (const can of state.cans) {
      if (can.by >= 0) continue;
      const turn = time / 900 + can.x;
      if (can.worth > 1) {
        this.gold.position.set(can.x, can.z, can.y);
        this.gold.rotation.y = turn;
        gold = true;
        continue;
      }
      dummy.position.set(can.x, can.z, can.y);
      dummy.rotation.set(0, turn, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.cans.setMatrixAt(n++, dummy.matrix);
    }
    this.gold.visible = gold;
    this.cans.count = n;
    this.cans.instanceMatrix.needsUpdate = true;

    const { blows, x: windX, y: windY } = this.breeze(state);
    for (let i = 0; i < SMOKES; i++) {
      const t = (time / 5200 + i / SMOKES) % 1;
      const size = 0.8 + t * 6;
      // Świeca stoi na brzegu koła, żeby nie zasłaniać środka. Dym kładzie się tak, jak wieje.
      const [bx, by] = [windX * RULES.circle.radius + windX * 2, windY * RULES.circle.radius + windY * 2];
      const lean = t * t * (30 + blows * 7);
      dummy.position.set(state.spot.x + bx + windX * lean + Math.sin(i * 2.1) * t * 3, 0.6 + t * (44 - blows * 2.4), state.spot.y + by + windY * lean + Math.cos(i * 1.7) * t * 3);
      dummy.rotation.set(i, t * 3, i * 2);
      dummy.scale.setScalar(size * Math.min(1, (1 - t) * 4));
      dummy.updateMatrix();
      this.smoke.setMatrixAt(i, dummy.matrix);
    }
    this.smoke.instanceMatrix.needsUpdate = true;

    for (const hole of this.holes) {
      // Czapka spada wolniej od właściciela i ląduje na dziurze.
      const t = Math.min(1, (time - hole.since) / 1900);
      hole.hat.position.set(hole.root.position.x + Math.sin(t * 9) * (1 - t) * 2.4, 0.15 + (1 - t) * (1 - t) * 15, hole.root.position.z - 2.6 + Math.cos(t * 7) * (1 - t) * 1.6);
      hole.hat.rotation.set(Math.sin(t * 8) * (1 - t) * 0.8, t * 5, Math.cos(t * 10) * (1 - t) * 0.8);
    }

    let count = 0;
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.life -= dt;
      if (b.life <= 0) {
        this.bits.splice(i, 1);
        continue;
      }
      b.v.y -= b.fall * dt;
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < 0.2) b.p.y = 0.2;
      const part = b.life / b.total;
      dummy.position.copy(b.p);
      dummy.rotation.set(i, b.life * 4, 0);
      dummy.scale.setScalar(b.size * (1 + (1 - part) * b.grow) * Math.min(1, part * 2.5));
      dummy.updateMatrix();
      this.dust.setMatrixAt(count, dummy.matrix);
      this.dust.setColorAt(count++, color.set(b.color));
    }
    this.dust.count = count;
    this.dust.instanceMatrix.needsUpdate = true;
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true;
  }

  /** Jak mocno i dokąd wieje. Gdy nie wieje, dym i tak odchodzi trochę w prawo. */
  private breeze(state: AirdropState): { blows: number; x: number; y: number } {
    const blows = Math.hypot(state.wind.x, state.wind.y);
    return blows ? { blows, x: state.wind.x / blows, y: state.wind.y / blows } : { blows, x: 0.96, y: -0.28 };
  }

  /** Klucze, gęsi na plecach i te strząśnięte. Skrzydła machają każda w swoim rytmie. */
  private honk(state: AirdropState, time: number, dt: number, ahead: number): void {
    let n = 0;
    this.flap += dt * 9;
    const put = (at: THREE.Matrix4, beat: number) => {
      if (n >= MAX_GEESE) return;
      this.geese.setMatrixAt(n, at);
      for (const side of [1, -1]) {
        hinge.position.set(side * 0.36, 0.16, -0.1);
        hinge.rotation.set(0, 0, side * beat);
        hinge.scale.set(side, 1, 1);
        hinge.updateMatrix();
        this.wings.setMatrixAt(n * 2 + (side > 0 ? 0 : 1), held.multiplyMatrices(at, hinge.matrix));
      }
      n++;
    };
    if (state.phase !== 'show' && state.phase !== 'over') {
      state.flocks.forEach((flock, f) => {
        const facing = Math.atan2(-flock.vx, -flock.vy);
        birdsOf(flock).forEach((bird, i) => {
          if (flock.gone[i]) return;
          dummy.position.set(bird.x + flock.vx * ahead, flock.z + Math.sin(this.flap * 0.4 + i * 2 + f) * 0.5, bird.y + flock.vy * ahead);
          dummy.rotation.set(0, facing, 0);
          dummy.scale.setScalar(1.35);
          dummy.updateMatrix();
          put(dummy.matrix, Math.sin(this.flap + i * 0.9 + f) * 0.7);
        });
      });
    }
    state.players.forEach((p, id) => {
      const man = this.men[id]!;
      if (p.goose < 0 || !man.root.visible || p.how === 'down') return;
      // Siedzi na plecaku, trzyma się linek i dziobie generała w głowę.
      const lean = man.figure.root.parent!;
      lean.updateWorldMatrix(true, false);
      dummy.position.set(0, 0.35 + Math.max(0, Math.sin(time / 90 + id)) * 0.14, -1.28);
      dummy.rotation.set(-Math.PI / 2 + Math.max(0, Math.sin(time / 90 + id)) * 0.3, 0, 0);
      dummy.scale.setScalar(0.95);
      dummy.updateMatrix();
      put(perched.multiplyMatrices(lean.matrixWorld, dummy.matrix), 0.35 + Math.sin(this.flap * 2.4 + id) * 0.8);
    });
    for (let i = this.strays.length - 1; i >= 0; i--) {
      const stray = this.strays[i]!;
      stray.left -= dt;
      if (stray.left <= 0) {
        this.strays.splice(i, 1);
        continue;
      }
      stray.p.x -= Math.sin(stray.way) * dt * 14;
      stray.p.z -= Math.cos(stray.way) * dt * 14;
      stray.p.y -= dt * 20;
      dummy.position.copy(stray.p);
      dummy.rotation.set(0, stray.way, 0);
      dummy.scale.setScalar(Math.min(1.1, stray.left * 2));
      dummy.updateMatrix();
      put(dummy.matrix, Math.sin(this.flap * 2) * 0.9);
    }
    this.geese.count = n;
    this.wings.count = n * 2;
    this.geese.instanceMatrix.needsUpdate = true;
    this.wings.instanceMatrix.needsUpdate = true;
  }

  /** Cienie liczymy tylko tam, gdzie patrzy kamera: wokół gracza w górze i wokół koła na dole. */
  private lights(state: AirdropState, spots: readonly THREE.Vector3[], eye: number): void {
    const look = WEATHER[state.jump % WEATHER.length]!;
    const me = spots[eye];
    const p = state.players[eye];
    const target = this.sun.target.position;
    if (state.phase === 'ready') target.set(0, RULES.from, RULES.before);
    else if (me && p!.how === 'air' && p!.z > 130) target.copy(me);
    else target.set(state.spot.x, 0, state.spot.y);
    this.sun.position.set(target.x + look.from[0] * 1.2, target.y + look.from[1] * 1.2, target.z + look.from[2] * 1.2);
  }

  private shoot(state: AirdropState, spots: readonly THREE.Vector3[], eye: number, winner: number, covered: number, time: number, dt: number): void {
    const { camera } = this;
    // Bez człowieka kamera leci z tym, kto jest najniżej i jeszcze nie stoi.
    let who = eye;
    if (who < 0) who = state.players.reduce((best, p, id) => (p.how !== 'down' && (best < 0 || p.z < state.players[best]!.z) ? id : best), -1);
    const p = state.players[who];
    const at = spots[who];
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    let rate = 5;
    let fov = 60;
    if (winner >= 0) {
      const a = 0.35 + Math.sin(time / 4200) * 0.22;
      from.set(state.spot.x + Math.sin(a) * 9.5, 3.4, state.spot.y + Math.cos(a) * 9.5);
      to.set(state.spot.x, 1.9, state.spot.y);
      fov = 46;
    } else if (state.phase === 'ready') {
      const left = (state.phaseEndsAt - state.tick) / RULES.readyTicks;
      const middle = new THREE.Vector3(0, RULES.from + 2, RULES.before);
      // Najpierw oblot przed nosem samolotu, a na końcu nad własną głowę.
      from.set(middle.x - 17 + 26 * (1 - left), middle.y + 2.5 + 3 * (1 - left), middle.z + 23 - 3 * (1 - left));
      to.copy(middle);
      if (at && left < 0.2) {
        from.copy(at).add(new THREE.Vector3(0, 13, 6));
        to.copy(at);
      }
      rate = 3.2;
      fov = 54;
    } else if (p && at && (p.how === 'air' || p.how === 'chute')) {
      if (p.how === 'air') {
        // Prawie prosto z góry: co jest pod środkiem ekranu, na to się spada.
        const back = 1.8;
        from.set(at.x, at.y + 19, at.z + back);
        to.set(at.x, at.y, at.z - 0.2);
        fov = 58 + Math.max(0, p.fall - 40) * 0.5;
        rate = 14;
      } else {
        const low = Math.max(0, 1 - p.z / 60);
        from.set(at.x, at.y + 24 - low * 6, at.z + 13 + low * 5);
        to.set(at.x, Math.max(0, at.y - 5), at.z - 1.5);
        rate = 5;
      }
    } else {
      // Kamera kołysze się po tej stronie koła, po której nie ma dymu.
      const { blows, x, y } = this.breeze(state);
      const a = (blows ? Math.atan2(-x, -y) : -0.7) + Math.sin(time / 7000) * 0.5;
      from.set(state.spot.x + Math.sin(a) * 40, 21, state.spot.y + Math.cos(a) * 40);
      to.set(state.spot.x, 4, state.spot.y);
      rate = 2.2;
    }
    // Kamera goni przesunięcie względem lecącego gracza, a nie jego samego, bo inaczej zostawałaby w górze.
    const riding = at && state.phase === 'fall' && (p!.how === 'air' || p!.how === 'chute') ? who : -1;
    const anchor = riding < 0 ? new THREE.Vector3() : at!;
    if (riding !== this.riding) {
      this.riding = riding;
      this.eye.copy(camera.position).sub(anchor);
      this.aim.copy(this.looked).sub(anchor);
    }
    const k = this.eye.distanceTo(from.clone().sub(anchor)) > 260 ? 1 : soft(dt, rate);
    this.eye.lerp(from.sub(anchor), k);
    this.aim.lerp(to.sub(anchor), k);
    camera.position.copy(this.eye).add(anchor);
    this.looked.copy(this.aim).add(anchor);
    this.shake *= Math.exp(-dt * 5);
    if (!this.calm) {
      const rough = this.shake * 0.7 + (p?.how === 'air' && state.phase === 'fall' ? Math.max(0, p.fall - 46) * 0.004 : 0);
      camera.position.x += Math.sin(time / 21) * rough;
      camera.position.z += Math.cos(time / 17) * rough;
    }
    camera.lookAt(this.looked);
    camera.fov += (fov - camera.fov) * soft(dt, 4);
    this.covered += (covered - this.covered) * soft(dt, 6);
    const { width, height } = this.size;
    if (this.covered > 0.002) camera.setViewOffset(width, height, (-this.covered * width) / 2, 0, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Kółko na ziemi pokazuje, gdzie się wyląduje, a w locie, co jest dokładnie pod spodem.
    this.mark.visible = eye >= 0 && !!p && state.phase === 'fall' && (p.how === 'air' || p.how === 'chute');
    if (this.mark.visible) {
      const time = p!.how === 'chute' ? p!.z / Math.max(8, p!.fall) : 0;
      this.mark.position.set(at!.x + p!.vx * time, 0, at!.z + p!.vy * time);
      this.mark.scale.setScalar(Math.max(0.7, p!.z / 48));
    }
  }

  /** Pyłki w powietrzu. Stoją w miejscu, a świat wokół kamery jest zawinięty, więc zawsze jakieś ją mijają. */
  private air(state: AirdropState): void {
    const { position } = this.camera;
    this.specks.visible = state.phase === 'fall' && position.y > 26;
    if (!this.specks.visible) return;
    // Pyłki niesie wiatr, więc w locie widać, dokąd znosi.
    const [driftX, driftY] = [(state.wind.x * state.tick) / 60, (state.wind.y * state.tick) / 60];
    const wrap = (v: number, c: number) => c + ((((v - c) % AIR) + AIR * 1.5) % AIR) - AIR / 2;
    this.speckAt.forEach((s, i) => {
      dummy.position.set(wrap(s.x + driftX, position.x), wrap(s.y, position.y - AIR * 0.3), wrap(s.z + driftY, position.z));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1.6 + (i % 3), 1);
      dummy.updateMatrix();
      this.specks.setMatrixAt(i, dummy.position.y < 2 ? hidden : dummy.matrix);
    });
    this.specks.instanceMatrix.needsUpdate = true;
  }
}

/** Obłoki dookoła. Nad samym poligonem jest czysto, żeby nikt nie leciał na oślep. */
function cloudMesh(): THREE.InstancedMesh {
  const random = randomFrom(33);
  const heaps = 44;
  const mesh = new THREE.InstancedMesh(puffGeometry(), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35 }), heaps * 5);
  let n = 0;
  for (let i = 0; i < heaps; i++) {
    const a = random() * Math.PI * 2;
    const far = 125 + random() * 700;
    const [x, y, z] = [Math.cos(a) * far, 330 + random() * 520, Math.sin(a) * far];
    for (let k = 0; k < 5; k++) {
      dummy.position.set(x + (k - 2) * 13 + random() * 6, y + random() * 5 - Math.abs(k - 2) * 2, z + (random() - 0.5) * 16);
      dummy.rotation.set(random(), random() * 6, random());
      dummy.scale.set(14 + random() * 7, 7 + random() * 4 - Math.abs(k - 2), 11 + random() * 6);
      dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
  }
  mesh.frustumCulled = false;
  return mesh;
}
