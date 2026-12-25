import { C } from './palette.ts';

type Ctx = CanvasRenderingContext2D;

export type OverlayView = {
  alive: boolean;
  loaded: boolean;
  stunned: boolean;
  charging: boolean;
  /** 0 to szarża dopiero użyta, 1 gotowa. */
  chargeReady: number;
  /** Kąt do najbliższego naboju względem kierunku patrzenia albo null. */
  bulletAngle: number | null;
  time: number;
  dt: number;
};

/** To, co jest „na oczach” gracza: celownik, kompas do naboju, smugi, gwiazdki i dymki. */
export class Overlay {
  private readonly ctx: Ctx;
  private width = 1;
  private height = 1;
  private recoil = 0;
  private hit = 0;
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
    this.recoil = this.hit = 0;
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
    return { x: 128 * u, y: this.height - 104 * u };
  }

  onShot(): void {
    this.recoil = 1;
  }

  onHit(): void {
    this.hit = 1;
  }

  draw(view: OverlayView): void {
    const { width: w, height: h } = this;
    const dt = Math.min(view.dt, 0.05);
    const u = this.unit();
    this.recoil *= Math.exp(-dt * 9);
    this.hit = Math.max(0, this.hit - dt * 3.2);

    if (view.alive) {
      if (view.charging && !this.calm) this.drawSpeedLines(w, h);
      this.drawCrosshair(view, w / 2, h / 2, u);
      if (view.bulletAngle !== null) this.drawCompass(view.bulletAngle, w / 2, h / 2, u);
      if (view.stunned) this.drawStars(view.time, w, h, u);
    }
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
}
