import type { Difficulty } from '../data/bots.ts';
import { GENERALS } from '../data/generals.ts';
import { hatsAccusative, TEXTS } from '../data/texts.ts';
import { standings, type Standing } from '../sim/match.ts';
import type { GameEvent, MatchState } from '../sim/types.ts';
import { HAT_ICONS, PORTRAITS } from './portrait.ts';

export type Choice = { general: number; difficulty: Difficulty };

type Handlers = {
  onPlay: () => void;
  onMenu: () => void;
  onPause: () => void;
  onResume: () => void;
  onMute: () => boolean;
  onChoice: (choice: Choice) => void;
};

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
  private chipsKey = '';
  private choice: Choice;

  constructor(root: HTMLElement, choice: Choice, muted: boolean, handlers: Handlers) {
    this.root = root;
    this.choice = choice;
    this.handlers = handlers;
    root.innerHTML = `
      <header class="hud" hidden>
        <div class="clock" role="timer"></div>
        <ol class="chips"></ol>
        <button type="button" class="tool" data-act="mute" aria-pressed="${muted}">${muted ? TEXTS.soundOff : TEXTS.soundOn}</button>
        <button type="button" class="tool" data-act="pause">${TEXTS.pause}</button>
      </header>
      <ul class="log" aria-live="off"></ul>
      <p class="tip" hidden>${TEXTS.unarmed}</p>
      <div class="big" aria-live="assertive"></div>
      <section class="curtain"><div class="inside"></div></section>`;
    this.curtain = root.querySelector('.curtain')!;
    this.hud = root.querySelector('.hud')!;
    this.clock = root.querySelector('.clock')!;
    this.chips = root.querySelector('.chips')!;
    this.log = root.querySelector('.log')!;
    this.big = root.querySelector('.big')!;
    this.tip = root.querySelector('.tip')!;
    root.addEventListener('click', (e) => this.onClick(e));
  }

  private onClick(event: Event): void {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-act]');
    if (!button) return;
    const act = button.dataset.act;
    if (act === 'play') this.handlers.onPlay();
    if (act === 'menu') this.handlers.onMenu();
    if (act === 'pause') this.handlers.onPause();
    if (act === 'resume') this.handlers.onResume();
    if (act === 'mute') {
      const muted = this.handlers.onMute();
      button.textContent = muted ? TEXTS.soundOff : TEXTS.soundOn;
      button.setAttribute('aria-pressed', String(muted));
      button.blur();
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
    if (label) label.textContent = `gen. ${general.name}, ${general.country}`;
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
      (g, i) => `<button type="button" data-act="general" value="${i}" aria-pressed="${i === this.choice.general}" aria-label="${g.name}"><img src="${PORTRAITS[i]}" alt="" width="76" height="104"></button>`,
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
      <div class="generals">${generals}</div>
      <p class="chosen"></p>
      <h2>${TEXTS.chooseRivals}</h2>
      <div class="levels">${levels}</div>
      <button type="button" class="main" data-act="play">${TEXTS.play}</button>`,
      '.main',
    );
    this.nameGeneral();
  }

  showPause(): void {
    this.open(
      `<h1>${TEXTS.paused}</h1><p class="lead">${TEXTS.pausedLead}</p>
      <button type="button" class="main" data-act="resume">${TEXTS.resume}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`,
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
        <td><img src="${HAT_ICONS[who]}" alt="" width="48" height="36">${GENERALS[who]!.name}${r.player === human ? ` (${TEXTS.you})` : ''}</td>
        <td>${r.hats}</td><td>${r.kills}</td></tr>`;
    };
    this.setPlaying(false);
    this.open(
      `<h1>${title}</h1>
      <p class="lead">${TEXTS.yourPlace(mine.place, hatsAccusative(mine.hats))}</p>
      <table><thead><tr><th></th><th></th><th>${TEXTS.resultColumns.hats}</th><th>${TEXTS.resultColumns.kills}</th></tr></thead>
      <tbody>${table.map(row).join('')}</tbody></table>
      <button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`,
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

  setPlaying(on: boolean): void {
    this.hud.hidden = !on;
    this.root.classList.toggle('playing', on);
    this.log.replaceChildren();
    this.tip.hidden = true;
    this.big.textContent = '';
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
        const name = GENERALS[who]!.name;
        return `<li${r.player === human ? ' class="me"' : ''} title="${name}"><img src="${HAT_ICONS[who]}" alt="${name}" width="44" height="33"><b>${r.hats}</b></li>`;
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
          : (e.bounces ? TEXTS.ricochet : TEXTS.hit)(shooter.name, victim.nameAcc);
      if (e.shooter === human || e.victim === human) line.className = 'me';
      this.log.append(line);
      while (this.log.children.length > 4) this.log.firstChild!.remove();
      setTimeout(() => line.remove(), 4500);
    }
  }

  announce(text: string): void {
    if (this.big.textContent === text) return;
    this.big.textContent = text;
    this.big.classList.remove('pop');
    void this.big.offsetWidth;
    if (text) this.big.classList.add('pop');
  }
}
