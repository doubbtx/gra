import * as T from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Quality } from '../../ui/quality.ts';
import { bake, ball, put, tube } from '../../ui/kit.ts';
import type { Look } from '../../game/shell.ts';
import { LAYOUTS, RULES as R } from '../data/rules.ts';
import { type Golf, velocity } from '../sim/golf.ts';
import { flag, gun, landscape } from './models.ts';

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
  private men: { figure: Figure; cannon: ReturnType<typeof gun>; shadow: T.Group }[] = [];
  private dots = Array.from({ length: 13 }, (_, i) => bake(ball(0.095, i % 3 ? '#fffade' : '#ffb521', 'glow')));
  private sun = new T.DirectionalLight('#fff0cb', 2.45);
  private snap = true;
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
    this.scene.add(sun, sun.target, new T.HemisphereLight('#fff8ef', '#b3a5b9', 1.64), this.target, ...this.dots);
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
    for (const a of this.men) {
      this.scene.remove(a.figure.root);
      this.remove(a.cannon.root);
      this.remove(a.shadow);
    }
    this.men = s.players.map((p, i) => {
      const id = cast[i]!;
      const figure = new Figure(this.art, id, false);
      const cannon = gun(GENERALS[id]!.uniform, p.gear);
      const shadow = bake(tube(0.74, 0.74, 0.02, '#44332e'), { shadows: false });
      this.scene.add(figure.root, cannon.root, shadow);
      return { figure, cannon, shadow };
    });
    this.snap = true;
  }
  onEvents() {}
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
    this.target.position.set(s.cup.x, 0, -s.cup.y);
    this.target.rotation.y = s.wind < 0 ? Math.PI : 0;
    let done = 0;
    s.players.forEach((q, i) => {
      const { figure, cannon, shadow } = this.men[i]!;
      const yaw = -Math.atan2(q.dx, q.dy);
      const pitch = Math.atan(q.slope);
      const loading = !q.flying && !q.place;
      cannon.root.visible = loading;
      put(cannon.root, q.x, 0, -q.y, 0, yaw);
      cannon.pivot.rotation.x = pitch;
      figure.pose({ speed: 0, sideSpeed: 0, loaded: false, charging: false, slope: 0, stunned: false, time, dt, stack: [] });
      const man = figure.root;
      man.rotation.order = 'YXZ';
      man.scale.setScalar(loading ? 0.95 : 1);
      if (q.place) {
        const t = done++ * 2.4;
        put(man, s.cup.x + Math.cos(t) * 2.4, 0.1, -s.cup.y + 2.4 * Math.sin(t), 0, -t, 0);
      } else if (loading) {
        const d = 1.62 * Math.cos(pitch);
        put(man, q.x + d * q.dx, 1.18 + 1.62 * Math.sin(pitch), -q.y - d * q.dy, pitch - Math.PI / 2, yaw, 0);
      } else {
        put(man, q.x, q.z + 0.15, -q.y, -0.35, yaw, this.calm ? 0 : 0.24 * Math.sin(time * 0.005));
      }
      shadow.visible = q.flying;
      shadow.position.set(q.x, 0.06, -q.y);
    });
    this.dots.forEach((dot, i) => {
      dot.visible = !p.flying && !p.place;
      const v = velocity(p, p.charge || R.charge * 0.8);
      const t = (i + 3) * 0.035;
      const z = R.muzzle + t * v.vz - 0.5 * R.gravity * t * t;
      dot.visible &&= z > 0;
      dot.position.set(p.x + t * v.vx + 0.5 * s.wind * t * t, z, -p.y - t * v.vy);
    });
    const h = p.flying ? Math.min(14, p.z * 0.62) : 0;
    const pos = p.place
      ? new T.Vector3(s.cup.x + 5, 10, 11 - s.cup.y)
      : new T.Vector3(
          p.x - p.dx * (7.3 + h * 0.21) + (p.flying ? 0 : 2.55 * p.dy),
          p.z + 4.4 + h * 0.38,
          -p.y + p.dy * (7.3 + h * 0.21) + (p.flying ? 0 : 2.55 * p.dx),
        );
    // Za budynkiem podnieś kamerę, żeby nie schowała się w murze.
    if (!p.flying && !p.place) {
      for (const b of LAYOUTS[id]!.blocks) {
        for (let i = 1; i <= 8; i++) {
          const t = i / 8;
          if (Math.abs(p.x + (pos.x - p.x) * t - b.x) < b.w / 2 + 0.5 && Math.abs(p.y - (pos.z + p.y) * t - b.y) < b.d / 2 + 0.5)
            pos.y = Math.max(pos.y, Math.min(23, b.h / t + 2));
        }
      }
    }
    const map = this.overview && eye >= 0;
    const mid = LAYOUTS[id]!.cup.y / 2;
    if (map) pos.set(-14, mid * 1.77 + 24, 18 - mid);
    this.camera.position.lerp(pos, this.snap || this.calm || map ? 1 : 1 - Math.exp(-dt * 14));
    this.snap = map;
    (this.scene.fog as T.Fog).near = map ? 135 : 66;
    (this.scene.fog as T.Fog).far = map ? 240 : 182;
    if (map) this.camera.lookAt(0, 0, -mid);
    else if (p.place) this.camera.lookAt(s.cup.x, 1, -s.cup.y);
    else this.camera.lookAt(p.x + p.dx * 11 + (p.flying ? 0 : 1.55 * p.dy), 1.35 + p.z * 0.58, -p.y - p.dy * 11 + (p.flying ? 0 : 1.55 * p.dx));
    const x = p.place ? s.cup.x : p.x,
      y = p.place ? s.cup.y : p.y;
    this.sun.position.set(x - 26, 38, 16 - y);
    this.sun.target.position.set(x, 0, -y);
    this.renderer.render(this.scene, this.camera);
    if (this.marker) {
      const target = new T.Vector3(s.cup.x, 6.6, -s.cup.y).project(this.camera);
      const off = target.z > 1 || Math.abs(target.x) > 0.92;
      const right = (s.cup.x - p.x) * p.dy - (s.cup.y - p.y) * p.dx > 0;
      this.marker.hidden = !!p.place || map;
      this.marker.style.left = (off ? (right ? 94 : 6) : 50 + 50 * target.x) + '%';
      this.marker.style.top = (off ? 44 : Math.max(22, Math.min(80, 50 - 50 * target.y))) + '%';
      this.marker.dataset.side = off ? (right ? 'right' : 'left') : '';
    }
  }
}
