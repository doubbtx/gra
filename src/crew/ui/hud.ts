import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { plain } from '../../ui/plain.ts';
import { PAINTS } from '../data/look.ts';
import { isDown, placesOf, seatOf } from '../sim/crew.ts';
import type { CrewState } from '../sim/types.ts';

export type Choice = { general: number; difficulty: Difficulty };
type Handlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz klika i wciska klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;

/** Tysiące z odstępem, bo rachunki z działek bywają długie. */
const zloty = (sum: number): string => String(sum).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

/** Panel menu, pasek z punktami i napisy w grze. */
export class Hud {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly tip: HTMLElement;
  /** Kto z kim jedzie, przed rundą, i stan własnego czołgu w trakcie. */
  private readonly crews: HTMLElement;
  private readonly tank: HTMLElement;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private crewKey = '';
  private tankKey = '';
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], handlers: Handlers) {
    this.choice = choice;
    this.hats = hats;
    root.innerHTML = `
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <section class="crews" hidden></section>
      <div class="tank" hidden></div>
      <p class="note"></p>
      <p class="tip" hidden></p>
      <section class="panel"><div class="inside"></div></section>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.panel = find('.panel');
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    this.crews = find('.crews');
    this.tank = find('.tank');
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

  private static ranking(state: CrewState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: CrewState, cast: readonly number[], human: number): void {
    const { places, order } = Hud.ranking(state);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? TEXTS.draw : winners[0] === human ? TEXTS.youWin : TEXTS.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const p = state.players[id]!;
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}${id === human ? ` (${TEXTS.you})` : ''}</td>
        <td>${p.hits}</td><td>${p.downs}</td><td>${TEXTS.zloty(zloty(p.mess))}</td><td><b>${p.points}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!, state.players[human]!.points)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.columns.hits}</th><th>${TEXTS.columns.downs}</th><th>${TEXTS.columns.mess}</th><th>${TEXTS.columns.points}</th></tr></thead>
      <tbody>${order.map(row).join('')}</tbody></table>
      <p class="bill">${plain(this.bill(state, cast))}</p>`);
    const again = this.panel.querySelector<HTMLButtonElement>('.main')!;
    again.disabled = true;
    setTimeout(() => {
      again.disabled = false;
      if (again.isConnected) again.focus({ preventScroll: true });
    }, RESULTS_LOCK_MS);
  }

  /** Rachunek od działkowców, dla wszystkich razem. */
  private bill({ players }: CrewState, cast: readonly number[]): string {
    const worst = players.reduce((most, p, id) => (p.mess > players[most]!.mess ? id : most), 0);
    return TEXTS.bill(zloty(players.reduce((sum, p) => sum + p.mess, 0)), GENERALS[cast[worst]!]!.name);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.announce('');
    this.tell('');
    this.hint('');
    this.chipsKey = this.crewKey = this.tankKey = '';
    this.crews.hidden = this.tank.hidden = true;
  }

  update(state: CrewState, cast: readonly number[], human: number): void {
    const seconds = state.phase === 'play' ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : state.phase === 'seats' ? RULES.playTicks / TICKS_PER_SECOND : 0;
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'play' && seconds <= 10);
    this.showCrews(state, cast, human);
    this.showTank(state, cast, human);
    const { order } = Hud.ranking(state);
    const key = order.map((id) => `${id}:${state.players[id]!.points}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => {
      const name = plain(GENERALS[cast[id]!]!.name);
      return `<li${id === human ? ' class="me"' : ''} title="${name}"><img src="${this.hats[cast[id]!]}" alt="${name}" width="44" height="33"><b>${state.players[id]!.points}</b></li>`;
    }).join('');
  }

  private who(cast: readonly number[], player: number): { name: string; hat: string } {
    const general = cast[player];
    if (general === undefined) return { name: TEXTS.recruit, hat: '<i class="helmet"></i>' };
    return { name: plain(GENERALS[general]!.name), hat: `<img src="${this.hats[general]}" alt="" width="56" height="42">` };
  }

  /** Przed rundą: gdzie siedzisz i kto jedzie w którym czołgu. */
  private showCrews(state: CrewState, cast: readonly number[], human: number): void {
    const key = state.phase === 'seats' ? String(state.round) : '';
    if (key === this.crewKey) return;
    this.crewKey = key;
    this.crews.hidden = !key;
    if (!key) return;
    const { tank, role, mate } = seatOf(state, human);
    const seat = (player: number, what: string) => {
      const { name, hat } = this.who(cast, player);
      return `<span${player === human ? ' class="me"' : ''}>${hat}<b>${name}</b><small>${what}</small></span>`;
    };
    this.crews.innerHTML = `<p>${TEXTS.round(state.round + 1, RULES.rounds)}</p>
      <h2>${TEXTS.role[role]}</h2>
      <p class="mate">${TEXTS.mate[role](this.who(cast, mate).name)}</p>
      <p class="how">${TEXTS.keys[role].join('<br>')}</p>
      <ul>${state.roster[state.round]!.map(([driver, gunner], i) => `<li class="${i === tank ? 'mine' : ''}" style="--paint:${PAINTS[i]!.paint}">${seat(driver, TEXTS.seat.driver)}${seat(gunner, TEXTS.seat.gunner)}</li>`).join('')}</ul>`;
  }

  /** W trakcie: blachy, pociski i kto jest obok. */
  private showTank(state: CrewState, cast: readonly number[], human: number): void {
    const { tank, role, mate } = seatOf(state, human);
    const { health, ammo } = state.tanks[tank]!;
    const down = isDown(state, state.tanks[tank]!);
    const on = state.phase === 'play';
    const key = on ? `${tank}:${role}:${down ? 0 : health}:${ammo}` : '';
    if (key === this.tankKey) return;
    this.tankKey = key;
    this.tank.hidden = !on;
    if (!on) return;
    const row = (name: string, full: number, all: number) => `<span class="${name}" role="img" aria-label="${full} z ${all}">${Array.from({ length: all }, (_, i) => `<i${i < full ? ' class="full"' : ''}></i>`).join('')}</span>`;
    this.tank.style.setProperty('--paint', PAINTS[tank]!.paint);
    this.tank.innerHTML = `<p><b>${TEXTS.role[role]}</b>${TEXTS.mate[role](this.who(cast, mate).name)}</p>${row('plates', down ? 0 : health, RULES.tank.health)}${row('shells', ammo, RULES.ammo.most)}`;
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
