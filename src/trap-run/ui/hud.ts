import { GENERALS } from '../../data/generals.ts';
import type { Difficulty } from '../data/bots.ts';
import { HARD_TRAPS, RULES } from '../data/rules.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { TEXTS } from '../data/texts.ts';
import { plain } from '../../ui/plain.ts';
import { results } from '../sim/race.ts';
import type { RunState, TrapKind } from '../sim/types.ts';

/** `charge` od 0 do 1. `idle`, gdy gracz już nie biegnie. */
type Trigger = { kind: TrapKind | null; charge: number; idle: boolean };
export type Choice = { general: number; difficulty: Difficulty };
type Handlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void; onMute: () => boolean };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz wali w klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;

/** Panel menu, pasek z punktami i napisy w biegu. */
export class Hud {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly round: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly hand: HTMLElement;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private handKey = '';
  private charge = -1;
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;
  muted = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], handlers: Handlers) {
    this.choice = choice;
    this.hats = hats;
    root.innerHTML = `
      <header class="bar" hidden><span class="clock"></span><span class="round"></span><ol class="chips"></ol><span class="keys">${TEXTS.keysHint}</span></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note"></p>
      <p class="hand" hidden></p>
      <section class="panel"><div class="inside"></div></section>`;
    this.panel = root.querySelector('.panel')!;
    this.bar = root.querySelector('.bar')!;
    this.clock = root.querySelector('.clock')!;
    this.round = root.querySelector('.round')!;
    this.chips = root.querySelector('.chips')!;
    this.big = root.querySelector('.big')!;
    this.note = root.querySelector('.note')!;
    this.hand = root.querySelector('.hand')!;
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'play') handlers.onPlay();
      if (act === 'menu') handlers.onMenu();
      if (act === 'leave') handlers.onLeave();
      if (act === 'resume') handlers.onResume();
      if (button && act === 'mute') button.textContent = this.soundLabel((this.muted = handlers.onMute()));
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

  private soundLabel(muted: boolean): string {
    return muted ? TEXTS.soundOff : TEXTS.soundOn;
  }

  /** `live` mówi, że to partia przez internet, która trwa dalej. */
  showPause(live = false): void {
    this.open(`<h1>${live ? COMMON.live : TEXTS.paused}</h1>${live ? `<p>${COMMON.liveLead}</p>` : ''}
      <button type="button" class="main" data-act="resume">${TEXTS.resume}</button>
      <button type="button" class="second" data-act="mute">${this.soundLabel(this.muted)}</button>
      ${this.linked ? `<button type="button" class="second" data-act="leave">${TEXTS.giveUp}</button>` : `<button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}`);
  }

  showResults(state: RunState, cast: readonly number[], human: number): void {
    const { places } = results(state);
    const order = state.players.map((p) => p.id).sort((a, b) => places[a]! - places[b]! || a - b);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? TEXTS.draw : winners[0] === human ? TEXTS.youWin : TEXTS.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const p = state.players[id]!;
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}${id === human ? ` (${TEXTS.you})` : ''}</td>
        <td class="races">${p.places.join(' ')}</td><td>${p.victims}</td><td><b>${p.points}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!, state.players[human]!.points)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.columns.races}</th><th>${TEXTS.columns.victims}</th><th>${TEXTS.columns.points}</th></tr></thead>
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
    this.showTrigger(null);
    this.chipsKey = '';
  }

  update(state: RunState, cast: readonly number[], human: number, seconds: number): void {
    const clock = String(Math.max(0, seconds));
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'race' && seconds <= 5);
    const round = state.phase === 'break' ? TEXTS.break : TEXTS.round(state.round + 1, RULES.rounds);
    if (this.round.textContent !== round) this.round.textContent = round;

    const { places } = results(state);
    const order = state.players.map((p) => p.id).sort((a, b) => places[a]! - places[b]! || a - b);
    const key = order.map((id) => `${id}:${state.players[id]!.points}:${state.players[id]!.outAt >= 0}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => {
      const name = plain(GENERALS[cast[id]!]!.name);
      const look = [id === human && 'me', state.players[id]!.outAt >= 0 && 'out'].filter(Boolean).join(' ');
      return `<li${look ? ` class="${look}"` : ''} title="${name}"><img src="${this.hats[cast[id]!]}" alt="${name}" width="44" height="33"><b>${state.players[id]!.points}</b></li>`;
    }).join('');
  }

  /** Karta detonatora: ile brakuje do odpalenia i co robi pułapka pod kursorem. */
  showTrigger(trigger: Trigger | null): void {
    const charge = trigger ? Math.round(Math.min(1, trigger.charge) * 40) / 40 : 0;
    const key = trigger ? `${trigger.kind}:${trigger.idle}:${charge >= 1}` : '';
    if (charge !== this.charge) {
      this.charge = charge;
      this.hand.style.setProperty('--charge', String(charge));
    }
    if (key === this.handKey) return;
    this.handKey = key;
    this.hand.hidden = !trigger;
    if (!trigger) return;
    this.hand.classList.toggle('ready', charge >= 1);
    const { kind } = trigger;
    const trap = kind && TEXTS.traps[kind];
    this.hand.innerHTML = trap
      ? `<b>${trap.name}</b><span>${trap.how} ${TEXTS.prize(RULES.trapPoints[kind], HARD_TRAPS.includes(kind))}</span>`
      : `<span>${charge < 1 ? TEXTS.loading : trigger.idle ? TEXTS.pointAtIdle : TEXTS.pointAt}</span>`;
  }

  tell(text: string, more = ''): void {
    this.note.replaceChildren(text, ...(more ? [document.createElement('br'), more] : []));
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
