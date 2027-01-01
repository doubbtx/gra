import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { CARTS, RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { ranking, trackIn } from '../sim/downhill.ts';
import { firstFrom } from '../sim/track.ts';
import type { DownhillState } from '../sim/types.ts';
import type { World } from './world.ts';

const LOCK = '<svg viewBox="0 0 24 24"><path d="M6 11V8a6 6 0 0 1 12 0v3" fill="none" stroke="currentColor" stroke-width="3"/><rect x="4" y="11" width="16" height="11" rx="2" fill="currentColor"/></svg>';
const WHEEL = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="4"/><path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="2.5"/></svg>';
const ROCKET = '<svg viewBox="0 0 24 24"><path d="M12 1l5 6H7z" fill="#ffbf3a"/><rect x="7" y="7" width="10" height="12" fill="currentColor"/><path d="M7 11h10M7 15h10" stroke="#fff" stroke-width="2"/><path d="M12 19c0 3 3 1 3 4" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const SPRING = '<svg viewBox="0 0 24 24"><path d="M6 3h12M6 7l12 3M18 10L6 13M6 13l12 3M18 16L6 20M5 21h14" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>';

export type Prompt = { text: string; kind: 'can' | 'urgent' | 'blocked' };

/** Kto leci na fotel gracza, albo -1. */
export function attacker(state: DownhillState, human: number): number {
  const me = state.players[human]!;
  return me.how === 'ride' ? state.players.findIndex((p, id) => id !== human && p.how === 'air' && p.aim === me.cart && p.numb <= state.tick) : -1;
}

/** Jedna rzecz, którą warto teraz zrobić. Null, gdy trzeba po prostu jechać. */
export function promptOf(state: DownhillState, human: number, target: number, ways: { side: number; lean: number }, name: (id: number) => string): Prompt | null {
  const me = state.players[human]!;
  const { tick } = state;
  if (state.phase !== 'race' || me.place) return null;
  if (me.how === 'down') return { text: TEXTS.climbing, kind: 'blocked' };
  const foe = attacker(state, human);
  if (foe >= 0) {
    const { x, y } = state.players[foe]!;
    const from = Math.abs(x - me.x) < 1.4 ? (y < me.y ? TEXTS.behind : '') : x < me.x ? TEXTS.left : TEXTS.right;
    return { text: `${TEXTS.danger(name(foe))}${from ? ` (${from})` : ''}`, kind: 'urgent' };
  }
  if (me.how === 'ride') {
    const track = trackIn(state);
    for (let i = firstFrom(track, me.y + 1); i < track.things.length; i++) {
      const it = track.things[i]!;
      if (it.y > me.y + me.v * 0.95) break;
      if (it.kind === 'bar' && Math.abs(it.x - me.x) < it.w + 0.3) return { text: TEXTS.jumpBar, kind: 'urgent' };
    }
  }
  if (me.how === 'air') return null;
  if (target >= 0) {
    const cart = state.carts[target]!;
    if (cart.driver < 0) return { text: TEXTS.jumpEmpty(TEXTS.carts[CARTS[Math.max(0, cart.kind)]!.key]), kind: 'can' };
    const rival = state.players[cart.driver]!;
    return rival.seated && tick - rival.seated < RULES.grace - 45 ? { text: TEXTS.fresh, kind: 'blocked' } : { text: TEXTS.jumpTo(name(cart.driver)), kind: 'can' };
  }
  if (me.how === 'slide') return { text: TEXTS.slideWait, kind: 'blocked' };
  if (tick < me.wound && (ways.lean || ways.side) && state.carts.some((c, i) => i !== me.cart && c.kind >= 0 && Math.abs(c.y - me.y) < 7 && Math.abs(c.x - me.x) < 5)) return { text: TEXTS.winding(Math.ceil((me.wound - tick) / 60)), kind: 'blocked' };
  return null;
}

/** Miejsce w stawce, stan wózka, trasa z kropkami graczy, podpisy i to, co można teraz zrobić. */
export class Hud {
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div class="plates"></div>
      <p class="act" hidden></p>
      <div class="dash">
        <p class="rank"><strong></strong><span></span></p>
        <div class="gear">
          <p class="wheels"></p>
          <p class="fuse"></p>
          <p class="coil"><span>${SPRING}</span><i><b></b></i></p>
        </div>
      </div>
      <div class="route"><em>${TEXTS.start}</em><ol></ol><em>${TEXTS.finish}</em></div>
      <div class="verdict" hidden></div>`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.keys = {};
  }
  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: DownhillState, human: number, cast: readonly number[], world: World, ways: { side: number; lean: number }, startedAt: number): void {
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const me = state.players[human]!;
    const order = ranking(state);
    const racing = state.phase === 'race';
    this.names(state, human, cast, world, name);

    const prompt = promptOf(state, human, world.target, ways, name);
    const act = this.find('.act');
    act.hidden = !prompt;
    if (prompt) {
      act.className = `act ${prompt.kind}`;
      this.fill('.act', `${prompt.kind === 'blocked' ? LOCK : '<kbd>Spacja</kbd>'}<span>${prompt.text}</span>`);
    }

    const dash = this.find('.dash');
    dash.hidden = state.phase === 'over' || state.phase === 'finish';
    const place = order.indexOf(human) + 1;
    this.fill('.rank strong', TEXTS.place(place));
    this.fill('.rank span', TEXTS.of(state.players.length));
    const cart = me.how === 'ride' ? state.carts[me.cart]! : null;
    this.find('.gear').hidden = !cart;
    if (cart) {
      const { hp } = CARTS[Math.max(0, cart.kind)]!;
      this.find('.wheels').classList.toggle('low', cart.hp === 1);
      this.fill('.wheels', Array.from({ length: hp }, (_, i) => `<i class="${i < cart.hp ? '' : 'off'}">${WHEEL}</i>`).join(''));
      this.find('.fuse').classList.toggle('off', !cart.fuse);
      this.fill('.fuse', cart.fuse ? `${ROCKET}<kbd>Shift</kbd>` : `${ROCKET}<span>${TEXTS.noRocket}</span>`);
      const wound = racing ? Math.min(1, 1 - (me.wound - state.tick) / RULES.leap.wind) : 0;
      this.find('.coil').classList.toggle('ready', wound >= 1);
      this.find('.coil').style.setProperty('--w', `${Math.max(0, wound) * 100}%`);
    }

    const { length } = trackIn(state);
    this.fill('.route ol', order.slice().reverse().map((id) => {
      const at = Math.round(Math.min(1, Math.max(0, state.players[id]!.y / length)) * 500) / 5;
      return `<li class="${id === human ? 'me' : ''}" style="--c:${GENERALS[cast[id]!]!.uniform};--y:${at}%">${id === human ? `<b>${place}</b>` : ''}</li>`;
    }).join(''));

    const verdict = this.find('.verdict');
    verdict.hidden = state.phase !== 'finish';
    if (!verdict.hidden) {
      const time = me.finishedAt ? TEXTS.time((me.finishedAt - startedAt) / 60) : TEXTS.missed;
      this.fill('.verdict', `<strong class="${me.place === 1 ? 'top' : ''}">${me.place === 1 ? TEXTS.first : TEXTS.result(me.place, state.players.length)}</strong><p>${time}</p><em>+${me.gain}</em>`);
    }
  }

  private names(state: DownhillState, human: number, cast: readonly number[], world: World, name: (id: number) => string): void {
    const seen = state.players.flatMap((_, id) => {
      const spot = id === human ? null : world.crown(state, id);
      return spot?.on && state.phase !== 'over' ? [{ id, ...spot }] : [];
    });
    this.fill('.plates', seen.map(({ id }) => `<b style="--c:${GENERALS[cast[id]!]!.uniform}">${name(id)}</b>`).join(''));
    const plates = [...this.find('.plates').children] as HTMLElement[];
    const spots = seen.map((spot, i) => ({ ...spot, el: plates[i]! }));
    for (const { el, x, y } of apart(spots, 110, 26)) el.style.translate = `calc(${Math.round(x)}px - 50%) calc(${Math.round(Math.max(96, y))}px - 100%)`;
  }
}
