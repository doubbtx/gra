import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canCrank } from '../sim/szlaban.ts';
import type { SzlabanState } from '../sim/types.ts';
import type { World } from './world.ts';

/** Krótki napis nad własną głową. */
export type Judge = { text: string; tone: 'top' | 'bad'; until: number };
const MOUSE = (right: boolean) => `<svg class="mouse" viewBox="0 0 24 32"><rect x="2" y="2" width="20" height="28" rx="10"/><path d="${right ? 'M12 2a10 10 0 0 1 10 10v2H12z' : 'M12 2A10 10 0 0 0 2 12v2h10z'}"/></svg>`;

/** Nazwiska, zapowiedź nad bębnem, ocena uniku i korba. */
export class Hud {
  judge: Judge | null = null;
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement) {
    root.innerHTML = '<div class="plates"></div><div class="alarm"></div><div class="judge"></div><div class="crank" hidden></div>';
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

  update(state: SzlabanState, human: number, cast: readonly number[], world: World): void {
    const me = state.players[human]!;
    const scored = state.phase === 'show';
    this.fill('.plates', state.players.map((p, id) => {
      if (id === human && !scored) return '';
      const g = GENERALS[cast[id]!]!;
      return `<div class="${p.in ? '' : 'gone'} ${id === human ? 'me' : ''}" data-id="${id}" style="--c:${g.uniform}"><b>${plain(g.name)}</b>${scored ? `<i>${TEXTS.gain(p.gain)}</i>` : ''}</div>`;
    }).join(''));
    const spots = ([...this.find('.plates').children] as HTMLElement[]).map((el) => ({ el, ...world.crown(Number(el.dataset.id)) }));
    const wide = Math.max(0, ...spots.map(({ el }) => el.offsetWidth)) + 6;
    for (const { el, on } of spots) el.hidden = !on;
    for (const { el, x, y } of apart(spots, wide, scored ? 58 : 28)) el.style.translate = `calc(${Math.round(Math.min(innerWidth - wide / 2, Math.max(wide / 2, x)))}px - 50%) calc(${Math.round(Math.max(scored ? 126 : 92, y))}px - 100%)`;

    const alarm = state.phase === 'play' ? (state.flipAt ? TEXTS.warn.flip : state.jerkAt ? TEXTS.warn.jerk : '') : '';
    const hub = world.hub();
    this.fill('.alarm', alarm);
    this.find('.alarm').style.translate = `calc(${Math.round(hub.x)}px - 50%) calc(${Math.round(hub.y)}px - 100%)`;

    const { judge } = this;
    const on = judge && state.tick < judge.until;
    const own = world.crown(human);
    this.find('.judge').className = `judge ${on ? judge.tone : ''}`;
    this.fill('.judge', on ? judge.text : '');
    this.find('.judge').style.translate = `calc(${Math.round(own.x)}px - 50%) calc(${Math.round(Math.max(150, own.y))}px - 100%)`;

    const box = this.find('.crank');
    box.hidden = me.in || state.phase !== 'play' || state.tick - me.outAt < 50;
    if (box.hidden) return;
    const ready = canCrank(state, human);
    box.classList.toggle('on', ready);
    box.style.setProperty('--done', `${100 * (1 - Math.max(0, me.crankAt - state.tick) / RULES.crank.every)}%`);
    this.fill('.crank', ready ? `<b>${MOUSE(false)}${TEXTS.flip}</b><b>${MOUSE(true)}${TEXTS.swap}</b>` : `<b>${TEXTS.wait}</b>`);
  }
}
