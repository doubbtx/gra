import { isTouch } from './device.ts';
import { phonePad } from './xbox-phone.ts';
import type { MinigameKey } from '../campaign/data/minigames.ts';
import { PADS } from './pads.ts';
import { axis, bindings, movement, names } from './xbox-layout.ts';
import './xbox.css';

const rows = ['1234567890-', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm,.', 'ąćęłńóśźż'];
const clamp = (v: number, limit: number) => Math.max(0, Math.min(limit - 1, v));
function key(code: string, on: boolean) {
  const value = code === 'Space' ? ' ' : code === 'ShiftLeft' ? 'Shift' : code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent(on ? 'keydown' : 'keyup', { key: value, code, bubbles: true, cancelable: true }),
  );
}
function layer(name: string) {
  const el = document.createElement('div');
  el.className = 'xbox-' + name;
  el.hidden = true;
  document.body.append(el);
  return el;
}
function visible(el: Element) {
  return !!el.getClientRects().length && !el.closest('[hidden],[inert]') && getComputedStyle(el).visibility !== 'hidden';
}

class Xbox {
  private phone = isTouch ? phonePad() : null;
  private cursor = layer('cursor');
  private guide = layer('guide');
  private keyboard = layer('keys');
  private field: HTMLInputElement | null = null;
  private row = 1;
  private col = 0;
  private x = innerWidth / 2;
  private y = innerHeight / 2;
  private active = false;
  private last = 0;
  private repeat = 0;
  private toast = 0;
  private previous: boolean[] = [];
  private blocked = new Set<number>();
  private held = new Set<string>();
  private pressed = new Map<string, Element>();
  private current = '';
  private index = -1;
  private game?: MinigameKey;
  private stage?: HTMLElement;
  private map = bindings();
  constructor() {
    addEventListener('blur', () => this.stop());
    addEventListener('pointermove', (e) => {
      if (e.isTrusted) {
        this.cursor.hidden = true;
        this.active = false;
      }
    });
    addEventListener('keydown', (e) => {
      if (e.isTrusted) this.stop();
    });
    requestAnimationFrame(this.poll);
  }
  use(game: MinigameKey, stage: HTMLElement) {
    this.stop();
    this.game = game;
    this.stage = stage;
  }
  private release() {
    for (const code of this.held) key(code, false);
    this.held.clear();
    for (const [code, target] of this.pressed) {
      this.pressed.delete(code);
      this.mouse('up', target, code);
    }

    this.cursor.classList.remove('down');
  }
  private stop() {
    this.release();
    this.active = false;
    this.field = null;
    // Przycisk otwierający grę nie może od razu oddać strzału.
    this.previous.forEach((v, i) => {
      if (v) this.blocked.add(i);
    });
    this.guide.hidden = this.cursor.hidden = this.keyboard.hidden = true;
  }
  private mouse(type: string, target: Element, code = 'left', dx = 0, dy = 0) {
    // Poszczególne ekrany słuchają zdarzeń myszy lub wskaźnika. Wysyłamy obydwa jak przeglądarka.
    const button = code === 'right' ? 2 : 0;
    const buttons = (this.pressed.has('left') ? 1 : 0) | (this.pressed.has('right') ? 2 : 0);
    const init = {
      clientX: this.x,
      clientY: this.y,
      button,
      buttons,
      bubbles: true,
      cancelable: true,
      pointerType: 'mouse',
      pointerId: 72,
      movementX: dx,
      movementY: dy,
    };
    if (target instanceof HTMLInputElement && target.type === 'range' && type !== 'up' && this.pressed.has('left')) {
      const r = target.getBoundingClientRect(),
        min = Number(target.min || 0),
        max = Number(target.max || 100);
      target.value = String(min + ((max - min) * (this.x - r.left)) / r.width);
      target.dispatchEvent(new Event('input', { bubbles: true }));
    }
    for (const event of [
      new PointerEvent('pointer' + type, { ...init, button: type === 'move' ? -1 : button }),
      new MouseEvent('mouse' + type, init),
    ]) {
      // WebKit może pominąć ruch względny przekazany w konstruktorze.
      if (type === 'move' && (event.movementX !== dx || event.movementY !== dy)) {
        Object.defineProperties(event, { movementX: { value: dx }, movementY: { value: dy } });
      }
      target.dispatchEvent(event);
    }
  }
  private point(x: number, y: number, look = false, dx = 0, dy = 0) {
    this.x = clamp(x, innerWidth);
    this.y = clamp(y, innerHeight);
    this.cursor.style.transform = 'translate(' + this.x + 'px,' + this.y + 'px)';
    const target = this.pressed.get('left') ?? (look ? this.stage?.querySelector('canvas') : document.elementFromPoint(this.x, this.y));
    if (target) this.mouse('move', target, 'left', dx, dy);
  }
  private center(el: Element) {
    const r = el.getBoundingClientRect();
    this.point(r.left + r.width / 2, r.top + r.height / 2);
  }
  private navigate(dx: number, dy: number) {
    let best: Element | undefined,
      score = Infinity;
    for (const el of document.querySelectorAll('button:enabled,input:enabled,a[href],[role=button]')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect(),
        x = r.left + r.width / 2,
        y = r.top + r.height / 2;
      if (!el.contains(document.elementFromPoint(x, y))) continue;
      const a = x - this.x,
        b = y - this.y,
        along = a * dx + b * dy;
      const cost = along + Math.abs(a * dy - b * dx) * 2;
      if (along > 5 && cost < score) {
        score = cost;
        best = el;
      }
    }
    if (best) this.center(best);
  }
  private scroll(by: number) {
    let el = document.elementFromPoint(this.x, this.y);
    while (el) {
      if (el.scrollHeight > el.clientHeight && /scroll|auto/.test(getComputedStyle(el).overflowY)) {
        el.scrollTop += by;
        return;
      }
      el = el.parentElement;
    }
    window.scrollBy(0, by);
  }
  private type(text: string) {
    const input = this.field!;
    const start = input.selectionStart ?? input.value.length,
      end = input.selectionEnd ?? start;
    const left = text === '' && start === end ? Math.max(0, start - 1) : start;
    const value = input.value.slice(0, left) + text + input.value.slice(end);
    if (input.maxLength >= 0 && value.length > input.maxLength) return;
    input.value = value;
    if (input.selectionStart !== null) input.setSelectionRange(left + text.length, left + text.length);
    input.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
  }
  private letters(dx: number, dy: number, hit: (i: number) => boolean) {
    if (!this.field || this.field.readOnly || !visible(this.field) || hit(1) || hit(3) || hit(9) || hit(5)) {
      if (this.field && hit(5)) {
        key('Enter', true);
        key('Enter', false);
      }
      this.field = null;
      this.keyboard.hidden = true;
      return;
    }
    this.row = (this.row + dy + rows.length) % rows.length;
    const line = rows[this.row]!;
    this.col = (this.col + dx + line.length) % line.length;
    if (hit(0)) this.type(line[this.col]!);
    if (hit(2)) this.type('');
    if (hit(4)) this.type(' ');
    if (!dx && !dy && !this.keyboard.hidden && !hit(0) && !hit(2) && !hit(4)) return;
    this.keyboard.classList.toggle('above', this.field.getBoundingClientRect().top > innerHeight * 0.5);
    this.keyboard.hidden = false;
    this.keyboard.innerHTML =
      rows
        .map((r, j) =>
          [...r]
            .map((letter, i) => '<span class="' + (this.row === j && this.col === i ? 'selected' : '') + '">' + letter + '</span>')
            .join(''),
        )
        .join('<br>') + '<br><b>A</b> Wpisz　<b>X</b> Usuń　<b>LB</b> Spacja　<b>RB</b> Enter　<b>B</b> Zamknij';
    const echo = document.createElement('div');
    echo.textContent = this.field.value || '…';
    this.keyboard.prepend(echo);
  }
  private poll = (now: number) => {
    requestAnimationFrame(this.poll);
    const dt = Math.min(0.06, (now - this.last) / 1000);
    this.last = now;
    if (document.hidden || (!this.phone && !document.hasFocus())) return;
    let pads: (Gamepad | null)[];
    try {
      pads = navigator.getGamepads?.() ?? [];
    } catch {
      this.phone?.update('unavailable');
      if (this.index !== -1) {
        this.stop();
        this.index = -1;
      }
      return;
    }
    const connected = pads.filter((p): p is Gamepad => !!p?.connected && p.mapping === 'standard');
    const current = connected.find((p) => p.index === this.index);
    const moving = (p: Gamepad) => p.buttons.some((b) => b.pressed || b.value >= 0.5) || p.axes.some((a) => Math.abs(a) > 0.23);
    const pad = current && moving(current) ? current : (connected.find(moving) ?? current ?? connected[0]);
    if (
      this.phone &&
      !this.phone.update(
        !navigator.getGamepads ? 'unavailable' : pad ? 'ready' : pads.some((p) => p?.connected) ? 'unknown' : 'waiting',
        pad,
      )
    ) {
      if (this.index !== -1) {
        this.stop();
        this.index = -1;
      }
      this.blocked.clear();
      pad?.buttons.forEach((b, i) => {
        if (b.pressed || b.value >= 0.5) this.blocked.add(i);
      });
      return;
    }
    if (!pad || pad.index !== this.index) {
      if (this.index !== -1) {
        this.stop();
        this.previous = [];
        this.blocked.clear();
      }
      this.index = pad?.index ?? -1;
      if (!pad) return;
      this.toast = now + 3500;
    }
    const down = pad.buttons.map((b, i) => {
      if (!b.pressed && b.value < 0.5) this.blocked.delete(i);
      return !this.blocked.has(i) && (b.pressed || b.value >= 0.5);
    });
    const before = this.previous;
    this.previous = down;
    const hit = (i: number) => !!down[i] && !before[i];
    const lx = axis(pad.axes[0]),
      ly = axis(pad.axes[1]),
      rx = axis(pad.axes[2]),
      ry = axis(pad.axes[3]);
    const moved = lx || ly || rx || ry;
    const stage = this.stage?.isConnected ? this.stage : undefined;
    const game = stage ? this.game : undefined;
    const chooser = game && PADS[game].chooser;
    const inRound = !!stage?.querySelector('.panel.away');
    const playing = game && stage && inRound && !(chooser && [...stage.querySelectorAll(chooser)].some(visible)) ? game : undefined;
    const layout = playing ? PADS[playing] : undefined;
    const driver = playing === 'crew' && !!stage?.querySelector('[data-role=driver]');
    const context = (playing ?? (inRound ? 'choice' : game ? 'card' : 'menu')) + driver;
    const changed = this.current !== context;
    if (changed) {
      if (this.current) {
        this.stop();
        if (down.some(Boolean)) return;
      }
      this.current = context;
      this.map = bindings(playing);
      this.x = innerWidth / 2;
      this.y = innerHeight / 2;
      if (playing) this.toast = now + 2100;
    }
    if (now < this.toast || down[8]) {
      const hint = down[8]
        ? [
            'PAD XBOX',
            driver ? 'Gałki • gąsienice' : layout?.stick ? 'Lewa gałka • ruch' : layout?.drag === 'look' ? '' : 'Gałki • kursor',
            layout?.drag === 'look' && !driver ? 'Prawa gałka • celowanie' : layout?.drag === 'tap' ? 'Prawa gałka • kursor' : '',
            ...Object.entries(this.map).map(([i, v]) => names[+i] + '   ' + v[1]),
            playing ? 'Menu   Pauza' : 'Krzyżak   Wybór',
          ]
            .filter(Boolean)
            .join('\n')
        : 'Xbox  •  Przytrzymaj View, aby zobaczyć sterowanie';
      if (this.guide.textContent !== hint) this.guide.textContent = hint;
      this.guide.hidden = false;
    } else this.guide.hidden = true;
    if (!this.active && !moved && !down.some(Boolean) && !this.held.size && !this.pressed.size) return;
    const look = layout?.drag === 'look';
    if (!this.active) {
      this.active = true;
      const first = document.querySelector(
        '.panel:not(.away) .press,.garage:not([hidden]) button,.armoury:not([hidden]) button,[data-sign=war]',
      );
      if (!playing && first && visible(first)) this.center(first);
      else this.point(this.x, this.y, look);
    }
    this.cursor.hidden = !!look || !!this.field || (!!layout?.stick && layout.drag !== 'tap');
    const d = (i: number) => Number(!!down[i]);
    const arrow = (v: number) => (Math.abs(v) > 0.56 ? Math.sign(v) : 0);
    const horizontal = d(15) - d(14) || (this.field ? arrow(lx) : 0),
      vertical = d(13) - d(12) || (this.field ? arrow(ly) : 0);
    const step = !!(horizontal || vertical) && now >= this.repeat;
    if (!horizontal && !vertical) this.repeat = 0;
    else if (step) this.repeat = now + (this.repeat ? 125 : 320);
    const dx = step ? horizontal : 0,
      dy = step ? vertical : 0;
    if (this.field) {
      this.letters(dx, dy, hit);
      return;
    }
    if (hit(3) && this.map[3]?.[0] === 'type') {
      const inputs = [...document.querySelectorAll<HTMLInputElement>('input:enabled')].filter(
        (e) => ['text', 'number', 'search', 'tel'].includes(e.type) && visible(e) && !e.readOnly && !e.closest('.done'),
      );
      const input = inputs.find((e) => e === document.activeElement) ?? inputs[0];
      if (input) {
        this.release();
        input.focus();
        this.field = input;
        this.letters(0, 0, () => false);
        return;
      }
    }
    if (hit(9) || (!playing && hit(1) && game)) {
      const resume = stage?.querySelector<HTMLElement>('.panel:not(.away) [data-act=resume]');
      if (resume) resume.click();
      else if (inRound) {
        key('Escape', true);
        key('Escape', false);
      }
      return;
    }
    if (step && (!playing || playing === 'portrait' || playing === 'exam' || playing === 'enigma')) this.navigate(dx, dy);
    const curve = (a: number) => a * (0.27 + 0.73 * Math.abs(a));
    const speed = dt * (look ? 1340 : Math.max(innerWidth, innerHeight) * 0.87);
    const mx = curve(rx || (!layout?.stick ? lx : 0)) * speed,
      my = curve(ry || (!layout?.stick ? ly : 0)) * speed;
    if (!driver && (mx || my)) this.point(look ? innerWidth / 2 : this.x + mx, look ? innerHeight / 2 : this.y + my, look, mx, my);
    const wanted = new Set(playing ? movement(playing, horizontal || lx, vertical || ly, ry, driver) : []);
    for (const [i, [code]] of Object.entries(this.map)) {
      if (!down[+i] || code === 'type') continue;
      if (code === 'up' || code === 'down') this.scroll((code === 'up' ? -1 : 1) * dt * 750);
      else wanted.add(code);
    }
    for (const code of this.held)
      if (!wanted.has(code)) {
        key(code, false);
        this.held.delete(code);
      }
    for (const [code, target] of this.pressed)
      if (!wanted.has(code)) {
        this.pressed.delete(code);
        this.mouse('up', target, code);
        if (code === 'left' && target.isConnected && target === document.elementFromPoint(this.x, this.y))
          target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: this.x, clientY: this.y }));
      }
    for (const code of wanted) {
      if (code === 'left' || code === 'right') {
        if (this.pressed.has(code)) continue;
        const target = look ? stage?.querySelector('canvas') : document.elementFromPoint(this.x, this.y);
        if (!target) continue;
        this.pressed.set(code, target);
        if (target instanceof HTMLInputElement) target.focus();
        this.mouse('down', target, code);
      } else if (!this.held.has(code)) {
        this.held.add(code);
        key(code, true);
      }
    }
    this.cursor.classList.toggle('down', this.pressed.has('left'));
  };
}
let xbox: Xbox | undefined;
export function readyXbox() {
  return (xbox ??= new Xbox());
}
