import * as THREE from 'three';
import { GENERALS } from '../data/generals.ts';
import { RULES } from '../data/rules.ts';
import { bulletOf, isLethal, speedOf, stackHeight } from '../sim/match.ts';
import type { Arena, GameEvent, MatchState, Solid } from '../sim/types.ts';
import { drawGeneral } from './drawGeneral.ts';
import { C } from './palette.ts';
import * as T from './textures.ts';

/** Rysunek generała jest trochę mniejszy niż jego bryła w grze, więc go powiększamy. */
const FIGURE_SCALE = 1.16;
const HEAD = 61 * FIGURE_SCALE;
const INK = 2.2;
const MAX_HATS = 40;
const HEDGE_HEIGHT = 190;

type Point = { x: number; y: number; z: number };
export type Positions = { players: Point[]; bullets: Point[]; hats: Map<number, Point> };

export function positionsOf(state: MatchState): Positions {
  return {
    players: state.players.map((p) => ({ x: p.x, y: p.y, z: 0 })),
    bullets: state.bullets.map((b) => ({ x: b.x, y: b.y, z: b.z })),
    hats: new Map(state.hats.map((h) => [h.id, { x: h.x, y: h.y, z: h.z }])),
  };
}

/** Kamera w układzie gry: x i y to arena, z to wysokość, kąty w radianach. Kąt 0 patrzy na wschód. */
export type Eye = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; fov: number };

export type Frame = {
  state: MatchState;
  /** Położenia z poprzedniego ticku, żeby ruch był płynny także na ekranach szybszych niż 60 Hz. */
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  cast: readonly number[];
  /** Gracz, którego oczami patrzymy. Jego figurki nie rysujemy. */
  hidden: number;
  eye: Eye;
};

type Figure = {
  group: THREE.Group;
  body: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  canvas: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  drawn: string;
  hats: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  shadow: THREE.Mesh;
  walk: number;
  swayX: number;
  swayV: number;
  lastV: number;
};
type Particle = {
  sprite: THREE.Sprite;
  vx: number; vy: number; vz: number;
  spin: number; life: number; total: number; size: number;
  kind: 'puff' | 'feather';
};
type Flyer = { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; vx: number; vy: number; vz: number; life: number };

function flat(color: string): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color });
}

function cutout(map: THREE.Texture | null): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
}

const inkHull = new THREE.MeshBasicMaterial({ color: C.ink, side: THREE.BackSide });

export class World {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(64, 1, 2, 6000);
  private readonly arena: Arena;
  private readonly sky: THREE.Mesh;
  private readonly figures: Figure[] = [];
  private readonly bullets: { group: THREE.Group; model: THREE.Group; ring: THREE.Mesh; beam: THREE.Mesh; trail: THREE.Mesh[]; past: Point[] }[] = [];
  private readonly groundHats = new Map<number, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  private readonly particles: Particle[] = [];
  private flyers: Flyer[] = [];
  private readonly hatMaterials: THREE.MeshBasicMaterial[];
  private readonly launched: THREE.CanvasTexture[];
  private readonly shadowMaterial: THREE.MeshBasicMaterial;
  private readonly puffTexture = T.dotTexture('puff');
  private readonly featherTexture = T.dotTexture('feather');
  private readonly hatPlane = new THREE.PlaneGeometry(T.HAT.width * FIGURE_SCALE, T.HAT.height * FIGURE_SCALE);
  private readonly figurePlane = new THREE.PlaneGeometry(T.FIGURE.width * FIGURE_SCALE, T.FIGURE.height * FIGURE_SCALE);
  private monumentHat!: THREE.Object3D;
  private pixelRatio = 1;
  private size = { width: 1, height: 1 };
  private slowFrames = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement, arena: Arena) {
    this.arena = arena;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.camera.rotation.order = 'YXZ';

    // Punkt zaczepienia kapelusza to jego spód, a figurki stopy.
    this.hatPlane.translate(0, (T.HAT.height / 2 - T.HAT.base) * FIGURE_SCALE, 0);
    this.figurePlane.translate(0, (T.FIGURE.height / 2 - T.FIGURE.foot) * FIGURE_SCALE, 0);
    this.hatMaterials = T.hatTextures().map((map) => cutout(map));
    this.launched = T.launchedTextures();
    this.shadowMaterial = new THREE.MeshBasicMaterial({ map: T.dotTexture('shadow'), color: '#50193c', transparent: true, opacity: 0.3, depthWrite: false });

    const sky = new THREE.CylinderGeometry(2600, 2600, 2300, 48, 1, true);
    this.sky = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ map: T.skyTexture(), side: THREE.BackSide, depthWrite: false }));
    this.sky.renderOrder = -10;
    // Horyzont panoramy ma wypaść na wysokości oczu.
    this.sky.position.y = 830;
    // Walec oglądany od środka jest odbity w lustrze, więc obracamy go i odbijamy z powrotem.
    this.sky.scale.x = -1;
    this.sky.rotation.y = -Math.PI / 2;
    this.scene.add(this.sky);
    this.scene.background = new THREE.Color('#4fb0e0');

    this.buildGarden();
    for (let i = 0; i < 130; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
      sprite.visible = false;
      this.scene.add(sprite);
      this.particles.push({ sprite, vx: 0, vy: 0, vz: 0, spin: 0, life: 0, total: 1, size: 1, kind: 'puff' });
    }
  }

  private buildGarden(): void {
    const { width, height } = this.arena;
    const outside = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000), flat('#6fae7c'));
    outside.rotation.x = -Math.PI / 2;
    outside.position.set(width / 2, -3, height / 2);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: T.groundTexture(this.arena) }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(width / 2, 0, height / 2);
    this.scene.add(outside, ground);

    const hedge = T.hedgeTexture();
    hedge.wrapS = THREE.RepeatWrapping;
    const sides: [number, number, number, number][] = [
      [width / 2, 0, width, 0],
      [width / 2, height, width, Math.PI],
      [0, height / 2, height, Math.PI / 2],
      [width, height / 2, height, -Math.PI / 2],
    ];
    for (const [x, y, length, turn] of sides) {
      const map = hedge.clone();
      map.repeat.set(length / 380, 1);
      const side = new THREE.Mesh(new THREE.PlaneGeometry(length, HEDGE_HEIGHT), new THREE.MeshBasicMaterial({ map }));
      side.position.set(x, HEDGE_HEIGHT / 2, y);
      side.rotation.y = turn;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(length + 60, 5, 60), flat(C.ink));
      edge.position.set(x, HEDGE_HEIGHT, y);
      edge.rotation.y = turn;
      edge.translateZ(-30);
      const top = new THREE.Mesh(new THREE.BoxGeometry(length + 60, 5, 55), flat(C.hedgeLight));
      top.position.copy(edge.position);
      top.rotation.y = turn;
      top.translateZ(-32);
      top.position.y += 2;
      this.scene.add(side, edge, top);
    }
    for (const solid of this.arena.solids) this.scene.add(this.buildSolid(solid));
  }

  private buildSolid(solid: Solid): THREE.Object3D {
    const group = new THREE.Group();
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], y: number, hull?: THREE.BufferGeometry) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = y;
      group.add(mesh);
      if (hull) {
        const line = new THREE.Mesh(hull, inkHull);
        line.position.y = y;
        group.add(line);
      }
      return mesh;
    };

    if (solid.kind === 'rect') {
      const { w, h, height } = solid;
      group.position.set(solid.x + w / 2, 0, solid.y + h / 2);
      const face = solid.look === 'wall' ? T.wallTexture : T.planterTexture;
      const side = (length: number, shade: number) => new THREE.MeshBasicMaterial({ map: face(length, height, shade) });
      const x = side(h, 0.16);
      const front = side(w, 0);
      const back = side(w, 0.08);
      const top = solid.look === 'wall' ? flat(C.stone) : new THREE.MeshBasicMaterial({ map: T.flowersTexture(w, h) });
      add(new THREE.BoxGeometry(w, height, h), [x, x, top, top, front, back], height / 2, new THREE.BoxGeometry(w + INK * 2, height + INK * 2, h + INK * 2));
      if (solid.look === 'wall') {
        add(new THREE.BoxGeometry(w + 8, 9, h + 8), flat(C.stone), height - 3, new THREE.BoxGeometry(w + 8 + INK * 2, 9 + INK * 2, h + 8 + INK * 2));
      }
      return group;
    }

    group.position.set(solid.x, 0, solid.y);
    if (solid.look === 'topiary') {
      const leaf = new THREE.MeshBasicMaterial({ map: T.bushTexture() });
      add(new THREE.CylinderGeometry(25, 18, 34, 20), flat('#e07a58'), 17, new THREE.CylinderGeometry(25 + INK, 18 + INK, 34 + INK * 2, 20));
      add(new THREE.SphereGeometry(33, 22, 16), leaf, 60, new THREE.SphereGeometry(33 + INK, 22, 16));
      add(new THREE.SphereGeometry(21, 20, 14), leaf, 104, new THREE.SphereGeometry(21 + INK, 20, 14));
      return group;
    }

    const stone = T.stoneTexture();
    stone.wrapS = THREE.RepeatWrapping;
    stone.repeat.x = 2;
    const r = solid.r;
    add(new THREE.CylinderGeometry(r - 8, r - 4, solid.height, 40), [new THREE.MeshBasicMaterial({ map: stone }), flat(C.stone), flat(C.stone)], solid.height / 2, new THREE.CylinderGeometry(r - 8 + INK, r - 4 + INK, solid.height + INK * 2, 40));
    add(new THREE.CylinderGeometry(r, r, 14, 40), flat(C.stoneShade), 7, new THREE.CylinderGeometry(r + INK, r + INK, 14 + INK * 2, 40));
    add(new THREE.CylinderGeometry(r, r - 4, 12, 40), flat(C.stone), solid.height, new THREE.CylinderGeometry(r + INK, r - 4 + INK, 12 + INK * 2, 40));

    // Pomnik czapki obraca się powoli i widać go z każdego miejsca areny.
    const outline = new THREE.Shape();
    outline.moveTo(-84, 0);
    outline.quadraticCurveTo(-50, 22, -38, 48);
    outline.quadraticCurveTo(0, 84, 38, 48);
    outline.quadraticCurveTo(50, 22, 84, 0);
    outline.quadraticCurveTo(0, -20, -84, 0);
    const hat = new THREE.Group();
    const solidHat = (depth: number, grow: number, material: THREE.Material) => {
      const geometry = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: grow > 0, bevelSize: grow, bevelThickness: grow, bevelSegments: 1, curveSegments: 12 });
      geometry.translate(0, 0, -depth / 2);
      return new THREE.Mesh(geometry, material);
    };
    const band = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 42, 24), flat('#d3222f'));
    band.rotation.x = Math.PI / 2;
    band.position.y = 34;
    const bandLine = new THREE.Mesh(new THREE.CylinderGeometry(17 + 3, 17 + 3, 40, 24), flat(C.ink));
    bandLine.rotation.x = Math.PI / 2;
    bandLine.position.y = 34;
    hat.add(solidHat(34, 0, flat(C.gold)), solidHat(34, 3.5, inkHull), bandLine, band);
    hat.position.y = solid.height + 26;
    this.monumentHat = hat;
    group.add(hat);
    return group;
  }

  private makeFigure(): Figure {
    const canvas = document.createElement('canvas');
    canvas.width = T.FIGURE.width * 4;
    canvas.height = T.FIGURE.height * 4;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const body = new THREE.Mesh(this.figurePlane, cutout(texture));
    const group = new THREE.Group();
    group.add(body);
    const hats = Array.from({ length: MAX_HATS }, () => {
      const hat = new THREE.Mesh(this.hatPlane, this.hatMaterials[0]!);
      hat.visible = false;
      group.add(hat);
      return hat;
    });
    const shadow = this.makeShadow(66);
    this.scene.add(group, shadow);
    return { group, body, canvas: canvas.getContext('2d')!, texture, drawn: '', hats, shadow, walk: 0, swayX: 0, swayV: 0, lastV: 0 };
  }

  private makeShadow(size: number): THREE.Mesh {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(size, size), this.shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.8;
    return shadow;
  }

  private makeBullet(): (typeof this.bullets)[number] {
    const model = new THREE.Group();
    const part = (geometry: THREE.BufferGeometry, color: string, x: number) => {
      geometry.rotateZ(-Math.PI / 2);
      const mesh = new THREE.Mesh(geometry, flat(color));
      mesh.position.x = x;
      model.add(mesh);
    };
    part(new THREE.CylinderGeometry(5, 5, 14, 14), C.gold, -3);
    part(new THREE.SphereGeometry(5, 14, 10).scale(1, 1.7, 1), '#ffdb7a', 4);
    part(new THREE.CylinderGeometry(5.3, 5.3, 2.6, 14), C.goldDark, -8);
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(6.6, 15, 4, 14).rotateZ(-Math.PI / 2), inkHull);
    model.add(hull);

    const ring = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ map: T.dotTexture('ring'), color: C.gold, transparent: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 1.4;
    // Słup światła wystaje ponad mury, bo z poziomu oczu nie widać, co leży na ziemi po drugiej stronie.
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 230, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 115;
    const group = new THREE.Group();
    group.add(ring, beam);
    const trail = Array.from({ length: 7 }, (_, i) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(1.2 + i * 0.55, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3d6', transparent: true, opacity: 0.15 + i * 0.08, depthWrite: false }));
      this.scene.add(dot);
      return dot;
    });
    this.scene.add(group, model);
    return { group, model, ring, beam, trail, past: [] };
  }

  /** Gdzie na ekranie wypada punkt areny. Null, gdy jest za plecami. */
  project(at: Point): { x: number; y: number; distance: number } | null {
    const p = new THREE.Vector3(at.x, at.z, at.y);
    const distance = p.distanceTo(this.camera.position);
    p.project(this.camera);
    if (p.z > 1) return null;
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height, distance };
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
  }

  /** Na słabszym komputerze zmniejszamy rozdzielczość, bo w tej grze płynność jest ważniejsza niż ostrość. */
  private keepSmooth(dt: number): void {
    this.slowFrames = dt > 0.024 ? this.slowFrames + dt : Math.max(0, this.slowFrames - dt * 2);
    if (this.slowFrames > 1.2 && this.pixelRatio > 0.75) {
      this.slowFrames = 0;
      this.resize(this.size.width, this.size.height, Math.max(0.75, this.pixelRatio - 0.35));
    }
  }

  reset(): void {
    for (const p of this.particles) {
      p.life = 0;
      p.sprite.visible = false;
    }
    for (const f of this.flyers) this.scene.remove(f.mesh);
    this.flyers = [];
    for (const figure of this.figures) figure.drawn = '';
  }

  onEvents(events: readonly GameEvent[], state: MatchState, cast: readonly number[], viewer: number): void {
    for (const e of events) {
      if (e.type === 'shot') {
        // Dym z własnej lufy rysuje nakładka, tutaj zasłoniłby cały widok.
        if (e.player !== viewer) for (let i = 0; i < 5; i++) this.emit('puff', e.x, e.y, RULES.eyeHeight - 30, 40, '#fff4e4', 0.4, 13);
      } else if (e.type === 'bounce') {
        for (let i = 0; i < 6; i++) this.emit('puff', e.x, e.y, e.z, 170, C.gold, 0.25, 5);
      } else if (e.type === 'tackle') {
        for (let i = 0; i < 7; i++) this.emit('puff', e.x, e.y, 40, 90, C.gravelDark, 0.45, 15);
      } else if (e.type === 'spawn' && e.player !== viewer) {
        const p = state.players[e.player]!;
        for (let i = 0; i < 9; i++) this.emit('puff', p.x, p.y, 40, 90, '#ffffff', 0.5, 18);
      } else if (e.type === 'knock') {
        for (let i = 0; i < 9; i++) this.emit('feather', e.x, e.y, e.z, 170, i % 2 ? '#ffffff' : C.gold, 0.9, 13);
      } else if (e.type === 'hit') {
        const who = cast[e.victim]!;
        const general = GENERALS[who]!;
        for (let i = 0; i < 18; i++) this.emit('feather', e.x, e.y, 70, 200, i % 3 ? general.uniform : general.trim, 1.3, 14);
        for (let i = 0; i < 6; i++) this.emit('puff', e.x, e.y, 60, 80, '#ffffff', 0.45, 20);
        if (e.victim !== viewer) {
          const mesh = new THREE.Mesh(this.figurePlane, cutout(this.launched[who]!));
          mesh.position.set(e.x, 10, e.y);
          this.scene.add(mesh);
          this.flyers.push({ mesh, vx: e.dirX * 260, vy: e.dirY * 260, vz: 640, life: 1.7 });
        }
      }
    }
  }

  private emit(kind: Particle['kind'], x: number, y: number, z: number, speed: number, color: string, life: number, size: number): void {
    const p = this.particles.find((q) => q.life <= 0);
    if (!p) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    p.kind = kind;
    p.vx = Math.cos(a) * v;
    p.vy = Math.sin(a) * v;
    p.vz = kind === 'feather' ? 90 + Math.random() * 190 : (Math.random() - 0.3) * speed;
    p.spin = kind === 'feather' ? (Math.random() - 0.5) * 11 : 0;
    p.life = p.total = life * (0.7 + Math.random() * 0.6);
    p.size = size * (0.7 + Math.random() * 0.6);
    p.sprite.material.map = kind === 'feather' ? this.featherTexture : this.puffTexture;
    p.sprite.material.color.set(color);
    p.sprite.material.rotation = a;
    p.sprite.material.needsUpdate = true;
    p.sprite.position.set(x, z, y);
    p.sprite.visible = true;
  }

  render(frame: Frame): void {
    const dt = Math.min(frame.dt, 0.05);
    const { state, eye, time } = frame;
    this.keepSmooth(frame.dt);
    while (this.figures.length < state.players.length) this.figures.push(this.makeFigure());
    while (this.bullets.length < state.bullets.length) this.bullets.push(this.makeBullet());

    this.camera.position.set(eye.x, eye.z, eye.y);
    // W układzie sceny kamera domyślnie patrzy na północ, a obrót w lewo jest dodatni.
    this.camera.rotation.set(eye.pitch, -eye.yaw - Math.PI / 2, eye.roll);
    this.camera.fov = eye.fov;
    this.camera.updateProjectionMatrix();
    this.sky.position.x = eye.x;
    this.sky.position.z = eye.y;
    if (!this.calm) this.monumentHat.rotation.y = time / 2600;

    for (const player of state.players) this.poseFigure(frame, player.id, dt);
    state.bullets.forEach((_, i) => this.poseBullet(frame, i));
    this.poseGroundHats(frame);
    this.moveParticles(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private poseFigure(frame: Frame, id: number, dt: number): void {
    const { state, cast, eye, time } = frame;
    const figure = this.figures[id]!;
    const player = state.players[id]!;
    const visible = player.alive && id !== frame.hidden;
    figure.group.visible = visible;
    figure.shadow.visible = visible;
    if (!visible) return;

    const at = mix(frame.previous.players[id]!, { x: player.x, y: player.y, z: 0 }, frame.alpha);
    const dx = at.x - eye.x;
    const dy = at.y - eye.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const viewX = dx / d;
    const viewY = dy / d;
    // Dokąd celuje, patrząc z naszego miejsca: w bok i do nas albo od nas.
    const aimSide = player.aimX * -viewY + player.aimY * viewX;
    const aimToward = -(player.aimX * viewX + player.aimY * viewY);

    figure.group.position.set(at.x, 0, at.y);
    figure.group.rotation.y = Math.atan2(-dx, -dy);
    figure.shadow.position.set(at.x, 0.8, at.y);

    const speed = speedOf(player);
    figure.walk = speed > 0.6 ? figure.walk + dt * (6 + speed * 2.2) : 0;
    const sideV = player.vx * -viewY + player.vy * viewX;
    figure.swayV += (sideV - figure.lastV) * -1.1 + (-figure.swayX * 90 - figure.swayV * 6) * dt;
    figure.lastV = sideV;
    figure.swayX = THREE.MathUtils.clamp(figure.swayX + figure.swayV * dt, -1, 1);

    const loaded = bulletOf(state, id) !== undefined;
    const stunned = state.tick < player.stunnedUntil;
    const turn = Math.round(Math.atan2(aimSide, aimToward) * 5) / 5;
    const stride = figure.walk ? Math.floor((figure.walk / (Math.PI * 2)) * 10) % 10 : -1;
    const spin = stunned ? Math.floor(time / 60) % 40 : 0;
    const key = `${cast[id]}|${turn}|${stride}|${loaded}|${stunned}|${spin}`;
    if (key !== figure.drawn) {
      figure.drawn = key;
      const ctx = figure.canvas;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.scale(4, 4);
      ctx.translate(T.FIGURE.width / 2, T.FIGURE.height - T.FIGURE.foot);
      drawGeneral(ctx, GENERALS[cast[id]!]!, {
        aimX: Math.sin(turn), aimY: Math.cos(turn), loaded, hats: [], sway: 0, stunned,
        walk: stride < 0 ? 0 : ((stride + 0.5) / 10) * Math.PI * 2, time: spin * 60,
      });
      figure.texture.needsUpdate = true;
    }

    const isProtected = state.tick < player.protectedUntil;
    figure.body.material.opacity = isProtected ? 0.65 : 1;

    const count = Math.min(MAX_HATS, player.hats.length);
    const step = count ? stackHeight(count) / count : 0;
    const bob = figure.walk ? Math.abs(Math.cos(figure.walk)) * 2.4 : 0;
    figure.hats.forEach((hat, i) => {
      hat.visible = i < count;
      if (!hat.visible) return;
      hat.material = this.hatMaterials[cast[player.hats[i]!]!]!;
      const k = (i + 1) / Math.max(5, count);
      hat.position.set(figure.swayX * k * (1 + k) * 26 + Math.sin(turn) * 2.3, HEAD + bob + (i + 1) * step, 0.35 * (i + 1));
      hat.rotation.z = -figure.swayX * k * 0.34;
      hat.renderOrder = 1;
    });
  }

  private poseBullet(frame: Frame, index: number): void {
    const { state, time } = frame;
    const bullet = state.bullets[index]!;
    const view = this.bullets[index]!;
    const loose = bullet.holder < 0;
    const lethal = isLethal(bullet);
    view.model.visible = loose;
    view.group.visible = loose && !lethal;
    if (!lethal) view.past.length = 0;
    view.trail.forEach((dot) => (dot.visible = false));
    if (!loose) return;

    const at = mix(frame.previous.bullets[index]!, bullet, frame.alpha);
    if (lethal) {
      // Nabój startuje na wysokości oczu. Dla strzelca wygląda, jakby wylatywał z lufy obok.
      const drop = Math.max(0, 1 - bullet.travelled / 420) * 26;
      view.model.position.set(at.x, at.z - drop, at.y);
      const flatSpeed = Math.hypot(bullet.vx, bullet.vy);
      view.model.rotation.set(0, -Math.atan2(bullet.vy, bullet.vx), Math.atan2(bullet.vz, flatSpeed), 'YXZ');
      view.model.scale.setScalar(1.1);
      view.past.push({ x: at.x, y: at.y, z: at.z - drop });
      if (view.past.length > view.trail.length) view.past.shift();
      view.past.forEach((p, i) => {
        const dot = view.trail[i]!;
        dot.visible = i < view.past.length - 1;
        dot.position.set(p.x, p.z, p.y);
      });
      return;
    }
    const resting = at.z < 2;
    const lift = resting ? 24 + Math.sin(time / 240 + index) * 4 : at.z + 6;
    view.model.position.set(at.x, lift, at.y);
    view.model.rotation.set(0, time / 420 + index, 1.1, 'YXZ');
    view.model.scale.setScalar(1.5);
    view.group.position.set(at.x, 0, at.y);
    const pulse = (time / 1000 + index * 0.13) % 1;
    view.ring.scale.setScalar(0.5 + pulse);
    (view.ring.material as THREE.MeshBasicMaterial).opacity = 1 - pulse;
    view.beam.visible = resting;
  }

  private poseGroundHats(frame: Frame): void {
    const { state, cast, eye, time } = frame;
    for (const hat of state.hats) {
      let mesh = this.groundHats.get(hat.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.hatPlane, this.hatMaterials[cast[hat.owner]!]!);
        this.groundHats.set(hat.id, mesh);
        this.scene.add(mesh);
      }
      const at = mix(frame.previous.hats.get(hat.id) ?? hat, hat, frame.alpha);
      mesh.position.set(at.x, at.z + 10 + Math.sin(time / 260 + hat.id) * 4, at.y);
      mesh.rotation.y = Math.atan2(eye.x - at.x, eye.y - at.y);
      mesh.rotation.z = Math.sin(time / 300 + hat.id * 2) * 0.14 + at.z * 0.02;
    }
    if (this.groundHats.size === state.hats.length) return;
    const alive = new Set(state.hats.map((h) => h.id));
    for (const [id, mesh] of this.groundHats) {
      if (alive.has(id)) continue;
      this.scene.remove(mesh);
      this.groundHats.delete(id);
    }
  }

  private moveParticles(dt: number): void {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.visible = false;
        continue;
      }
      const drag = Math.exp(-dt * (p.kind === 'feather' ? 1.8 : 4));
      p.vx *= drag;
      p.vy *= drag;
      if (p.kind === 'feather') p.vz -= 330 * dt;
      const s = p.sprite;
      s.position.set(s.position.x + p.vx * dt, Math.max(2, s.position.y + p.vz * dt), s.position.z + p.vy * dt);
      s.material.rotation += p.spin * dt;
      const k = p.life / p.total;
      s.material.opacity = p.kind === 'puff' ? k * 0.8 : Math.min(1, k * 3);
      s.scale.setScalar(p.kind === 'puff' ? p.size * (2.2 - k) : p.size);
    }
    for (const f of this.flyers) {
      f.life -= dt;
      f.vz -= 520 * dt;
      f.mesh.position.set(f.mesh.position.x + f.vx * dt, f.mesh.position.y + f.vz * dt, f.mesh.position.z + f.vy * dt);
      f.mesh.rotation.set(0, Math.atan2(this.camera.position.x - f.mesh.position.x, this.camera.position.z - f.mesh.position.z), f.mesh.rotation.z + dt * 11);
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        f.mesh.material.dispose();
      }
    }
    this.flyers = this.flyers.filter((f) => f.life > 0);
  }
}

function mix(a: Point, b: Point, t: number): Point {
  // Po odrodzeniu gracz jest nagle daleko. Nie przeciągamy go wtedy przez pół areny.
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 90) return { x: b.x, y: b.y, z: b.z };
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}
