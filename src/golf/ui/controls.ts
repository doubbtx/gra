import { RULES as R } from '../data/rules.ts';
import { farthest, reachOf } from '../sim/flight.ts';
import { IDLE, type Golf } from '../sim/golf.ts';

const LOW = Math.atan(R.slope.min),
  HIGH = Math.atan(R.slope.max);
/** Krótsze kliknięcie to pomyłka, a nie strzał pod nogi. */
const BRIEF = 7;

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
  private air = false;
  yaw = 0;
  pitch = 0.75;
  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('pointermove', (e) => {
      if (!this.active) return;
      if (this.guard) {
        this.ax += e.movementX * 0.115;
        this.ay -= e.movementY * 0.115;
        return;
      }
      if (this.air) return;
      this.yaw += e.movementX * 0.0022;
      this.pitch -= e.movementY * 0.0017;
    });
    surface.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      // Prawy przycisk odkłada proch z powrotem.
      if (e.button === 2) this.hold = false;
      if (e.button !== 0) return;
      if (!this.locked) this.capture();
      this.press();
    });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.shoot();
    });
    addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyR') this.home = true;
      if (e.code === 'Space') {
        e.preventDefault();
        this.press();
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
  /** W locie i przy fladze liczy się samo naciśnięcie, przy armacie dopiero puszczenie. */
  private press() {
    if (this.air || this.guard) this.fire = true;
    else this.hold = true;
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
    const stamp = [s.hole, p.total, p.turned, p.place, p.flying, p.landed].join('/');
    if (stamp !== this.stamp) {
      this.stamp = stamp;
      this.guard = !!p.place;
      this.air = p.flying;
      if (this.guard) {
        this.ax = s.cup.x;
        this.ay = s.cup.y - 16;
      }
      this.yaw = Math.atan2(p.dx, p.dy);
      if (!p.shots) this.pitch = 0.75;
      this.fire = this.hold = this.home = false;
    }
    if (p.flying) {
      const fire = this.fire;
      this.fire = false;
      return fire ? { ...IDLE, x: p.dx, y: p.dy, fire } : IDLE;
    }
    if (p.ready > s.tick || s.phase !== 'play') {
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
    this.yaw += 0.014 * (key('Right') - key('Left'));
    this.pitch = Math.max(LOW, Math.min(HIGH, this.pitch + 0.01 * (key('Up') - key('Down'))));
    const slope = Math.tan(this.pitch);
    const fire = this.fire && p.charge >= BRIEF;
    this.home = this.fire = false;
    return { ...IDLE, x: Math.sin(this.yaw), y: Math.cos(this.yaw), slope, reach: fire ? reachOf(p.charge, slope) : farthest(slope), hold: this.hold, fire };
  }
}
