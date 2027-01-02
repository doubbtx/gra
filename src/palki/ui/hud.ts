import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { LOOK } from '../data/look.ts';
import { TEXTS } from '../data/texts.ts';
import { isBomb } from '../sim/palki.ts';
import type { PalkiState } from '../sim/types.ts';
import type { World } from './world.ts';

export type Judge = { text: string; /** Mały podpis pod spodem. */ note: string; tone: 'good' | 'top' | 'bad' | 'flat'; from: number; until: number };
const STICK = '<svg viewBox="0 0 16 56"><path class="cap" d="M5 1h6v6H5z"/><path d="M3 6h10v28H3z"/><path class="ring" d="M2 32h12v4H2z"/><path d="M4 36h8v18H4z"/></svg>';

/** Nazwiska pod podestami, punkty za złapanie i sześć pałek tej serii. */
export class Hud {
  judge: Judge | null = null;
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement) {
    root.innerHTML = '<div class="plates"></div><div class="judge"></div><div class="sticks"></div>';
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.keys = {};
    this.judge = null;
  }

  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: PalkiState, human: number, cast: readonly number[], world: World, gains: readonly number[]): void {
    const me = state.players[human]!;
    const scored = state.phase === 'show';
    this.fill('.plates', state.players.map((_, id) => {
      const g = GENERALS[cast[id]!]!;
      const gain = gains[id] ?? 0;
      return (id === human ? '' : `<b data-id="${id}" style="--c:${g.uniform}">${plain(g.name)}</b>`) + (scored ? `<i data-id="${id}" class="${id === human ? 'me' : ''} ${gain < 0 ? 'bad' : ''}">${TEXTS.gain(gain)}</i>` : '');
    }).join(''));
    for (const el of this.find('.plates').children as HTMLCollectionOf<HTMLElement>) {
      const id = Number(el.dataset.id);
      const { x, y, on } = el.tagName === 'B' ? world.foot(id) : world.crown(id);
      el.hidden = !on;
      el.style.translate = `calc(${Math.round(x)}px - 50%) calc(${Math.round(y)}px - 50%)`;
    }

    const { judge } = this;
    const on = judge && state.tick >= judge.from && state.tick < judge.until;
    const mark = world.mark(human);
    this.find('.judge').className = `judge ${on ? judge.tone : ''}`;
    this.fill('.judge', on ? `<b>${judge.text}</b>${judge.note ? `<small>${judge.note}</small>` : ''}` : '');
    this.find('.judge').style.translate = `${Math.round(mark.x)}px calc(${Math.round(mark.y)}px - 50%)`;

    // Pałki tej serii po kolei, tak jak spadały. Kolor mówi, za ile punktów.
    const sticks = this.find('.sticks');
    sticks.hidden = state.phase === 'over';
    const done = state.items.map((item, i) => ({ ...item, fate: me.fates[i]!, worth: me.worth[i]! })).filter(({ kind }) => !isBomb(kind)).sort((a, b) => Number(a.fate === 'none') - Number(b.fate === 'none') || a.at - b.at);
    const color = (worth: number) => (worth > 3 ? LOOK.gold : LOOK.bands[3 - worth]!);
    this.fill('.sticks', done.map(({ fate, worth }) => (fate === 'got' ? `<i class="got" style="--c:${color(worth)}">${STICK}<b>${worth}</b></i>` : `<i class="${fate}">${STICK}</i>`)).join(''));
  }
}
