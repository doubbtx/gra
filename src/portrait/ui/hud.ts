import { GENERALS } from '../../data/generals.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { PARTS, RULES, THINGS, TICKS_PER_SECOND } from '../data/rules.ts';
import { PART_NAMES, TEXTS, THING_NAMES } from '../data/texts.ts';
import { answerOf, canHand, checkedOf, openSlots, partOf, placesOf, readyAt } from '../sim/portrait.ts';
import type { Input, PortraitState } from '../sim/types.ts';
import type { Thumbs } from './dress.ts';

type Handlers = CardHandlers & { onInput: (input: Partial<Input>) => void };
type Spot = { x: number; y: number };


/** Panel menu, pasek z punktami, szuflady z rzeczami i tabliczki pod portretami. */
export class Hud {
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly desk: HTMLElement;
  private readonly plates: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly hats: readonly string[];
  private readonly thumbs: Thumbs;
  private readonly handlers: Handlers;
  private noteTimer = 0;
  private chipsKey = '';
  private deskKey = '';
  private platesKey = '';
  /** Podświetlona szuflada i to, czy gracz wybrał ją sam. */
  private row = 0;
  private human = 0;
  private state: PortraitState | null = null;
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, thumbs: Thumbs, handlers: Handlers) {
    this.hats = art.hats;
    this.thumbs = thumbs;
    this.handlers = handlers;
    root.innerHTML = `
      <div class="plates"></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <section class="desk" hidden></section>
      <div class="big" aria-live="assertive"></div>
      <p class="note" aria-live="polite"></p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.desk = find('.desk');
    this.plates = find('.plates');
    this.big = find('.big');
    this.note = find('.note');
    // Kliknięta rzecz nie zabiera klawiatury, więc Enter dalej oddaje portret.
    this.desk.addEventListener('pointerdown', (e) => e.preventDefault());
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'thing') this.take(Number(button!.dataset.slot), Number(button!.value));
      if (act === 'hand') this.hand();
      if (act === 'swap') handlers.onInput({ swap: true, whom: Number(button!.value) });
    });
    this.cards = new Cards(root, 'portrait', choice, art, handlers);
  }

  private static ranking(state: PortraitState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: PortraitState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: placesOf(state),
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.hits, TEXTS.columns.full, TEXTS.columns.swapped],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.hits, p.full, p.swapped];
      },
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.desk.hidden = true;
    this.plates.innerHTML = '';
    this.announce('');
    this.tell('');
    this.chipsKey = this.deskKey = this.platesKey = '';
    this.row = 0;
    this.state = null;
  }

  update(state: PortraitState, cast: readonly number[], human: number): void {
    this.state = state;
    this.human = human;
    const building = state.phase === 'build';
    const seconds = building ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : 0;
    const clock = building ? `0:${String(seconds).padStart(2, '0')}` : `${state.round + 1}/${RULES.rounds.length}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', building && seconds <= 5);
    this.updateChips(state, cast, human);
    this.updateDesk(state, cast, human);
  }

  /** Pasek z punktami. Podczas składania widać też, kto ile już ma, ale nie co. */
  private updateChips(state: PortraitState, cast: readonly number[], human: number): void {
    const { order } = Hud.ranking(state);
    const building = state.phase === 'build';
    const done = (id: number) => {
      const p = state.players[id]!;
      return p.doneAt >= 0 ? 1 : p.picks.filter((pick) => pick >= 0).length / Math.max(1, p.picks.length);
    };
    const key = `${building}${order.map((id) => `${id}:${state.players[id]!.points}:${building ? done(id).toFixed(2) + (state.players[id]!.doneAt >= 0) : ''}`).join()}`;
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => {
      const p = state.players[id]!;
      const kind = [building && p.doneAt >= 0 ? 'handed' : '', p.photo ? 'photo' : ''].filter(Boolean).join(' ');
      return chip(cast[id]!, this.hats[cast[id]!]!, p.points, id === human, kind, building ? `<i style="--done:${done(id)}"></i>` : '');
    }).join('');
  }

  /** Czy na portrecie wybiera się teraz to, co widać tylko od tyłu. */
  get onBack(): boolean {
    const { state } = this;
    return state?.phase === 'build' && state.players[this.human]!.doneAt < 0 && partOf(state, Math.min(this.row, state.parts.length - 1)) === 'back';
  }

  private updateDesk(state: PortraitState, cast: readonly number[], human: number): void {
    const me = state.players[human]!;
    if (state.phase !== 'build') {
      if (!this.desk.hidden) this.desk.hidden = true;
      this.deskKey = '';
      this.row = 0;
      return;
    }
    const fresh = this.deskKey === '';
    if (fresh) this.row = this.nextRow(state, -1);
    const rivals = state.players.flatMap((_, id) => (id === human ? [] : [id]));
    const wait = Math.max(0, Math.ceil((readyAt(state, me) - state.tick) / TICKS_PER_SECOND));
    const key = me.doneAt < 0
      ? `${state.round}/${me.picks.join()}/${this.row}/${wait}`
      : `${state.round}/${me.swap}/${rivals.map((id) => `${state.players[id]!.doneAt >= 0}${openSlots(state, id).length}${state.players[id]!.picks.filter((p) => p >= 0).length}`).join()}`;
    if (key === this.deskKey) return;
    this.deskKey = key;
    this.desk.hidden = false;
    this.desk.innerHTML = me.doneAt < 0 ? this.drawers(state, human, wait) : this.victims(state, cast, rivals, me.swap);
  }

  private drawers(state: PortraitState, human: number, wait: number): string {
    const me = state.players[human]!;
    const title = state.spies.length < 2 ? TEXTS.who : state.target ? TEXTS.whoRight : TEXTS.whoLeft;
    const rows = state.parts.map((index, slot) => {
      const part = PARTS[index]!;
      const given = slot === me.given;
      const things = state.drawers[slot]!.map((thing, i) => {
        const value = THINGS[part][thing]!;
        const name = THING_NAMES[part][value]!;
        const face = part === 'uniform' ? `<i style="background:${value}"></i>` : `<img src="${this.thumbs[part][thing]}" alt="" width="84" height="63">`;
        return `<button type="button" data-act="thing" data-slot="${slot}" value="${i}" aria-pressed="${me.picks[slot] === i}" aria-label="${name}" title="${name}"${given ? ' disabled' : ''}>${face}<em>${i + 1}</em></button>`;
      }).join('');
      const picked = me.picks[slot]!;
      const chosen = given ? TEXTS.photo : picked < 0 ? '' : THING_NAMES[part][THINGS[part][state.drawers[slot]![picked]!]!]!;
      return `<div class="drawer${slot === this.row ? ' now' : ''}" role="group" aria-label="${PART_NAMES[part]}"><p>${PART_NAMES[part]}<small>${chosen}</small></p><div style="--n:${state.drawers[slot]!.length}">${things}</div></div>`;
    }).join('');
    const missing = me.picks.filter((pick) => pick < 0).length;
    const label = missing ? TEXTS.missing(missing) : wait ? TEXTS.developing(wait) : TEXTS.hand;
    return `<h2>${title}</h2><div class="rows" style="--rows:${state.parts.length}">${rows}</div>
      <button type="button" class="main" data-act="hand"${canHand(state, me) ? '' : ' disabled'}>${label}</button>`;
  }

  /** Portret oddany: wybór, komu coś podmienić, a potem widać, kto jeszcze składa. */
  private victims(state: PortraitState, cast: readonly number[], rivals: readonly number[], swap: boolean): string {
    const working = rivals.some((id) => state.players[id]!.doneAt < 0);
    const can = swap && working;
    const all = state.parts.length;
    const row = (id: number, i: number) => {
      const p = state.players[id]!;
      const open = can && openSlots(state, id).length > 0;
      const status = p.doneAt >= 0 ? TEXTS.handed : can && p.hurt >= RULES.swaps ? TEXTS.shielded : TEXTS.progress(p.picks.filter((pick) => pick >= 0).length, all);
      return `<button type="button" class="victim" data-act="swap" value="${id}"${open ? '' : ' disabled'}><em>${i + 1}</em><img src="${this.hats[cast[id]!]}" alt="" width="56" height="42"><b>${plain(GENERALS[cast[id]!]!.name)}</b><span>${status}</span></button>`;
    };
    return `<h2>${can ? TEXTS.swapTitle : TEXTS.waiting}</h2><p>${can ? TEXTS.swapHint : TEXTS.waitingHint}</p><div class="victims${can ? '' : ' idle'}">${rivals.map(row).join('')}</div>`;
  }

  /** Następna szuflada bez wybranej rzeczy, a gdy wszystko wybrane, zostaje ta sama. */
  private nextRow(state: PortraitState, from: number): number {
    const { picks, given } = state.players[this.human]!;
    const free = (slot: number) => picks[slot]! < 0 && slot !== from && slot !== given;
    const slots = picks.map((_, i) => i);
    return slots.find((i) => i > from && free(i)) ?? slots.find(free) ?? Math.max(0, from);
  }

  private take(slot: number, pick: number): void {
    const { state } = this;
    if (state?.phase !== 'build') return;
    this.handlers.onInput({ set: true, slot, pick });
    this.row = this.nextRow(state, slot);
  }

  move(by: number): void {
    const { state } = this;
    if (state?.phase === 'build') this.row = (this.row + by + state.parts.length) % state.parts.length;
  }

  pick(index: number): void {
    const { state } = this;
    if (state?.phase !== 'build') return;
    if (state.players[this.human]!.doneAt < 0) {
      if (index in state.drawers[this.row]!) this.take(this.row, index);
      return;
    }
    const whom = state.players.flatMap((_, id) => (id === this.human ? [] : [id]))[index];
    if (whom !== undefined) this.handlers.onInput({ swap: true, whom });
  }

  hand(): void {
    if (this.state?.phase === 'build') this.handlers.onInput({ done: true });
  }

  /** Tabliczki pod portretami podczas okazania. `where` mówi, gdzie na ekranie wisi portret, a -1 to szpieg. */
  label(state: PortraitState, cast: readonly number[], human: number, where: (player: number) => Spot): void {
    const shown = state.phase === 'reveal' || state.phase === 'over';
    const checked = checkedOf(state);
    const { open, each } = RULES.reveal;
    const scored = state.phase === 'over' || (shown && state.tick - state.phaseAt >= open + each * state.parts.length);
    const key = shown ? `${state.round}/${checked}/${scored}/${state.phase}` : '';
    if (key !== this.platesKey) {
      this.platesKey = key;
      const marks = (id: number) => state.parts.map((_, slot) => {
        if (slot >= checked) return '<i></i>';
        return state.players[id]!.picks[slot] === answerOf(state, slot) ? '<i class="yes">✓</i>' : '<i class="no">✗</i>';
      }).join('');
      const plate = (id: number) => {
        const p = state.players[id]!;
        const gained = scored ? `<b>+${p.gained}</b>${p.bonus && state.phase === 'reveal' ? `<small>${TEXTS.full}</small>` : ''}` : '';
        return `<div class="plate${id === human ? ' me' : ''}" data-id="${id}"><p><span>${plain(GENERALS[cast[id]!]!.name)}</span>${gained}</p><p class="marks">${marks(id)}</p></div>`;
      };
      const spy = () => {
        const part = partOf(state, Math.max(0, checked - 1));
        const thing = THINGS[part][state.spies[state.target]![PARTS.indexOf(part)]!]!;
        return `<div class="plate spy" data-id="-1"><p>${!checked || scored ? TEXTS.spy : `${PART_NAMES[part]}: ${THING_NAMES[part][thing]}`}</p></div>`;
      };
      this.plates.innerHTML = shown ? state.players.map((_, id) => plate(id)).join('') + spy() : '';
    }
    if (!shown) return;
    for (const element of this.plates.children as HTMLCollectionOf<HTMLElement>) {
      const { x, y } = where(Number(element.dataset.id));
      element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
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
