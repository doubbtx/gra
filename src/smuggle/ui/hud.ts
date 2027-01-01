import { GENERALS } from '../../data/generals.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { firstRound, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { bottlePay, bottlesOf, canPack, findPay, fineOf, isSick, NOBODY, ownerOf, packedOf, placesOf, roomOf } from '../sim/smuggle.ts';
import type { SmuggleState } from '../sim/types.ts';
import type { Packing } from './packing.ts';
import { scanAction } from './scan.ts';

type Handlers = CardHandlers & { onReady: () => void; onHit: () => void };
type Spot = { x: number; y: number };
/** Gdzie na ekranie jest monitor rentgena i gdzie kto stoi. */
export type Where = { screen: { left: number; top: number; right: number; bottom: number }; above: (player: number) => Spot };


/** Panel menu, pasek z pieniędzmi, opis obok podglądu przy pakowaniu, tytuł walizki, przycisk i werdykt. */
export class Hud {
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
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private readonly keys = new Map<HTMLElement, string>();
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, handlers: Handlers) {
    this.hats = art.hats;
    root.innerHTML = `
      <div class="tags"></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <h2 class="title" hidden></h2>
      <section class="side" hidden></section>
      <button type="button" class="action" data-act="hit" hidden></button>
      <section class="result" aria-live="polite" hidden></section>
      <div class="big" aria-live="assertive"></div>
      <p class="note" aria-live="polite"></p>`;
    const find = <T extends HTMLElement>(name: string) => root.querySelector<T>(name)!;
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
      if (act === 'ready') handlers.onReady();
      if (act === 'hit') handlers.onHit();
    });
    this.cards = new Cards(root, 'smuggle', choice, art, handlers);
  }

  showResults(state: SmuggleState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: placesOf(state),
      points: state.players.map((p) => p.money),
      unit: { column: TEXTS.columns.money, count: TEXTS.money },
      columns: [TEXTS.columns.bottles, TEXTS.columns.found, TEXTS.columns.fooled],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.bottles, p.found, p.fooled];
      },
    }, cast, human);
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
    const clock = packs ? `0:${String(seconds).padStart(2, '0')}` : `${state.round + 1 - firstRound(state.players.length)}/${RULES.rounds - firstRound(state.players.length)}`;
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
          return chip(cast[id]!, this.hats[cast[id]!]!, `${money < 0 ? '−' : ''}${Math.abs(money)}`, id === human, '', left);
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
    const { checks } = state.players[human]!;
    const { action, tenths } = scanAction(state, human);
    const able = action === 'kick' || action === 'check';
    this.fill(this.title, scans ? `${state.round}/${state.at}/${able}` : '', () => {
      const general = GENERALS[cast[owner]!]!;
      const who = mine ? TEXTS.mine : `${able ? TEXTS.inspect : TEXTS.owner} <b>${plain(able ? general.nameAcc : general.name)}</b>`;
      return `<span>${TEXTS.whose(state.at + 1, state.queue.length)}</span>${this.hat(cast[owner]!, 40)}${who}`;
    });
    this.title.classList.toggle('me', mine);
    this.fill(this.action, scans ? `${action}/${checks}` : '', () => {
      if (action === 'kicked') return TEXTS.kicked;
      if (action === 'empty') return TEXTS.noChecks;
      const count = mine ? '' : `<small>${TEXTS.remaining(checks, RULES.checks)}</small>`;
      if (action === 'leaving') return TEXTS.leaving + count;
      return `<kbd>Spacja</kbd>${mine ? TEXTS.kick : TEXTS.check}${count}<b></b>`;
    });
    if (able) {
      const timer = this.action.querySelector('b')!;
      const left = TEXTS.left(tenths);
      if (timer.textContent !== left) timer.textContent = left;
      timer.classList.toggle('late', tenths <= 10);
    }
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
