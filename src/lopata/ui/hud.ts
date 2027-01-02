import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canDecoy, fakePot, hasDecoy, isFat, isLast, isStunned, potOf } from '../sim/lopata.ts';
import type { LopataState, Player } from '../sim/types.ts';
import type { World } from './world.ts';

/** Co się właśnie stało z graczem, na chwilę nad własną dziurą. */
export type Judge = { text: string; tone: 'top' | 'ok' | 'bad'; until: number };

/** Nazwiska i pule nad dziurami, własna pula i hełm do wystawienia. */
export class Hud {
  judge: Judge | null = null;
  private readonly root: HTMLElement;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement) {
    root.innerHTML = '<div class="plates"></div><div class="pot"></div><div class="judge"></div><div class="bait"></div>';
    this.root = root;
  }

  reset(): void {
    this.keys = {};
    this.judge = null;
  }
  private find(name: string): HTMLElement {
    return this.root.querySelector<HTMLElement>(name)!;
  }
  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: LopataState, human: number, cast: readonly number[], world: World): void {
    const me = state.players[human]!;
    /** Hełm na kiju pokazuje udawaną pulę, więc samo czytanie liczb nie wystarczy. */
    const shown = (p: Player) => (hasDecoy(state, p) ? fakePot(state, p) : potOf(state, p));
    const times = isLast(state) ? RULES.last.times : 1;
    this.fill('.plates', state.players.map((p, id) => {
      if (id === human) return '';
      const g = GENERALS[cast[id]!]!;
      const pot = state.phase === 'play' ? shown(p) : 0;
      const size = Math.min(44, 22 + pot * 0.8);
      return `<div data-id="${id}" style="--c:${g.uniform}" class="${isStunned(state, p) ? 'down' : ''}">${pot ? `<em class="${isFat(pot / times) ? 'fat' : ''}" style="font-size:${size.toFixed(0)}px">${pot}</em>` : ''}<b>${plain(g.name)}</b></div>`;
    }).join(''));
    const spots = ([...this.find('.plates').children] as HTMLElement[]).map((el) => ({ el, ...world.crown(Number(el.dataset.id)) }));
    for (const { el, x, y } of apart(spots, Math.max(0, ...spots.map(({ el }) => el.offsetWidth)) + 4, 24)) el.style.translate = `calc(${Math.round(x)}px - 50%) calc(${Math.round(Math.max(118, y))}px - 100%)`;

    const own = world.crown(human);
    const pot = state.phase === 'play' ? potOf(state, me) : 0;
    const box = this.find('.pot');
    this.fill('.pot', pot ? String(pot) : '');
    box.style.fontSize = `${Math.min(92, 40 + pot * 1.5).toFixed(0)}px`;
    box.style.translate = `${Math.round(own.x + 92)}px calc(${Math.round(own.y + 64)}px - 50%)`;

    // Ostrzeżenie o łopacie jest ważniejsze niż ostatnia ocena.
    const danger = state.phase === 'play' && state.players.some((p) => p.target === human) && me.out > 0;
    const stuck = state.phase === 'play' && me.target < 0 && me.openUntil - state.tick > 4 && me.openUntil - me.landAt > RULES.swing.scoop;
    const { judge } = this;
    const now: Pick<Judge, 'text' | 'tone'> | null = danger ? { text: TEXTS.danger, tone: 'bad' } : judge && state.tick < judge.until ? judge : stuck ? { text: TEXTS.open, tone: 'bad' } : null;
    const line = this.find('.judge');
    line.className = `judge ${now?.tone ?? ''} ${danger ? 'alarm' : ''}`;
    this.fill('.judge', now?.text ?? '');
    line.style.translate = `calc(${Math.round(own.x)}px - 50%) calc(${Math.round(own.y)}px - 100%)`;

    const bait = this.find('.bait');
    bait.hidden = state.phase !== 'play';
    const wait = Math.max(0, me.nextDecoy - state.tick);
    bait.classList.toggle('on', !wait);
    bait.classList.toggle('now', canDecoy(state, me));
    bait.style.setProperty('--done', `${100 * (1 - wait / RULES.decoy.every)}%`);
    this.fill('.bait', `<strong>${wait ? TEXTS.decoyWait : TEXTS.decoyReady}</strong>`);
  }
}
