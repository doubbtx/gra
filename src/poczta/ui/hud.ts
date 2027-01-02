import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { timesOf } from '../sim/poczta.ts';
import type { PocztaState } from '../sim/types.ts';
import type { World } from './world.ts';

/** Co gracz właśnie złapał, na chwilę nad własną głową. */
export type Judge = { text: string; tone: 'top' | 'ok' | 'bad'; until: number };
const HEART = '<svg viewBox="0 0 24 22"><path d="M12 21 2.600 11.500C-1.500 7 1.600 1 6.600 1 9.200 1 11 2.500 12 4.300 13 2.500 14.800 1 17.400 1c5 0 8.100 6 4 10.500z"/></svg>';

/** Nazwiska z mnożnikiem, punkty wyskakujące nad głowami, własna seria i serduszko do przyklejenia. */
export class Hud {
  judge: Judge | null = null;
  private readonly root: HTMLElement;
  private keys: Record<string, string> = {};
  private floats: { id: number; text: string; bad: boolean; until: number }[] = [];

  constructor(root: HTMLElement) {
    root.innerHTML = '<div class="plates"></div><div class="judge"></div><div class="run"></div><div class="mama"></div>';
    this.root = root;
  }

  reset(): void {
    this.keys = {};
    this.judge = null;
    this.floats = [];
  }
  /** Liczba nad cudzą głową. */
  float(id: number, points: number, until: number): void {
    this.floats = [...this.floats.filter((it) => it.id !== id), { id, text: points > 0 ? `+${points}` : `−${-points}`, bad: points < 0, until }];
  }

  private find(name: string): HTMLElement {
    return this.root.querySelector<HTMLElement>(name)!;
  }
  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: PocztaState, human: number, cast: readonly number[], world: World): void {
    const me = state.players[human]!;
    this.floats = this.floats.filter((it) => it.until > state.tick);
    this.fill('.plates', state.players.map((p, id) => {
      if (id === human) return '';
      const g = GENERALS[cast[id]!]!;
      const float = this.floats.find((it) => it.id === id);
      const times = timesOf(p);
      return `<div data-id="${id}" style="--c:${g.uniform}">${float ? `<em class="${float.bad ? 'bad' : ''}">${float.text}</em>` : ''}<b>${plain(g.name)}</b>${times > 1 ? `<i>×${times}</i>` : ''}</div>`;
    }).join(''));
    const spots = ([...this.find('.plates').children] as HTMLElement[]).map((el) => ({ el, ...world.crown(Number(el.dataset.id)) }));
    for (const { el, x, y } of apart(spots, Math.max(0, ...spots.map(({ el }) => el.offsetWidth)) + 4, 28)) el.style.translate = `calc(${Math.round(x)}px - 50%) calc(${Math.round(Math.max(112, y))}px - 100%)`;

    const { judge } = this;
    const on = judge && state.tick < judge.until;
    const box = this.find('.judge');
    box.className = `judge ${on ? judge.tone : ''}`;
    this.fill('.judge', on ? judge.text : '');
    const own = world.crown(human);
    box.style.translate = `calc(${Math.round(own.x)}px - 50%) calc(${Math.round(own.y)}px - 100%)`;

    const playing = state.phase === 'play';
    const times = timesOf(me);
    const next = RULES.streak.steps.find((n) => n > me.run);
    const run = this.find('.run');
    run.hidden = !playing;
    run.classList.toggle('on', me.run > 0);
    run.classList.toggle('low', me.run > 0 && me.runUntil - state.tick < 120);
    run.style.setProperty('--left', `${me.run ? Math.max(0, (100 * (me.runUntil - state.tick)) / RULES.streak.fade) : 0}%`);
    this.fill('.run', `<strong>×${times}</strong><span><b>${TEXTS.streak} ${me.run}</b>${next ? TEXTS.next(next - me.run, times + 1) : TEXTS.top}</span>`);

    const wait = Math.max(0, me.stampAt - state.tick);
    const stamp = this.find('.mama');
    stamp.hidden = !playing;
    stamp.classList.toggle('on', !wait);
    stamp.style.setProperty('--done', `${100 * (1 - wait / RULES.stamp.every)}%`);
    this.fill('.mama', `${HEART}<strong>${wait ? TEXTS.stampWait : TEXTS.stampReady}</strong>`);
  }
}
