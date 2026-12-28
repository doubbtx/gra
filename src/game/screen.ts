import * as T from 'three';
import { Figure, type Art } from '../ui/figure.ts';
import { put } from '../ui/kit.ts';
export class Screen {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(36, 5 / 3, 0.04, 2200);
  renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  art: Art;
  cast: readonly number[] = [];
  figures: Figure[] = [];
  constructor(canvas: HTMLCanvasElement, art: Art) {
    this.art = art;
    const el = this.renderer.domElement;
    el.id = 'theatre';
    el.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
    canvas.before(el);
    this.scene.background = new T.Color('#42302a');
    this.scene.add(
      new T.HemisphereLight('#fff8e6', '#846355', 1.55),
      put(new T.DirectionalLight('#ffebc1', 2.2), 4, 7, 3),
      put(new T.DirectionalLight('#abd8ff', 1.25), -6, 4, -5),
    );
  }
  seat(ids: readonly number[]) {
    this.cast = ids;
    for (const f of this.figures) f.root.removeFromParent();
    this.figures = ids.map((id) => new Figure(this.art, id, false));
  }
  actor(i: number, time: number) {
    const f = this.figures[i]!;
    if (!f.root.parent) this.scene.add(f.root);
    f.pose({ loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time, dt: 1 / 60 });
    return f.root;
  }
  point(x: number, y: number, z: number) {
    const v = new T.Vector3(x, y, z).project(this.camera);
    return { x: 600 + v.x * 600, y: 360 - v.y * 360 };
  }
}
