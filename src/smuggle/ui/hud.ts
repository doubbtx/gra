import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { plain } from '../../ui/plain.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { bottlePay, bottlesOf, canCheck, canKick, canPack, findPay, fineOf, isSick, NOBODY, ownerOf, packedOf, placesOf, roomOf } from '../sim/smuggle.ts';
import type { SmuggleState } from '../sim/types.ts';
import type { Packing } from './packing.ts';

export type Choice = { general: number; difficulty: Difficulty };
type Handlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void; onReady: () => void; onHit: () => void };
type Spot = { x: number; y: number };
/** Gdzie na ekranie jest monitor rentgena i gdzie kto stoi. */
export type Where = { screen: { left: number; top: number; right: number; bottom: number }; above: (player: number) => Spot };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz klika i wciska klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;

/** Panel menu, pasek z pieniędzmi, opis obok podglądu przy pakowaniu, tytuł walizki, przycisk i werdykt. */
export class Hud {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly side: HTMLElement;
  private readonly title: HTMLElement;
  private readonly action: HTMLButtonElement;
  private readonly result: HTMLElement;
  private readonly tags: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private readonly keys = new Map<HTMLElement, string>();
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], handlers: Handlers) {
    this.choice = choice;
    this.hats = hats;
    root.innerHTML = `
      <div class="tags"></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <h2 class="title" hidden></h2>
      <section class="side" hidden></section>
      <button type="button" class="action" data-act="hit" hidden></button>
      <section class="result" aria-live="polite" hidden></section>
      <div class="big" aria-live="assertive"></div>
      <p class="note" aria-live="polite"></p>
      <section class="panel"><div class="inside"></div></section>`;
    const find = <T extends HTMLElement>(name: string) => root.querySelector<T>(name)!;
    this.panel = find('.panel');
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.side = find('.side');
    this.title = find('.title');
    this.action = find('.action');
    this.result = find('.result');
    this.tags = find('.tags');
    this.big = find('.big');
    this.note = find('.note');
    // Kliknięty przycisk nie zabiera klawiatury, więc Spacja dalej robi kontrolę.
    for (const part of [this.side, this.action]) part.addEventListener('pointerdown', (e) => e.preventDefault());
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'play') handlers.onPlay();
      if (act === 'menu') handlers.onMenu();
      if (act === 'leave') handlers.onLeave();
      if (act === 'resume') handlers.onResume();
      if (act === 'ready') handlers.onReady();
      if (act === 'hit') handlers.onHit();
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

  private static ranking(state: SmuggleState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: SmuggleState, cast: readonly number[], human: number): void {
    const { places, order } = Hud.ranking(state);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? TEXTS.draw : winners[0] === human ? TEXTS.youWin : TEXTS.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const p = state.players[id]!;
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}${id === human ? ` (${TEXTS.you})` : ''}</td>
        <td>${p.bottles}</td><td>${p.found}</td><td>${p.fooled}</td><td><b>${TEXTS.money(p.money)}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!, state.players[human]!.money)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.columns.bottles}</th><th>${TEXTS.columns.found}</th><th>${TEXTS.columns.fooled}</th><th>${TEXTS.columns.money}</th></tr></thead>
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
    for (const part of [this.side, this.title, this.action, this.result]) part.hidden = true;
    this.keys.clear();
    this.tags.innerHTML = '';
    this.announce('');
    this.tell('');
  }

  /** Podmienia zawartość tylko wtedy, gdy coś się zmieniło. Pusty klucz chowa element. */
  private fill(element: HTMLElement, key: string, html: () => string): boolean {
    if (this.keys.get(element) === key) return false;
    this.keys.set(element, key);
    element.hidden = !key;
    if (key) element.innerHTML = html();
    return true;
  }

  private hat(general: number, size = 44): string {
    return `<img src="${this.hats[general]}" alt="" width="${size}" height="${size * 0.75}">`;
  }

  update(state: SmuggleState, cast: readonly number[], human: number, packing: Packing): void {
    const packs = state.phase === 'pack';
    const seconds = packs ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : 0;
    const clock = packs ? `0:${String(seconds).padStart(2, '0')}` : `${state.round + 1}/${RULES.rounds}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', packs && seconds <= 5);
    this.updateChips(state, cast, human);
    this.updateSide(state, human, packing);
    this.updateScan(state, cast, human);
    this.updateResult(state, cast);
  }

  private updateChips(state: SmuggleState, cast: readonly number[], human: number): void {
    const order = state.players.map((_, id) => id).sort((a, b) => state.players[b]!.money - state.players[a]!.money || a - b);
    const scans = state.phase === 'scan' || state.phase === 'verdict';
    this.fill(this.chips, order.map((id) => `${id}:${state.players[id]!.money}:${scans ? state.players[id]!.checks : ''}`).join(), () =>
      order
        .map((id) => {
          const { money, checks } = state.players[id]!;
          const left = scans ? `<i title="${TEXTS.check}: ${checks}">${'<u></u>'.repeat(checks)}</i>` : '';
          return `<li${id === human ? ' class="me"' : ''} title="${plain(GENERALS[cast[id]!]!.name)}">${this.hat(cast[id]!)}<b>${money < 0 ? '−' : ''}${Math.abs(money)}</b>${left}</li>`;
        })
        .join(''),
    );
  }

  /** Przy pakowaniu: co widać na podglądzie, ile się mieści i ile to będzie warte. */
  private updateSide(state: SmuggleState, human: number, packing: Packing): void {
    const me = state.players[human]!;
    const load = { places: packing.places };
    const waits = isSick(state, me) && !canPack(state, human);
    const shown = state.phase === 'pack';
    this.fill(this.side, shown ? `${state.round}/${packedOf(load)}/${bottlesOf(load)}/${me.ready}/${packing.full}/${waits}` : '', () => {
      const [packed, room] = [packedOf(load), roomOf(me)];
      const text = waits ? TEXTS.sick : packing.full ? TEXTS.full : TEXTS.loot(bottlesOf(load), bottlePay(state));
      return `<p class="caption">${TEXTS.preview}</p>
        <p class="count${packing.full ? ' full' : ''}">${TEXTS.count(packed, room)}</p><p class="loot">${text}</p>
        <button type="button" class="pill" data-act="ready"${me.ready || waits ? ' disabled' : ''}>${me.ready ? TEXTS.waiting : `<kbd>Enter</kbd>${TEXTS.ready}`}</button>`;
    });
  }

  private updateScan(state: SmuggleState, cast: readonly number[], human: number): void {
    const owner = ownerOf(state);
    const scans = state.phase === 'scan';
    const mine = owner === human;
    this.fill(this.title, scans ? `${state.round}/${state.at}` : '', () => `<span>${TEXTS.whose(state.at + 1, state.queue.length)}</span>${this.hat(cast[owner]!, 40)}${mine ? TEXTS.mine : plain(GENERALS[cast[owner]!]!.name)}`);
    this.title.classList.toggle('me', mine);
    const { checks } = state.players[human]!;
    const able = canCheck(state, human) || canKick(state, human);
    this.fill(this.action, scans ? `${mine}/${checks}/${state.kickAt >= 0}/${able}` : '', () =>
      mine ? (state.kickAt >= 0 ? TEXTS.kicked : `<kbd>Spacja</kbd>${TEXTS.kick}`) : checks > 0 ? `<kbd>Spacja</kbd>${TEXTS.check}<i>${'<u></u>'.repeat(checks)}</i>` : TEXTS.noChecks,
    );
    this.action.disabled = !able;
    this.action.classList.toggle('mine', mine);
  }

  /** Werdykt: co było w walizce i kto na tym zarobił. */
  private updateResult(state: SmuggleState, cast: readonly number[]): void {
    const shown = state.phase === 'verdict' && state.tick - state.phaseAt > (state.by < 0 ? 0 : 30);
    const fresh = this.fill(this.result, shown ? `${state.round}/${state.at}` : '', () => {
      const owner = ownerOf(state);
      const p = state.players[owner]!;
      const bottles = bottlesOf(p);
      const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
      const cash = (id: number, money: number) => `<span class="cash">${this.hat(cast[id]!, 48)}<strong class="${money < 0 ? 'minus' : money ? 'plus' : 'zero'}">${TEXTS.gain(money)}</strong></span>`;
      if (state.by === NOBODY) return `<h2>${this.hat(cast[owner]!, 40)}${name(owner)}. ${TEXTS.passed(bottles)}</h2><p>${cash(owner, bottles * bottlePay(state))}</p>`;
      const kept = bottles && p.lined ? RULES.lined.keeps : 0;
      return `<h2>${bottles ? TEXTS.caught(name(state.by), bottles) : TEXTS.empty(name(state.by))}</h2>
        <p>${cash(state.by, bottles ? findPay(state) : -fineOf(state))}${cash(owner, bottles ? kept * bottlePay(state) : fineOf(state))}</p>${kept ? `<small>${TEXTS.kept}</small>` : ''}`;
    });
    if (fresh && shown) this.result.className = `result ${state.by === NOBODY ? 'pass' : bottlesOf(state.players[ownerOf(state)]!) ? 'caught' : 'empty'}`;
  }

  /** Ustawia napisy przy tym, co jest w świecie: podpis pod podglądem, tytuł na monitorze i plakietki nad czapkami. */
  label(state: SmuggleState, human: number, { screen, above }: Where): void {
    if (!this.side.hidden) Object.assign(this.side.style, { left: `${screen.left.toFixed(0)}px`, top: `${(screen.bottom + (screen.right - screen.left) * 0.05).toFixed(0)}px`, width: `${(screen.right - screen.left).toFixed(0)}px` });
    if (!this.title.hidden) Object.assign(this.title.style, { left: `${((screen.left + screen.right) / 2).toFixed(0)}px`, top: `${Math.max(66, screen.top - 24).toFixed(0)}px` });
    const scans = state.phase === 'scan';
    const owner = ownerOf(state);
    this.fill(this.tags, scans ? `${human}/${owner}` : '', () => `<span data-id="${human}" class="you">${TEXTS.you}</span>${owner === human || owner < 0 ? '' : `<span data-id="${owner}"></span>`}`);
    if (!scans) return;
    for (const tag of this.tags.children as HTMLCollectionOf<HTMLElement>) {
      const { x, y } = above(Number(tag.dataset.id));
      tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  tell(text: string): void {
    this.note.textContent = text;
    clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => this.tell(''), 2400);
  }

  /** `more` to mniejszy napis pod spodem. */
  announce(text: string, more = ''): void {
    if (this.big.dataset.text === text + more) return;
    this.big.dataset.text = text + more;
    this.big.textContent = text;
    if (more) {
      const small = document.createElement('small');
      small.textContent = more;
      this.big.append(small);
    }
    this.big.classList.remove('pop');
    void this.big.offsetWidth;
    if (text) this.big.classList.add('pop');
  }
}
