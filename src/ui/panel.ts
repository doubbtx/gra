import type { Difficulty } from '../data/bots.ts';
import { GENERALS } from '../data/generals.ts';
import { TEXTS as COMMON } from '../data/texts.ts';
import { chip } from './chip.ts';
import { plain } from './plain.ts';

export type Choice = { general: number; difficulty: Difficulty };
export type PanelHandlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void };

/** Teksty, które ma każda minigra. Reszta jest już jej własna. */
export type PanelTexts = {
  title: string;
  lead: string;
  scoring: string;
  controls: readonly { keys: readonly string[]; text: string }[];
  difficulty: Readonly<Record<Difficulty, string>>;
};

/** Wyniki: miejsca, własne kolumny minigry i ich zawartość dla każdego gracza. Ostatnia kolumna to punkty. */
export type Results = { places: readonly number[]; points: readonly number[]; columns: readonly string[]; cells: (player: number) => readonly (string | number)[] };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz klika i wciska klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;
export const PANEL = {
  chooseGeneral: 'Twój generał',
  chooseRivals: 'Rywale',
  play: 'Graj',
  again: 'Jeszcze raz',
  menu: 'Zmień generała',
  next: 'Dalej',
  giveUp: 'Poddaję się',
  paused: 'Pauza',
  resume: 'Graj dalej',
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  soundOff: 'Dźwięk wyłączony',
  soundOn: 'Dźwięk włączony',
  you: 'Ty',
  youWin: 'Wygrywasz!',
  someoneWins: (name: string) => `Wygrywa ${name}`,
  draw: 'Remis na szczycie',
  yourPlace: (place: number, points: string) => `Twoje miejsce: ${place}. Punkty: ${points}.`,
  points: 'Punkty',
} as const;

/** Prawdziwy minus zamiast łącznika. */
export const signed = (points: number): string => String(points).replace('-', '−');

/** Gracze od pierwszego miejsca do ostatniego. */
export const ordered = (places: readonly number[]): number[] => places.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b);

/** Menu, pauza, wyniki, górna belka i napisy na środku. Wspólne dla minigier zbudowanych na `src/game/shell.ts`. */
export class Panel {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly tip: HTMLElement;
  /** Miejsce na napisy i znaczki samej minigry. */
  readonly own: HTMLElement;
  private readonly texts: PanelTexts;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, texts: PanelTexts, choice: Choice, hats: readonly string[], handlers: PanelHandlers) {
    this.texts = texts;
    this.choice = choice;
    this.hats = hats;
    root.innerHTML = `
      <div class="own"></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note"></p>
      <p class="tip" hidden></p>
      <section class="panel"><div class="inside"></div></section>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.own = find('.own');
    this.panel = find('.panel');
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    this.panel.addEventListener('click', (e) => {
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

  close(): void {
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
    const { texts, choice } = this;
    this.setPlaying(false);
    const generals = GENERALS.map((g, i) => `<button type="button" data-act="general" value="${i}" aria-pressed="${i === choice.general}" aria-label="${plain(g.name)}"><img src="${this.hats[i]}" alt="" width="72" height="54"></button>`).join('');
    const levels = DIFFICULTIES.map((d) => `<button type="button" data-act="difficulty" value="${d}" aria-pressed="${d === choice.difficulty}">${texts.difficulty[d]}</button>`).join('');
    this.open(`<h1>${texts.title}</h1>
      <p class="lead">${texts.lead}</p>
      <p>${texts.scoring}</p>
      <ul class="controls">${texts.controls.map((c) => `<li><span>${c.keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span>${c.text}</li>`).join('')}</ul>
      <h2>${PANEL.chooseGeneral}</h2>
      <div class="generals" style="--n:${GENERALS.length}">${generals}</div>
      <p class="chosen"></p>
      <h2>${PANEL.chooseRivals}</h2>
      <div class="levels">${levels}</div>
      <button type="button" class="main" data-act="play">${PANEL.play}</button>`);
    this.nameGeneral();
  }

  /** `live` mówi, że to partia przez internet, która trwa dalej. */
  showPause(live = false): void {
    this.open(`<h1>${live ? COMMON.live : PANEL.paused}</h1>${live ? `<p>${COMMON.liveLead}</p>` : ''}
      <button type="button" class="main" data-act="resume">${PANEL.resume}</button>
      ${this.linked ? `<button type="button" class="second" data-act="leave">${PANEL.giveUp}</button>` : `<button type="button" class="second" data-act="menu">${PANEL.menu}</button>`}`);
  }

  showResults({ places, points, columns, cells }: Results, cast: readonly number[], human: number): void {
    const order = ordered(places);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? PANEL.draw : winners[0] === human ? PANEL.youWin : PANEL.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}${id === human ? ` (${PANEL.you})` : ''}</td>
        ${cells(id).map((cell) => `<td>${cell}</td>`).join('')}<td><b>${signed(points[id]!)}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${PANEL.yourPlace(places[human]!, signed(points[human]!))}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${PANEL.next}</button>`
        : `<button type="button" class="main" data-act="play">${PANEL.again}</button>
      <button type="button" class="second" data-act="menu">${PANEL.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th>${[...columns, PANEL.points].map((name) => `<th>${name}</th>`).join('')}</tr></thead>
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
    this.own.hidden = !on;
    this.announce('');
    this.tell('');
    this.hint('');
    this.chipsKey = '';
  }

  /** Kratki graczy. `more` to HTML dołożony przez minigrę, a `kind` to dodatkowe klasy. */
  score(places: readonly number[], points: readonly (number | string)[], cast: readonly number[], human: number, more: (player: number) => string = () => '', kind: (player: number) => string = () => ''): void {
    const html = ordered(places).map((id) => chip(cast[id]!, this.hats[cast[id]!]!, typeof points[id] === 'number' ? signed(points[id]) : points[id]!, id === human, kind(id), more(id))).join('');
    if (html === this.chipsKey) return;
    this.chipsKey = this.chips.innerHTML = html;
  }

  /** Napis na lewo od kratek: czas albo numer rundy. */
  time(text: string, late = false): void {
    if (this.clock.textContent !== text) this.clock.textContent = text;
    this.clock.classList.toggle('late', late);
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

/** „1:05” z sekund. */
export const clockOf = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
