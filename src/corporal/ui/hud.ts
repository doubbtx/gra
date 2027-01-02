import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { isFrozen, isJailed } from '../sim/corporal.ts';
import type { CorporalState } from '../sim/types.ts';
import { guardSpot, isLit } from '../sim/yard.ts';
import type { World } from './world.ts';

const CRATE = '<svg viewBox="0 0 24 24"><path d="M3 11h18v10H3zM6 3h2v3l1 2v2H5V8l1-2zM11 3h2v3l1 2v2h-4V8l1-2zM16 3h2v3l1 2v2h-4V8l1-2z" fill="currentColor"/></svg>';
type Popup = { text: string; kind: string; x: number; y: number; since: number };

/** Podpisy nad głowami, znak nad kapralem, niesione skrzynki i to, czy można już pchnąć. */
export class Hud {
  private readonly find: (name: string) => HTMLElement;
  private popups: Popup[] = [];

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div class="alarm"></div>
      <div class="tags"></div>
      <div class="sign"></div>
      <div class="pops"></div>
      <div class="gear"><p><small>${TEXTS.crates}</small><span>${CRATE.repeat(RULES.load.most)}</span></p><p class="push"><small>${TEXTS.shove}</small><kbd>Spacja</kbd><u><i></i></u></p></div>`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.popups = [];
  }

  /** Napis, który unosi się znad miejsca na placu. */
  pop(text: string, x: number, y: number, kind: string, now: number): void {
    this.popups.push({ text, kind, x, y, since: now });
  }

  /** Ile skrzynek niesie gracz, przy jego kratce na belce. */
  static badge(state: CorporalState, player: number): string {
    const { crates } = state.players[player]!;
    return crates ? `<i class="load">${CRATE}${crates}</i>` : '';
  }

  update(state: CorporalState, human: number, cast: readonly number[], world: World, now: number): void {
    const me = state.players[human]!;
    const { mode } = state.guard;
    const danger = state.phase === 'play' && (mode === 'turn' || mode === 'look') && !isJailed(state, me) && me.x > RULES.home;
    const lit = isLit(state, me.x, me.y);
    this.find('.alarm').className = `alarm${mode === 'look' && state.phase === 'play' ? ' on' : ''}`;
    this.find('.tags').innerHTML = state.players.map((p, id) => {
      const mine = id === human;
      const jailed = isJailed(state, p);
      const spot = world.spot(p.x, p.y, jailed && !isFrozen(state, p) ? 1.3 : 2.5 + p.crates * 0.36);
      // Imię przy krawędzi zostaje na ekranie. Połowa najdłuższego z zapasem to 70 pikseli.
      const x = Math.max(70, Math.min(world.width - 70, spot.x));
      const note = mine && danger ? `<em class="${lit ? 'bad' : 'good'}">${lit ? TEXTS.freeze : TEXTS.hidden}</em>` : '';
      return `<span class="${mine ? 'me' : ''}${jailed ? ' out' : ''}" style="--c:${GENERALS[cast[id]!]!.uniform};transform:translate(${x.toFixed(1)}px,${spot.y.toFixed(1)}px) translate(-50%,-100%)">${note}<b>${plain(GENERALS[cast[id]!]!.name)}</b></span>`;
    }).join('');

    const sign = this.find('.sign');
    const shown = state.phase !== 'play' ? '' : mode === 'turn' ? '?' : mode === 'look' ? '!' : '';
    if (sign.textContent !== shown) sign.textContent = shown;
    sign.className = `sign${mode === 'look' ? ' look' : ''}`;
    const guard = guardSpot(state.h);
    const over = world.spot(guard.x, guard.y, 3.2);
    sign.style.transform = `translate(${over.x.toFixed(1)}px,${over.y.toFixed(1)}px) translate(-50%,-100%)`;

    this.find('.gear').hidden = state.phase !== 'play';
    this.find('.gear span').querySelectorAll('svg').forEach((svg, i) => svg.classList.toggle('has', i < me.crates));
    const wait = Math.max(0, me.readyAt - state.tick) / RULES.shove.again;
    this.find('.push i').style.width = `${Math.round(100 - wait * 100)}%`;
    this.find('.push').classList.toggle('ready', !wait);

    this.popups = this.popups.filter((p) => now - p.since < 1100);
    this.find('.pops').innerHTML = this.popups.map((p) => {
      const t = (now - p.since) / 1100;
      const spot = world.spot(p.x, p.y, 2.2 + t * 1.6);
      return `<b class="${p.kind}" style="transform:translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px) translate(-50%,-50%);opacity:${Math.min(1, 2.4 - t * 2.4).toFixed(2)}">${p.text}</b>`;
    }).join('');
  }
}
