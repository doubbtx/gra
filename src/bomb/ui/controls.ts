import { PRANKS, SIDES } from '../data/rules.ts';
import { canPrank, isBusy, secondsOf } from '../sim/bomb.ts';
import { bombOf, manualOf } from '../sim/make.ts';
import { type BombState, type Input } from '../sim/types.ts';
import type { World } from './world.ts';

const TAU = Math.PI * 2;
/** Tyle pikseli trzeba przeciągnąć, żeby bomba obróciła się o jeden bok. */
const SIDE_PX = 300;

/** Ręce: kręcą pokrętłem i korbą, przestawiają wajchy i obracają bombę, a do symulacji wysyłają dopiero gotową próbę. */
export class Controls {
  active = false;
  onRelease: () => void = () => {};
  /** Co słychać i czuć od razu pod palcami. */
  onFeel: (what: 'notch' | 'turn' | 'lever' | 'push' | 'page' | 'side') => void = () => {};
  what = 0;
  private readonly world: World;
  private last = 1;
  private from = { x: 0, y: 0 };
  private angle = 0;
  /** Próba, która czeka na najbliższy tick. `digit` to cyfra z budzika w chwili puszczenia guzika. */
  private act: { value: number | 'digit'; side: number } | null = null;
  private aim = -1;
  private state: BombState | null = null;
  private human = 0;

  constructor(surface: HTMLElement, world: World) {
    this.world = world;
    addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.turn(-1);
      if (e.code === 'KeyD' || e.code === 'ArrowRight') this.turn(1);
      if (e.code === 'KeyQ' || e.code === 'ArrowUp') this.leaf(-1);
      if (e.code === 'KeyE' || e.code === 'ArrowDown') this.leaf(1);
      const digit = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
      if (digit) this.what = Number(digit[1]) - 1;
    });
    addEventListener('wheel', (e) => {
      if (!this.active || !e.deltaY || performance.now() - this.wheeled < 90) return;
      this.wheeled = performance.now();
      this.leaf(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });
    surface.addEventListener('pointerdown', (e) => {
      if (this.active && e.button === 0) this.down(e.clientX, e.clientY);
    });
    addEventListener('pointermove', (e) => this.move(e.clientX, e.clientY));
    addEventListener('pointerup', () => this.up());
    addEventListener('pointercancel', () => this.up());
  }
  private wheeled = 0;

  turn(by: number): void {
    const { grip } = this.world;
    if (grip.held && grip.over?.what !== 'body') return;
    grip.turn += by;
    grip.crank = 0;
    this.onFeel('side');
  }
  leaf(by: number): void {
    this.open(this.world.grip.page + by);
  }
  open(page: number): void {
    const { grip } = this.world;
    const next = Math.max(0, Math.min(this.last, page));
    if (next === grip.page) return;
    grip.page = next;
    this.onFeel('page');
  }

  private get side(): number {
    return ((this.world.grip.turn % SIDES) + SIDES) % SIDES;
  }
  /** Czy klapka z przodu jeszcze działa. */
  private get open_(): boolean {
    const { state, human } = this;
    if (!state || !isBusy(state, human)) return false;
    const p = state.players[human]!;
    return !(p.solved & (1 << this.side)) && state.tick >= p.lock && !!bombOf(state.seed, p.bomb).sides[this.side];
  }

  private down(x: number, y: number): void {
    const { grip } = this.world;
    const who = this.world.whoAt(x, y);
    if (who >= 0) {
      this.aim = who;
      return;
    }
    const over = this.world.touch(x, y) ?? { what: 'body' as const };
    grip.over = over;
    this.from = { x, y };
    if (over.what !== 'body' && !this.open_) return;
    grip.held = true;
    if (over.what === 'wire' || over.what === 'sign') {
      this.act = { value: over.i, side: this.side };
      if (over.what === 'sign') this.onFeel('push');
    }
    if (over.what === 'lever') {
      grip.levers ^= 1 << over.i;
      this.onFeel('lever');
    }
    if (over.what === 'ok') {
      const part = bombOf(this.state!.seed, this.state!.players[this.human]!.bomb).sides[this.side]!;
      this.act = { value: part.kind === 'levers' ? grip.levers : ((Math.round(grip.dial) % 10) + 10) % 10, side: this.side };
      this.onFeel('push');
    }
    if (over.what === 'button') this.onFeel('push');
    if (over.what === 'dial' || over.what === 'crank') this.angle = this.around(over.what, x, y);
  }

  private around(what: 'dial' | 'crank', x: number, y: number): number {
    const hub = this.world.hub(what);
    return Math.atan2(y - hub.y, x - hub.x);
  }

  private move(x: number, y: number): void {
    const { grip, pointer } = this.world;
    Object.assign(pointer, { x, y });
    if (!this.active) return;
    if (!grip.held) {
      grip.over = this.world.touch(x, y);
      return;
    }
    const what = grip.over?.what;
    if (what === 'body') grip.pull = Math.max(-1.2, Math.min(1.2, (this.from.x - x) / SIDE_PX));
    if (what !== 'dial' && what !== 'crank') return;
    const angle = this.around(what, x, y);
    // Kąt przeskakuje z pi na minus pi, więc liczy się krótsza droga.
    const by = Math.atan2(Math.sin(angle - this.angle), Math.cos(angle - this.angle));
    this.angle = angle;
    if (what === 'crank') {
      const before = Math.trunc(grip.crank / TAU);
      grip.crank += by;
      if (Math.trunc(grip.crank / TAU) !== before) this.onFeel('turn');
    } else {
      const before = Math.round(grip.dial);
      grip.dial -= (by / TAU) * 10;
      if (Math.round(grip.dial) !== before) this.onFeel('notch');
    }
  }

  private up(): void {
    const { grip } = this.world;
    if (!grip.held) return;
    grip.held = false;
    const what = grip.over?.what;
    if (what === 'body') {
      const by = Math.abs(grip.pull) > 0.18 ? Math.sign(grip.pull) * Math.max(1, Math.round(Math.abs(grip.pull))) : 0;
      grip.pull = 0;
      if (by) this.turn(by);
    }
    if (what === 'dial') grip.dial = Math.round(grip.dial);
    if (what === 'button') this.act = { value: 'digit', side: this.side };
    if (what !== 'crank') return;
    const turns = Math.round(grip.crank / TAU);
    if (turns) {
      this.act = { value: Math.max(-20, Math.min(20, turns)), side: this.side };
      grip.crank = turns * TAU;
    } else grip.crank = 0;
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    Object.assign(this.world.grip, { held: false, pull: 0 });
    this.act = null;
    this.aim = -1;
  }
  reset(): void {
    this.clear();
    this.what = 0;
    this.state = null;
  }

  /** Rozkaz na ten tick. */
  take(state: BombState, human: number): Input {
    this.state = state;
    this.human = human;
    this.last = manualOf(state.seed).length - 1;
    const p = state.players[human]!;
    const { grip } = this.world;
    // Bomba zniknęła spod rąk.
    if (!isBusy(state, human) && grip.held && grip.over?.what !== 'body') this.clear();
    const { act, aim } = this;
    this.act = null;
    this.aim = -1;
    const prank = aim >= 0 && !!PRANKS[this.what] && canPrank(state, human, aim);
    return {
      page: grip.page,
      side: this.side,
      act: !!act,
      part: act?.side ?? 0,
      value: act ? (act.value === 'digit' ? secondsOf(p.fuse) % 10 : act.value) : 0,
      bomb: p.bomb,
      prank,
      what: this.what,
      whom: prank ? aim : 0,
    };
  }
}
