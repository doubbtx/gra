import * as THREE from 'three';
import { landscape } from '../../airdrop/ui/ground.ts';
import { flatMesh } from '../../airdrop/ui/ground.ts';
import { puffGeometry } from '../../airdrop/ui/models.ts';
import type { Look } from '../../game/shell.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Quality } from '../../ui/quality.ts';
import { ENGINE, LEFT, RIGHT, RULES, skyFor, type Sky } from '../data/rules.ts';
import { axesOf, isHidden, isRolling, skyOf, type Vec } from '../sim/planes.ts';
import type { GameEvent, Player, PlanesState } from '../sim/types.ts';
import { airfield } from './airfield.ts';
import { balloonModel, cableModel, cloudModel, gateModel, planeModel, rimModel, type PlaneModel } from './models.ts';

export type Spot = { x: number; y: number; seen: boolean; ahead: boolean };
type Bit = { p: THREE.Vector3; v: THREE.Vector3; fall: number; grow: number; life: number; total: number; size: number; color: string; glow: boolean };
type Loose = { part: THREE.Object3D; v: THREE.Vector3; spin: THREE.Vector3; life: number };
type Trail = { p: THREE.Vector3; power: number }[];
type Craft = PlaneModel & { pilot: Figure; trails: [Trail, Trail]; smoke: number; plane: number };

const MAX_BITS = 420;
const MAX_FIRE = 160;
const MAX_SHOTS = 160;
const TRAIL = 15;
/** Kamera: tak daleko za samolotem, tak wysoko nad nim i na taki punkt przed nim patrzy. */
const BACK = 74;
const ABOVE = 25;
export const AIM = 260;
const FOV = 60;
const ZOOM = 34;

const dummy = new THREE.Object3D();
const color = new THREE.Color();
const basis = new THREE.Matrix4();
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
/** Symulacja ma wysokość w `z`, a scena w `y`. */
const at = (spot: Vec, to = new THREE.Vector3()) => to.set(spot.x, spot.z, -spot.y);

export class World {
  readonly art = new Art();
  calm = false;
  /** Kierunek myszy i przybliżenie. Kamera słucha ich od razu, bez czekania na tick. */
  way: Vec = { x: 0, y: 1, z: 0 };
  zoom = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 2400);
  private readonly sun = new THREE.DirectionalLight('#fff0cf', 2.7);
  private readonly animate: (camera: THREE.Camera, tick: number) => void;
  /** Chmury, balony i kuchnie tego nieba, w którym teraz się lata, a obok brzeg, za którym wieje. */
  private readonly sky = new THREE.Group();
  private shown: Sky | null = null;
  private clouds: THREE.Group[] = [];
  private kitchens: THREE.Group[] = [];
  private readonly dust: THREE.InstancedMesh;
  private readonly fire: THREE.InstancedMesh;
  private readonly tracers: THREE.InstancedMesh;
  private readonly shades: THREE.InstancedMesh;
  private readonly ribbons: THREE.Mesh;
  /** Chmury trochę świecą same, bo od spodu wyglądałyby jak głazy. */
  private readonly fluff = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#dce9f6', emissiveIntensity: 0.42 });
  private readonly bits: Bit[] = [];
  private readonly loose: Loose[] = [];
  private crafts: Craft[] = [];
  private readonly eye = new THREE.Vector3(0, 160, 200);
  private readonly look = new THREE.Vector3(0, 100, 0);
  private readonly gaze = new THREE.Vector3(0, 0, -1);
  private riding = '';
  private shake = 0;
  private lean = 0;
  private size = { width: 1, height: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#97d6f1');
    this.scene.fog = new THREE.Fog('#d3eaf1', 320, 1050);
    const { sun, scene } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.08;
    sun.shadow.bias = -0.0008;
    Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 420 });
    this.quality = new Quality(this.renderer, [sun]);

    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.frustumCulled = false;
      mesh.setColorAt(0, color.set('#ffffff'));
      scene.add(mesh);
      return mesh;
    };
    this.dust = instanced(puffGeometry(), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.14 }), MAX_BITS);
    this.fire = instanced(puffGeometry(), new THREE.MeshBasicMaterial({ fog: false }), MAX_FIRE);
    this.tracers = instanced(new THREE.BoxGeometry(0.75, 0.75, 9), new THREE.MeshBasicMaterial({ fog: false }), MAX_SHOTS);
    this.shades = new THREE.InstancedMesh(shadeGeometry(), flatMesh(shadeGeometry(), new THREE.MeshBasicMaterial({ color: '#2b3320', transparent: true, opacity: 0.34 }), 60).material as THREE.Material, RULES.maxPlayers);
    this.shades.renderOrder = -30;
    this.shades.frustumCulled = false;

    const strip = new THREE.BufferGeometry();
    const most = RULES.maxPlayers * 2 * (TRAIL - 1) * 6;
    strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage));
    strip.setAttribute('color', new THREE.BufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage));
    this.ribbons = new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.ribbons.frustumCulled = false;

    const fill = new THREE.HemisphereLight('#dff0ff', '#b5c7a7', 1.9);
    for (const side of [-1, 1]) {
      const gate = gateModel(RULES.strip.wide, RULES.strip.below + 4);
      gate.position.z = side * RULES.strip.long;
      scene.add(gate);
    }
    scene.add(sun, sun.target, fill, landscape(), this.sky, this.ribbons, this.shades);
    this.animate = airfield(scene);
  }

  /** Wiesza niebo dla tylu osób, ile lata. */
  private hang(sky: Sky): void {
    if (this.shown === sky) return;
    this.shown = sky;
    this.sky.clear();
    this.clouds = sky.clouds.map((spot, i) => {
      const model = cloudModel(i * 3);
      at(spot, model.position);
      model.traverse((o) => o instanceof THREE.Mesh && (o.material = this.fluff));
      return model;
    });
    this.kitchens = sky.kitchens.map((spot) => {
      const model = balloonModel(true);
      at(spot, model.position);
      return model;
    });
    for (const spot of sky.balloons) {
      const balloon = balloonModel(false);
      at(spot, balloon.position);
      const cable = cableModel(spot.z);
      cable.position.set(spot.x, 0, -spot.y);
      this.sky.add(balloon, cable);
    }
    this.sky.add(rimModel(sky.radius + 30), ...this.clouds, ...this.kitchens);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[]): void {
    this.art.refresh();
    this.hang(skyFor(cast.length));
    for (const craft of this.crafts) this.scene.remove(craft.root);
    for (const { part } of this.loose) this.scene.remove(part);
    this.loose.length = this.bits.length = 0;
    this.crafts = cast.map((general) => {
      const model = planeModel(general);
      const pilot = new Figure(this.art, general, false);
      pilot.root.rotation.y = Math.PI;
      pilot.root.position.set(0, -0.6, 2.2);
      pilot.root.scale.setScalar(2.9);
      model.root.add(pilot.root);
      this.scene.add(model.root);
      return { ...model, pilot, trails: [[], []], smoke: 0, plane: 0 };
    });
    this.riding = '';
  }

  onEvents(events: readonly GameEvent[], state: PlanesState, human: number): void {
    for (const e of events) {
      if (!('player' in e)) continue;
      const p = state.players[e.player]!;
      const craft = this.crafts[e.player]!;
      const mine = e.player === human;
      if (e.type === 'hurt') {
        const spot = craft.parts[e.part]!.getWorldPosition(new THREE.Vector3()).add(this.partAt(craft, e.part));
        for (let i = 0; i < 4; i++) this.puff(spot, i % 2 ? '#ffd76a' : '#fff6da', 0.7, 14, 0.28, { glow: true });
        this.puff(spot, '#6f665f', 1.1, 6, 0.6, { up: 4 });
        if (mine) this.shake = Math.max(this.shake, 0.45);
      }
      if (e.type === 'off') this.tear(craft, p, e.part);
      if (e.type === 'down') {
        this.blast(craft.root.position, 1);
        if (mine) this.shake = 1.3;
      }
      if (e.type === 'crash') {
        this.blast(at(p), 1.6, p.z < 14);
        for (const [part] of craft.parts.entries()) if (p.hp[part]) this.tear(craft, p, part, 0.6);
        if (mine) this.shake = 1.5;
      }
      if (e.type === 'drop') for (let i = 0; i < 22; i++) this.puff(at(p), '#fffaf0', 4.5, 16, 1.4, { fall: 0, up: 6, grow: 1.6 });
      if (e.type === 'fix') for (let i = 0; i < 12; i++) this.puff(at(p), i % 2 ? '#ffd353' : '#ffffff', 0.8, 18, 0.6, { glow: true });
      if (e.type === 'spawn') craft.trails = [[], []];
    }
  }

  /** Środek części w układzie sceny, liczony od środka samolotu. */
  private partAt(craft: Craft, part: number): THREE.Vector3 {
    const x = part === LEFT ? -11 : part === RIGHT ? 11 : 0;
    const z = part === ENGINE ? -7 : part === 1 ? 10 : 0;
    return new THREE.Vector3(x, 1.5, z).applyQuaternion(craft.root.quaternion);
  }

  /** Część odrywa się i leci swoją drogą. */
  private tear(craft: Craft, p: Player, part: number, power = 1): void {
    const piece = craft.parts[part]!.clone();
    craft.root.updateMatrixWorld();
    // Środek obrotu ma być w środku kawałka, a nie samolotu.
    const holder = new THREE.Group();
    const centre = this.partAt(craft, part);
    holder.position.copy(craft.root.position).add(centre);
    holder.quaternion.copy(craft.root.quaternion);
    piece.position.copy(centre.clone().applyQuaternion(craft.root.quaternion.clone().invert()).negate());
    holder.add(piece);
    this.scene.add(holder);
    const v = new THREE.Vector3(p.fx, p.fz, -p.fy).multiplyScalar(p.v * 42 * power).add(centre.normalize().multiplyScalar(14)).add(new THREE.Vector3((Math.random() - 0.5) * 16, 10 + Math.random() * 10, (Math.random() - 0.5) * 16));
    this.loose.push({ part: holder, v, spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 4 - 2, Math.random() * 8 - 4), life: 4 });
    for (let i = 0; i < 7; i++) this.puff(holder.position, i % 3 ? '#8a7a6a' : '#fff1cb', 1.1, 14, 0.7);
  }

  private blast(spot: THREE.Vector3, size: number, earth = false): void {
    // Kłęby startują w różnych miejscach, bo z jednego punktu wyszłaby gładka kula.
    const around = (wide: number) => spot.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5).multiplyScalar(wide * size));
    for (let i = 0; i < 18; i++) this.puff(around(13), ['#ffef9a', '#ffb52e', '#ff7a1c'][i % 3]!, 2.8 * size, 30 * size, 0.6, { glow: true, up: 16, fall: 4, grow: 0.4 });
    for (let i = 0; i < 16; i++) this.puff(around(17), i % 3 ? '#2f2a2c' : '#6b615c', 2.7 * size, 20 * size, 1.6, { up: 18, fall: -6, grow: 1 });
    if (earth) for (let i = 0; i < 20; i++) this.puff(around(10), i % 2 ? '#8d6b42' : '#c4a869', 1.5, 30, 1.2, { up: 36, fall: 40, grow: 0.2 });
  }

  private puff(spot: THREE.Vector3, paint: string, size: number, speed: number, life: number, { up = 3, fall = 9, grow = 0.7, glow = false } = {}): void {
    if (this.bits.length >= MAX_BITS) this.bits.shift();
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ p: spot.clone(), v: new THREE.Vector3(Math.cos(a) * v, (Math.random() * 1.4 - 0.4) * up, Math.sin(a) * v), fall, grow, life: total, total, size: size * (0.6 + Math.random() * 0.8), color: paint, glow });
  }

  /** Gdzie na ekranie jest miejsce w powietrzu. `ahead` mówi, czy w ogóle jest przed kamerą. */
  spot(p: Vec, lift = 0): Spot {
    const v = new THREE.Vector3(p.x, p.z + lift, -p.y);
    const ahead = v.clone().sub(this.camera.position).dot(this.camera.getWorldDirection(new THREE.Vector3())) > 1;
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, ahead, seen: ahead && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
  }

  /** W którą stronę ekranu trzeba skręcić, żeby coś zobaczyć: kąt, w górę to zero. */
  bearing(p: Vec): number {
    const v = new THREE.Vector3(p.x, p.z, -p.y).sub(this.camera.position).applyQuaternion(this.camera.quaternion.clone().invert());
    return Math.atan2(v.x, v.z > 0 ? v.y * 0.3 : v.y);
  }

  render({ state, alpha, time, dt, eye }: Look<PlanesState>): void {
    const ahead = state.phase === 'over' ? 0 : alpha;
    state.players.forEach((p, id) => this.pose(this.crafts[id]!, p, id, state, ahead, time, dt));
    this.shoot(state, eye, dt);
    const inside = isHidden(skyOf(state), { x: this.camera.position.x, y: -this.camera.position.z, z: this.camera.position.y });
    this.clouds.forEach((cloud) => (cloud.visible = !inside));
    this.kitchens.forEach((kitchen, i) => {
      kitchen.visible = state.tick >= state.flour[i]!;
      kitchen.rotation.y = time / 4000;
    });
    this.fly(state, ahead, dt);
    this.ribbon();
    this.animate(this.camera, state.tick + alpha);
    this.sun.position.copy(this.look).add(new THREE.Vector3(-90, 160, 70));
    this.sun.target.position.copy(this.look);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private pose(craft: Craft, p: Player, id: number, state: PlanesState, ahead: number, time: number, dt: number): void {
    const { root, parts, prop, muzzle, pilot } = craft;
    // Świeży samolot przez chwilę miga, bo nikt go jeszcze nie trafi.
    const fresh = p.how === 'fly' && state.phase === 'play' && state.tick < p.safe && p.plane > 1;
    root.visible = p.how !== 'gone' && (!fresh || Math.floor(state.tick / 7) % 2 === 0);
    if (craft.plane !== p.plane) {
      craft.plane = p.plane;
      craft.trails = [[], []];
    }
    if (p.how === 'gone') return;
    const step = p.v * ahead;
    root.position.set(p.x + p.fx * step, p.z + p.fz * step, -(p.y + p.fy * step));
    const { right, up } = axesOf(p);
    basis.makeBasis(at(right), at(up), new THREE.Vector3(-p.fx, -p.fz, p.fy));
    root.quaternion.setFromRotationMatrix(basis);
    if (isRolling(state, p)) root.rotateZ(-p.rollSide * Math.PI * 2 * smooth((state.tick + ahead - p.rolled) / RULES.roll.ticks));
    if (p.how === 'wreck') root.rotateZ((time / 380) * (id % 2 ? 1 : -1));
    parts.forEach((part, i) => (part.visible = p.hp[i]! > 0 || (i === 4 && p.how === 'wreck')));
    // Strata skrzydła nie może zabrać pilota, więc przy kabinie w strzępach zostaje sam kadłub.
    prop.rotation.z += dt * (p.hp[ENGINE] && p.how === 'fly' ? 34 : 3);
    muzzle.visible = state.shots.some((s) => s.owner === id && s.left > RULES.gun.life - 3);
    pilot.pose({ loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: p.how === 'wreck', stack: [], time: time + id * 300, dt });

    // Im bardziej postrzelany, tym więcej dymu.
    const worst = Math.min(...p.hp.map((hp, i) => hp / RULES.hp[i]!));
    const rate = p.how === 'wreck' ? 42 : !p.hp[ENGINE] ? 24 : worst < 0.5 ? 9 : 0;
    craft.smoke += rate * dt;
    while (craft.smoke > 1) {
      craft.smoke--;
      const from = this.partAt(craft, p.how === 'wreck' || !p.hp[ENGINE] ? ENGINE : p.hp.findIndex((hp, i) => hp / RULES.hp[i]! === worst)).add(root.position);
      this.puff(from, p.how === 'wreck' ? '#1d1a1c' : !p.hp[ENGINE] ? '#383234' : '#c9c2ba', p.how === 'wreck' ? 3 : 1.7, 3, p.how === 'wreck' ? 1.4 : 0.9, { up: 5, fall: -14, grow: 1.2 });
      if (p.how === 'wreck') this.puff(from, Math.random() < 0.5 ? '#ffb52e' : '#ff7a1c', 2.4, 5, 0.35, { glow: true, grow: 0.2 });
    }
    // Smugi z końców skrzydeł, gdy ostro skręca, nurkuje albo robi beczkę.
    const power = Math.min(1, Math.max(0, Math.abs(p.bank) - 0.7) * 0.8 + Math.max(0, p.v - 1.9) * 1.3 + (isRolling(state, p) ? 1 : 0));
    craft.trails.forEach((trail, side) => {
      const gone = p.how !== 'fly' || !p.hp[side ? RIGHT : LEFT];
      trail.unshift({ p: root.localToWorld(new THREE.Vector3(side ? 20 : -20, 5, -2)), power: gone ? 0 : power });
      if (trail.length > TRAIL) trail.pop();
    });
  }

  /** Kamera leci za samolotem i patrzy tam, gdzie mysz. */
  private shoot(state: PlanesState, eye: number, dt: number): void {
    const watched = eye >= 0 ? eye : 0;
    const p = state.players[watched]!;
    const craft = this.crafts[watched]!;
    const key = `${watched}:${p.plane}`;
    const cut = this.riding !== key;
    this.riding = key;
    const free = eye < 0;
    const { camera, gaze } = this;
    if (p.how === 'gone') {
      // Nowego samolotu jeszcze nie ma: kamera zostaje i patrzy na tego, kto go zestrzelił.
      const killer = state.players[p.by];
      const spot = killer && killer.how !== 'gone' ? this.crafts[p.by]!.root.position : at(p);
      this.look.lerp(spot, soft(dt, 3));
      if (this.eye.y < 40) this.eye.y += dt * 26;
    } else {
      const way = free ? new THREE.Vector3(p.fx, p.fz * 0.6 - 0.08, -p.fy).normalize() : at(this.way);
      if (cut) gaze.copy(way);
      gaze.lerp(way, soft(dt, free ? 2.2 : 16)).normalize();
      const ground = craft.root.position;
      const back = this.zoom && !free ? BACK * 0.86 : BACK;
      this.eye.copy(ground).addScaledVector(gaze, -back);
      this.eye.y += ABOVE;
      this.eye.y = Math.max(8, this.eye.y);
      this.look.copy(ground).addScaledVector(gaze, AIM);
    }
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const jolt = this.calm ? 0 : this.shake * this.shake * 1.6;
    camera.position.copy(this.eye).add(new THREE.Vector3((Math.random() - 0.5) * jolt, (Math.random() - 0.5) * jolt, 0));
    camera.lookAt(this.look);
    const lean = p.how === 'gone' || this.calm ? 0 : -Math.max(-1.6, Math.min(1.6, p.bank)) * 0.075;
    this.lean += (lean - this.lean) * soft(dt, 5);
    camera.rotateZ(this.lean);
    const wide = this.zoom && !free && p.how === 'fly' ? ZOOM : FOV + Math.max(0, p.v - 1.5) * 9;
    camera.fov += (wide - camera.fov) * (cut ? 1 : soft(dt, 9));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  private fly(state: PlanesState, ahead: number, dt: number): void {
    let n = 0;
    for (const shot of state.shots) {
      if (n >= MAX_SHOTS) break;
      dummy.position.set(shot.x + shot.vx * ahead, shot.z + shot.vz * ahead, -(shot.y + shot.vy * ahead));
      dummy.lookAt(dummy.position.x + shot.vx, dummy.position.y + shot.vz, dummy.position.z - shot.vy);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.tracers.setMatrixAt(n, dummy.matrix);
      this.tracers.setColorAt(n++, color.set(`${this.riding}`.startsWith(`${shot.owner}:`) ? '#fff08a' : '#ff8a4a'));
    }
    this.finish(this.tracers, n);

    n = 0;
    state.players.forEach((p) => {
      if (p.how === 'gone') return;
      dummy.position.set(p.x + p.fx * p.v * ahead, 0.4, -(p.y + p.fy * p.v * ahead));
      dummy.rotation.set(0, Math.atan2(-p.fx, p.fy), 0);
      dummy.scale.setScalar(1 + p.z / 500);
      dummy.updateMatrix();
      this.shades.setMatrixAt(n++, dummy.matrix);
    });
    this.finish(this.shades, n);

    for (let i = this.loose.length - 1; i >= 0; i--) {
      const piece = this.loose[i]!;
      piece.life -= dt;
      if (piece.life <= 0 || piece.part.position.y < -4) {
        this.scene.remove(piece.part);
        this.loose.splice(i, 1);
        continue;
      }
      piece.v.y -= 30 * dt;
      piece.v.multiplyScalar(1 - dt * 0.5);
      piece.part.position.addScaledVector(piece.v, dt);
      piece.part.rotation.x += piece.spin.x * dt;
      piece.part.rotation.y += piece.spin.y * dt;
      piece.part.rotation.z += piece.spin.z * dt;
    }

    // Wisząca mąka: kłębek kul, który na końcu się rozwiewa.
    let dust = 0;
    let fire = 0;
    for (const puff of state.puffs) {
      const left = (puff.until - state.tick) / RULES.flour.hangs;
      for (let k = 0; k < 9 && dust < MAX_BITS; k++) {
        dummy.position.set(puff.x + Math.sin(k * 2.4) * 15, puff.z + Math.cos(k * 1.7) * 9, -puff.y + Math.cos(k * 2.4) * 15);
        dummy.rotation.set(k, k * 2, 0);
        dummy.scale.setScalar((9 + (k % 3) * 3) * Math.min(1, left * 4, (1 - left) * 12 + 0.2));
        dummy.updateMatrix();
        this.dust.setMatrixAt(dust, dummy.matrix);
        this.dust.setColorAt(dust++, color.set('#fffaf0'));
      }
    }
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.life -= dt;
      if (b.life <= 0) {
        this.bits.splice(i, 1);
        continue;
      }
      b.v.y -= b.fall * dt;
      b.v.multiplyScalar(1 - dt * 1.2);
      b.p.addScaledVector(b.v, dt);
      const mesh = b.glow ? this.fire : this.dust;
      const index = b.glow ? fire : dust;
      if (index >= (b.glow ? MAX_FIRE : MAX_BITS)) continue;
      const part = b.life / b.total;
      dummy.position.copy(b.p);
      dummy.rotation.set(i, part * 4, 0);
      // Tuż przed kamerą dym maleje, bo zasłoniłby cały ekran.
      const near = Math.min(1, Math.max(0, b.p.distanceTo(this.camera.position) - 26) / 52);
      dummy.scale.setScalar(b.size * (1 + (1 - part) * b.grow) * Math.min(1, part * 2.2) * near);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, color.set(b.color));
      b.glow ? fire++ : dust++;
    }
    this.finish(this.dust, dust);
    this.finish(this.fire, fire);
  }

  private finish(mesh: THREE.InstancedMesh, count: number): void {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  private ribbon(): void {
    const spots = this.ribbons.geometry.getAttribute('position') as THREE.BufferAttribute;
    const paint = this.ribbons.geometry.getAttribute('color') as THREE.BufferAttribute;
    let n = 0;
    const wide = new THREE.Vector3();
    for (const { trails } of this.crafts)
      for (const trail of trails)
        for (let i = 0; i + 1 < trail.length; i++) {
          const [a, b] = [trail[i]!, trail[i + 1]!];
          const [strong, weak] = [a.power * (1 - i / TRAIL) * 0.75, b.power * (1 - (i + 1) / TRAIL) * 0.75];
          if (strong + weak < 0.02 || a.p.distanceToSquared(b.p) > 900) continue;
          wide.subVectors(a.p, b.p).cross(new THREE.Vector3().subVectors(this.camera.position, a.p)).normalize().multiplyScalar(0.35 + i * 0.03);
          for (const [p, side, alpha] of [[a.p, 1, strong], [b.p, 1, weak], [b.p, -1, weak], [a.p, 1, strong], [b.p, -1, weak], [a.p, -1, strong]] as const) {
            spots.setXYZ(n, p.x + wide.x * side, p.y + wide.y * side, p.z + wide.z * side);
            paint.setXYZW(n++, 1, 1, 0.96, alpha);
          }
        }
    this.ribbons.geometry.setDrawRange(0, n);
    spots.needsUpdate = paint.needsUpdate = true;
  }
}

/** Łagodny początek i koniec obrotu. */
const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

/** Cień samolotu na ziemi: kadłub i skrzydła. */
function shadeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (const [i, [x, y]] of ([[-1.6, 9], [1.6, 9], [1.6, 4.5], [20, 4], [20, -1.5], [1.6, -1.5], [1.4, -8], [6, -8.500], [6, -11.500], [-6, -11.500], [-6, -8.500], [-1.4, -8], [-1.6, -1.5], [-20, -1.5], [-20, 4], [-1.6, 4.5]] as const).entries()) i ? shape.lineTo(x, y) : shape.moveTo(x, y);
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}
