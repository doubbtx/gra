import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { TEXTS } from '../data/texts.ts';
import { WEAPONS } from '../data/weapons.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { results, takers, weaponOf } from '../sim/brawl.ts';
import type { Hall, SwapState } from '../sim/types.ts';

export type Choice = { general: number; difficulty: Difficulty };
type Handlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onPick: (weapon: number) => void; onChoice: () => void };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz wali w klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;

/** Panel menu, wybór broni, pasek z punktami i napisy w grze. */
export class Hud {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly gear: Record<'hit' | 'hat' | 'dash', HTMLElement>;
  private readonly armoury: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private armouryKey = '';
  private readonly photos: readonly string[];
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], photos: readonly string[], handlers: Handlers) {
    this.choice = choice;
    this.hats = hats;
    this.photos = photos;
    const slot = (name: 'hit' | 'hat' | 'dash', inner: string) => `<div class="slot ${name}"><span>${inner}</span><kbd>${TEXTS.gear[name]}</kbd></div>`;
    root.innerHTML = `
      <header class="bar" hidden><span class="clock"></span>${slot('hit', '<img alt="" width="64" height="45">')}${slot('hat', '<img alt="" width="56" height="42">')}${slot('dash', '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M3 6h7M1 12h8M3 18h7M12 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>')}<ol class="chips"></ol></header>
      <div class="armoury" hidden><h2><span></span><b></b></h2><p></p><div class="rack"></div></div>
      <div class="big" aria-live="assertive"></div>
      <p class="note"></p>
      <p class="tip" hidden></p>
      <section class="panel"><div class="inside"></div></section>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.panel = find('.panel');
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.gear = { hit: find('.slot.hit'), hat: find('.slot.hat'), dash: find('.slot.dash') };
    this.armoury = find('.armoury');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'play') handlers.onPlay();
      if (act === 'menu') handlers.onMenu();
      if (act === 'leave') handlers.onLeave();
      if (act === 'resume') handlers.onResume();
      if (act === 'pick') handlers.onPick(Number(button!.value));
      if (!button || (act !== 'general' && act !== 'difficulty')) return;
      if (act === 'general') choice.general = Number(button.value);
      else choice.difficulty = button.value as Difficulty;
      for (const other of this.panel.querySelectorAll(`button[data-act="${act}"]`)) other.setAttribute('aria-pressed', String(other === button));
      this.nameGeneral();
      handlers.onChoice();
    });
  }

  private open(html: string): void {
    this.panel.querySelector('.inside')!.innerHTML = html;
    this.panel.classList.remove('away');
    this.panel.inert = false;
    this.panel.scrollTop = 0;
    this.panel.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true });
  }

  closePanel(): void {
    this.panel.classList.add('away');
    this.panel.inert = true;
    (document.activeElement as HTMLElement | null)?.blur();
  }

  private nameGeneral(): void {
    const general = GENERALS[this.choice.general]!;
    const label = this.panel.querySelector('.chosen');
    if (label) label.textContent = `gen. ${general.name}. ${general.role}`;
  }

  showMenu(): void {
    this.setPlaying(false);
    const generals = GENERALS.map((g, i) => `<button type="button" data-act="general" value="${i}" aria-pressed="${i === this.choice.general}" aria-label="${plain(g.name)}"><img src="${this.hats[i]}" alt="" width="72" height="54"></button>`).join('');
    const levels = DIFFICULTIES.map((d) => `<button type="button" data-act="difficulty" value="${d}" aria-pressed="${d === this.choice.difficulty}">${TEXTS.difficulty[d]}</button>`).join('');
    this.open(`<h1>${TEXTS.title}</h1>
      <p class="lead">${TEXTS.lead}</p>
      <p>${TEXTS.scoring}</p>
      <ul class="controls">${TEXTS.controls.map((c) => `<li><span>${c.keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span>${c.text}</li>`).join('')}</ul>
      <h2>${TEXTS.chooseGeneral}</h2>
      <div class="generals" style="--n:${GENERALS.length}">${generals}</div>
      <p class="chosen"></p>
      <h2>${TEXTS.chooseRivals}</h2>
      <div class="levels">${levels}</div>
      <button type="button" class="main" data-act="play">${TEXTS.play}</button>`);
    this.nameGeneral();
  }

  /** `live` mówi, że to partia przez internet, która trwa dalej. */
  showPause(live = false): void {
    this.open(`<h1>${live ? COMMON.live : TEXTS.paused}</h1>${live ? `<p>${COMMON.liveLead}</p>` : ''}
      <button type="button" class="main" data-act="resume">${TEXTS.resume}</button>
      ${this.linked ? `<button type="button" class="second" data-act="leave">${TEXTS.giveUp}</button>` : `<button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}`);
  }

  private static ranking(state: SwapState): { places: number[]; order: number[] } {
    const { places } = results(state);
    return { places, order: state.players.map((p) => p.id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: SwapState, cast: readonly number[], human: number): void {
    const { places, order } = Hud.ranking(state);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? TEXTS.draw : winners[0] === human ? TEXTS.youWin : TEXTS.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const p = state.players[id]!;
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}${id === human ? ` (${TEXTS.you})` : ''}</td>
        <td>${p.swaps}</td><td>${p.downs}</td><td><b>${p.points}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!, state.players[human]!.points)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.columns.swaps}</th><th>${TEXTS.columns.downs}</th><th>${TEXTS.columns.points}</th></tr></thead>
      <tbody>${order.map(row).join('')}</tbody></table>`);
    const again = this.panel.querySelector<HTMLButtonElement>('.main')!;
    again.disabled = true;
    setTimeout(() => {
      again.disabled = false;
      if (again.isConnected) again.focus({ preventScroll: true });
    }, RESULTS_LOCK_MS);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.announce('');
    this.tell('');
    this.hint('');
    this.chipsKey = this.armouryKey = '';
    this.armoury.hidden = true;
  }

  /** Napisy, które zależą od sali. */
  place({ key }: Hall): void {
    const { choose, lead } = TEXTS.places[key];
    this.armoury.querySelector('h2 span')!.textContent = choose;
    this.armoury.querySelector('p')!.textContent = lead;
  }

  /** Karty z bronią. Zajętą przez dwie osoby da się obejrzeć, ale nie wziąć. */
  updateArmoury(state: SwapState, cast: readonly number[], human: number, wanted: number, seconds: number): void {
    const open = state.phase === 'choose';
    this.armoury.hidden = !open;
    if (!open) return;
    const clock = this.armoury.querySelector('b')!;
    if (clock.textContent !== String(seconds)) clock.textContent = String(seconds);
    const key = `${wanted} ${state.players.map((p) => p.pick).join()}`;
    if (key === this.armouryKey) return;
    this.armouryKey = key;
    this.armoury.querySelector('.rack')!.innerHTML = WEAPONS.map((weapon, i) => {
      const { name, how } = TEXTS.weapons[weapon.key];
      const mine = state.players[human]!.pick === i || (wanted === i && takers(state, i) < RULES.sameWeapon);
      const full = !mine && takers(state, i) >= RULES.sameWeapon;
      const owners = state.players.filter((p) => p.pick === i).map((p) => `<img src="${this.hats[cast[p.id]!]}" alt="${plain(GENERALS[cast[p.id]!]!.name)}" width="48" height="36">`).join('');
      return `<button type="button" data-act="pick" value="${i}" tabindex="-1" aria-pressed="${mine}" ${full ? 'disabled' : ''}><img src="${this.photos[i]}" alt="" width="240" height="170"><b>${name}</b><span>${how}</span><i>${owners}${full ? `<em>${TEXTS.taken}</em>` : ''}</i></button>`;
    }).join('');
  }

  update(state: SwapState, cast: readonly number[], human: number, seconds: number): void {
    const clock = String(seconds);
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'play' && seconds <= 10);
    this.updateGear(state, cast, human);
    const { order } = Hud.ranking(state);
    const key = order.map((id) => `${id}:${state.players[id]!.points}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, state.players[id]!.points, id === human)).join('');
  }

  /** Co jest w ręce i co już gotowe. Pasek pod obrazkiem rośnie, aż znów można. */
  private updateGear(state: SwapState, cast: readonly number[], human: number): void {
    const me = state.bodies[state.players[human]!.body]!;
    const hat = state.hats[human]!;
    const weapon = weaponOf(me);
    const show = (slot: HTMLElement, src: string, left: number, total: number) => {
      const image = slot.querySelector('img');
      if (image && image.getAttribute('src') !== src) image.src = src;
      slot.classList.toggle('ready', left <= 0);
      slot.style.setProperty('--full', String(left <= 0 ? 1 : Math.round((1 - Math.min(1, left / total)) * 50) / 50));
    };
    show(this.gear.hit, this.photos[Math.max(0, me.weapon)]!, me.readyAt - state.tick, weapon.windup + weapon.second + weapon.rest);
    show(this.gear.hat, this.hats[cast[human]!]!, hat.mode === 'on' ? hat.readyAt - state.tick : Math.max(1, hat.readyAt - state.tick), (state.players[human]!.twin ? RULES.twin : RULES.hat).ready);
    show(this.gear.dash, '', me.dashReadyAt - state.tick, RULES.dashCooldown);
  }

  tell(text: string): void {
    this.note.textContent = text;
    clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => this.tell(''), 1900);
  }

  hint(text: string): void {
    if (this.tip.textContent === text) return;
    this.tip.textContent = text;
    this.tip.hidden = !text;
  }

  announce(text: string, small = false): void {
    if (this.big.textContent === text) return;
    this.big.textContent = text;
    this.big.classList.toggle('small', small);
    this.big.classList.remove('pop');
    void this.big.offsetWidth;
    if (text) this.big.classList.add('pop');
  }
}
