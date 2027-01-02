import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canFist, canPick, nailOf } from '../sim/nail.ts';
import type { NailState, Player } from '../sim/types.ts';
import { demoOf } from './demo.ts';
import type { World } from './world.ts';

const FIST = '<svg viewBox="0 0 32 32"><path d="M5 13c0-3 2-5 5-5h12c3 0 5 2 5 5v6c0 5-4 8-9 8h-4c-5 0-9-3-9-8z" fill="currentColor"/><path d="M11 8v7M16 8v7M21 8v7M7 19h9c3 0 3-4 0-4H8" fill="none" stroke="var(--ink)" stroke-width="1.800" stroke-linecap="round"/></svg>';
const ICONS = [
  // Kapeć i para z miski.
  '<svg viewBox="0 0 32 32"><path d="M4 21c0-5 3-6 7-7 5-1 6-7 12-6 5 1 6 6 5 10-1 5-6 6-12 6H8c-3 0-4-1-4-3z" fill="currentColor"/><circle cx="20" cy="12" r="3" fill="#c32633"/></svg>',
  '<svg viewBox="0 0 32 32"><path d="M4 19h24c0 6-5 9-12 9S4 25 4 19z" fill="currentColor"/><path d="M10 15c-3-4 3-5 0-10M16 15c-3-4 3-5 0-10M22 15c-3-4 3-5 0-10" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>',
] as const;

/** Tyle ticków na początku czekania widać, na co patrzeć. Pierwsza zmyłka jest dopiero później. */
const WATCH = 30;

/** Czas w setnych sekundy, a gdy ktoś ma taki sam, to w tysięcznych, bo o to będą się kłócić. */
function clock(ms: number, all: readonly Player[]): string {
  const twin = all.filter((p) => p.done === 1 && Math.floor(p.ms / 10) === Math.floor(ms / 10)).length > 1;
  return twin ? (ms / 1000).toFixed(3).replace('.', ',') : (Math.floor(ms / 10) / 100).toFixed(2).replace('.', ',');
}

// Pasek liczy tylko blokadę po pięści. Czas puszczenia gwoździa pozostaje ukryty.
export function fistStatus(state: NailState, human: number) {
  const p = state.players[human]!;
  const ready = canFist(state, human);
  if (!p.done && (state.phase === 'wait' || state.phase === 'go') && state.tick < p.numb) {
    return { ready, reason: 'numb', progress: 1 - (p.numb - state.tick) / RULES.fist.lock } as const;
  }
  if (!p.fists) return { ready, reason: 'empty', progress: 0 } as const;
  const elapsed = state.tick - state.slam.at;
  if (state.phase === 'wait' && !p.done && elapsed < RULES.fist.jolt) {
    return { ready, reason: 'jolt', progress: elapsed / RULES.fist.jolt } as const;
  }
  return { ready, reason: 'fist', progress: 0 } as const;
}

/** Karta gwoździa, własny wynik, tabliczki rywali, pięść i kłopoty. */
export class Hud {
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div class="steam"><i></i><i></i><i></i></div>
      <div class="plates"></div>
      <div class="ticket"></div>
      <div class="mine"></div>
      <p class="gift" hidden></p>
      <div class="tools"></div>`;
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

  update(state: NailState, human: number, cast: readonly number[], world: World, pointer: { x: number; y: number }): void {
    const me = state.players[human]!;
    const nail = nailOf(state);
    const last = state.nail === RULES.nails - 1;
    const { series } = RULES;
    const turn = Math.floor(state.nail / series);
    const final = turn === RULES.nails / series - 1;
    const { name, how } = final ? TEXTS.final : TEXTS.kinds[nail.kind];
    // Nowa zasada zajmuje środek ekranu i sama się pokazuje. Potem karta zjeżdża w róg i tylko przypomina.
    const big = state.phase === 'show' && state.nail % series === 0 && state.phaseEndsAt - state.tick > 26;
    this.find('.ticket').classList.toggle('fresh', big);
    const pips = Array.from({ length: series }, (_, n) => `<i class="${n < state.nail % series ? 'done' : n === state.nail % series ? 'now' : ''}"></i>`).join('');
    this.fill('.ticket', `<small>${last ? TEXTS.last : TEXTS.series(turn + 1, RULES.nails / series)}</small><strong>${name}</strong>${big ? demoOf(final ? 'screw' : nail.kind) : ''}<span>${how}</span><p>${pips}</p>`);

    const steam = this.find('.steam');
    steam.classList.toggle('on', me.trouble === 2 && (state.phase === 'wait' || state.phase === 'go') && !me.done);
    const own = world.own();
    steam.style.translate = `${own.x}px ${own.y}px`;

    this.mine(state, me, nail.kind);
    const over = state.phase === 'score' && me.picks ? world.whoAt(pointer.x, pointer.y) : -1;
    this.fill('.plates', state.players.map((p, id) => (id === human ? '' : this.plate(state, p, id, cast, canPick(state, human, id), id === over))).join(''));
    this.settle(world);

    const gift = this.find('.gift');
    const slam = state.tick - state.slam.at < 70 && state.slam.by >= 0 && state.slam.by !== human && state.phase !== 'score';
    const from = me.trouble && me.from >= 0 && state.phase !== 'score' ? TEXTS.troubles[me.trouble - 1]!.got(plain(GENERALS[cast[me.from]!]!.name)) : '';
    const line = me.picks && state.phase === 'score' ? TEXTS.troubles[nail.gift]!.give : slam ? TEXTS.slam(plain(GENERALS[cast[state.slam.by]!]!.name)) : from;
    gift.hidden = !line;
    gift.classList.toggle('good', me.picks && state.phase === 'score');
    const icon = me.picks && state.phase === 'score' ? ICONS[nail.gift]! : slam ? FIST : me.trouble ? ICONS[me.trouble - 1]! : '';
    this.fill('.gift', `${icon}<span>${line}</span>`);

    const { ready, reason, progress } = fistStatus(state, human);
    const recovering = reason === 'numb' || reason === 'jolt';
    this.fill('.tools', `<div class="${ready ? 'can' : 'blocked'}" aria-disabled="${!ready}"><i>${FIST}<b>${me.fists}</b></i>${recovering ? '<em></em>' : '<kbd>E</kbd>'}<span>${TEXTS[reason]}</span></div>`);
    if (recovering) this.find('.tools').style.setProperty('--recovery', `${progress * 100}%`);
  }

  private mine(state: NailState, me: Player, kind: string): void {
    const scoring = state.phase === 'score';
    let [big, small, tone] = ['', '', ''];
    if (me.done === 1) {
      const wide = `${clock(me.ms, state.players)}&nbsp;s`;
      if (kind === 'knock') {
        const off = Math.abs(me.off);
        [big, small] = off < 10 ? [TEXTS.exact, ''] : [wide, me.off < 0 ? TEXTS.soon : TEXTS.late];
      } else big = wide;
    } else if (me.done === 2) [big, tone] = [kind === 'pair' && state.phase !== 'wait' && me.first < 0 && state.phase === 'go' ? TEXTS.wrong : TEXTS.early, 'bad'];
    else if (me.done === 3) [big, tone] = [TEXTS.screwed, 'bad'];
    else if (me.done === 5) [big, tone] = [TEXTS.spared, 'good'];
    else if (me.done === 4) [big, tone] = scoring || !me.sick ? [scoring && me.place ? `${me.hits}/${RULES.long.hits}` : TEXTS.missed, ''] : [TEXTS.slow, 'bad'];
    else if (state.phase === 'wait' && state.tick - state.phaseAt < WATCH) [big, tone] = [kind === 'knock' ? TEXTS.listen : TEXTS.watch, 'calm'];
    else if (state.phase === 'go' && kind === 'long' && me.hits) big = `${me.hits}/${RULES.long.hits + (me.trouble === 1 ? RULES.slipper.long : 0)}`;
    if (scoring && me.place) small = `${TEXTS.place(me.place)}${small ? `, ${small}` : ''}`;
    if (scoring && me.place === 1) tone = 'good';
    const gain = scoring && me.gain ? `<em class="${me.gain < 0 ? 'bad' : ''}">${me.gain > 0 ? '+' : '−'}${Math.abs(me.gain)}</em>` : '';
    const box = this.find('.mine');
    // Długi gwóźdź jest wysoki, a na końcu ze skrzyni wyskakuje gęś, więc wtedy napis stoi niżej.
    box.className = `mine ${tone}${kind === 'long' || (scoring && state.nail === RULES.nails - 1) ? ' low' : ''}`;
    this.fill('.mine', big ? `<strong>${big}</strong>${small || gain ? `<p>${small}${gain}</p>` : ''}` : '');
  }

  private plate(state: NailState, p: Player, id: number, cast: readonly number[], open: boolean, over: boolean): string {
    const g = GENERALS[cast[id]!]!;
    const scoring = state.phase === 'score';
    const busy = state.phase === 'go' || scoring || p.done === 2;
    const what = !busy ? '' : p.done === 1 ? clock(p.ms, state.players) : p.done === 2 || p.done === 3 ? (p.done === 2 ? TEXTS.columns.falls : TEXTS.screwed) : scoring && p.gain > 0 ? '' : scoring ? '–' : '';
    const trouble = scoring ? p.next : p.trouble;
    const gain = scoring && p.gain ? `<em class="${p.gain < 0 ? 'bad' : ''}">${p.gain > 0 ? '+' : '−'}${Math.abs(p.gain)}</em>` : '';
    const kind = [p.done === 2 || p.done === 3 ? 'hurt' : '', scoring && p.place === 1 ? 'top' : '', open ? 'open' : '', over && open ? 'aim' : ''].join(' ');
    return `<div class="${kind}" data-id="${id}" style="--c:${g.uniform}"><b>${plain(g.name)}</b>${what || gain ? `<p><strong>${what}</strong>${gain}</p>` : ''}${trouble ? `<i>${ICONS[trouble - 1]!}</i>` : ''}</div>`;
  }

  /** Tabliczki stoją nad czapkami, a gdy na siebie wchodzą, rozsuwają się. */
  private settle(world: World): void {
    const plates = [...this.find('.plates').children] as HTMLElement[];
    const wide = Math.max(0, ...plates.map((el) => el.offsetWidth)) + 6;
    const spots = plates.map((el) => {
      const { x, y } = world.crown(Number(el.dataset.id));
      return { el, x: Math.min(innerWidth - wide / 2, Math.max(wide / 2, x)), y: Math.max(66 + 56, y) };
    });
    for (const { el, x, y } of apart(spots, wide, 58)) el.style.translate = `calc(${Math.round(x)}px - 50%) calc(${Math.round(y)}px - 100%)`;
  }
}
