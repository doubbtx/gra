import type { General } from '../data/generals.ts';
import { drawGeneral } from './drawGeneral.ts';
import { C } from './palette.ts';

type Ctx = CanvasRenderingContext2D;

export type OverlayView = {
  general: General;
  hats: readonly General[];
  alive: boolean;
  loaded: boolean;
  stunned: boolean;
  charging: boolean;
  /** 0 to szarża dopiero użyta, 1 gotowa. */
  chargeReady: number;
  speed: number;
  /** Kąt do najbliższego naboju względem kierunku patrzenia albo null. */
  bulletAngle: number | null;
  time: number;
  dt: number;
};

/** To, co jest „na oczach” gracza: broń, celownik, kompas do naboju i własny generał w rogu. */
export class Overlay {
  private readonly ctx: Ctx;
  private width = 1;
  private height = 1;
  private recoil = 0;
  private lowered = 0;
  private walk = 0;
  private hit = 0;
  private pop = 0;
  private smoke: { x: number; y: number; vx: number; vy: number; r: number; life: number }[] = [];
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  resize(width: number, height: number, ratio: number): void {
    this.width = width;
    this.height = height;
    this.ctx.canvas.width = Math.round(width * ratio);
    this.ctx.canvas.height = Math.round(height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  clear(): void {
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  reset(): void {
    this.recoil = this.lowered = this.hit = this.pop = 0;
    this.smoke = [];
  }

  /** Skala rysunków: na małym oknie wszystko maleje. */
  private unit(): number {
    return Math.min(this.height / 620, this.width / 760);
  }

  /** Dymki komiksowe. `x` i `y` to czubek ogonka. */
  drawBubbles(bubbles: readonly { x: number; y: number; scale: number; text: string; age: number; right?: boolean }[]): void {
    const { ctx } = this;
    const u = Math.max(0.8, this.unit());
    for (const b of bubbles) {
      const shout = b.text === b.text.toUpperCase();
      ctx.save();
      ctx.font = `${shout ? 800 : 600} 17px Rubik, system-ui, sans-serif`;
      const lines = this.wrap(b.text, 176);
      const w = Math.max(...lines.map((line) => ctx.measureText(line).width)) + 26;
      const h = lines.length * 21 + 16;
      const pop = this.calm ? 1 : 1 + Math.max(0, 1 - b.age / 130) * 0.35;
      const k = b.scale * u * pop;
      // Dymek zostaje na ekranie, pod paskiem wyników, nawet gdy głowa jest już poza kadrem.
      const left = b.right ? b.x + 16 * k : Math.max(8, Math.min(this.width - w * k - 8, b.x - (w * k) / 2));
      const top = Math.max(68, b.y - (h + 16) * k);
      ctx.translate(left, top);
      ctx.scale(k, k);
      const tipX = (b.x - left) / k;
      const tipY = (b.y - top) / k;
      const root = Math.max(18, Math.min(w - 18, tipX));
      const box = () => ctx.roundRect(0, 0, w, h, shout ? 5 : 15);
      const tail = () => {
        if (tipY < h) return;
        // W tę samą stronę co ramka. Odwrotnie wspólny kawałek zostałby pusty.
        ctx.moveTo(root + 9, h - 3);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(root - 9, h - 3);
        ctx.closePath();
      };
      ctx.lineJoin = 'round';
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 6;
      ctx.beginPath();
      box();
      tail();
      ctx.stroke();
      ctx.fillStyle = shout ? C.gold : '#ffffff';
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((line, i) => ctx.fillText(line, w / 2, 19 + i * 21));
      ctx.restore();
    }
  }

  private wrap(text: string, width: number): string[] {
    const lines: string[] = [];
    for (const word of text.split(' ')) {
      const last = lines.at(-1);
      if (last !== undefined && this.ctx.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    return lines;
  }

  /** Czubek głowy własnego generała w rogu, żeby dymek wiedział, skąd wychodzić. */
  portraitMouth(): { x: number; y: number } {
    const u = this.unit();
    return { x: 104 * u, y: this.height - 92 * u };
  }

  onShot(): void {
    this.recoil = 1;
    for (let i = 0; i < 9; i++) {
      this.smoke.push({ x: 0, y: 0, vx: (Math.random() - 0.5) * 130, vy: -40 - Math.random() * 150, r: 10 + Math.random() * 14, life: 0.35 + Math.random() * 0.3 });
    }
  }

  onHit(): void {
    this.hit = 1;
  }

  onHat(): void {
    this.pop = 1;
  }

  draw(view: OverlayView): void {
    const { width: w, height: h } = this;
    const dt = Math.min(view.dt, 0.05);
    const u = this.unit();
    this.recoil *= Math.exp(-dt * 9);
    this.hit = Math.max(0, this.hit - dt * 3.2);
    this.pop = Math.max(0, this.pop - dt * 4);
    this.lowered += ((view.loaded ? 0 : 1) - this.lowered) * (1 - Math.exp(-dt * 12));
    this.walk = view.speed > 0.6 ? this.walk + dt * (4 + view.speed * 1.4) : this.walk * Math.exp(-dt * 6);

    if (view.alive) {
      if (view.charging && !this.calm) this.drawSpeedLines(w, h);
      this.drawWeapon(view, w, h, u, dt);
      this.drawCrosshair(view, w / 2, h / 2, u);
      if (view.bulletAngle !== null) this.drawCompass(view.bulletAngle, w / 2, h / 2, u);
      if (view.stunned) this.drawStars(view.time, w, h, u);
    }
    this.drawPortrait(view, u);
  }

  private stroke(width: number): void {
    this.ctx.strokeStyle = C.ink;
    this.ctx.lineWidth = width;
    this.ctx.lineJoin = 'round';
    this.ctx.lineCap = 'round';
    this.ctx.stroke();
  }

  private shape(fill: string, draw: () => void, width = 5): void {
    this.ctx.beginPath();
    draw();
    this.ctx.fillStyle = fill;
    this.ctx.fill();
    this.stroke(width);
  }

  private drawWeapon(view: OverlayView, w: number, h: number, u: number, dt: number): void {
    const { ctx } = this;
    const bobX = Math.sin(this.walk) * 7;
    const bobY = Math.abs(Math.cos(this.walk)) * 7;
    const kick = this.recoil;
    ctx.save();
    ctx.translate(w / 2 + (205 + bobX + kick * 18 + this.lowered * 26) * u, h - (62 - bobY - kick * 46 - this.lowered * 62) * u);
    ctx.scale(u, u);
    ctx.rotate(-0.62 + kick * 0.24 + this.lowered * 0.34 + (view.charging ? -0.25 : 0));

    // Rękaw i mankiet
    this.shape(view.general.uniform, () => {
      ctx.moveTo(-38, 40);
      ctx.lineTo(-58, 330);
      ctx.lineTo(92, 330);
      ctx.lineTo(44, 34);
      ctx.closePath();
    });
    this.shape(C.gold, () => ctx.roundRect(-46, 22, 96, 32, 12));
    ctx.beginPath();
    ctx.moveTo(-34, 78);
    ctx.lineTo(50, 74);
    ctx.strokeStyle = view.general.trim;
    ctx.lineWidth = 9;
    ctx.stroke();

    // Garłacz: kolba, lufa i dzwon
    this.shape('#8b4a24', () => {
      ctx.moveTo(-19, 24);
      ctx.lineTo(-17, -66);
      ctx.lineTo(17, -66);
      ctx.lineTo(21, 24);
      ctx.closePath();
    });
    const metal = view.loaded ? '#7b7f99' : '#a9a5b2';
    this.shape(metal, () => {
      ctx.moveTo(-14, -52);
      ctx.lineTo(-13, -158);
      ctx.quadraticCurveTo(-14, -180, -33, -202);
      ctx.lineTo(33, -202);
      ctx.quadraticCurveTo(14, -180, 13, -158);
      ctx.lineTo(14, -52);
      ctx.closePath();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.roundRect(-8, -156, 6, 96, 3);
    ctx.fill();
    for (const y of [-70, -112]) this.shape(C.gold, () => ctx.roundRect(-19, y, 38, 11, 4), 4);
    this.shape(C.ink, () => ctx.ellipse(0, -202, 33, 12, 0, 0, Math.PI * 2));
    if (view.loaded) {
      this.shape(C.gold, () => {
        ctx.moveTo(-18, -201);
        ctx.quadraticCurveTo(-17, -236, 0, -243);
        ctx.quadraticCurveTo(17, -236, 18, -201);
        ctx.quadraticCurveTo(0, -193, -18, -201);
      }, 4);
      ctx.fillStyle = '#fff0b8';
      ctx.beginPath();
      ctx.ellipse(-7, -220, 3, 10, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, -202, 33, 12, 0, 0, Math.PI);
    ctx.strokeStyle = metal;
    ctx.lineWidth = 9;
    ctx.stroke();

    // Rękawiczka
    this.shape(C.stone, () => ctx.roundRect(-40, -34, 78, 66, 26));
    for (const y of [-30, -12, 6]) this.shape(C.stone, () => ctx.roundRect(-48, y, 46, 21, 10), 4);
    this.shape(C.stone, () => ctx.ellipse(24, -36, 13, 25, 0.35, 0, Math.PI * 2), 4);

    for (const s of this.smoke) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += 70 * dt;
      ctx.globalAlpha = Math.max(0, Math.min(0.85, s.life * 2.4));
      ctx.fillStyle = '#fff4e4';
      ctx.beginPath();
      ctx.arc(s.x, -214 + s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    this.smoke = this.smoke.filter((s) => s.life > 0);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private drawCrosshair(view: OverlayView, x: number, y: number, u: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(u, u);
    const spread = 9 + this.recoil * 12;
    for (const [width, color] of [[7, C.ink], [3.4, view.loaded ? C.gold : '#ffffff']] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        ctx.moveTo(dx * spread, dy * spread);
        ctx.lineTo(dx * (spread + 9), dy * (spread + 9));
      }
      ctx.stroke();
      // Łuk pod celownikiem to ładowanie szarży.
      if (view.chargeReady < 1) {
        ctx.beginPath();
        ctx.arc(0, 0, 30, Math.PI * 0.75, Math.PI * (0.75 - 0.5 * view.chargeReady), true);
        ctx.stroke();
      }
    }
    if (view.loaded) {
      ctx.fillStyle = C.gold;
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      this.stroke(1.6);
    }
    if (this.hit > 0) {
      const r = 15 + (1 - this.hit) * 14;
      for (const [width, color] of [[9, C.ink], [5, '#ffffff']] as const) {
        ctx.globalAlpha = Math.min(1, this.hit * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
          ctx.moveTo(dx * r, dy * r);
          ctx.lineTo(dx * (r + 13), dy * (r + 13));
        }
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private drawCompass(angle: number, x: number, y: number, u: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(u, u);
    ctx.rotate(angle);
    ctx.translate(0, -74);
    this.shape(C.gold, () => {
      ctx.moveTo(0, -17);
      ctx.lineTo(15, 11);
      ctx.lineTo(0, 4);
      ctx.lineTo(-15, 11);
      ctx.closePath();
    }, 4);
    ctx.restore();
  }

  private drawSpeedLines(w: number, h: number): void {
    const { ctx } = this;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineCap = 'round';
    const far = Math.hypot(w, h) / 2;
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const from = far * (0.55 + Math.random() * 0.2);
      ctx.lineWidth = 2 + Math.random() * 5;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * from, h / 2 + Math.sin(a) * from);
      ctx.lineTo(w / 2 + Math.cos(a) * far, h / 2 + Math.sin(a) * far);
      ctx.stroke();
    }
  }

  private drawStars(time: number, w: number, h: number, u: number): void {
    const { ctx } = this;
    for (let i = 0; i < 5; i++) {
      const a = time / 260 + (i * Math.PI * 2) / 5;
      ctx.save();
      ctx.translate(w / 2 + Math.cos(a) * 170 * u, h * 0.34 + Math.sin(a) * 44 * u);
      ctx.scale(u, u);
      ctx.rotate(a);
      this.shape(C.gold, () => {
        for (let k = 0; k < 10; k++) {
          const r = k % 2 ? 9 : 21;
          ctx.lineTo(Math.cos((k * Math.PI) / 5) * r, Math.sin((k * Math.PI) / 5) * r);
        }
        ctx.closePath();
      }, 4);
      ctx.restore();
    }
  }

  /** Własny stos widać tylko tutaj, a trzeba wiedzieć, jak bardzo wystaje. */
  private drawPortrait(view: OverlayView, u: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(74 * u, this.height - 14 * u);
    const k = u * 1.3 * (1 + this.pop * 0.12);
    ctx.scale(k, k);
    ctx.fillStyle = C.shadow;
    ctx.beginPath();
    ctx.ellipse(3, 0, 32, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    drawGeneral(ctx, view.general, {
      aimX: 0.25, aimY: 1, loaded: view.loaded, hideGun: true, hats: view.hats,
      walk: 0, sway: this.calm ? 0 : Math.sin(this.walk) * 0.16, stunned: view.stunned || !view.alive, time: view.time,
    });
    ctx.restore();
  }
}
