import { IDLE, type Golf } from '../sim/golf.ts';
export class Controls {
  active = false;
  onRelease = () => {};
  private surface: HTMLElement;
  private locked = false;
  private hold = false;
  private fire = false;
  private home = false;
  private stamp = '';
  private keys = new Set<string>();
  ax = 0;
  ay = 0;
  private guard = false;
  yaw = 0;
  pitch = 0.7;
  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('pointermove', (e) => {
      if (!this.active) return;
      if (this.guard) {
        this.ax += e.movementX * 0.115;
        this.ay -= e.movementY * 0.115;
        return;
      }
      this.yaw += e.movementX * 0.003;
      this.pitch -= e.movementY * 0.002;
    });
    surface.addEventListener('mousedown', (e) => {
      if (!this.active || e.button !== 0) return;
      if (!this.locked) this.capture();
      this.hold = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.shoot();
    });
    addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyR') this.home = true;
      if (e.code === 'Space') {
        e.preventDefault();
        this.hold = true;
      }
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') this.shoot();
    });
    document.addEventListener('pointerlockchange', () => {
      const before = this.locked;
      this.locked = document.pointerLockElement === surface;
      if (before && !this.locked && this.active) this.onRelease();
    });
  }
  get overview() {
    return this.keys.has('KeyQ');
  }
  private shoot() {
    if (this.hold) this.fire = true;
    this.hold = false;
  }
  capture() {
    try {
      this.surface.requestPointerLock()?.catch(() => {});
    } catch {
      /* Zostają też strzałki. */
    }
  }
  clear() {
    this.hold = this.fire = this.home = false;
    this.keys.clear();
  }
  reset() {
    this.clear();
    this.stamp = '';
  }
  release() {
    this.active = false;
    this.clear();
    if (this.locked) document.exitPointerLock();
  }
  take(s: Golf, i: number) {
    const p = s.players[i]!;
    const stamp = [s.hole, p.total, p.turned, p.place, p.flying].join('/');
    if (stamp !== this.stamp) {
      this.stamp = stamp;
      this.guard = !!p.place;
      if (this.guard) {
        this.ax = s.cup.x;
        this.ay = s.cup.y - 16;
      }
      this.yaw = Math.atan2(p.dx, p.dy);
      if (!p.shots) this.pitch = 0.7;
      this.fire = this.hold = this.home = false;
    }
    if (p.flying || p.ready > s.tick) {
      this.fire = false;
      return IDLE;
    }
    if (this.home) this.yaw = Math.atan2(s.cup.x - p.x, s.cup.y - p.y);
    const key = (name: string) => Number(this.keys.has('Arrow' + name));
    if (this.guard) {
      this.ax = Math.min(34, Math.max(-34, this.ax + 0.68 * (key('Right') - key('Left'))));
      this.ay = Math.min(s.cup.y + 16, Math.max(-12, this.ay + 0.68 * (key('Up') - key('Down'))));
      const shot = { ...IDLE, ax: this.ax, ay: this.ay, x: this.ax - s.cup.x, y: this.ay - s.cup.y, blast: this.fire, fire: this.home };
      this.home = this.fire = false;
      return shot;
    }
    this.yaw += 0.019 * (key('Right') - key('Left'));
    this.pitch = Math.max(0.15, Math.min(1.24, this.pitch + 0.012 * (key('Up') - key('Down'))));
    const fire = this.fire;
    this.home = this.fire = false;
    return { ...IDLE, x: Math.sin(this.yaw), y: Math.cos(this.yaw), slope: Math.tan(this.pitch), hold: this.hold, fire };
  }
}
