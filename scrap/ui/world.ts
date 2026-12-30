import * as T from 'three';
import { decor, garageScene, skies } from './scenery.ts';
import { GENERALS } from '../../src/data/generals.ts';
import { Art } from '../../src/ui/figure.ts';
import { Quality } from '../../src/ui/quality.ts';
import { bake, box, group, put, sign } from '../../src/ui/kit.ts';
import type { Look } from '../../src/game/shell.ts';
import { isGun } from '../data/parts.ts';
import { press, shrink, target, type State, type Event } from '../sim/game.ts';
import { chunk, vehicle, pose, yard, dark, steel, red, cyan, gold, white } from './models.ts';

const bar = new T.BoxGeometry(1, 1, 1),
  flame = new T.ConeGeometry(1, 1, 6),
  puff = new T.IcosahedronGeometry(1, 0),
  disc = new T.CylinderGeometry(1, 1, 1, 32),
  ring = new T.TorusGeometry(1, 0.044, 6, 40);
const colors = new Map<string, T.MeshBasicMaterial>();
function block(shape: T.BufferGeometry, c: string) {
  if (!colors.has(c)) colors.set(c, new T.MeshBasicMaterial({ color: c }));
  return new T.Mesh(shape, colors.get(c));
}
const v = (x: number, y: number, h = 0) => new T.Vector3(x, h, -y);
type Bit = { root: T.Object3D; speed: T.Vector3; until: number; spin: boolean };
export class World {
  art = new Art();
  calm = false;
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(54, 1, 0.15, 160);
  renderer: T.WebGLRenderer;
  quality: Quality;
  cars: ReturnType<typeof vehicle>[] = [];
  cast: readonly number[] = [];
  arenas = [0, 1, 2].map((id) => group(yard(id), decor(id)));
  workshop = garageScene();
  bits: Bit[] = [];
  decals = group();

  plate?: T.Mesh;
  angle = 0;
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    const light = new T.DirectionalLight('#ffdfac', 3.1);
    light.position.set(-19, 36, 14);
    light.castShadow = true;
    Object.assign(light.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, far: 100 });
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.mapSize.set(1536, 1536);
    light.shadow.normalBias = 0.035;
    this.renderer.shadowMap.enabled = true;
    this.quality = new Quality(this.renderer, [light]);
    this.scene.add(light, new T.HemisphereLight('#ffe8d9', '#756853', 1.78), this.decals, ...this.arenas);
    this.scene.add(this.workshop);
    this.scene.fog = new T.Fog('#ffdfbf', 30, 88);
  }
  resize(w: number, h: number, ratio: number) {
    this.quality.resize(w, h, ratio);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  reset(cast: readonly number[]) {
    this.art.refresh();
    if (this.plate) this.workshop.remove(this.plate);
    const driver = GENERALS[cast[0]!]!;
    this.plate = put(sign(2.7, 0.56, driver.uniform, '#fff', [[driver.name.toUpperCase(), 0.56]]), -3, 3.2, -9.42);
    this.workshop.add(this.plate);
    this.cast = cast;
    this.angle = 0;
    this.cars.forEach((c) => this.scene.remove(c.root));
    this.cars = [];
    this.bits.forEach((b) => this.scene.remove(b.root));
    this.bits = [];
  }
  onEvents(events: readonly Event[], s: State) {
    for (const e of events) {
      const p = s.players[e.player]!;
      const add = (root: T.Object3D, speed: T.Vector3, life: number, spin = true) => {
        this.bits.push({ root, speed, until: s.tick + life, spin });
        this.scene.add(root);
      };
      if (e.type === 'shot') {
        const a = v(e.x, e.y, 2.1),
          b = v(e.tx, e.ty, 1.4);
        const beam = block(bar, [red, cyan, gold, white][e.id - 8]!);
        beam.position.lerpVectors(a, b, 0.5);
        beam.scale.set(0.12, 0.12, a.distanceTo(b));
        beam.lookAt(b);
        add(beam, v(0, 0), 8, false);
      }
      if (e.type === 'wreck') {
        const hull = bake(group(put(box(2.4, 0.7, 3.8, dark), 0, 0.57, 0), put(box(1.65, 0.64, 1.47, steel), 0, 1.09, 0)));
        hull.position.copy(v(e.x, e.y));
        hull.rotation.y = -Math.atan2(p.dx, p.dy);
        add(hull, v(0, 0, -0.8), 80, false);
        for (let j = 0; j < 4; j++) {
          const tire = chunk(-3);
          tire.position.copy(v(e.x, e.y, 0.8));
          add(tire, v(j % 2 ? 6 : -6, j > 1 ? 5 : -5, 8 + j), 92);
        }
      }
      if (e.type === 'hit' || e.type === 'break' || e.type === 'wreck') {
        const n = e.type === 'wreck' ? 27 : 6;
        for (let j = 0; j < n; j++) {
          const big = e.type === 'break' && !j;
          const obj = big ? chunk(e.id) : block(bar, [gold, red, white][j % 3]!);
          if (!big) obj.scale.set(0.09, 0.1, 0.18 + Math.random() * 0.32);
          obj.position.copy(v(e.x, e.y, 1.3 + p.z));
          add(obj, v(Math.random() * 11 - 5.5, Math.random() * 11 - 5.5, 4 + Math.random() * 6), big ? 92 : n + 12);
        }
      }
    }
  }
  project(x: number, y: number, height: number) {
    const a = v(x, y, height).project(this.camera);
    return { x: (1 + a.x) * 50, y: (1 - a.y) * 50, visible: a.z <= 1 && a.z >= -1 && Math.abs(a.x) < 1 && Math.abs(a.y) < 1 };
  }
  render({ eye, state: s, dt }: Look<State>) {
    const me = Math.max(eye, 0),
      p = s.players[me]!,
      t = s.tick;
    const garage = eye < 0 || s.phase === 'build' || s.phase === 'swap',
      show = !garage && s.phase === 'show';
    const sky = ['#ffcf99', '#9dd6e2', '#f8ad94'][s.yard]!;
    this.scene.background = new T.Color(sky);
    this.scene.fog!.color.set(skies[s.yard]![0]!);
    this.workshop.visible = garage;
    this.arenas.forEach((a, i) => (a.visible = !garage && i === s.yard));

    this.decals.clear();
    const mark = (shape: T.BufferGeometry, c: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const mesh = block(shape, c);
      mesh.position.copy(v(x, y, z));
      mesh.scale.set(w, h, d);
      this.decals.add(mesh);
      return mesh;
    };
    const circle = (x: number, y: number, r: number, c: string, z = 0.1) => {
      mark(ring, c, x, y, z, r, r, r).rotation.x = -Math.PI / 2;
    };
    s.players.forEach((q, i) => {
      const n = this.cast[i]!,
        old = this.cars[i];
      if (!old || old.kit !== q.kit.join(',')) {
        if (old) this.scene.remove(old.root);
        const fresh = vehicle(this.art, n, q.kit);
        this.cars[i] = fresh;
        this.scene.add(fresh.root);
      }
      const c = this.cars[i]!;
      c.root.visible = garage ? i === me : !!q.hp;
      if (!c.root.visible) return;
      pose(c, q, t, garage, dt);
      if (garage) {
        c.root.position.set(-3, 0, -6.14);
        c.root.rotation.y = 2.21 + this.angle + (this.calm ? 0 : 0.18 * Math.sin(t * 0.012));
      } else if (show) {
        c.root.position.set((i - (s.players.length - 1) / 2) * 4.8, 0, 0);
        c.root.rotation.y = 2.78;
        if (i === me) circle(c.root.position.x, 0, 2.28, gold);
      } else {
        c.root.position.copy(v(q.x, q.y));
        c.root.rotation.y = -Math.atan2(q.dx, q.dy);
        if (q.flash > t) circle(q.x, q.y, 2.14, red);
        if (q.flip <= t && q.vx * q.vx + q.vy * q.vy > 90)
          for (const side of [-1, 1])
            for (let n = 0; n < 3; n++) {
              const a = ((t + n * 6) % 18) / 18,
                x = q.x - q.dx * (1.72 + a * 2.7) + q.dy * side * 1.14,
                y = q.y - q.dy * (1.72 + a * 2.7) - q.dx * side * 1.14;
              mark(puff, ['#eac094', '#b49777', '#9187a1'][s.yard]!, x, y, 0.17 + a * 0.32, 0.23 + a * 0.21, 0.19 + a * 0.22, 0.35);
            }
        if (q.until > t && q.hook >= 0) {
          const owner = s.players[q.hook]!;
          const rope = mark(bar, gold, (q.x + owner.x) / 2, (q.y + owner.y) / 2, 1.37, 0.085, 0.085, Math.hypot(q.x - owner.x, q.y - owner.y));
          rope.lookAt(v(owner.x, owner.y, 1.37));
        }
        if (q.magnet > t) circle(q.x, q.y, 2.5 + (t % 30) * 0.19, cyan);
        if (q.wet > t) circle(q.x, q.y, 1.96, cyan);
        if (q.boost > t)
          for (const a of [-1, 1])
            mark(
              disc,
              gold,
              q.x - q.dx * 2.7 + a * q.dy * 0.64,
              q.y - q.dy * 2.7 - a * q.dx * 0.64,
              0.7,
              0.27,
              2,
              0.27,
            ).quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v(q.dx, q.dy));
        if (!q.engine || q.hp < 50)
          for (let k = 0; k < 4; k++) {
            const u = ((t + 13 * k) % 52) / 52;
            mark(puff, k ? dark : red, q.x - q.dx * (1 + u), q.y - q.dy * (1 + u), 1.6 + u * 2, 0.22 + u * 0.3, 0.4, 0.22 + u * 0.3);
          }
      }
    });
    const cam = this.camera;
    const swap = s.phase === 'swap';
    const zoom = [46, 62, 52, 55][p.kit[8]!]!;
    cam.fov = garage ? zoom + (swap ? 5 : 0) : show ? 48 : 59;
    if (garage) {
      const left = Math.min(360, innerWidth * 0.3),
        bottom = Math.min(174, innerHeight * 0.255);
      cam.setViewOffset(
        innerWidth,
        innerHeight,
        -left * 0.5 + (swap ? Math.min(335, innerWidth * 0.285) * 0.5 : 0),
        (bottom - 60) * 0.5,
        innerWidth,
        innerHeight,
      );
    } else if (cam.view?.enabled) cam.clearViewOffset();
    cam.near = garage || show ? 0.15 : p.hp ? 4.8 : 10;
    if (garage) {
      cam.position.set(-3, 3.15, -6.14 + Math.max(6.7, 8.35 / cam.aspect));
      cam.lookAt(-3, p.kit[8] === 1 ? 1.32 : 1.13, -6.14);
    } else if (show) {
      const x = (s.players.length - 1) * 2.4 * (1 - (2 * (s.phaseEndsAt - t)) / 240);
      cam.position.set(x + 1.6, 2.62, 8.8);
      cam.lookAt(x, 1.45, 0);
    } else {
      const r = shrink(s);
      if (r > 0)
        for (const a of [-1, 1]) {
          mark(bar, '#dc4530', a * (26 - r / 2), 0, 0.04, r, 0.036, 38);
          mark(bar, '#dc4530', 0, a * (19 - r / 2), 0.04, 52, 0.037, r);
        }
      if (s.yard === 0) {
        const { x, left } = press(s);
        mark(bar, left < 90 ? red : gold, x, 0, 0.068, 6, 0.018, 39);
        for (let y = -18; y <= 18; y += 3) mark(bar, dark, x, y, 0.081, 5.9, 0.015, 0.42).rotation.y = 0.22;
        if (left < 92) {
          const h = left < 22 ? left * 0.52 + 0.52 : 12;
          mark(bar, steel, x, 0, h, 5.8, 1, 40);
          for (let j = -19; j <= 19; j += 2) {
            mark(bar, gold, x, j, h - 0.33, 5.91, 0.54, 1.25);
            mark(bar, dark, x, j, h + 0.12, 5.95, 0.35, 1.15);
          }
        }
      } else if (s.yard === 1 && t >= s.repair) {
        circle(0, 0, 2.55, '#73ff87');
        for (const w of [0, 1]) mark(bar, '#67ff76', 0, 0, 0.9 + Math.sin(t * 0.08) * 0.14, w ? 0.55 : 2, w ? 2 : 0.55, 0.52).rotation.y = t * 0.03;
      } else if (s.yard === 2) {
        for (const a of [-1, 1]) {
          mark(bar, dark, 0, a * 7, 0.075, 54, 0.028, 4.8);
          for (let k = -26; k < 27; k += 4)
            for (const b of [-1, 1]) mark(bar, gold, k + a * (t % 40) * 0.1, a * 7 + b, 0.103, 0.58, 0.03, 2.55).rotation.y = -b * a * 0.56;
        }
      }
      for (const a of s.pools) {
        mark(disc, a.fire ? red : dark, a.x, a.y, 0.14, 2.7, 0.04, 2.7);
        if (a.fire)
          for (let k = 0; k < 7; k++) {
            const x = a.x + Math.sin(k * 2.7) * 1.69,
              y = a.y + Math.cos(k * 2.7) * 1.69,
              h = 1.36 + Math.sin(k + t * 0.18) * 0.62;
            mark(flame, '#fa6622', x, y, h * 0.5 + 0.15, 0.67, h, 0.67).rotation.z = Math.sin(k + t * 0.18) * 0.23;
            mark(flame, gold, x + 0.06, y, h * 0.32 + 0.15, 0.74, h * 0.64, 0.74);
            mark(puff, '#ffe785', x + 0.19, y + 0.18, 1.3 + ((k * 7 + t) % 21) * 0.071, 0.09, 0.13, 0.09);
          }
      }
      for (const a of s.drops) {
        circle(a.x, a.y, 3.2, red, 0.2);
        const h = 0.5 + (a.at - t) * 0.22;
        for (let j = 0; j < 6; j++) {
          const x = a.x + Math.sin(t * 0.06 + j) * 0.78,
            y = a.y + Math.cos(t * 0.06 + j) * 0.78;
          mark(bar, [red, dark, steel, gold][j % 4]!, x, y, h + (j % 3) * 0.41, 1.14, 0.72, 1.26).rotation.set(j * 0.27, t * 0.06, j * 0.1);
        }
      }
      if (!p.hp) {
        cam.position.copy(v(p.x, p.y - 13, 11));
        cam.lookAt(v(p.x, p.y + 1));
        circle(p.x, p.y, 3.2, gold, 0.24);
        mark(bar, gold, p.x, p.y, 5, 1.12, 0.84, 1.1);
        mark(bar, dark, p.x, p.y, 10, 0.12, 10, 0.12);
        for (const a of [-1, 1]) {
          mark(bar, steel, p.x + a * 0.75, p.y, 4, 0.28, 1.7, 0.32).rotation.z = a * 0.41;
          mark(bar, dark, p.x + a * 0.91, p.y, 3, 0.28, 0.97, 0.32).rotation.z = -a * 0.7;
        }
      } else {
        const shake = this.calm ? 0 : Math.max(0, p.flash - t) * 0.016;
        cam.position.copy(v(p.x - p.dx * 8.15 + shake * Math.sin(t * 7), p.y - p.dy * 8.15, 4.47 + shake * Math.cos(t * 7)));
        cam.lookAt(v(p.x + p.dx * 4, p.y + p.dy * 4, 0.76));
        for (const [k, id] of p.kit.entries())
          if (isGun(id)) {
            const { end, victim, origin } = target(s, p, k);
            const c = victim ? '#86ff7c' : white;
            circle(end.x, end.y, 0.51, c, 0.23);
            for (let j = 1; j <= 6; j++)
              mark(disc, c, origin.x + ((end.x - origin.x) * j) / 7, origin.y + ((end.y - origin.y) * j) / 7, 0.24, 0.082, 0.08, 0.082);
          }
      }
    }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.bits = this.bits.filter((b) => {
      if (garage || show || b.until <= t) {
        this.scene.remove(b.root);
        return false;
      }
      b.root.position.addScaledVector(b.speed, dt);
      if (b.spin) {
        b.speed.y -= 18 * dt;
        b.root.rotation.x += dt * 8;
        b.root.rotation.z += dt * 3;
      }
      return true;
    });
    this.quality.frame();
    this.renderer.render(this.scene, cam);
  }
}
