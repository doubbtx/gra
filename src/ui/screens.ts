import { GENERALS } from '../data/generals.ts';
import { TEXTS } from '../data/texts.ts';
import { Cards, type CardHandlers, type Choice } from './cards.ts';
import { chip } from './chip.ts';
import type { Portraits } from './figure.ts';
import { leaderOf, standings } from '../sim/match.ts';
import type { GameEvent, MatchState } from '../sim/types.ts';

type Handlers = Omit<CardHandlers, 'onChoice'> & { onSensitivity: (value: number) => void; onChoice: (choice: Choice) => void };

/** Losuje tekst. To tylko ozdoba, więc nie musi być powtarzalne jak symulacja. */
export function anyOf<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}


/** Pasek z wynikami i dziennik. Teksty pochodzą wyłącznie z danych gry. */
export class Screens {
  private readonly root: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly log: HTMLElement;
  private readonly big: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly mine: HTMLElement;
  private readonly handlers: Handlers;
  private readonly hats: readonly string[];
  private readonly note: HTMLElement;
  private noteTimer = 0;
  private chipsKey = '';
  private sensitivity: number;
  /** Karta z zasadami, pauza i wyniki. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, options: { sensitivity: number }, art: Portraits, handlers: Handlers) {
    this.sensitivity = options.sensitivity;
    this.root = root;
    this.hats = art.hats;
    this.handlers = handlers;
    root.innerHTML = `
      <header class="hud" hidden>
        <div class="clock" role="timer"></div>
        <ol class="chips"></ol>
        <span class="keys">${TEXTS.keysHint}</span>
      </header>
      <ul class="log" aria-live="off"></ul>
      <p class="mine"></p>
      <p class="tip" hidden>${TEXTS.unarmed}</p>
      <div class="big" aria-live="assertive"></div>
      <p class="note"><b></b><span></span></p>`;
    this.hud = root.querySelector('.hud')!;
    this.clock = root.querySelector('.clock')!;
    this.chips = root.querySelector('.chips')!;
    this.log = root.querySelector('.log')!;
    this.big = root.querySelector('.big')!;
    this.tip = root.querySelector('.tip')!;
    this.mine = root.querySelector('.mine')!;
    this.note = root.querySelector('.note')!;
    this.cards = new Cards(root, 'one-bullet', choice, art, { ...handlers, onChoice: () => handlers.onChoice(choice) });
    root.addEventListener('input', (e) => {
      const slider = e.target as HTMLInputElement;
      if (slider.id !== 'sensitivity') return;
      this.sensitivity = Number(slider.value);
      this.handlers.onSensitivity(this.sensitivity);
    });
  }

  /** `live` mówi, że to partia przez internet, która trwa dalej. */
  showPause(live = false): void {
    this.cards.showPause(live, `<label for="sensitivity">${TEXTS.sensitivity}</label>
      <input id="sensitivity" type="range" min="0.2" max="3" step="0.1" value="${this.sensitivity}">`);
  }

  showResults(state: MatchState, cast: readonly number[], human: number): void {
    const table = standings(state).sort((a, b) => a.player - b.player);
    this.setPlaying(false);
    this.cards.showResults({
      places: table.map((row) => row.place),
      points: table.map((row) => row.points),
      columns: [TEXTS.resultColumns.kills, TEXTS.resultColumns.hats],
      cells: (id) => [table[id]!.kills, table[id]!.hats],
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    this.hud.hidden = !on;
    this.root.classList.toggle('playing', on);
    this.log.replaceChildren();
    this.tip.hidden = true;
    this.big.textContent = '';
    this.tell('');
    this.chipsKey = '';
  }

  update(state: MatchState, cast: readonly number[], human: number, secondsLeft: number, tip: boolean): void {
    const clock = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'play' && secondsLeft <= 10);
    if (this.tip.hidden === tip) this.tip.hidden = !tip;

    const table = standings(state);
    const key = table.map((r) => `${r.player}:${r.points}:${r.hats}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    const leader = leaderOf(state);
    this.chips.innerHTML = table.map((r) => chip(cast[r.player]!, this.hats[cast[r.player]!]!, r.points, r.player === human, '', r.player === leader ? `<em class="bounty" title="${TEXTS.bounty}">★</em>` : '')).join('');
    const mine = state.players[human]!;
    this.mine.innerHTML = `<b>${mine.score}</b><span>${TEXTS.kept}</span><b>${mine.hats.length}</b><span>${TEXTS.worn}</span>`;
  }

  onEvents(events: readonly GameEvent[], cast: readonly number[], human: number): void {
    for (const e of events) {
      if (e.type !== 'hit') continue;
      const shooter = GENERALS[cast[e.shooter]!]!;
      const victim = GENERALS[cast[e.victim]!]!;
      const line = document.createElement('li');
      line.textContent =
        e.shooter === e.victim
          ? TEXTS.self(shooter.name)
          : (e.bounces ? TEXTS.ricochet : anyOf(TEXTS.hits))(shooter.name, victim.nameAcc);
      if (e.shooter === human || e.victim === human) line.className = 'me';
      this.log.append(line);
      while (this.log.children.length > 4) this.log.firstChild!.remove();
      setTimeout(() => line.remove(), 4500);
    }
  }

  /** Krótka wiadomość tylko dla gracza, pod celownikiem. */
  tell(text: string, more = ''): void {
    this.note.firstElementChild!.textContent = text;
    this.note.lastElementChild!.textContent = more;
    clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => this.tell(''), more ? 2600 : 1700);
  }

  announce(text: string): void {
    if (this.big.textContent === text) return;
    this.big.textContent = text;
    this.big.classList.remove('pop');
    void this.big.offsetWidth;
    if (text) this.big.classList.add('pop');
  }
}
