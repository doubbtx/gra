import * as THREE from 'three';
import { skyDome } from '../../crew/ui/plots.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK } from '../data/look.ts';
import { CROWD, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { BAKERIES, BAND, GRILL, SQUARE, type Post } from '../data/square.ts';
import { along, hasCake, isDown, lookOf, ministerAt, personAt, roundTick, routeOf, type Person } from '../sim/crowd.ts';
import type { GameEvent, Player, VipState } from '../sim/types.ts';
import { dressTarget, isJailed, isLunging, landing, lungeTarget, plantTarget, pointed, raiseTicks } from '../sim/vip.ts';
import { agentKit, cakeModel, canModel, limoModel, Minister, Ribbon, stainModel } from './models.ts';
import { People } from './people.ts';
import { buildSquare } from './square.ts';

export type Frame = {
  state: VipState;
  human: number;
  alpha: number;
  time: number;
  dt: number;
  /** Prawda w grze, a fałsz w menu i na wynikach. */
  playing: boolean;
  /** Jaka część ekranu z lewej jest zasłonięta panelem. */
  covered: number;
  yaw: number;
  pitch: number;
  /** Mysz podczas ustawiania się przed rundą. */
  cursor: Spot;
};
export type Spot = { x: number; y: number };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color; stays: boolean };

const MAX_BITS = 420;
const SUN = new THREE.Vector3(-22, 30, 17);
/** Kamera zza prawego ramienia. */
const CHASE = { back: 4.3, side: 0.7, up: 2.45, fov: 58 };
/** W tym kamera nie może się znaleźć: budki, orkiestra i krasnal. */
const WALLS: readonly Post[] = [...BAKERIES.map((b) => ({ ...b, r: 2.7 })), { ...BAND, r: 2.4 }, { ...GRILL, r: 2 }, { x: 0, y: 0, r: 2 }];
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type Body = { turn: number; gait: number; walk: number; wave: number };

export class World {
  readonly art = new Art();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CHASE.fov, 1, 0.2, 420);
  private readonly sun = new THREE.DirectionalLight('#ffe9c4', 3.1);
  private readonly people = new People(CROWD + RULES.maxPlayers);
  private readonly minister = new Minister();
  private readonly limo = limoModel();
  private readonly ribbon = new Ribbon();
  private readonly cakes: THREE.Group[] = [];
  private readonly dots: THREE.InstancedMesh;
  private readonly dust: THREE.InstancedMesh;
  private readonly rings: Record<'mine' | 'target' | 'land', THREE.Mesh>;
  private figures: { figure: Figure; suit: THREE.Object3D; stain: THREE.Object3D; can: THREE.Object3D }[] = [];
  private readonly bodies: Body[] = Array.from({ length: CROWD + RULES.maxPlayers }, () => ({ turn: 0, gait: 0, walk: 0, wave: 0 }));
  /** Gdzie w tej klatce stoi każdy z tłumu i każdy gracz. */
  private spots: Person[] = [];
  private seats: Spot[] = [];
  private round = -1;
  private readonly bits: Bit[] = [];
  private readonly eye = new THREE.Vector3(0, 20, 20);
  private readonly look = new THREE.Vector3();
  private fov = CHASE.fov;
  private settled = false;
  private shake = 0;
  private size = { width: 1, height: 1 };
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = skyDome();
    this.scene.fog = new THREE.Fog('#e8ecdf', 60, 210);
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.04;
    sun.shadow.bias = -0.0005;
    this.quality = new Quality(this.renderer, [sun]);
    const flat = (inner: number, outer: number, color: string, opacity: number) => {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      mesh.position.y = 0.05;
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.scene.add(mesh);
      return mesh;
    };
    this.rings = { mine: flat(0.46, 0.6, LOOK.gold, 0.95), target: flat(0.5, 0.68, '#ff4b3a', 0.95), land: flat(0.36, 0.5, '#ffffff', 0.9) };
    this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.17, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 80);
    this.dots.frustumCulled = false;
    this.dots.position.y = 0.04;
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), MAX_BITS);
    this.dust.frustumCulled = false;
    this.dust.count = 0;
    this.dust.setColorAt(0, new THREE.Color());
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#e2efff', '#b7a184', 1.75), buildSquare(), this.people.root, this.minister.root, this.limo, this.ribbon.root, this.dots, this.dust);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[], state: VipState): void {
    for (const { figure } of this.figures) this.scene.remove(figure.root);
    this.art.refresh();
    this.figures = cast.map((general, i) => {
      const figure = new Figure(this.art, general, false);
      // Ubranie wisi na tułowiu, więc pochyla się razem z nim. Liczy się od ziemi, tak jak generał.
      const upper = figure.root.children.at(-1)!.children[0]!;
      const [suit, stain, can] = [agentKit(general), stainModel(general), canModel(general)];
      can.visible = state.players[i]!.fizz;
      upper.add(suit, stain, can);
      figure.root.visible = false;
      this.scene.add(figure.root);
      return { figure, suit, stain, can };
    });
    this.round = -1;
    this.bits.length = 0;
    this.settled = false;
  }

  /** Limuzyna, wstęga i kropki na trasie nowej rundy. */
  private lay(state: VipState): void {
    this.round = state.round;
    this.spots = [];
    this.bits.length = 0;
    this.bodies.forEach((b) => Object.assign(b, { gait: 0, wave: 0 }));
    for (const { figure } of this.figures) {
      figure.flight = null;
      figure.root.visible = false;
      figure.root.rotation.set(0, 0, 0);
    }
    const route = routeOf(state);
    const [from, to] = [along(route, 0), along(route, route.length)];
    // Limuzyna staje bokiem do trasy, tuż za ministrem.
    this.limo.position.set(from.x - from.dirX * 1.7, 0, from.y - from.dirY * 1.7);
    this.limo.rotation.y = Math.atan2(from.dirX, from.dirY);
    this.ribbon.reset();
    this.ribbon.root.position.set(to.x + to.dirX * 0.9, 0, to.y + to.dirY * 0.9);
    this.ribbon.root.rotation.y = Math.atan2(-to.dirY, to.dirX);
    const spot = new THREE.Matrix4();
    const count = Math.min(80, Math.floor(route.length / 0.75));
    for (let i = 0; i < count; i++) {
      const { x, y } = along(route, i * 0.75 + 0.4);
      this.dots.setMatrixAt(i, spot.makeTranslation(x, 0, y));
    }
    this.dots.count = count;
    this.dots.instanceMatrix.needsUpdate = true;
  }

  private project(x: number, y: number, z: number): Spot & { behind: boolean } {
    const p = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height, behind: p.z > 1 };
  }

  /** Miejsce nad głową: numer z tłumu, a dalej gracze. */
  overHead(who: number): (Spot & { behind: boolean }) | null {
    const at = who < CROWD ? this.spots[who] : this.seats[who - CROWD];
    return at ? this.project(at.x, 2.25, at.y) : null;
  }
  /** Gdzie na placu stoi ktoś z tłumu albo gracz. */
  spotOf(who: number): Spot | undefined {
    return who < CROWD ? this.spots[who] : this.seats[who - CROWD];
  }
  ministerHead(): Spot & { behind: boolean } {
    return this.project(this.minister.root.position.x, 2.75, this.minister.root.position.z);
  }

  /** Miejsce na placu pod kursorem. */
  groundAt({ x, y }: Spot): Spot {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
    const { origin, direction } = ray.ray;
    const t = -origin.y / Math.min(-0.01, direction.y);
    return { x: Math.max(-SQUARE.w, Math.min(SQUARE.w, origin.x + direction.x * t)), y: Math.max(-SQUARE.h, Math.min(SQUARE.h, origin.z + direction.z * t)) };
  }

  /** Punkt, na który patrzy gracz. Obstawa łapie wzrokiem najbliższą osobę na środku ekranu, więc sięga tam, gdzie widać obwódkę. */
  aimAt(state: VipState, human: number, yaw: number, pitch: number): Spot {
    const p = state.players[human]!;
    const { eye, way } = this.behind(p.x, p.y, yaw, pitch);
    const flat = Math.sqrt(way.x * way.x + way.z * way.z);
    if (p.guard) {
      let best: Spot | null = null;
      let least: number = RULES.mark.far;
      const check = (o: Spot) => {
        const [dx, dz] = [o.x - eye.x, o.y - eye.z];
        const far = (dx * way.x + dz * way.z) / flat;
        if (far < 1.5 || far > least) return;
        const side = Math.abs(dx * way.z - dz * way.x) / flat;
        const high = eye.y + (way.y / flat) * far;
        if (side < 0.42 && high > 0.1 && high < 2.1) [best, least] = [o, far];
      };
      this.spots.forEach(check);
      state.players.forEach((o, i) => i !== human && !o.guard && !isJailed(state, o) && check(this.seats[i]!));
      if (best) return { x: (best as Spot).x, y: (best as Spot).y };
    }
    const drop = way.y / flat;
    const far = drop < -0.012 ? Math.min(30, (1.45 - eye.y) / drop) : 30;
    return { x: eye.x + (way.x / flat) * far, y: eye.z + (way.z / flat) * far };
  }

  /** Oko i kierunek kamery zza ramienia. */
  private behind(x: number, y: number, yaw: number, pitch: number): { eye: THREE.Vector3; way: THREE.Vector3 } {
    const way = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const eye = new THREE.Vector3();
    // Budka za plecami dosuwa kamerę, żeby nie siedziała w ścianie.
    for (let back = CHASE.back; back > 0.4; back -= 0.3) {
      eye.set(x - way.x * back - Math.cos(yaw) * CHASE.side, Math.max(0.5, CHASE.up - way.y * back), y - way.z * back + Math.sin(yaw) * CHASE.side);
      if (!WALLS.some((w) => Math.hypot(eye.x - w.x, eye.z - w.y) < w.r)) break;
    }
    return { eye, way };
  }

  onEvents(events: readonly GameEvent[], state: VipState, human: number): void {
    const m = this.minister.root.position;
    for (const e of events) {
      if (e.type === 'splat') {
        this.cream(m.x, 1.95, m.z, 34, 4.4);
        this.shake = e.player === human ? 0.5 : 0.25;
      }
      if (e.type === 'miss') this.cream(e.x, e.who >= 0 ? 1.6 : 0.2, e.y, e.who >= 0 ? 20 : 14, 3);
      if (e.type === 'saved') {
        const p = state.players[e.by]!;
        this.cream(p.x, 1.4, p.y, 26, 3.6);
        if (e.by === human) this.shake = 0.6;
      }
      if (e.type === 'caught') {
        const guard = state.players[e.player]!;
        const { figure, suit, stain, can } = this.figures[e.whom]!;
        suit.visible = stain.visible = can.visible = false;
        figure.launch(e.x, e.y, guard.lungeX * 3.4, guard.lungeY * 3.4);
        figure.flight!.vz = 4.6;
        figure.flight!.spin = 5;
        for (let i = 0; i < 18; i++) this.puff(e.x, 1.2, e.y, 3.4, [LOOK.gold, LOOK.white, '#7a8ca8'][i % 3]!, 0.7, 0.11);
        if (e.player === human || e.whom === human) this.shake = 0.5;
      }
      if (e.type === 'wrong') for (let i = 0; i < 12; i++) this.puff(e.x, 0.5, e.y, 2.4, '#d9cdb4', 0.6, 0.14);
      if (e.type === 'refill') this.cream(state.players[e.player]!.x, 1.3, state.players[e.player]!.y, 5, 1.2);
      if (e.type === 'ribbon') {
        this.ribbon.cut(performance.now());
        if (e.clean) for (let i = 0; i < 160; i++) this.puff(m.x + (Math.random() - 0.5) * 9, 4.5 + Math.random() * 2.5, m.z + (Math.random() - 0.5) * 9, 1.6, [LOOK.red, LOOK.white, LOOK.gold][i % 3]!, 3.4, 0.09);
      }
    }
  }

  private cream(x: number, y: number, z: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) this.puff(x, y, z, speed, i % 6 ? LOOK.cream : i % 12 ? LOOK.sponge : LOOK.cherry, 1.5, 0.12, true);
  }

  private puff(x: number, y: number, z: number, speed: number, color: string, life: number, size: number, stays = false): void {
    if (this.bits.length >= MAX_BITS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.25 + Math.random() * 0.75);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (Math.random() - 0.15) * speed, life: total, total, size: size * (0.5 + Math.random() * 0.8), color: new THREE.Color(color), stays });
  }

  private moveBits(dt: number): void {
    const dummy = new THREE.Object3D();
    let n = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const drag = Math.exp(-dt * (b.y > 0.06 ? 1.2 : 12));
      b.vx *= drag;
      b.vz *= drag;
      b.vy -= dt * (b.stays ? 11 : 4);
      if (!b.stays) b.vy = Math.max(-1.4, b.vy);
      b.x += b.vx * dt;
      b.y = Math.max(0.04, b.y + b.vy * dt);
      b.z += b.vz * dt;
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.y > 0.05 ? b.life * 7 : 0, b.x * 5, 0);
      dummy.scale.setScalar(b.size * Math.min(1, (b.life / b.total) * 3));
      if (b.stays && b.y < 0.05) dummy.scale.set(b.size * 1.5, b.size * 0.3, b.size * 1.5);
      dummy.updateMatrix();
      this.dust.setMatrixAt(n, dummy.matrix);
      this.dust.setColorAt(n, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = this.dust.count = n;
    this.dust.instanceMatrix.needsUpdate = true;
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true;
  }

  render(frame: Frame): void {
    const { state, human, alpha, time, dt, playing, yaw, pitch } = frame;
    if (state.round !== this.round) this.lay(state);
    const now = state.tick - 1 + alpha;
    const clock = roundTick(state) - 1 + alpha;
    const walking = state.phase === 'play' && state.tick >= state.minister.waitUntil;
    const route = routeOf(state);
    const m = along(route, state.minister.walked - (walking ? ((1 - alpha) * RULES.minister.speed) / TICKS_PER_SECOND : 0));
    const out = state.phase === 'play' || state.phase === 'tally' || state.phase === 'over';

    this.placeMinister(state, m, walking, out, now, time, dt);
    this.spots = Array.from({ length: CROWD }, (_, who) => {
      const spot = personAt(state, who, clock, out ? m : null);
      // Kogo minister rozpycha w ostatniej chwili, ten odskakuje, a nie znika i pojawia się obok.
      const old = this.spots[who];
      const far = old ? Math.hypot(spot.x - old.x, spot.y - old.y) : 0;
      const most = 6 * dt;
      if (!old || far <= most || far > 3) return spot;
      return { ...spot, x: old.x + ((spot.x - old.x) / far) * most, y: old.y + ((spot.y - old.y) / far) * most };
    });
    this.seats = state.players.map((p) => ({ x: p.x - (p.vx / TICKS_PER_SECOND) * (1 - alpha), y: p.y - (p.vy / TICKS_PER_SECOND) * (1 - alpha) }));
    this.aimCamera(frame, m);
    this.placeCrowd(state, CROWD + human, playing && state.phase === 'play' ? 9 : 2, m, out, now, time, dt);
    state.players.forEach((p, i) => this.placeGuard(state, p, i, human, now, time, dt));
    this.placeCakes(state, now, time);
    this.placeRings(state, human, playing, yaw, pitch);
    this.dots.visible = playing && state.phase === 'plan' && state.players[human]!.guard;
    this.ribbon.move(time);
    this.moveBits(dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private placeMinister(state: VipState, m: ReturnType<typeof ministerAt>, walking: boolean, out: boolean, now: number, time: number, dt: number): void {
    const { root } = this.minister;
    const { minister } = state;
    root.visible = out;
    root.position.set(m.x, 0, m.y);
    const wiping = minister.dirtyAt >= 0 && now < minister.dirtyAt + RULES.minister.wipeTicks;
    const done = state.phase !== 'play' && minister.walked >= routeOf(state).length;
    root.rotation.y += wrap(Math.atan2(m.dirX, m.dirY) - root.rotation.y) * (1 - Math.exp(-dt * 6));
    const act = wiping ? 'wipe' : done ? 'cut' : !walking && state.phase === 'play' ? 'shake' : 'wave';
    this.minister.pose({ moving: walking, act, dirty: wiping, splats: minister.splats, time, dt });
  }

  private placeCrowd(state: VipState, me: number, blind: number, m: Spot, out: boolean, now: number, time: number, dt: number): void {
    const { people, bodies, camera } = this;
    people.begin();
    const soft = 1 - Math.exp(-dt * 9);
    const near = (x: number, y: number) => out && (x - m.x) ** 2 + (y - m.y) ** 2 < 81;
    const draw = (id: number, x: number, z: number, look: number, walking: boolean, running: boolean, dirX: number, dirY: number, lie: number, cake: number, faces: boolean, fuss: number) => {
      const b = bodies[id]!;
      const close = near(x, z);
      const watching = !walking && close && !faces;
      const goal = watching ? Math.atan2(m.x - x, m.y - z) : Math.atan2(dirX, dirY);
      b.turn += wrap(goal - b.turn) * soft;
      b.gait += ((walking ? (running ? 1.5 : 0.8) : 0) - b.gait) * soft;
      b.walk += dt * (running ? 12.5 : 7.6);
      // Kto stoi blisko ministra, czasem mu macha. Zamachowiec w przebraniu robi to samo.
      const cheers = watching && lie === 0 && cake === 0 && !fuss && Math.sin(time / 1900 + id * 2.4) > 0.25;
      b.wave += ((cheers ? 1 : 0) - b.wave) * soft;
      // Kogoś, kto stoi tuż przed kamerą, nie rysujemy, bo zasłoniłby cały ekran.
      if (id !== me && (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < blind) return;
      people.add({ x, z, turn: b.turn, look, walk: b.walk + id * 1.7, gait: b.gait, lie, cake, wave: b.wave, fuss, time });
    };
    this.spots.forEach((s, who) => {
      const b = state.bystanders.find((o) => o.who === who);
      let lie = 0;
      if (b && isDown(b, now)) lie = Math.min(1, (now - b.fellAt) / 12, (b.fellAt + RULES.lunge.lieTicks - now) / 26);
      const held = !!b && hasCake(b, now);
      const partner = state.players.find((p) => p.dressAt >= 0 && p.dressWho === who);
      draw(who, s.x, s.y, lookOf(state, who), s.walking && !lie && !held && !partner, s.running, partner ? partner.x - s.x : s.dirX, partner ? partner.y - s.y : s.dirY, Math.max(0, lie), held ? Math.min(1, (now - b.cakeAt) / RULES.plant.raiseTicks) : 0, !!partner, partner ? 1 : 0);
    });
    state.players.forEach((p, i) => {
      if (p.guard || (isJailed(state, p) && state.phase === 'play')) return;
      const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      const { x, y } = this.seats[i]!;
      const cake = p.outAt >= 0 ? Math.min(1, Math.max(0, now - p.outAt) / raiseTicks(p)) : 0;
      const other = p.dressAt >= 0 ? this.spots[p.dressWho] : null;
      draw(CROWD + i, x, y, p.look, speed > 0.45, speed > RULES.walk * 1.4, other ? other.x - x : p.dirX, other ? other.y - y : p.dirY, 0, cake, p.outAt >= 0 || !!other, other ? 1 : 0);
    });
    people.end();
  }

  /** Czy ten obrońca zasłania widok: stoi przy samej kamerze albo na koniec rundy przed ministrem. */
  private isInWay(state: VipState, player: number, human: number): boolean {
    const { x, y } = this.seats[player]!;
    const { x: ex, z: ez } = this.camera.position;
    const toEye = (x - ex) ** 2 + (y - ez) ** 2;
    if (state.phase === 'play') return player !== human && toEye < 5;
    if (state.phase !== 'tally' && state.phase !== 'over') return false;
    const m = ministerAt(state);
    const [dx, dy] = [ex - m.x, ez - m.y];
    const t = Math.min(1, Math.max(0, ((x - m.x) * dx + (y - m.y) * dy) / (dx * dx + dy * dy)));
    return (x - m.x - dx * t) ** 2 + (y - m.y - dy * t) ** 2 < 1.1;
  }

  private placeGuard(state: VipState, p: Player, player: number, human: number, now: number, time: number, dt: number): void {
    const { figure, suit, stain, can } = this.figures[player]!;
    const { root } = figure;
    if (!p.guard) {
      root.visible = !!figure.flight && figure.tumble(dt);
      return;
    }
    suit.visible = true;
    root.visible = !this.isInWay(state, player, human);
    stain.visible = p.dirtyAt >= 0;
    can.visible = p.fizz;
    const { x, y } = this.seats[player]!;
    const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    root.rotation.order = 'YXZ';
    root.rotation.y += wrap(Math.atan2(p.dirX, p.dirY) - root.rotation.y) * (1 - Math.exp(-dt * 12));
    // Skok na szczupaka, a potem podnoszenie się z ziemi.
    let flat = 0;
    let high = 0;
    if (isLunging(state, p)) {
      const t = Math.min(1, Math.max(0, now - p.lungeAt) / RULES.lunge.ticks);
      flat = Math.min(1, t * 3.2);
      high = Math.sin(t * Math.PI) * 0.5 + 0.25;
    } else if (now < p.stuckUntil && p.lungeAt >= 0 && now >= p.sorryUntil) flat = Math.min(1, (p.stuckUntil - now) / 22);
    else if (now < p.sorryUntil) flat = Math.min(1, Math.max(0, (p.sorryUntil - now - RULES.lunge.sorryTicks + 34) / 24));
    root.rotation.x += (flat * 1.4 - root.rotation.x) * (1 - Math.exp(-dt * 20));
    root.position.set(x, high + Math.min(0.4, root.rotation.x * 0.3), y);
    figure.pose({ loaded: false, speed: flat ? 0 : speed, sideSpeed: 0, slope: 0, charging: false, stunned: now < p.sorryUntil && flat < 0.2, stack: [], time, dt });
  }

  private placeCakes(state: VipState, now: number, time: number): void {
    while (this.cakes.length < state.cakes.length) {
      const cake = cakeModel();
      this.cakes.push(cake);
      this.scene.add(cake);
    }
    this.cakes.forEach((cake, i) => {
      const c = state.cakes[i];
      cake.visible = !!c;
      if (!c) return;
      const t = Math.min(1, Math.max(0, now - c.at) / (c.lands - c.at));
      const far = Math.sqrt((c.toX - c.x) ** 2 + (c.toY - c.y) ** 2);
      cake.position.set(c.x + (c.toX - c.x) * t, 1.95 - t * 0.15 + Math.sin(t * Math.PI) * far * 0.13, c.y + (c.toY - c.y) * t);
      cake.rotation.set(time / 110, time / 160, 0);
    });
  }

  /** Twoje kółko, obwódka pod tym, kogo dosięgniesz, i miejsce, w które spadnie tort. */
  private placeRings(state: VipState, human: number, playing: boolean, yaw: number, pitch: number): void {
    const { mine, target, land } = this.rings;
    const p = state.players[human]!;
    const plan = playing && state.phase === 'plan';
    const act = playing && state.phase === 'play' && !isJailed(state, p);
    mine.visible = plan || act;
    mine.position.set(this.seats[human]!.x, 0.05, this.seats[human]!.y);
    mine.scale.setScalar(plan ? 1.7 : 1);
    target.visible = land.visible = false;
    if (!act) return;
    const at = this.aimAt(state, human, yaw, pitch);
    if (p.outAt >= 0) {
      const to = landing(p, at.x, at.y);
      land.visible = true;
      land.position.set(to.x, 0.05, to.y);
      return;
    }
    const inReach = p.guard ? lungeTarget(state, p, at.x, at.y, this.spots) : -1;
    const who = p.guard ? (inReach >= 0 ? inReach : pointed(state, p, at.x, at.y, RULES.mark.far, this.spots)) : p.cakes ? plantTarget(state, p, this.spots) : dressTarget(state, p, this.spots);
    const spot = who < 0 ? null : who < CROWD ? this.spots[who] : this.seats[who - CROWD];
    if (!spot) return;
    target.visible = true;
    target.position.set(spot.x, 0.05, spot.y);
    const material = target.material as THREE.MeshBasicMaterial;
    material.color.set(p.guard ? (inReach >= 0 ? '#ff4b3a' : '#ffffff') : '#ffffff');
    material.opacity = inReach >= 0 ? 0.95 : 0.45;
  }

  private aimCamera(frame: Frame, m: Spot): void {
    const { state, human, playing, dt, time, covered, yaw, pitch } = frame;
    const p = state.players[human]!;
    let [eye, look, fov, pace] = [new THREE.Vector3(), new THREE.Vector3(), 40, 1 - Math.exp(-dt * 3.4)];
    const jailed = isJailed(state, p);
    if (playing && state.phase === 'play' && !jailed) {
      const { x, y } = this.seats[human]!;
      const view = this.behind(x, y, yaw, pitch);
      eye = view.eye;
      look = eye.clone().addScaledVector(view.way, 8);
      fov = CHASE.fov;
      // Po zmianie widoku kamera dojeżdża, a potem trzyma się pleców.
      const gap = this.eye.distanceTo(eye);
      pace = gap > 2.5 && gap < 80 ? 1 - Math.exp(-dt * 9) : 1;
    } else if (playing && (state.phase === 'plan' || state.phase === 'countdown')) {
      eye.set(0, 36, 25.5);
      look.set(0, 0, 1.8);
      fov = Math.max(42, 2 * Math.atan(((SQUARE.w + 2) / 41) / this.camera.aspect) * (180 / Math.PI));
      pace = 1 - Math.exp(-dt * 6);
    } else if (state.phase === 'tally' || state.phase === 'over') {
      const end = along(routeOf(state), state.minister.walked);
      eye.set(m.x + end.dirX * 5 + end.dirY * 2.6, 2.6, m.y + end.dirY * 5 - end.dirX * 2.6);
      look.set(m.x, 1.35, m.y);
    } else {
      const a = this.calm ? 0.6 : time / 9000;
      const far = jailed && playing ? 9 : 11;
      eye.set(m.x + Math.sin(a) * far, jailed && playing ? 6 : 4.6, m.y + Math.cos(a) * far);
      look.set(m.x, 1, m.y);
    }
    if (!this.settled || (this.calm && pace < 1)) pace = 1;
    this.settled = true;
    this.eye.lerp(eye, pace);
    this.look.lerp(look, pace);
    this.fov += (fov - this.fov) * pace;
    this.shake *= Math.exp(-dt * 7);
    const jolt = this.calm ? 0 : this.shake * 0.16;
    this.camera.position.set(this.eye.x + (Math.random() - 0.5) * jolt, this.eye.y + (Math.random() - 0.5) * jolt, this.eye.z + (Math.random() - 0.5) * jolt);
    this.camera.fov = this.fov;
    this.camera.lookAt(this.look);
    const { width: w, height: h } = this.size;
    this.camera.setViewOffset(w, h, (-covered * w) / 2, 0, w, h);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    // Cień jest tam, gdzie się patrzy, a przy ustawianiu na całym placu.
    const wide = playing && (state.phase === 'plan' || state.phase === 'countdown');
    const reach = wide ? 27 : 17;
    const [cx, cz] = wide ? [0, 0] : playing && state.phase === 'play' && !jailed ? [p.x + Math.sin(yaw) * 9, p.y + Math.cos(yaw) * 9] : [m.x, m.y];
    this.sun.target.position.set(cx, 0, cz);
    this.sun.position.set(cx + SUN.x, SUN.y, cz + SUN.z);
    const box = this.sun.shadow.camera;
    if (box.right !== reach) {
      Object.assign(box, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 90 });
      box.updateProjectionMatrix();
    }
  }
}
