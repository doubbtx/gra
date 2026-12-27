import type { MinigameKey } from '../campaign/data/minigames.ts';
import { isTouch } from './device.ts';
import { PADS, type Pad, type PadButton } from './pads.ts';
import './touch.css';

/** Tyle razy mocniej niż mysz obraca widok palec, bo ma na to mało miejsca. */
const LOOK_GAIN = 1.7;
/** Krótsze i spokojniejsze dotknięcie to stuknięcie, a nie rozglądanie się. */
const TAP = { ms: 230, px: 16 };
const REACH = 72;
const ROWS = ['1234567890⌫', 'qweęrtyuioóp', 'aąsśdfghjklł', 'zżźxcćvbnńm⌫'];

const key = (type: 'keydown' | 'keyup', code: string) => {
  const event = new KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code.replace(/^(Shift)Left$|^Key/, '$1'), bubbles: true, cancelable: true });
  window.dispatchEvent(event);
};

/**
 * Sterowanie palcami dla wszystkich minigier. Zamiast uczyć każdą z nich dotyku, udaje klawisze i mysz, więc minigra o niczym nie wie.
 * Pokazuje się tylko w czasie gry: znika, gdy na wierzchu jest menu, pauza albo wyniki.
 */
class Touch {
  private readonly root = document.createElement('div');
  private stage: HTMLElement | null = null;
  private pad: Pad | null = null;
  private field: HTMLInputElement | null = null;
  private letters: HTMLElement | null = null;
  private readonly echo = document.createElement('output');
  /** Gdzie ostatnio był palec na obrazie. */
  private last = { x: innerWidth / 2, y: innerHeight / 2 };
  private finger: { id: number; x: number; y: number; since: number; moved: number; at: EventTarget } | null = null;
  private readonly down = new Set<string>();

  constructor() {
    document.documentElement.classList.add('touch');
    // Na ekranie dotykowym nie ma kursora do schowania, a gra wtedy sama kręci widokiem.
    HTMLElement.prototype.requestPointerLock = async () => {};
    this.root.className = 'pad';
    this.root.hidden = true;
    const turn = document.createElement('div');
    turn.className = 'turn';
    turn.innerHTML = 'Obróć telefon<small>W tę grę gra się w poziomie</small>';
    document.body.append(this.root, turn);
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) {
      this.root.addEventListener(type, (e) => e.stopPropagation());
      addEventListener(type, (e) => this.onCanvas(e), true);
    }
    addEventListener('contextmenu', (e) => e.preventDefault());
    setInterval(() => this.watch(), 120);
  }

  use(name: MinigameKey, stage: HTMLElement): void {
    this.release();
    this.stage = stage;
    const pad = (this.pad = PADS[name]);
    this.root.replaceChildren();
    this.root.classList.toggle('levered', Boolean(pad.lever));
    if (pad.stick) this.root.append(this.stick('stick', pad.stick));
    if (pad.lever) {
      const lever = this.stick('lever', 'cross');
      lever.dataset.for = pad.lever;
      this.root.append(lever);
    }
    if (pad.buttons) {
      const push = document.createElement('div');
      push.className = 'push';
      push.append(...pad.buttons.map((b) => this.button(b)));
      this.root.append(push);
    }
    const halt = this.plain('❚❚', () => key('keydown', 'Escape'));
    halt.className = 'halt';
    halt.setAttribute('aria-label', 'Pauza');
    this.root.append(halt);
    this.letters = pad.letters ? this.keyboard() : null;
    if (this.letters) this.root.append(this.letters);
  }

  /** Czy na wierzchu jest gra, a nie panel. Klawiaturę widać tylko wtedy, gdy jest gdzie pisać i nic jeszcze nie oddano (`done`). */
  private watch(): void {
    const panel = this.stage?.querySelector('.panel, .curtain');
    const playing = Boolean(this.stage?.isConnected && panel?.classList.contains('away'));
    if (this.root.hidden === playing) {
      this.root.hidden = !playing;
      if (!playing) this.release();
    }
    if (!playing) return;
    const seen = (what: string) => [...this.stage!.querySelectorAll<HTMLElement>(what)].some((e) => e.offsetParent !== null || (!e.hidden && getComputedStyle(e).position === 'fixed'));
    this.root.classList.toggle('choosing', Boolean(this.pad!.chooser && seen(this.pad!.chooser)));
    const role = this.stage!.querySelector<HTMLElement>('[data-role]')?.dataset.role;
    for (const part of this.root.querySelectorAll<HTMLElement>('[data-for]')) part.hidden = part.dataset.for !== role;
    if (!this.letters) return;
    this.field = [...this.stage!.querySelectorAll<HTMLInputElement>('input:not([type=range])')].find((f) => f.offsetParent && !f.closest('.done')) ?? null;
    // Własna klawiatura zamiast systemowej, bo tamta zasłania pół ekranu.
    if (this.field) this.field.inputMode = 'none';
    this.letters.hidden = !this.field;
    this.echo.textContent = this.field?.value ?? '';
    // Liczbę ustawia się suwakiem albo cyframi, więc litery byłyby tylko w drodze.
    this.letters.classList.toggle('digits', seen('input[type=range]'));
    this.stage!.classList.toggle('typing', Boolean(this.field));
  }

  private release(): void {
    for (const code of [...this.down]) this.press(code, false);
    this.finger = null;
  }

  private press(code: string, on: boolean): void {
    if (this.down.has(code) === on) return;
    if (on) this.down.add(code);
    else this.down.delete(code);
    key(on ? 'keydown' : 'keyup', code);
  }

  /** Udaje mysz. Jedne minigry słuchają `pointer`, a inne `mouse`, więc idą oba. */
  private mouse(type: 'down' | 'up' | 'move', button: number, x: number, y: number, at: EventTarget, dx = 0, dy = 0): void {
    const init = { clientX: x, clientY: y, button: type === 'move' ? -1 : button, buttons: type === 'down' ? (button ? 2 : 1) : 0, bubbles: true, cancelable: true, pointerType: 'mouse', pointerId: 1 };
    for (const event of [new PointerEvent(`pointer${type}`, init), new MouseEvent(`mouse${type}`, { ...init, button: Math.max(0, init.button) })]) {
      // Safari na telefonie nie zna tych pól w konstruktorze.
      Object.defineProperties(event, { movementX: { value: dx }, movementY: { value: dy } });
      at.dispatchEvent(event);
    }
  }

  private get canvas(): EventTarget {
    return this.stage?.querySelector('canvas') ?? window;
  }

  private look(dx: number, dy: number): void {
    this.mouse('move', 0, innerWidth / 2, innerHeight / 2, this.canvas, dx * LOOK_GAIN, dy * LOOK_GAIN);
  }

  /** Dotyk na samym obrazie gry. Prawdziwe zdarzenie nie idzie dalej, a gra dostaje udawaną mysz. */
  private onCanvas(e: PointerEvent): void {
    if (!e.isTrusted || this.root.hidden) return;
    const mine = this.finger?.id === e.pointerId;
    if (!mine && !(e.type === 'pointerdown' && e.target instanceof HTMLCanvasElement)) return;
    this.last = { x: e.clientX, y: e.clientY };
    const drag = this.pad?.drag;
    if (!drag) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const { x, y } = this.last;
    if (e.type === 'pointerdown') {
      if (this.finger) return;
      this.finger = { id: e.pointerId, x, y, since: e.timeStamp, moved: 0, at: e.target! };
      if (drag === 'look') return;
      this.mouse('move', 0, x, y, e.target!);
      this.mouse('down', 0, x, y, e.target!);
      return;
    }
    const finger = this.finger!;
    const [dx, dy] = [x - finger.x, y - finger.y];
    Object.assign(finger, { x, y, moved: finger.moved + Math.abs(dx) + Math.abs(dy) });
    if (e.type === 'pointermove') {
      if (drag === 'look') this.look(dx, dy);
      else this.mouse('move', 0, x, y, finger.at, dx, dy);
      return;
    }
    this.finger = null;
    if (drag === 'tap') this.mouse('up', 0, x, y, finger.at);
    else if (this.pad!.tap && e.type === 'pointerup' && e.timeStamp - finger.since < TAP.ms && finger.moved < TAP.px) {
      this.mouse('down', 0, x, y, finger.at);
      setTimeout(() => this.mouse('up', 0, x, y, finger.at), 60);
    }
  }

  private stick(name: 'stick' | 'lever', kind: NonNullable<Pad['stick']>): HTMLElement {
    const base = document.createElement('div');
    const knob = document.createElement('i');
    base.className = name;
    base.append(knob);
    const codes = name === 'stick' ? ['KeyW', 'KeyS', 'KeyA', 'KeyD'] : ['ArrowUp', 'ArrowDown'];
    const steer = (x: number, y: number, on: boolean) => {
      const far = Math.max(1, Math.hypot(x, y));
      const [kx, ky] = name === 'stick' ? [x / far, y / far] : [0, Math.max(-1, Math.min(1, y))];
      knob.style.transform = on ? `translate(${kx * REACH * 0.75}px, ${ky * REACH * 0.75}px)` : '';
      const flat = kind === 'cross' && name === 'stick' && Math.abs(kx) > Math.abs(ky);
      const tall = kind === 'cross' && !flat;
      const gas = kind === 'drive' && ky < 0.5;
      const want = [gas || (!flat && ky < -0.38), !flat && ky > (kind === 'drive' ? 0.5 : 0.38), !tall && kx < -0.3, !tall && kx > 0.3];
      codes.forEach((code, i) => this.press(code, on && want[i]!));
      if (kind === 'run') this.press('ShiftLeft', on && Math.hypot(x, y) > 0.95);
    };
    const follow = (e: PointerEvent) => {
      const box = base.getBoundingClientRect();
      steer((e.clientX - box.left - box.width / 2) / REACH, (e.clientY - box.top - box.height / 2) / REACH, true);
    };
    base.addEventListener('pointerdown', (e) => {
      base.setPointerCapture(e.pointerId);
      follow(e);
    });
    base.addEventListener('pointermove', (e) => base.hasPointerCapture(e.pointerId) && follow(e));
    for (const type of ['pointerup', 'pointercancel'] as const) base.addEventListener(type, () => steer(0, 0, false));
    return base;
  }

  /** Przycisk trzyma swój klawisz tak długo, jak leży na nim palec. Przesuwanie palca po wciśniętym też obraca widok. */
  private button({ label, key: code, mouse = 0, role }: PadButton): HTMLElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    if (role) button.dataset.for = role;
    let at = { x: 0, y: 0 };
    const set = (on: boolean) => {
      if (button.classList.contains('down') === on) return;
      button.classList.toggle('down', on);
      if (code) return this.press(code, on);
      const { x, y } = this.pad?.drag === 'look' ? { x: innerWidth / 2, y: innerHeight / 2 } : this.last;
      this.mouse(on ? 'down' : 'up', mouse, x, y, this.canvas);
    };
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      at = { x: e.clientX, y: e.clientY };
      set(true);
    });
    button.addEventListener('pointermove', (e) => {
      if (this.pad?.drag !== 'look' || !button.hasPointerCapture(e.pointerId)) return;
      this.look(e.clientX - at.x, e.clientY - at.y);
      at = { x: e.clientX, y: e.clientY };
    });
    for (const type of ['pointerup', 'pointercancel'] as const) button.addEventListener(type, () => set(false));
    return button;
  }

  private plain(label: string, act: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      button.classList.add('down');
      act();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) button.addEventListener(type, () => button.classList.remove('down'));
    return button;
  }

  private keyboard(): HTMLElement {
    const board = document.createElement('div');
    board.className = 'letters';
    board.hidden = true;
    board.append(this.echo);
    const type = (letter: string) => {
      const { field } = this;
      if (!field || field.readOnly) return;
      const [from, to] = [field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length];
      if (letter === '⌫') field.setRangeText('', from === to ? Math.max(0, from - 1) : from, to, 'end');
      else if (field.maxLength < 0 || field.value.length < field.maxLength) field.setRangeText(letter, from, to, 'end');
      field.dispatchEvent(new InputEvent('input', { bubbles: true }));
      this.echo.textContent = field.value;
    };
    for (const row of ROWS) {
      const line = document.createElement('div');
      line.className = row.startsWith('1') ? 'numbers' : 'alphabet';
      line.append(...[...row].map((letter) => this.plain(letter, () => type(letter))));
      board.append(line);
    }
    const line = document.createElement('div');
    const space = this.plain('spacja', () => type(' '));
    const enter = this.plain('Enter', () => (this.field ?? window).dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true, cancelable: true })));
    space.className = 'wide';
    enter.className = 'wide go';
    const again = this.plain('Powtórz', () => key('keydown', 'Tab'));
    again.className = 'wide again';
    space.classList.add('space');
    line.append(again, space, enter);
    board.append(line);
    return board;
  }
}

let touch: Touch | null = null;

/** Przygotowuje stronę na palce: bez przewijania i powiększania obrazu, a w pionie z prośbą o obrócenie telefonu. Na komputerze nic nie robi. */
export function readyTouch(): void {
  if (isTouch) touch ??= new Touch();
}

/** Na telefonie dokłada sterowanie palcami do minigry, która jest w `stage`. */
export function useTouch(name: MinigameKey, stage: HTMLElement): void {
  readyTouch();
  touch?.use(name, stage);
}
