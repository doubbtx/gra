import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { plain } from '../../ui/plain.ts';
import type { SurvivorsState } from '../sim/types.ts';
import { neededFor, placesOf, reportTarget } from '../sim/watch.ts';

export type Choice = { general: number; difficulty: Difficulty };
type Handlers = { onCard: (card: number) => void; onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz klika i wciska klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;

/** Panel menu, pasek z punktami i napisy w grze. */
export class Hud {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  /** Obrazki ulepszeń w kolejności numerów, a na końcu donos. */
  private readonly icons: readonly string[];
  private readonly foot: HTMLElement;
  private readonly rank: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly kit: HTMLElement;
  private readonly cards: HTMLElement;
  private kitKey = '';
  private cardsKey = '';
  private noteTimer = 0;
  private chipsKey = '';
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], icons: readonly string[], handlers: Handlers) {
    this.choice = choice;
    this.hats = hats;
    this.icons = icons;
    root.innerHTML = `
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note"></p>
      <p class="tip" hidden></p>
      <footer class="foot" hidden><div class="rank"><b></b><span><i></i></span></div><ul class="kit"></ul><div class="cards" hidden></div></footer>
      <section class="panel"><div class="inside"></div></section>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.panel = find('.panel');
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    this.foot = find('.foot');
    this.rank = find('.rank b');
    this.progress = find('.rank i');
    this.kit = find('.kit');
    this.cards = find('.cards');
    // Kartę wybiera wciśnięcie, a nie puszczenie przycisku myszy, bo w biegu ręka już ucieka dalej.
    this.cards.addEventListener('pointerdown', (e) => {
      const card = (e.target as Element).closest<HTMLElement>('[data-card]');
      if (card) handlers.onCard(Number(card.dataset.card));
    });
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'play') handlers.onPlay();
      if (act === 'menu') handlers.onMenu();
      if (act === 'leave') handlers.onLeave();
      if (act === 'resume') handlers.onResume();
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
      <p class="need">${TEXTS.needKeyboard}</p>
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

  private static ranking(state: SurvivorsState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: SurvivorsState, cast: readonly number[], human: number): void {
    const { places, order } = Hud.ranking(state);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? TEXTS.draw : winners[0] === human ? TEXTS.youWin : TEXTS.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const p = state.players[id]!;
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}${id === human ? ` (${TEXTS.you})` : ''}</td>
        <td>${p.kills}</td><td>${p.falls}</td><td>${p.reports}</td><td><b>${p.points}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!, state.players[human]!.points)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.columns.kills}</th><th>${TEXTS.columns.falls}</th><th>${TEXTS.columns.reports}</th><th>${TEXTS.columns.points}</th></tr></thead>
      <tbody>${order.map(row).join('')}</tbody></table>`);
    const again = this.panel.querySelector<HTMLButtonElement>('.main')!;
    again.disabled = true;
    setTimeout(() => {
      again.disabled = false;
      if (again.isConnected) again.focus({ preventScroll: true });
    }, RESULTS_LOCK_MS);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = this.foot.hidden = !on;
    this.kitKey = this.cardsKey = '';
    this.announce('');
    this.tell('');
    this.hint('');
    this.chipsKey = '';
  }

  update(state: SurvivorsState, cast: readonly number[], human: number): void {
    const seconds = state.phase === 'play' ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : RULES.playTicks / TICKS_PER_SECOND;
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'play' && seconds <= 10);
    const { order } = Hud.ranking(state);
    const key = order.map((id) => `${id}:${state.players[id]!.points}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => {
      const name = plain(GENERALS[cast[id]!]!.name);
      return `<li${id === human ? ' class="me"' : ''} title="${name}"><img src="${this.hats[cast[id]!]}" alt="${name}" width="44" height="33"><b>${state.players[id]!.points}</b></li>`;
    }).join('');
  }

  /** Dolny pasek: ile brakuje do awansu, co już masz, a przy awansie trzy karty. */
  updateFoot(state: SurvivorsState, cast: readonly number[], human: number): void {
    const p = state.players[human]!;
    const from = neededFor(p.level);
    const to = neededFor(p.level + 1);
    const rank = TEXTS.toLevel(to - p.collected);
    if (this.rank.textContent !== rank) this.rank.textContent = rank;
    this.progress.style.width = `${Math.round((100 * (p.collected - from)) / (to - from))}%`;

    const kitKey = p.gear.join();
    if (kitKey !== this.kitKey) {
      this.kitKey = kitKey;
      this.kit.innerHTML = p.gear.map((level, i) => (level ? `<li title="${TEXTS.gear[i]!.name}"><img src="${this.icons[i]}" alt="${TEXTS.gear[i]!.name}" width="48" height="36"><b>${level}</b></li>` : '')).join('');
    }

    const target = reportTarget(state, human);
    const cardsKey = p.offer.length ? `${p.spent}:${p.offer.join()}:${target}` : '';
    if (cardsKey === this.cardsKey) return;
    const fresh = cardsKey.split(':')[0] !== this.cardsKey.split(':')[0];
    this.cardsKey = cardsKey;
    this.cards.hidden = !cardsKey;
    this.kit.hidden = !!cardsKey;
    if (!cardsKey) return;
    const card = (key: number, icon: string, name: string, level: string, how: string, extra = '') =>
      `<button type="button" tabindex="-1" data-card="${key}"${extra}><kbd>${key}</kbd><img src="${icon}" alt="" width="72" height="54"><span><b>${name}</b>${level ? ` <em>${level}</em>` : ''}<small>${how}</small></span></button>`;
    const victim = cast[target]!;
    this.cards.innerHTML = p.offer.map((gear, i) => card(i + 1, this.icons[gear]!, TEXTS.gear[gear]!.name, p.gear[gear] ? TEXTS.level(p.gear[gear]! + 1) : TEXTS.fresh, TEXTS.gear[gear]!.how)).join('')
      + card(3, this.icons.at(-1)!, TEXTS.report, '', `${TEXTS.reportHow(RULES.reportReward)} <span class="on"><img src="${this.hats[victim]}" alt="" width="32" height="24"><strong>${plain(GENERALS[victim]!.name)}</strong></span>`, ' class="report"');
    if (!fresh) return;
    this.cards.classList.remove('deal');
    void this.cards.offsetWidth;
    this.cards.classList.add('deal');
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
