import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canThrow, isIn, livesOf } from '../sim/palant.ts';
import type { PalantState } from '../sim/types.ts';
import type { World } from './world.ts';

export const HEART = '<svg class="heart" viewBox="0 0 24 22"><path d="M12 21 2.600 11.500C-1.500 7 1.600 1 6.600 1 9.200 1 11 2.500 12 4.300 13 2.500 14.800 1 17.400 1c5 0 8.100 6 4 10.500z"/></svg>';
const hearts = (left: number, all: number) => Array.from({ length: all }, (_, i) => (i < left ? HEART : HEART.replace('heart', 'heart gone'))).join('');

/** Jak poszło ostatnie odbicie, na chwilę nad własną głową. */
export type Judge = { text: string; tone: 'top' | 'ok' | 'bad'; until: number };

/** Nazwiska z życiami, ocena odbicia, własne życia i rzut zza worków. */
export class Hud {
  judge: Judge | null = null;
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement) {
    root.innerHTML = '<div class="plates"></div><div class="judge"></div><div class="lives"></div><div class="throw" hidden></div>';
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

  update(state: PalantState, human: number, cast: readonly number[], world: World): void {
    const me = state.players[human]!;
    const all = livesOf(state.players.length);
    const inside = isIn(me);
    this.fill('.plates', state.players.map((p, id) => {
      if (id === human) return '';
      const g = GENERALS[cast[id]!]!;
      const kind = [isIn(p) ? '' : 'gone', id === world.aim && isIn(p) ? 'aim' : ''].join(' ');
      return `<div class="${kind}" data-id="${id}" style="--c:${g.uniform}"><b>${plain(g.name)}</b>${isIn(p) ? `<i>${hearts(p.lives, all)}</i>` : ''}</div>`;
    }).join(''));
    const spots = ([...this.find('.plates').children] as HTMLElement[]).map((el) => ({ el, ...world.crown(Number(el.dataset.id)) }));
    const wide = Math.max(0, ...spots.map(({ el }) => el.offsetWidth)) + 6;
    for (const { el, on } of spots) el.hidden = !on;
    for (const { el, x, y } of apart(spots, wide, 46)) el.style.translate = `calc(${Math.round(Math.min(innerWidth - wide / 2, Math.max(wide / 2, x)))}px - 50%) calc(${Math.round(Math.max(110, y))}px - 100%)`;

    const { judge } = this;
    const box = this.find('.judge');
    const on = judge && state.tick < judge.until;
    const own = world.crown(human);
    box.className = `judge ${on ? judge.tone : ''}`;
    this.fill('.judge', on ? judge.text : '');
    box.style.translate = `calc(${Math.round(own.x)}px - 50%) calc(${Math.round(Math.max(150, own.y))}px - 100%)`;

    this.fill('.lives', inside ? hearts(me.lives, Math.max(all, me.lives)) : '');
    const wait = this.find('.throw');
    wait.hidden = inside || state.phase !== 'play';
    if (wait.hidden) return;
    const left = Math.max(0, me.throwAt - state.tick);
    const ready = canThrow(state, human);
    wait.classList.toggle('on', ready);
    wait.style.setProperty('--done', `${100 * (1 - left / RULES.crowd.every)}%`);
    this.fill('.throw', `<strong>${ready ? TEXTS.throwNow : left ? TEXTS.throwWait : TEXTS.throwFull}</strong>${me.back ? '' : `<span>${TEXTS.prize}</span>`}`);
  }
}
