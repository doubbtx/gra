import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import type { Mood } from '../../ui/face.ts';
import { cheer, type Hands } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { thingIn, isDucking, lotNow } from '../sim/auction.ts';
import type { AuctionState, GameEvent } from '../sim/types.ts';
import { clerkModel, CRATE, crateModel, hallModel, lotModel, paddleModel, shoeModel, tableModel } from './models.ts';

export type Spot = { x: number; y: number };
type Seat = { x: number; z: number; turn: number };
type Man = { root: THREE.Group; figure: Figure; paddle: THREE.Object3D; seat: Seat; lift: number; low: number; daze: number };
/** But, który już kogoś trafił albo minął i spada. */
type Loose = { mesh: THREE.Object3D; v: THREE.Vector3; life: number };

const PLACE = { x: 0, y: 0.14, z: 4.3 };
const GAP = 1.86;
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.5, 60);
  private readonly crate = crateModel();
  private readonly clerk = clerkModel();
  private table: THREE.Group | null = null;
  private men: Man[] = [];
  private readonly prize = new THREE.Group();
  private readonly goods = new THREE.Group();
  private goodsKey = '';
  private readonly shoes: THREE.Object3D[] = [];
  private readonly falling: Loose[] = [];
  private readonly eye = new THREE.Vector3(0, 4, 10);
  private readonly aim = new THREE.Vector3(0, 1.4, 0);
  private crateNow = -1;
  private size = { width: 1, height: 1 };
  private knock = 0;
  private shake = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.sky);
    const sun = new THREE.DirectionalLight('#fff0d8', 2.6);
    sun.position.set(-5, 11, 9);
    sun.target.position.set(0, 0.5, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 30 });
    this.quality = new Quality(this.renderer, [sun]);
    // Reflektor na skrzynię, bo to na nią wszyscy patrzą.
    const spot = new THREE.SpotLight('#ffe2ae', 90, 14, 0.42, 0.6, 1.6);
    spot.position.set(0, 8, 6.5);
    spot.target.position.set(PLACE.x, 0.6, PLACE.z);
    this.crate.root.position.set(PLACE.x, PLACE.y, PLACE.z);
    this.clerk.root.position.set(2.45, -0.1, 3.7);
    this.clerk.root.rotation.y = -0.35;
    this.clerk.root.scale.setScalar(0.82);
    this.scene.add(sun, sun.target, spot, spot.target, new THREE.HemisphereLight('#cfd9ee', '#8a7658', 1.5), hallModel(), this.crate.root, this.crate.lid, this.clerk.root, this.prize, this.goods);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[]): void {
    this.art.refresh();
    for (const man of this.men) this.scene.remove(man.root);
    if (this.table) this.scene.remove(this.table);
    const seats = cast.map((_, i): Seat => {
      const x = (i - (cast.length - 1) / 2) * GAP;
      return { x, z: -2.7 + x * x * 0.03, turn: -x * 0.055 };
    });
    this.table = tableModel(seats);
    this.scene.add(this.table);
    this.men = cast.map((general, id) => {
      const root = new THREE.Group();
      const figure = new Figure(this.art, general, false);
      const paddle = paddleModel(general, id);
      figure.palms[0].add(paddle);
      root.add(figure.root);
      const seat = seats[id]!;
      root.position.set(seat.x, 0, seat.z);
      root.rotation.y = seat.turn;
      this.scene.add(root);
      return { root, figure, paddle, seat, lift: 0, low: 0, daze: 0 };
    });
    for (const loose of this.falling.splice(0)) this.scene.remove(loose.mesh);
    this.crateNow = -1;
    this.goodsKey = '';
    this.glances.reset();
  }
  private readonly glances = new Glances();

  onEvents(events: readonly GameEvent[], state: AuctionState, human: number): void {
    for (const e of events) {
      if (e.type === 'start' || e.type === 'sold' || e.type === 'unsold') this.knock = 1;
      if (e.type === 'open') this.shake = 0.5;
      if (e.type === 'throw') {
        this.men[e.player]!.figure.act('throw', state.tick);
        this.men[e.player]!.figure.feel('anger', 0.8);
      }
      if (e.type !== 'hit' && e.type !== 'miss') continue;
      const target = this.men[e.to]!;
      const from = this.men[e.player]!;
      const way = Math.sign(target.seat.x - from.seat.x) || 1;
      const mesh = shoeModel();
      mesh.position.set(target.seat.x, 1.8, target.seat.z + 0.35);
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

  /** Miejsce na wizytówkę: na suknie przed generałem. */
  plate(player: number): Spot {
    const { x, z, turn } = this.men[player]!.seat;
    return this.project(new THREE.Vector3(x + Math.sin(turn) * 1.25, 0.5, z + Math.cos(turn) * 1.25));
  }

  /** Miejsce na cenę: na skrzyni. */
  get above(): Spot {
    return this.project(new THREE.Vector3(PLACE.x, PLACE.y + CRATE.h * 0.86, PLACE.z + CRATE.d / 2));
  }

  /** Generał pod myszą albo -1. */
  whoAt(x: number, y: number): number {
    let best = -1;
    let near = this.size.height * 0.13;
    this.men.forEach((man, id) => {
      const spot = this.project(new THREE.Vector3(man.seat.x, 1.4, man.seat.z));
      const far = Math.hypot(spot.x - x, (spot.y - y) * 0.6);
      if (far < near) [near, best] = [far, id];
    });
    return best;
  }

  render({ state, alpha, time, dt, eye }: Look<AuctionState>): void {
    const now = state.tick + (state.phase === 'over' ? 0 : alpha);
    this.people(state, now, time, dt);
    this.box(state, now, time);
    this.lots(state);
    this.boots(state, now, time, dt);
    this.knock = Math.max(0, this.knock - dt * 3.2);
    this.clerk.arm.rotation.x = -1.1 * Math.abs(Math.sin(this.knock * Math.PI * 1.5)) + 0.15;
    this.shoot(state, eye, time, dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private people(state: AuctionState, now: number, time: number, dt: number): void {
    // Na zmianę: na skrzynię, na sąsiada i na tego, kto podbija. Każdy w swoim czasie.
    const bidders = state.players.flatMap((p, id) => (p.up ? [id] : []));
    const buyer = state.phase === 'open' ? state.sale?.winner ?? -1 : -1;
    this.glances.update(this.men.map((man) => man.figure), dt, {
      range: 5, also: [{ x: PLACE.x, y: PLACE.y + CRATE.h * 0.6, z: PLACE.z }],
      focus: (id) => {
        const turn = Math.floor(now / 110 + id * 0.37) % 3;
        if (turn === 0) return -1;
        const whom = buyer >= 0 ? buyer : bidders.length ? bidders[(turn + Math.floor(now / 330)) % bidders.length]! : -1;
        return turn === 1 && whom !== id && whom >= 0 ? whom : this.men.length;
      },
    });
    state.players.forEach((p, id) => {
      const man = this.men[id]!;
      const up = p.up || (state.phase === 'open' && state.sale?.winner === id);
      man.lift += ((up ? 1 : 0) - man.lift) * soft(dt, 14);
      man.low += ((isDucking(state, p) ? 1 : 0) - man.low) * soft(dt, 22);
      man.daze = Math.max(0, man.daze - dt * 0.8);
      const happy = state.phase === 'open' && state.sale?.winner === id && now > state.phaseAt + RULES.lidTicks && thingIn(lotNow(state)).value > state.sale.price;
      man.root.position.y = happy ? Math.abs(Math.sin(time / 170)) * 0.22 : 0;
      man.root.scale.set(1 + man.low * 0.12, 1 - man.low * 0.42, 1 + man.low * 0.12);
      man.root.rotation.z = man.daze > 0 ? Math.sin(time / 60) * 0.12 * man.daze : 0;
      const cheated = state.phase === 'open' && state.sale?.winner === id && !happy && now > state.phaseAt + RULES.lidTicks;
      const mood: Mood | null = man.daze > 0.1 ? 'hurt' : man.low > 0.4 ? 'fear' : happy ? 'joy' : cheated ? 'anger' : null;
      // Tabliczka w prawej, a przed butem obie ręce na czapkę.
      const sway = this.calm ? 0 : Math.sin(time / 260 + id) * 0.03;
      const cover = { y: 1.9, z: 0.14, weight: man.low };
      const hands: Hands = man.low > 0.05 ? [{ x: -0.4, ...cover }, { x: 0.4, ...cover }] : up ? [{ x: -0.84, y: 1.52 + sway, z: 0.34, pitch: sway }, happy ? cheer(time / 1000, this.calm)[1] : null] : [null, null];
      man.figure.pose({ act: man.figure.actAt(now), hands, mood: mood ? { kind: mood } : undefined, loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: man.daze > 0.25, stack: [], time: time + id * 370, dt });
      man.paddle.visible = man.lift > 0.04;
    });
  }

  private box(state: AuctionState, now: number, time: number): void {
    const { root, lid } = this.crate;
    if (this.crateNow !== state.crate) {
      this.crateNow = state.crate;
      this.prize.clear();
      const lot = lotNow(state);
      this.prize.add(lotModel(lot.items[lot.truth]!));
    }
    const since = (now - state.phaseAt) / 60;
    // Nowa skrzynia spada z suwnicy, a przed otwarciem coraz mocniej się trzęsie.
    const drop = state.phase === 'show' ? Math.max(0, 1 - since / 0.4) : 0;
    const bump = state.phase === 'show' && since > 0.4 ? Math.max(0, Math.sin((since - 0.4) * 14)) * Math.exp(-(since - 0.4) * 7) * 0.25 : 0;
    const opened = state.phase === 'open' || state.phase === 'over' ? since - RULES.lidTicks / 60 : -1;
    const nerves = state.phase === 'open' && opened < 0 ? 1 + opened / (RULES.lidTicks / 60) : 0;
    root.position.set(PLACE.x + Math.sin(time / 19) * 0.03 * nerves, PLACE.y + drop * drop * 7 + bump, PLACE.z);
    root.rotation.set(0, 0.12, Math.sin(time / 23) * 0.025 * nerves);
    lid.position.set(root.position.x, root.position.y + CRATE.h + 0.06 + Math.abs(Math.sin(time / 31)) * 0.07 * nerves, PLACE.z);
    lid.rotation.set(0, 0.12, 0);
    const open = state.phase === 'over' ? 9 : opened;
    if (open > 0) {
      const t = Math.min(open, 1.4);
      lid.position.x += t * 2.6;
      lid.position.y = Math.max(0.12, lid.position.y + t * 5.2 - t * t * 5.4);
      lid.position.z -= t * 0.9;
      lid.rotation.set(t * 2.2, 0.12 + t * 2, lid.position.y > 0.13 ? -t * 5 : 0);
      if (t >= 1.4) lid.rotation.set(0, 1.2, 0);
    }
    this.prize.visible = open > 0 && state.phase !== 'over';
    if (this.prize.visible) {
      const t = Math.min(1, open / 0.55);
      const over = 1 + Math.sin(t * Math.PI) * 0.25;
      this.prize.position.set(PLACE.x, PLACE.y + 0.4 + t * 1.35 * over, PLACE.z);
      this.prize.scale.setScalar(0.35 + 1 * t * over);
      this.prize.rotation.y = -0.5 + open * 1.1;
    }
  }

  /** Kupione rzeczy stoją na stole przed tym, kto za nie zapłacił. */
  private lots(state: AuctionState): void {
    const key = state.players.map((p) => p.won.length).join();
    if (key === this.goodsKey) return;
    this.goodsKey = key;
    this.goods.clear();
    state.players.forEach((p, id) => {
      const { x, z, turn } = this.men[id]!.seat;
      p.won.forEach(({ crate }, i) => {
        const lot = state.lots[crate]!;
        const model = lotModel(lot.items[lot.truth]!);
        const side = 0.68 - (i % 4) * 0.45;
        model.scale.setScalar(0.42);
        model.position.set(x + Math.sin(turn) * 0.86 + Math.cos(turn) * side, 0.9 + Math.floor(i / 4) * 0.45, z + Math.cos(turn) * 0.86 - Math.sin(turn) * side);
        model.rotation.y = turn - 0.4;
        this.goods.add(model);
      });
    });
  }

  private boots(state: AuctionState, now: number, time: number, dt: number): void {
    state.shoes.forEach((shoe, i) => {
      const mesh = (this.shoes[i] ??= this.scene.add(shoeModel()).children.at(-1)!);
      const t = Math.min(1, Math.max(0, 1 - (shoe.landsAt - now) / RULES.flyTicks));
      const [a, b] = [this.men[shoe.from]!.seat, this.men[shoe.to]!.seat];
      mesh.visible = true;
      // Leci łukiem przed stołem, żeby było go widać nad głowami.
      mesh.position.set(a.x + (b.x - a.x) * t, 1.9 + Math.sin(t * Math.PI) * 1.5 - t * 0.1, a.z + (b.z - a.z) * t + 0.4 + Math.sin(t * Math.PI) * 1.4);
      mesh.rotation.set(time / 70, 0.5, time / 110);
      mesh.scale.setScalar(1.35);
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
    const from = new THREE.Vector3(0, 4.5, 10.9);
    const to = new THREE.Vector3(0, 1.45, 0);
    if (state.phase === 'open') {
      from.set(Math.sin(time / 2400) * 0.3, 3.6, 10.2);
      to.set(0, 1.9, 1);
    } else if (eye < 0) from.x = Math.sin(time / 5000) * 1.4;
    // Na wąskim ekranie kamera odjeżdża, żeby zmieścili się skrajni generałowie.
    const wide = this.men.length * GAP + 1.5;
    const fits = 2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect * (from.z + 2.6);
    if (fits < wide) from.z += (wide - fits) / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect);
    const k = dt ? soft(dt, 3.4) : 1;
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
