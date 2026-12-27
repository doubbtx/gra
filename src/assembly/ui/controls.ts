import { RULES } from '../data/rules.ts';
import { IDLE_INPUT, isArmed, isBuilding } from '../sim/assembly.ts';
import type { AssemblyState, Input } from '../sim/types.ts';
import type { Spot, World } from './world.ts';

type Press = 'click' | 'turn' | 'back' | 'drop' | 'slam';
/** Tyle centymetrów trzeba przeciągnąć część, żeby puszczenie przycisku też ją wkładało. */
const DRAG = 9;

/** Zbiera mysz i klawisze i zamienia je na rozkaz. Co leży pod myszą, wie widok. */
export class Controls {
  readonly pointer: Spot = { x: 0, y: 0 };
  private queue: { press: Press; at: Spot }[] = [];
  private down = false;
  private grabbed: Spot | null = null;
  private low = false;
  private crank = 0;
  private angle: number | null = null;
  private wheel = 0;
  private readonly world: World;
  private on = false;

  constructor(world: World) {
    this.world = world;
    const move = (e: PointerEvent) => Object.assign(this.pointer, { x: e.clientX, y: e.clientY });
    const add = (press: Press, at: Spot = this.pointer) => this.on && this.queue.length < 6 && this.queue.push({ press, at: { ...at } });
    addEventListener('pointermove', move);
    addEventListener('pointerdown', (e) => {
      move(e);
      if (!this.on || (e.target as Element).closest?.('button')) return;
      if (e.button === 0) {
        this.down = true;
        add('click');
      }
      if (e.button === 2) add('drop');
    });
    addEventListener('pointerup', (e) => {
      if (e.button !== 0) return;
      this.down = false;
      const from = this.grabbed;
      this.grabbed = null;
      if (!this.on || !from) return;
      const to = world.benchAt(this.pointer);
      if (Math.hypot(to.x - from.x, to.y - from.y) > DRAG) add('click');
    });
    addEventListener('contextmenu', (e) => this.on && e.preventDefault());
    addEventListener('wheel', (e) => {
      if (!this.on) return;
      this.wheel += e.deltaY;
      if (Math.abs(this.wheel) < 50) return;
      add(this.wheel > 0 ? 'turn' : 'back');
      this.wheel = 0;
    }, { passive: true });
    addEventListener('keydown', (e) => {
      if (!this.on || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        this.low = true;
        e.preventDefault();
      }
      if (e.repeat) return;
      if (e.code === 'KeyF') add('slam');
      if (e.code === 'KeyE') add('turn');
      if (e.code === 'KeyQ') add('back');
    });
    addEventListener('keyup', (e) => e.code === 'Space' && (this.low = false));
  }

  get active(): boolean {
    return this.on;
  }
  set active(on: boolean) {
    this.on = on;
    this.clear();
  }

  clear(): void {
    this.queue = [];
    this.down = this.low = false;
    this.grabbed = this.angle = null;
    this.crank = 0;
  }

  /** O ile mysz obeszła część dookoła, w prawo dodatnie. */
  private turnAround(centre: Spot): number {
    const { x, y } = this.world.benchAt(this.pointer);
    const [dx, dy] = [x - centre.x, y - centre.y];
    if (Math.hypot(dx, dy) < 1.6) return 0;
    const angle = Math.atan2(dy, dx);
    const turned = this.angle === null ? 0 : Math.atan2(Math.sin(this.angle - angle), Math.cos(this.angle - angle));
    this.angle = angle;
    return turned;
  }

  read(state: AssemblyState, human: number): Input {
    if (!this.on) return IDLE_INPUT;
    const p = state.players[human]!;
    const next = state.phase === 'build' ? this.queue.shift() : void (this.queue = []);
    const input: Input = { ...IDLE_INPUT, duck: this.low, slam: next?.press === 'slam' };
    if (state.phase !== 'build') return input;
    if (!isBuilding(p)) {
      if (!isArmed(p) && p.outAt < 0) return input;
      return { ...input, aim: this.world.targetAt(next?.at ?? this.pointer, state, human), fire: next?.press === 'click' };
    }
    const { bench } = p;
    const drop = next?.press === 'drop';
    if (bench.work) {
      const at = this.world.workAt(state, human);
      this.crank = Math.max(-1, Math.min(1, this.crank + (at ? this.turnAround(at.bench) : 0)));
      const crank = Math.max(-RULES.screw.most, Math.min(RULES.screw.most, this.crank));
      this.crank -= crank;
      return { ...input, press: this.down, hit: next?.press === 'click', crank: Math.round(crank * 1000) / 1000, drop };
    }
    this.angle = null;
    this.crank = 0;
    if (!next || next.press === 'slam') return input;
    if (drop) return { ...input, drop };
    if (next.press === 'turn') return { ...input, right: true };
    if (next.press === 'back') return { ...input, left: true };
    const at = this.world.benchAt(next.at);
    const part = this.world.partAt(at, state, human);
    if (bench.held >= 0) {
      const stack = this.world.socketAt(at, state, human);
      if (stack >= 0) return { ...input, put: true, stack };
      return part >= 0 ? { ...input, pick: true, part } : { ...input, drop: true };
    }
    if (part < 0) return input;
    if (this.down) this.grabbed = at;
    return { ...input, pick: true, part };
  }
}
