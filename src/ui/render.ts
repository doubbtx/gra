import { GENERALS, type General } from '../data/generals.ts';
import { RULES } from '../data/rules.ts';
import { castRay } from '../sim/geometry.ts';
import { bulletOf, isLethal, speedOf } from '../sim/match.ts';
import type { Arena, GameEvent, MatchState, Vec } from '../sim/types.ts';
import { baselineOf, drawGround, drawSolid } from './drawArena.ts';
import { drawGeneral, drawHat, hatStep } from './drawGeneral.ts';
import { C } from './palette.ts';

/** Naboje lecą na wysokości pistoletu, więc rysujemy je tyle nad ziemią. Celowanie to uwzględnia. */
export const GUN_HEIGHT = 23;
const FIGURE_SCALE = 1.16;
const MARGIN = { side: 40, top: 58, bottom: 34 };

type Particle = {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  spin: number; angle: number;
  life: number; total: number;
  size: number; color: string;
  kind: 'feather' | 'puff' | 'spark';
};
type Flyer = { general: General; x: number; y: number; vx: number; vz: number; z: number; angle: number; life: number };
type Look = { walk: number; sway: number; swaySpeed: number; lastVx: number; pop: number };

export type Frame = {
  state: MatchState;
  /** Położenia z poprzedniego ticku, żeby ruch był płynny także na ekranach szybszych niż 60 Hz. */
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  /** Który generał należy do którego gracza. */
  cast: readonly number[];
  human: number;
  pointer: Vec | null;
};

export type Positions = { players: Vec[]; bullets: Vec[]; hats: Map<number, Vec> };

export function positionsOf(state: MatchState): Positions {
  return {
    players: state.players.map((p) => ({ x: p.x, y: p.y })),
    bullets: state.bullets.map((b) => ({ x: b.x, y: b.y })),
    hats: new Map(state.hats.map((h) => [h.id, { x: h.x, y: h.y }])),
  };
}

export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly arena: Arena;
  private readonly ground = document.createElement('canvas');
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;
  private dpr = 1;
  private particles: Particle[] = [];
  private flyers: Flyer[] = [];
  private looks: Look[] = [];
  private trails = new Map<number, Vec[]>();
  private shake = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement, arena: Arena) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.arena = arena;
  }

  resize(width: number, height: number, topInset: number, dpr: number): void {
    this.dpr = dpr;
    this.canvas.width = this.ground.width = Math.round(width * dpr);
    this.canvas.height = this.ground.height = Math.round(height * dpr);
    const w = this.arena.width + MARGIN.side * 2;
    const h = this.arena.height + MARGIN.top + MARGIN.bottom;
    this.scale = Math.min(width / w, (height - topInset) / h);
    this.offsetX = (width - this.arena.width * this.scale) / 2;
    this.offsetY = topInset + (height - topInset - h * this.scale) / 2 + MARGIN.top * this.scale;
    const ctx = this.ground.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.toWorld(ctx);
    drawGround(ctx, this.arena, {
      x: -this.offsetX / this.scale,
      y: -this.offsetY / this.scale,
      w: width / this.scale,
      h: height / this.scale,
    });
  }

  private toWorld(ctx: CanvasRenderingContext2D, dx = 0, dy = 0): void {
    const k = this.scale * this.dpr;
    ctx.setTransform(k, 0, 0, k, (this.offsetX + dx) * this.dpr, (this.offsetY + dy) * this.dpr);
  }

  /** Zamienia punkt na ekranie na punkt areny, w który ma polecieć nabój. */
  screenToAim(x: number, y: number): Vec {
    return { x: (x - this.offsetX) / this.scale, y: (y - this.offsetY) / this.scale + GUN_HEIGHT };
  }

  reset(): void {
    this.particles = [];
    this.flyers = [];
    this.looks = [];
    this.trails.clear();
    this.shake = 0;
  }

  onEvents(events: readonly GameEvent[], state: MatchState, cast: readonly number[]): void {
    for (const e of events) {
      if (e.type === 'shot') {
        const p = state.players[e.player]!;
        for (let i = 0; i < 7; i++) this.puff(e.x, e.y, GUN_HEIGHT, p.aimX * 60, p.aimY * 60, '#fff4e4');
      } else if (e.type === 'bounce') {
        for (let i = 0; i < 6; i++) this.spark(e.x, e.y);
      } else if (e.type === 'tackle') {
        for (let i = 0; i < 9; i++) this.puff(e.x, e.y, 14, 0, 0, C.gravelDark);
        this.shake = Math.max(this.shake, 4);
      } else if (e.type === 'spawn') {
        const p = state.players[e.player]!;
        for (let i = 0; i < 10; i++) this.puff(p.x, p.y, 10, 0, 0, '#ffffff');
        this.looks[e.player] = newLook();
      } else if (e.type === 'hat') {
        this.look(e.player).pop = 1;
      } else if (e.type === 'charge') {
        const p = state.players[e.player]!;
        for (let i = 0; i < 6; i++) this.puff(p.x, p.y, 4, -p.chargeX * 90, -p.chargeY * 90, C.gravelDark);
      } else if (e.type === 'hit') {
        const general = GENERALS[cast[e.victim]!]!;
        this.flyers.push({ general, x: e.x, y: e.y, vx: e.dirX * 340, vz: 620, z: 10, angle: 0, life: 1.1 });
        for (let i = 0; i < 16; i++) this.feather(e.x, e.y, i % 3 ? general.uniform : general.trim);
        for (let i = 0; i < 8; i++) this.puff(e.x, e.y, 26, 0, 0, '#ffffff');
        this.shake = Math.max(this.shake, 9);
        this.look(e.shooter).pop = 1;
      }
    }
  }

  private look(id: number): Look {
    return (this.looks[id] ??= newLook());
  }

  private puff(x: number, y: number, z: number, vx: number, vy: number, color: string): void {
    const a = Math.random() * Math.PI * 2;
    const v = 30 + Math.random() * 70;
    const life = 0.3 + Math.random() * 0.35;
    this.particles.push({
      x, y, z, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v * 0.7, vz: 20 + Math.random() * 40,
      spin: 0, angle: 0, life, total: life, size: 6 + Math.random() * 9, color, kind: 'puff',
    });
  }

  private spark(x: number, y: number): void {
    const a = Math.random() * Math.PI * 2;
    const v = 120 + Math.random() * 180;
    this.particles.push({
      x, y, z: GUN_HEIGHT, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0,
      spin: 0, angle: a, life: 0.22, total: 0.22, size: 9, color: C.gold, kind: 'spark',
    });
  }

  private feather(x: number, y: number, color: string): void {
    const a = Math.random() * Math.PI * 2;
    const v = 60 + Math.random() * 170;
    const life = 0.9 + Math.random() * 0.8;
    this.particles.push({
      x, y, z: 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: 120 + Math.random() * 160,
      spin: (Math.random() - 0.5) * 9, angle: a, life, total: life, size: 7 + Math.random() * 5, color, kind: 'feather',
    });
  }

  draw(frame: Frame): void {
    const { state, time } = frame;
    const dt = Math.min(frame.dt, 0.05);
    this.advance(state, dt);

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.ground, 0, 0);
    const jolt = this.calm ? 0 : this.shake;
    this.toWorld(ctx, (Math.random() - 0.5) * jolt, (Math.random() - 0.5) * jolt);

    this.drawFeetMarks(frame);
    this.drawAimLine(frame);

    // Wszystko, co stoi na ziemi, rysujemy od najdalszego do najbliższego.
    const queue: { y: number; draw: () => void }[] = [];
    for (const solid of this.arena.solids) {
      queue.push({ y: baselineOf(solid), draw: () => drawSolid(ctx, solid, time) });
    }
    for (const hat of state.hats) {
      const at = mix(frame.previous.hats.get(hat.id) ?? hat, hat, frame.alpha);
      queue.push({ y: at.y, draw: () => this.drawGroundHat(GENERALS[frame.cast[hat.owner]!]!, at, hat.id, time, speedOf(hat)) });
    }
    for (const bullet of state.bullets) {
      if (bullet.holder >= 0) {
        this.trails.delete(bullet.id);
        continue;
      }
      const before = frame.previous.bullets[bullet.id] ?? bullet;
      const at = mix(before, bullet, frame.alpha);
      if (isLethal(bullet)) queue.push({ y: at.y + 1, draw: () => this.drawFlyingBullet(bullet.id, at, bullet) });
      else {
        this.trails.delete(bullet.id);
        queue.push({ y: at.y, draw: () => this.drawRestingBullet(at, time) });
      }
    }
    for (const player of state.players) {
      if (!player.alive) continue;
      const at = this.playerPosition(frame, player.id);
      queue.push({ y: at.y, draw: () => this.drawPlayer(frame, player.id, at) });
    }
    for (const flyer of this.flyers) queue.push({ y: flyer.y + 200, draw: () => this.drawFlyer(flyer) });
    queue.sort((a, b) => a.y - b.y);
    for (const item of queue) item.draw();

    this.drawParticles();
    this.drawPointer(frame);
  }

  private playerPosition(frame: Frame, id: number): Vec {
    return mix(frame.previous.players[id]!, frame.state.players[id]!, frame.alpha);
  }

  private advance(state: MatchState, dt: number): void {
    this.shake = this.shake > 0.3 ? this.shake * Math.exp(-dt * 11) : 0;
    for (const player of state.players) {
      const look = this.look(player.id);
      const speed = speedOf(player);
      look.walk = speed > 0.6 ? look.walk + dt * (6 + speed * 2.4) : 0;
      // Stos czapek to sprężyna: odchyla się przeciwnie do przyspieszenia i wraca do pionu.
      const push = (player.vx - look.lastVx) * -1.5;
      look.lastVx = player.vx;
      look.swaySpeed += push + (-look.sway * 95 - look.swaySpeed * 6.5) * dt;
      look.sway = Math.max(-1.1, Math.min(1.1, look.sway + look.swaySpeed * dt));
      look.pop = Math.max(0, look.pop - dt * 5);
    }
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.angle += p.spin * dt;
      const drag = Math.exp(-dt * (p.kind === 'feather' ? 1.9 : 4));
      p.vx *= drag;
      p.vy *= drag;
      if (p.kind === 'feather') p.vz -= 260 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.flyers) {
      f.life -= dt;
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      f.vz -= 420 * dt;
      f.angle += (f.vx < 0 ? -1 : 1) * 13 * dt;
    }
    this.flyers = this.flyers.filter((f) => f.life > 0);
  }

  private drawFeetMarks(frame: Frame): void {
    const { state, human } = frame;
    const ctx = this.ctx;
    for (const player of state.players) {
      if (!player.alive) continue;
      const at = this.playerPosition(frame, player.id);
      ctx.fillStyle = C.shadow;
      ctx.beginPath();
      ctx.ellipse(at.x + 5, at.y + 3, 31, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const me = state.players[human];
    if (!me?.alive) return;
    const at = this.playerPosition(frame, human);
    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = C.ink;
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, 38, 21, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Pierścień wokół stóp to ładowanie szarży: pełny znaczy gotowa.
    const wait = Math.max(0, me.chargeReadyAt - state.tick) / RULES.chargeCooldownTicks;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, 38, 21, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - wait));
    ctx.stroke();

    if (state.phase === 'play' && !bulletOf(state, human)) this.drawBulletCompass(state, at);
  }

  private drawBulletCompass(state: MatchState, at: Vec): void {
    let nearest: Vec | null = null;
    let best = Infinity;
    for (const bullet of state.bullets) {
      if (bullet.holder >= 0 || isLethal(bullet)) continue;
      const d = (bullet.x - at.x) ** 2 + (bullet.y - at.y) ** 2;
      if (d < best) {
        best = d;
        nearest = bullet;
      }
    }
    if (!nearest || best < 70 * 70) return;
    const ctx = this.ctx;
    const a = Math.atan2(nearest.y - at.y, nearest.x - at.x);
    ctx.save();
    ctx.translate(at.x + Math.cos(a) * 58, at.y + Math.sin(a) * 42);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fillStyle = C.gold;
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  private drawAimLine(frame: Frame): void {
    const { state, human } = frame;
    const me = state.players[human];
    if (!me?.alive || state.phase === 'over' || !bulletOf(state, human)) return;
    const ctx = this.ctx;
    const at = this.playerPosition(frame, human);
    const first = castRay(this.arena, at, me.aimX, me.aimY, RULES.bulletRadius);
    const wall = { x: at.x + me.aimX * first.distance, y: at.y + me.aimY * first.distance };
    const into = me.aimX * first.normal.x + me.aimY * first.normal.y;
    const outX = me.aimX - 2 * into * first.normal.x;
    const outY = me.aimY - 2 * into * first.normal.y;
    const second = Math.min(170, castRay(this.arena, wall, outX, outY, RULES.bulletRadius).distance);
    ctx.lineCap = 'round';
    ctx.setLineDash([3, 15]);
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(53, 25, 58, 0.55)';
    ctx.beginPath();
    ctx.moveTo(at.x + me.aimX * 48, at.y - GUN_HEIGHT + me.aimY * 48);
    ctx.lineTo(wall.x, wall.y - GUN_HEIGHT);
    ctx.lineTo(wall.x + outX * second, wall.y - GUN_HEIGHT + outY * second);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawPlayer(frame: Frame, id: number, at: Vec): void {
    const { state, time, cast, human } = frame;
    const player = state.players[id]!;
    const look = this.look(id);
    const ctx = this.ctx;
    const isProtected = state.tick < player.protectedUntil;
    ctx.save();
    ctx.translate(at.x, at.y);
    if (isProtected) ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time / 70);
    const pop = FIGURE_SCALE * (1 + look.pop * 0.14);
    ctx.scale(pop, pop);
    drawGeneral(ctx, GENERALS[cast[id]!]!, {
      aimX: player.aimX,
      aimY: player.aimY,
      loaded: bulletOf(state, id) !== undefined,
      hats: player.hats.map((owner) => GENERALS[cast[owner]!]!),
      walk: look.walk,
      sway: look.sway,
      stunned: state.tick < player.stunnedUntil,
      time,
    });
    ctx.restore();

    const top = (-96 - player.hats.length * hatStep(player.hats.length + 1)) * FIGURE_SCALE;
    if (id === human) {
      ctx.save();
      ctx.translate(at.x, at.y + top - 12 + Math.sin(time / 220) * 3);
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(-12, -6);
      ctx.lineTo(12, -6);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawGroundHat(general: General, at: Vec, id: number, time: number, speed: number): void {
    const ctx = this.ctx;
    const lift = Math.min(40, speed * 7) + 4 + Math.sin(time / 260 + id) * 3;
    ctx.fillStyle = C.shadow;
    ctx.beginPath();
    ctx.ellipse(at.x + 3, at.y + 2, 19, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(at.x, at.y - lift);
    ctx.rotate(Math.sin(time / 300 + id * 2) * 0.14 + speed * 0.09);
    ctx.scale(0.92, 0.92);
    drawHat(ctx, general);
    ctx.restore();
  }

  private drawFlyingBullet(id: number, at: Vec, bullet: { vx: number; vy: number }): void {
    const ctx = this.ctx;
    const trail = this.trails.get(id) ?? [];
    trail.push(at);
    if (trail.length > 9) trail.shift();
    this.trails.set(id, trail);
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      ctx.globalAlpha = (i / trail.length) * 0.75;
      ctx.lineWidth = (i / trail.length) * 11;
      ctx.strokeStyle = '#fff3d6';
      ctx.beginPath();
      ctx.moveTo(trail[i - 1]!.x, trail[i - 1]!.y - GUN_HEIGHT);
      ctx.lineTo(trail[i]!.x, trail[i]!.y - GUN_HEIGHT);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.shadow;
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(at.x, at.y - GUN_HEIGHT);
    ctx.rotate(Math.atan2(bullet.vy, bullet.vx));
    drawBulletShape(ctx);
    ctx.restore();
  }

  private drawRestingBullet(at: Vec, time: number): void {
    const ctx = this.ctx;
    const pulse = (time / 900) % 1;
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 5 * (1 - pulse) + 1;
    ctx.globalAlpha = 1 - pulse;
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, 14 + pulse * 26, 8 + pulse * 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.shadow;
    ctx.beginPath();
    ctx.ellipse(at.x + 2, at.y + 2, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(at.x, at.y - 13 + Math.sin(time / 230) * 3);
    ctx.rotate(-Math.PI / 2 + 0.35);
    ctx.scale(1.35, 1.35);
    drawBulletShape(ctx);
    ctx.restore();
  }

  private drawFlyer(flyer: Flyer): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.min(1, flyer.life * 3);
    ctx.translate(flyer.x, flyer.y - flyer.z - 30);
    ctx.rotate(flyer.angle);
    ctx.scale(FIGURE_SCALE, FIGURE_SCALE);
    ctx.translate(0, 30);
    drawGeneral(ctx, flyer.general, { aimX: 0, aimY: 0.2, loaded: false, hats: [], walk: 0, sway: 0, stunned: true, hideGun: true });
    ctx.restore();
  }

  private drawParticles(): void {
    const ctx = this.ctx;
    for (const p of this.particles) {
      const k = p.life / p.total;
      ctx.save();
      ctx.translate(p.x, p.y - p.z);
      ctx.globalAlpha = p.kind === 'puff' ? k * 0.8 : Math.min(1, k * 2.4);
      if (p.kind === 'puff') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1.5 - k * 0.7), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.rotate(p.angle);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(p.size * k + 3, 0);
        ctx.stroke();
      } else {
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private drawPointer(frame: Frame): void {
    const { pointer, state, human } = frame;
    if (!pointer || !state.players[human] || state.phase === 'over') return;
    const ctx = this.ctx;
    const loaded = bulletOf(state, human) !== undefined;
    ctx.save();
    ctx.translate(pointer.x, pointer.y - GUN_HEIGHT);
    for (const [width, color] of [[8, C.ink], [4, loaded ? C.gold : '#ffffff']] as const) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        ctx.moveTo(x * 15, y * 15);
        ctx.lineTo(x * 23, y * 23);
      }
      ctx.stroke();
    }
    if (loaded) {
      ctx.fillStyle = C.gold;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBulletShape(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(-9, -5.5);
  ctx.lineTo(3, -5.5);
  ctx.quadraticCurveTo(12, -4, 13, 0);
  ctx.quadraticCurveTo(12, 4, 3, 5.5);
  ctx.lineTo(-9, 5.5);
  ctx.closePath();
  ctx.fillStyle = C.gold;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4, -4.5);
  ctx.lineTo(-4, 4.5);
  ctx.strokeStyle = C.goldDark;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function newLook(): Look {
  return { walk: 0, sway: 0, swaySpeed: 0, lastVx: 0, pop: 0 };
}

function mix(a: Vec, b: Vec, t: number): Vec {
  // Po odrodzeniu gracz jest nagle daleko. Nie przeciągamy go wtedy przez pół areny.
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 90) return { x: b.x, y: b.y };
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
