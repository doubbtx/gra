import { Mechanisms } from './mechanisms.ts';
import { Debris } from './debris.ts';
import { blockAt, elevation, GATE, MILL, roofOf, TRACK, gateHeight, trainX } from '../sim/course.ts';
import * as T from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Quality } from '../../ui/quality.ts';
import { bake, ball, put, tube } from '../../ui/kit.ts';
import type { Look } from '../../game/shell.ts';
import { LAYOUTS, RULES as R } from '../data/rules.ts';
import { type Preview, reachOf } from '../sim/flight.ts';
import { canBrake, dropping, type Golf, type Event, landing } from '../sim/golf.ts';
import { flag, gun, landscape, umbrella } from './models.ts';

const GOOD = '#9dff5c',
  BAD = '#ff4a36';
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Płaska obręcz na ziemi, widoczna też przez trawę i dachy. */
function hoop(r: number, color: string, width = 0.28) {
  const mesh = new T.Mesh(new T.RingGeometry(r - width, r, 48), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: false, fog: false, side: T.DoubleSide }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 5;
  mesh.visible = false;
  return mesh;
}
/** Znak w miejscu ostatniego lądowania. */
function cross() {
  const g = new T.Group();
  for (const a of [-1, 1]) {
    const bar = new T.Mesh(new T.BoxGeometry(3, 0.06, 0.5), new T.MeshBasicMaterial({ color: '#ff4a36', fog: false }));
    bar.rotation.y = (a * Math.PI) / 4;
    g.add(bar);
  }
  g.visible = false;
  return g;
}

export class World {
  readonly art = new Art();
  calm = false;
  overview = false;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(54, 1, 0.12, 320);
  private renderer: T.WebGLRenderer;
  private quality: Quality;
  private target = flag();
  private course = -1;
  private ground = new T.Group();
  private men: { figure: Figure; cannon: ReturnType<typeof gun>; shadow: T.Group; umbrella: T.Group }[] = [];
  /** Tor strzału bez wiatru, widać go przy nabijaniu prochu. */
  private dots = Array.from({ length: 46 }, (_, i) => bake(ball(0.16, i % 3 ? '#fffade' : '#ffb521', 'glow')));
  /** Kropki co dziesięć metrów na ziemi, dokładnie tam, gdzie patrzy lufa. */
  private line = Array.from({ length: 12 }, (_, i) => bake(tube(i % 5 === 4 ? 0.75 : 0.42, i % 5 === 4 ? 0.75 : 0.42, 0.05, '#fffade', 'glow'), { shadows: false }));
  private ring = hoop(R.cup + 0.2, GOOD, 0.6);
  /** Słup nad obręczą, bo z daleka sama obręcz jest za cienka. */
  private beam = new T.Mesh(
    new T.CylinderGeometry(0.22, 0.22, 8, 8, 1, true),
    new T.MeshBasicMaterial({ color: GOOD, transparent: true, opacity: 0.55, depthWrite: false, fog: false }),
  );
  private drop = hoop(R.cup, '#ffffff', 0.4);
  private cross = cross();
  private shells: { hoop: T.Mesh; column: T.Mesh }[] = Array.from({ length: 8 }, () => ({
    hoop: hoop(R.flak.radius, '#ff3a24', 0.5),
    column: new T.Mesh(
      new T.CylinderGeometry(R.flak.radius, R.flak.radius, 34, 28, 1, true),
      new T.MeshBasicMaterial({ color: '#ff3a24', transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide, fog: false }),
    ),
  }));
  /** Zapowiedź lądowania, z której korzysta też tarcza z metrami. */
  aimed: Preview | null = null;
  private sun = new T.DirectionalLight('#fff0cb', 2.45);
  private snap = true;
  private moving = new Mechanisms();
  private debris = new Debris();
  private aerial = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  private flagZ = 0;
  /** 0 przy celowaniu, 1 przy nabijaniu. */
  private lift = 0;
  marker: HTMLElement | null = null;
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    const sun = this.sun;
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 0.1, far: 110 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.035;
    this.scene.add(this.moving.root, this.debris.mesh, sun, sun.target, new T.HemisphereLight('#fff8ef', '#b3a5b9', 1.64), this.target, this.ring, this.beam, this.drop, this.cross, ...this.dots, ...this.line, ...this.shells.flatMap((a) => [a.hoop, a.column]));
    this.quality = new Quality(this.renderer, [sun]);
  }
  resize(w: number, h: number, ratio: number) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.quality.resize(w, h, ratio);
  }
  private remove(g: T.Group) {
    this.scene.remove(g);
    g.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
  }
  reset(cast: readonly number[], s: Golf) {
    this.art.refresh();
    this.debris.clear();
    for (const a of this.men) {
      this.scene.remove(a.figure.root);
      this.remove(a.cannon.root);
      this.remove(a.shadow);
      this.remove(a.umbrella);
    }
    this.men = s.players.map((p, i) => {
      const id = cast[i]!;
      const figure = new Figure(this.art, id, false);
      const cannon = gun(GENERALS[id]!.uniform, p.gear);
      const shadow = bake(tube(0.74, 0.74, 0.02, '#44332e'), { shadows: false });
      const shade = umbrella(GENERALS[id]!.uniform, GENERALS[id]!.trim);
      this.scene.add(figure.root, cannon.root, shadow, shade);
      return { figure, cannon, shadow, umbrella: shade };
    });
    this.snap = true;
  }
  /** Wysokość tego, na czym się tu stanie: dachu albo ziemi. */
  private top(id: number, x: number, y: number) {
    const block = blockAt(id, x, y);
    return block ? roofOf(id, block, x) : elevation(id, x, y);
  }
  private place(ring: T.Mesh, at: Preview | null, id: number, color: string) {
    ring.visible = !!at;
    if (!at) return;
    ring.position.set(at.x, Math.max(at.z, this.top(id, at.x, at.y)) + 0.15, -at.y);
    (ring.material as T.MeshBasicMaterial).color.set(color);
  }
  onEvents(events: readonly Event[], s: Golf, human = -1) {
    for (const e of events) {
      if (e.player !== human) continue;
      if (e.type === 'fire' || e.type === 'cup') this.cross.visible = false;
      if (e.type !== 'out' && e.type !== 'land' && e.type !== 'mud') continue;
      const id = s.plan[s.hole]!;
      this.cross.visible = s.players[human]!.shots > 0 && e.type === 'out' && elevation(id, e.x!, e.y!) > -16;
      this.cross.position.set(e.x!, elevation(id, e.x!, e.y!) + 0.15, -e.y!);
    }
    if (!this.calm) this.debris.add(events, s);
  }
  render({ state: s, eye, time, dt }: Look<Golf>) {
    this.quality.frame();
    const id = s.plan[s.hole]!;
    if (this.course !== id) {
      this.remove(this.ground);
      this.course = id;
      this.ground = landscape(id);
      this.scene.add(this.ground);
      const sky = ['#77c8f7', '#82d8fb', '#c2e0fa', '#ffbf85'][id]!;
      this.scene.background = new T.Color(sky);
      this.scene.fog = new T.Fog(sky, 66, 182);
      this.snap = true;
    }
    const p = s.players[Math.max(0, eye)]!;
    this.moving.move(id, s.tick);
    this.debris.draw(s.tick);
    this.flagZ = elevation(id, s.cup.x, s.cup.y);
    this.target.position.set(s.cup.x, this.flagZ, -s.cup.y);
    this.target.rotation.y = s.wind < 0 ? Math.PI : 0;
    let done = 0;
    s.players.forEach((q, i) => {
      const { figure, cannon, shadow, umbrella } = this.men[i]!;
      const yaw = -Math.atan2(q.dx, q.dy);
      const pitch = Math.atan(q.slope);
      const loading = !q.flying && !q.place;
      const recovery = this.calm ? 1 : Math.min(1, Math.max(0, (s.tick - q.landed) / 24));
      cannon.root.visible = loading && recovery > 0.54;
      cannon.root.scale.setScalar(Math.min(1, Math.max(0.01, (recovery - 0.54) * 2.5)));
      cannon.root.position.set(q.x, q.z, -q.y);
      cannon.root.rotation.y = yaw;
      cannon.pivot.rotation.x = pitch;
      figure.pose({ speed: 0, sideSpeed: 0, loaded: false, charging: false, slope: 0, stunned: false, time, dt, stack: [] });
      const man = figure.root;
      man.rotation.order = 'YXZ';
      man.scale.setScalar(loading ? 0.95 : 1);
      man.rotation.set(0, 0, 0);
      if (q.place) {
        const t = done++ * 2.4;
        put(man, s.cup.x + Math.cos(t) * 2.4, this.flagZ + 0.1, -s.cup.y + 2.4 * Math.sin(t), 0, -t, 0);
      } else if (loading && recovery < 0.72) {
        const t = recovery / 0.72;
        const tilt = Math.PI * (1 - t);
        man.rotation.set(tilt, yaw, 0.3 * (1 - t));
        man.position.set(q.x, q.z + 1 + Math.sin(t * Math.PI) * 0.82, -q.y).sub(new T.Vector3(0, 1, 0).applyEuler(man.rotation));
      } else if (loading) {
        const d = 1.62 * Math.cos(pitch);
        put(man, q.x + d * q.dx, q.z + 1.18 + 1.62 * Math.sin(pitch), -q.y - d * q.dy, pitch - Math.PI / 2, yaw, 0);
      } else {
        const tumbling = q.bumped > s.tick || q.boosted || q.downedAt > q.shotAt;
        const turn = Math.min(1, (s.tick - q.shotAt) / 89);
        const angle = q.braked ? -0.12 : this.calm || q.sliding ? -0.3 : tumbling ? (s.tick - q.shotAt) * 0.18 : Math.PI * 2 * turn * turn * (3 - 2 * turn) - 0.28;
        man.rotation.set(angle, yaw, this.calm ? 0 : 0.32 * Math.sin(time * 0.006));
        man.position.set(q.x, q.z + 1.1, -q.y).sub(new T.Vector3(0, 1, 0).applyEuler(man.rotation));
      }
      umbrella.visible = q.flying && q.braked;
      umbrella.position.set(q.x, q.z + 1.9, -q.y);
      umbrella.rotation.set(0.1 * Math.sin(time * 0.005), time * 0.0012, 0.1 * Math.cos(time * 0.004));
      shadow.visible = q.flying;
      shadow.position.set(q.x, this.top(id, q.x, q.y) + 0.07, -q.y);
    });
    // Własny strzał: linia kierunku, a przy nabijaniu tor i obręcz w miejscu lądowania bez wiatru.
    const mine = eye >= 0 && s.phase !== 'over';
    const aiming = mine && !p.flying && !p.place && s.phase === 'play';
    const charging = aiming && p.charge > 0;
    this.aimed = charging ? landing(s, p, reachOf(p.charge, p.slope)) : null;
    const ahead = this.aimed;
    this.line.forEach((dot, i) => {
      const d = (i + 1) * 10,
        x = p.x + p.dx * d,
        y = p.y + p.dy * d;
      const z = this.top(id, x, y);
      dot.visible = aiming && Math.abs(x) < 33 && y < s.cup.y + 15 && z > -10;
      dot.position.set(x, z + 0.1, -y);
    });
    this.dots.forEach((dot, i) => {
      const at = ahead?.path[i];
      dot.visible = !!at;
      if (at) dot.position.set(at.x, at.z, -at.y);
    });
    this.place(this.ring, ahead, id, ahead?.ok === false ? BAD : GOOD);
    this.beam.visible = !!ahead;
    this.beam.position.copy(this.ring.position).y += 4;
    (this.beam.material as T.MeshBasicMaterial).color.copy((this.ring.material as T.MeshBasicMaterial).color);
    const falling = mine && p.flying && (canBrake(s, p) || p.braked) ? dropping(s, p) : null;
    this.place(this.drop, falling, id, falling?.ok === false ? BAD : '#ffffff');
    this.shells.forEach(({ hoop, column }, i) => {
      const a = s.shells[i];
      hoop.visible = column.visible = !!a;
      if (!a) return;
      const z = Math.max(-9, this.top(id, a.x, a.y));
      hoop.position.set(a.x, z + 0.2, -a.y);
      column.position.set(a.x, z + 17, -a.y);
      (column.material as T.MeshBasicMaterial).opacity = 0.12 + 0.2 * (1 - (a.at - s.tick) / R.flak.delay);
    });

    const h = p.flying ? Math.max(0, Math.min(14, (p.z - elevation(id, p.x, p.y)) * 0.62)) : 0;
    // Przy nabijaniu kamera idzie w górę, żeby było widać obręcz i flagę na ziemi.
    this.lift += ((charging ? 1 : 0) - this.lift) * (this.calm ? 1 : 1 - Math.exp(-dt * 7));
    const lift = p.flying || p.place ? 0 : this.lift;
    // Przy fladze odsuwamy się w bok, żeby własny generał nie zasłaniał dołka.
    const side = p.flying ? 0 : Math.max(0, 1 - Math.hypot(s.cup.x - p.x, s.cup.y - p.y) / 20) * 3;
    const back = p.flying ? 7.3 + h * 0.21 : 9.5 + lift * 5;
    const pos = p.place
      ? new T.Vector3(s.cup.x + 5, this.flagZ + 10, 11 - s.cup.y)
      : new T.Vector3(p.x - p.dx * back + side * p.dy, p.z + (p.flying ? 4.4 + h * 0.38 : 7.5 + lift * 9.5), -p.y + p.dy * back + side * p.dx);
    // Za budynkiem podnieś kamerę, żeby nie schowała się w murze.
    if (!p.flying && !p.place) {
      const extra =
        id === 0
          ? { x: 0, y: GATE, w: 12, d: 1.5, h: gateHeight(s.tick) }
          : id === 1
            ? { x: MILL.x, y: MILL.y, w: 20, d: 1.5, h: 21 }
            : id === 2
              ? { x: trainX(s.tick), y: TRACK, w: 30, d: 3.5, h: 5.5 }
              : null;
      const blocks = LAYOUTS[id]!.blocks;
      for (const b of extra ? [...blocks, extra] : blocks) {
        for (let i = 1; i <= 8; i++) {
          const t = i / 8;
          if (Math.abs(p.x + (pos.x - p.x) * t - b.x) < b.w / 2 + 0.5 && Math.abs(p.y - (pos.z + p.y) * t - b.y) < b.d / 2 + 0.5)
            pos.y = Math.max(pos.y, Math.min(25, (elevation(id, b.x, b.y) + b.h - p.z) / t + 2) + p.z);
        }
      }
    }
    const map = this.overview && eye >= 0;
    const guarding = !!p.place && eye >= 0;
    const view = guardView(s);
    if (guarding) {
      const size = view.height / 2;
      Object.assign(this.aerial, { left: -size * this.camera.aspect, right: size * this.camera.aspect, top: size, bottom: -size });
      this.aerial.position.set(0, 105, -view.mid);
      this.aerial.rotation.x = -Math.PI / 2;
      this.aerial.updateProjectionMatrix();
    }
    const mid = LAYOUTS[id]!.cup.y / 2;
    if (map) pos.set(-14, mid * 1.77 + 24, 18 - mid);
    this.camera.position.lerp(pos, this.snap || this.calm || map ? 1 : 1 - Math.exp(-dt * 14));
    this.snap = map;
    (this.scene.fog as T.Fog).near = map || guarding ? 135 : 66;
    (this.scene.fog as T.Fog).far = map || guarding ? 240 : 182;
    if (map) this.camera.lookAt(0, 0, -mid);
    else if (p.place) this.camera.lookAt(s.cup.x, this.flagZ + 1, -s.cup.y);
    else {
      const far = p.flying ? 11 : 14 + lift * 14;
      const at = new T.Vector3(p.x + p.dx * far + side * p.dy * 0.6, p.z + (p.flying ? 1.35 - h * 0.65 : 2.2 - lift * 2), -p.y - p.dy * far + side * p.dx * 0.6);
      // Na początku dołka kamera leci od flagi do własnej armaty.
      const k = s.phase === 'ready' && !this.calm ? smooth(Math.min(1, Math.max(0, (s.tick - s.phaseEndsAt + R.ready - 50) / (R.ready - 75)))) : 1;
      if (k < 1) {
        const from = new T.Vector3(s.cup.x - p.dx * 15, this.flagZ + 9, -s.cup.y + p.dy * 15);
        this.camera.position.lerpVectors(from, pos, k);
        this.camera.position.y += 10 * k * (1 - k) * 4;
        at.lerp(new T.Vector3(s.cup.x, this.flagZ + 2, -s.cup.y), 1 - k);
      }
      this.camera.lookAt(at);
    }
    const x = p.place ? s.cup.x : p.x,
      y = p.place ? s.cup.y : p.y;
    this.sun.position.set(x - 26, 38, 16 - y);
    this.sun.target.position.set(x, 0, -y);
    this.renderer.render(this.scene, guarding ? this.aerial : this.camera);
    if (this.marker) {
      const target = new T.Vector3(s.cup.x, this.flagZ + 6.6, -s.cup.y).project(this.camera);
      const off = target.z > 1 || Math.abs(target.x) > 0.92;
      const right = (s.cup.x - p.x) * p.dy - (s.cup.y - p.y) * p.dx > 0;
      this.marker.hidden = !!p.place || map;
      this.marker.style.left = (off ? (right ? 94 : 6) : 50 + 50 * target.x) + '%';
      this.marker.style.top = (off ? 44 : Math.max(17, Math.min(80, 50 - 50 * target.y))) + '%';
      this.marker.dataset.side = off ? (right ? 'right' : 'left') : '';
    }
  }
}

/* Widok z dołka. */
export function guardView(s: Golf) {
  const mid = LAYOUTS[s.plan[s.hole]!]!.cup.y / 2;
  return { mid, height: 2 * mid + 55 };
}
