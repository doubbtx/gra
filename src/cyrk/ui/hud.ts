import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { hasTrick, isLast, knivesFor, wheelsFor } from '../sim/cyrk.ts';
import type { CyrkState } from '../sim/types.ts';
import type { World } from './world.ts';

export type Judge = { text: string; /** Mały podpis pod spodem. */ note: string; tone: 'good' | 'top' | 'bad' | 'flat'; until: number };
const KNIFE = '<svg viewBox="0 0 16 52"><path d="M8 1l5 9v18H3V10z"/><path class="grip" d="M1 29h14v4H1zM5 33h6v17H5z"/></svg>';

/** Nazwiska, własne noże, punkty przy strzałce i ściąga z kolorami. */
export class Hud {
  judge: Judge | null = null;
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement) {
    root.innerHTML = '<div class="plates"></div><div class="judge"></div><div class="legend"></div><div class="knives"></div>';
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

  update(state: CyrkState, human: number, cast: readonly number[], world: World, gains: readonly number[]): void {
    const me = state.players[human]!;
    const scored = state.phase === 'show';
    this.fill('.plates', state.players.map((p, id) => {
      const g = GENERALS[cast[id]!]!;
      if (p.wheel !== me.wheel || (id === human && !scored)) return '';
      const gain = gains[id] ?? 0;
      return `<div class="${id === human ? 'me' : ''}" data-id="${id}" style="--c:${g.uniform}"><b>${plain(g.name)}</b>${scored ? `<i class="${gain < 0 ? 'bad' : ''}">${TEXTS.gain(gain)}</i>` : ''}</div>`;
    }).join(''));
    const spots = ([...this.find('.plates').children] as HTMLElement[]).map((el) => ({ el, ...world.crown(Number(el.dataset.id)) }));
    const wide = Math.max(0, ...spots.map(({ el }) => el.offsetWidth)) + 6;
    for (const { el, on } of spots) el.hidden = !on;
    for (const { el, x, y } of apart(spots.filter(({ on }) => on), wide, scored ? 56 : 27)) el.style.translate = `calc(${Math.round(Math.min(innerWidth - wide / 2, Math.max(wide / 2, x)))}px - 50%) calc(${Math.round(Math.max(scored ? 120 : 90, y))}px - 100%)`;

    const { judge } = this;
    const on = judge && state.tick < judge.until;
    const mark = world.mark();
    this.find('.judge').className = `judge ${on ? judge.tone : ''}`;
    this.fill('.judge', on ? `<b>${judge.text}</b>${judge.note ? `<small>${plain(judge.note)}</small>` : ''}` : '');
    this.find('.judge').style.translate = `${Math.round(mark.x)}px calc(${Math.round(mark.y)}px - 50%)`;

    const playing = state.phase === 'throw' || state.phase === 'intro';
    const knives = this.find('.knives');
    knives.hidden = !playing;
    const most = Math.max(me.left, knivesFor(Math.ceil(state.players.length / wheelsFor(state.players.length))));
    this.fill('.knives', Array.from({ length: most }, (_, i) => `<i class="${i < me.left ? 'on' : ''}">${KNIFE}</i>`).join(''));
    const ready = state.phase === 'throw' && me.left > 0;
    knives.classList.toggle('ready', ready && state.tick >= me.readyAt);
    knives.style.setProperty('--done', `${ready ? 100 * (1 - Math.max(0, me.readyAt - state.tick) / RULES.again) : 0}%`);

    const legend = this.find('.legend');
    legend.hidden = !playing;
    const times = isLast(state) ? RULES.last : 1;
    const row = (color: string, points: number, text = '') => `<span><b style="--c:${color}">${TEXTS.gain(points * times)}</b>${text}</span>`;
    const { near, far, hurt, apple, balloons } = RULES;
    this.fill('.legend', [
      row(LOOK.gold, near[0].points, TEXTS.legend.close), row(LOOK.orange, near[1].points), row(LOOK.pale, near[2].points), row(LOOK.plank[2], far, TEXTS.legend.far),
      hasTrick(state, 'apple') ? row('#ff8f8a', apple.points, TEXTS.legend.apple) : '', hasTrick(state, 'balloons') ? row('#7ecbff', balloons.points, TEXTS.legend.balloon) : '',
      row('#ff5a5f', hurt, TEXTS.legend.ouch),
    ].join(''));
  }
}
