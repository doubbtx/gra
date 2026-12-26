import type { Difficulty } from '../data/bots.ts';
import { GENERALS } from '../data/generals.ts';
import { hatsAccusative, TEXTS } from '../data/texts.ts';
import { plain } from './plain.ts';
import { standings, type Standing } from '../sim/match.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import type { GameEvent, MatchState, Player } from '../sim/types.ts';

export type Choice = { general: number; difficulty: Difficulty };

type Handlers = {
  onPlay: () => void;
  onMenu: () => void;
  /** Wynik oddany reszcie gry albo poddanie się w trakcie. */
  onLeave: () => void;
  onResume: () => void;
  onMute: () => boolean;
  onSensitivity: (value: number) => void;
  onChoice: (choice: Choice) => void;
};

/** Losuje tekst. To tylko ozdoba, więc nie musi być powtarzalne jak symulacja. */
export function anyOf<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

const RESULTS_LOCK_MS = 1000;
const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];

/** Kurtyna z menu, pasek z wynikami i dziennik. Teksty pochodzą wyłącznie z danych gry. */
export class Screens {
  private readonly root: HTMLElement;
  private readonly curtain: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly log: HTMLElement;
  private readonly big: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly handlers: Handlers;
  private readonly art: { generals: string[]; hats: string[] };
  private readonly note: HTMLElement;
  private noteTimer = 0;
  private chipsKey = '';
  private muted: boolean;
  private sensitivity: number;
  private choice: Choice;
  /** Mecz jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, options: { muted: boolean; sensitivity: number }, art: { generals: string[]; hats: string[] }, handlers: Handlers) {
    this.muted = options.muted;
    this.sensitivity = options.sensitivity;
    this.root = root;
    this.art = art;
    this.choice = choice;
    this.handlers = handlers;
    root.innerHTML = `
      <header class="hud" hidden>
        <div class="clock" role="timer"></div>
        <ol class="chips"></ol>
        <span class="keys">${TEXTS.keysHint}</span>
      </header>
      <ul class="log" aria-live="off"></ul>
      <p class="tip" hidden>${TEXTS.unarmed}</p>
      <div class="big" aria-live="assertive"></div>
      <p class="note"><b></b><span></span></p>
      <section class="curtain"><div class="inside"></div></section>`;
    this.curtain = root.querySelector('.curtain')!;
    this.hud = root.querySelector('.hud')!;
    this.clock = root.querySelector('.clock')!;
    this.chips = root.querySelector('.chips')!;
    this.log = root.querySelector('.log')!;
    this.big = root.querySelector('.big')!;
    this.tip = root.querySelector('.tip')!;
    this.note = root.querySelector('.note')!;
    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('input', (e) => {
      const slider = e.target as HTMLInputElement;
      if (slider.id !== 'sensitivity') return;
      this.sensitivity = Number(slider.value);
      this.handlers.onSensitivity(this.sensitivity);
    });
  }

  private onClick(event: Event): void {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-act]');
    if (!button) return;
    const act = button.dataset.act;
    if (act === 'play') this.handlers.onPlay();
    if (act === 'menu') this.handlers.onMenu();
    if (act === 'leave') this.handlers.onLeave();
    if (act === 'resume') this.handlers.onResume();
    if (act === 'mute') {
      this.muted = this.handlers.onMute();
      button.textContent = this.muted ? TEXTS.soundOff : TEXTS.soundOn;
    }
    if (act === 'general' || act === 'difficulty') {
      if (act === 'general') this.choice.general = Number(button.value);
      else this.choice.difficulty = button.value as Difficulty;
      this.handlers.onChoice(this.choice);
      for (const other of this.curtain.querySelectorAll<HTMLButtonElement>(`button[data-act="${act}"]`)) {
        other.setAttribute('aria-pressed', String(other === button));
      }
      this.nameGeneral();
    }
  }

  private nameGeneral(): void {
    const general = GENERALS[this.choice.general]!;
    const label = this.curtain.querySelector('.chosen');
    if (label) label.textContent = `gen. ${general.name}. ${general.role}`;
  }

  private settings(): string {
    return `<div class="settings">
      <label for="sensitivity">${TEXTS.sensitivity}</label>
      <input id="sensitivity" type="range" min="0.2" max="3" step="0.1" value="${this.sensitivity}">
      <button type="button" class="second" data-act="mute">${this.muted ? TEXTS.soundOff : TEXTS.soundOn}</button>
    </div>`;
  }

  private open(html: string, focus: string): void {
    this.curtain.querySelector('.inside')!.innerHTML = html;
    this.curtain.classList.remove('away');
    this.curtain.inert = false;
    this.curtain.scrollTop = 0;
    this.curtain.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  }

  closeCurtain(): void {
    this.curtain.classList.add('away');
    this.curtain.inert = true;
    (document.activeElement as HTMLElement | null)?.blur();
  }

  showMenu(): void {
    this.setPlaying(false);
    const generals = GENERALS.map(
      (g, i) => `<button type="button" data-act="general" value="${i}" aria-pressed="${i === this.choice.general}" aria-label="${plain(g.name)}"><img src="${this.art.generals[i]}" alt="" width="76" height="104"></button>`,
    ).join('');
    const levels = DIFFICULTIES.map(
      (d) => `<button type="button" data-act="difficulty" value="${d}" aria-pressed="${d === this.choice.difficulty}">${TEXTS.difficulty[d]}</button>`,
    ).join('');
    const controls = TEXTS.controls
      .map((c) => `<li><span>${c.keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span>${c.text}</li>`)
      .join('');
    this.open(
      `<h1>${TEXTS.title}</h1>
      <p class="lead">${TEXTS.lead}</p>
      <p class="need">${TEXTS.needKeyboard}</p>
      <ul class="controls">${controls}</ul>
      <p>${TEXTS.hint}</p>
      <h2>${TEXTS.chooseGeneral}</h2>
      <div class="generals" style="--n:${GENERALS.length}">${generals}</div>
      <p class="chosen"></p>
      <h2>${TEXTS.chooseRivals}</h2>
      <div class="levels">${levels}</div>
      <div class="go"><button type="button" class="main" data-act="play">${TEXTS.play}</button></div>`,
      '.main',
    );
    this.nameGeneral();
  }

  /** `live` mówi, że to partia przez internet, która trwa dalej. */
  showPause(live = false): void {
    this.open(
      `<h1>${live ? TEXTS.live : TEXTS.paused}</h1><p class="lead">${live ? TEXTS.liveLead : TEXTS.pausedLead}</p>
      ${this.settings()}
      <button type="button" class="main" data-act="resume">${TEXTS.resume}</button>
      ${this.linked ? `<button type="button" class="second" data-act="leave">${TEXTS.giveUp}</button>` : `<button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}`,
      '.main',
    );
  }

  showResults(state: MatchState, cast: readonly number[], human: number): void {
    const table = standings(state);
    const mine = table.find((row) => row.player === human)!;
    const winners = table.filter((row) => row.place === 1);
    const title = winners.length > 1
      ? TEXTS.draw
      : winners[0]!.player === human
        ? TEXTS.youWin
        : TEXTS.someoneWins(GENERALS[cast[winners[0]!.player]!]!.name);
    const row = (r: Standing) => {
      const who = cast[r.player]!;
      return `<tr${r.player === human ? ' class="me"' : ''}>
        <td>${r.place}</td>
        <td><img src="${this.art.hats[who]}" alt="" width="48" height="36">${plain(GENERALS[who]!.name)}${r.player === human ? ` (${TEXTS.you})` : ''}</td>
        <td>${r.hats}</td><td>${r.kills}</td></tr>`;
    };
    this.setPlaying(false);
    this.open(
      `<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(mine.place, hatsAccusative(mine.hats))}</p>
      <div class="row">
        ${this.linked
          ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
          : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
        <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}
      </div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.resultColumns.hats}</th><th>${TEXTS.resultColumns.kills}</th></tr></thead>
      <tbody>${table.map(row).join('')}</tbody></table>
      <ul class="medals">${this.medals(state, cast)}</ul>`,
      '.main',
    );
    // Pod koniec meczu gracz wali w spację. Bez tej przerwy od razu włączyłby następny i nie zobaczył wyników.
    const again = this.curtain.querySelector<HTMLButtonElement>('.main')!;
    again.disabled = true;
    setTimeout(() => {
      again.disabled = false;
      if (again.isConnected) again.focus({ preventScroll: true });
    }, RESULTS_LOCK_MS);
  }

  /** Ordery za najgorsze wyniki. Kto nie zasłużył, ten nie dostaje. */
  private medals(state: MatchState, cast: readonly number[]): string {
    const worst = (rate: (p: Player) => number) =>
      state.players.reduce((best, p) => (rate(p) > rate(best) ? p : best));
    const dead = worst((p) => p.deaths);
    const blind = worst((p) => (p.shots >= 3 ? 1 - p.kills / p.shots : -1));
    const unarmed = worst((p) => p.unarmedTicks);
    const list: [Player, { name: string; why: string }][] = [];
    if (dead.deaths > 0) list.push([dead, TEXTS.medals.deaths(dead.deaths)]);
    if (blind.shots >= 3) list.push([blind, TEXTS.medals.accuracy(Math.round((100 * blind.kills) / blind.shots))]);
    const seconds = Math.round(unarmed.unarmedTicks / TICKS_PER_SECOND);
    if (seconds > 0) list.push([unarmed, TEXTS.medals.unarmed(seconds)]);
    return list
      .map(([p, medal]) => `<li><b>${medal.name}</b> ${plain(GENERALS[cast[p.id]!]!.name)}, ${medal.why}</li>`)
      .join('');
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
    const key = table.map((r) => `${r.player}:${r.hats}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = table
      .map((r) => {
        const who = cast[r.player]!;
        const name = plain(GENERALS[who]!.name);
        return `<li${r.player === human ? ' class="me"' : ''} title="${name}"><img src="${this.art.hats[who]}" alt="${name}" width="44" height="33"><b>${r.hats}</b></li>`;
      })
      .join('');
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

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  announce(text: string): void {
    if (this.big.textContent === text) return;
    this.big.textContent = text;
    this.big.classList.remove('pop');
    void this.big.offsetWidth;
    if (text) this.big.classList.add('pop');
  }
}
