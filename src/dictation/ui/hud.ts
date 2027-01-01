import { GENERALS } from '../../data/generals.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { cribOf, heard, TAILS, trapsOf } from '../data/spelling.ts';
import { TEXTS } from '../data/texts.ts';
import { canBlot, isBlotted, isJammed, placesOf, taskOf, textOf, wordOf } from '../sim/dictation.ts';
import type { DictationState, Player } from '../sim/types.ts';

export function firstWriters(state: DictationState): number[] {
  if (state.phase !== 'write' || state.phaseEndsAt >= state.phaseAt + taskOf(state).ticks) return [];
  const first = state.phaseEndsAt - taskOf(state).rushTicks;
  return state.players.flatMap((p, id) => p.gained > 0 && p.doneAt === first ? [id] : []);
}

type Handlers = CardHandlers & { onRepeat: () => void; onLetter: (letter: string) => void; onToss: (whom: number) => void; };
type Spot = { x: number; y: number };

/** Pod koniec gry gracz pisze. Bez tej przerwy Enter zamknąłby wyniki, zanim ktoś je zobaczy. */
/** Kleks: duża plama, krople dookoła i trzy zacieki. */
const SPLAT = `<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g>
  <path d="M96 34c34-26 74-6 106-14 40-10 84-14 104 18 22 34 8 74-18 92-10 7-14 12-15 34 0 12-16 12-17 0-1-18-6-24-20-22-24 4-30 6-32 30-1 14-19 14-20 0-1-20-8-28-28-27-40 2-84-12-92-48-5-26 8-46 32-63z"/>
  <circle cx="46" cy="60" r="13"/><circle cx="28" cy="92" r="7"/><circle cx="62" cy="150" r="10"/><circle cx="352" cy="44" r="12"/><circle cx="374" cy="86" r="7"/><circle cx="338" cy="146" r="14"/><circle cx="304" cy="176" r="6"/><circle cx="120" cy="172" r="7"/></g></svg>`;

/** Panel menu, pasek z punktami, kartka, przyciski pod nią i tabliczki na biurkach. */
export class Hud {
  /** Pole, w którym gracz pisze. */
  readonly field: HTMLInputElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly desk: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly title: HTMLElement;
  private readonly deadline: HTMLElement;
  private readonly rush: HTMLElement;
  private readonly state: HTMLElement;
  private readonly mark: HTMLElement;
  private readonly splat: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly ink: HTMLElement;
  private readonly answer: HTMLElement;
  private readonly plates: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private platesKey = '';
  private answerKey = '';
  /** Tak nisko mogą wisieć tabliczki, żeby kartka ich nie zasłoniła, i jak wysoka jest każda z nich. */
  private floor = Infinity;
  private heights: number[] = [];
  /** Słowa nie da się teraz usłyszeć, więc trzeba je pokazać. */
  silent = false;
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, handlers: Handlers) {
    this.hats = art.hats;
    root.innerHTML = `
      <div class="plates"></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <div class="answer" aria-live="polite" hidden></div>
      <section class="desk" hidden>
        <p class="hint"></p>
        <div class="sheet"><p class="title"></p>
          <div class="deadline"><span aria-live="polite"></span><b></b></div>
          <input type="text" aria-label="${TEXTS.sheet}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" inputmode="text">
          <p class="state" aria-live="polite"></p><b class="mark"></b><div class="splat">${SPLAT}</div></div>
        <div class="keys"><button type="button" class="repeat" data-act="repeat"><kbd>Tab</kbd>${TEXTS.repeat}</button>
          <div class="tails">${[...TAILS].map((letter) => `<button type="button" data-act="letter" value="${letter}">${letter}</button>`).join('')}</div>
          <p class="ink"></p></div>
      </section>
      <div class="big" aria-live="assertive"></div>
      <p class="note" aria-live="polite"></p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.field = root.querySelector<HTMLInputElement>('.sheet input')!;
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.desk = find('.desk');
    this.sheet = find('.sheet');
    this.title = find('.title');
    this.deadline = find('.deadline b');
    this.rush = find('.deadline span');
    this.state = find('.state');
    this.mark = find('.mark');
    this.splat = find('.splat');
    this.hint = find('.hint');
    this.ink = find('.ink');
    this.answer = find('.answer');
    this.plates = find('.plates');
    this.big = find('.big');
    this.note = find('.note');
    // Kliknięcie obok kartki nie zabiera jej klawiatury.
    for (const place of [this.desk, this.plates]) place.addEventListener('pointerdown', (e) => e.target !== this.field && e.preventDefault());
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'repeat') handlers.onRepeat();
      if (act === 'letter') handlers.onLetter(button!.value);
      if (act === 'toss') handlers.onToss(Number(button!.value));
    });
    this.cards = new Cards(root, 'dictation', choice, art, handlers);
  }

  private static ranking(state: DictationState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: DictationState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: placesOf(state),
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.hits, TEXTS.columns.jams, TEXTS.columns.blotted],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.hits, p.jams, p.blotted];
      },
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.desk.hidden = true;
    this.answer.hidden = true;
    this.plates.innerHTML = '';
    this.announce('');
    this.tell('');
    this.chipsKey = this.platesKey = this.answerKey = '';
    this.silent = false;
  }

  /** `where` to miejsce na kartkę: środek, dolna krawędź i szerokość. */
  update(state: DictationState, cast: readonly number[], human: number, where: { x: number; y: number; width: number }): void {
    const writing = state.phase === 'write';
    const seconds = writing ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : 0;
    const clock = writing ? `0:${String(seconds).padStart(2, '0')}` : `${state.round + 1}/${RULES.tasks.length}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', writing && seconds <= 5);
    const first = firstWriters(state);
    const message = !first.length || state.players[human]!.doneAt >= 0 ? ''
      : first.length > 1 ? TEXTS.tied : TEXTS.correct(GENERALS[cast[first[0]!]!]!.name);
    if (this.rush.textContent !== message) this.rush.textContent = message;
    const left = writing ? TEXTS.left(seconds) : '';
    if (this.deadline.textContent !== left) this.deadline.textContent = left;
    this.deadline.classList.toggle('late', !!message || seconds <= 5);
    this.updateChips(state, cast, human);
    this.updateSheet(state, cast, human, where);
    this.updateAnswer(state);
  }

  private updateChips(state: DictationState, cast: readonly number[], human: number): void {
    const { order } = Hud.ranking(state);
    const writing = state.phase === 'write';
    const key = order.map((id) => `${id}:${state.players[id]!.points}:${writing && state.players[id]!.doneAt >= 0}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => {
      const p = state.players[id]!;
      const kind = [writing && p.doneAt >= 0 ? 'handed' : '', p.crib ? 'crib' : ''].filter(Boolean).join(' ');
      return chip(cast[id]!, this.hats[cast[id]!]!, p.points, id === human, kind);
    }).join('');
  }

  private updateSheet(state: DictationState, cast: readonly number[], human: number, where: { x: number; y: number; width: number }): void {
    const me = state.players[human]!;
    const shown = state.phase !== 'countdown' && state.phase !== 'over';
    this.desk.hidden = !shown;
    this.floor = Infinity;
    if (!shown) return;
    const long = taskOf(state).level === 'sentence';
    this.desk.style.setProperty('--x', `${where.x}px`);
    this.desk.style.setProperty('--y', `${where.y}px`);
    this.desk.style.setProperty('--w', `${where.width}px`);
    const height = Math.min(160, Math.max(104, innerHeight * 0.18));
    this.desk.style.setProperty('--h', `${height}px`);
    this.sheet.classList.toggle('long', long);
    const jammed = state.phase === 'write' && isJammed(state, me);
    this.sheet.classList.toggle('jammed', jammed);
    this.sheet.classList.toggle('done', me.doneAt >= 0);
    this.sheet.classList.toggle('bad', state.phase === 'reveal' && me.doneAt < 0);
    // Nowa kartka wjeżdża od dołu.
    this.sheet.classList.toggle('fresh', state.phase === 'ready' && state.tick - state.phaseAt < 24);
    this.splat.classList.toggle('on', isBlotted(state, me));
    const set = (element: HTMLElement, text: string) => element.textContent !== text && (element.textContent = text);
    set(this.title, TEXTS.task(state.round + 1, RULES.tasks.length));
    set(this.state, jammed ? TEXTS.jammed : me.doneAt >= 0 && state.phase === 'write' ? (me.gained ? TEXTS.waiting(me.gained) : TEXTS.sending) : me.sum >= 0 ? TEXTS.sending : isBlotted(state, me) ? TEXTS.blotted(GENERALS[cast[me.blotBy] ?? 0]!.name) : '');
    set(this.mark, state.phase === 'reveal' ? (me.gained ? `+${me.gained}` : '0') : '');
    const writing = state.phase === 'write';
    const hints = [writing && this.silent ? TEXTS.heard(heard(wordOf(state))) : '', writing && me.crib && me.doneAt < 0 ? `${TEXTS.crib} ${Hud.crib(state)}` : ''];
    set(this.hint, hints.filter(Boolean).join('   '));
    this.floor = where.y - height - (this.hint.textContent ? 38 : 6);
    const drops = `${me.ink}`;
    if (this.ink.dataset.count !== drops) {
      this.ink.dataset.count = drops;
      this.ink.innerHTML = me.ink ? `<i></i><span><b>${TEXTS.ink(me.ink)}</b><small>${TEXTS.inkHint}</small></span>` : '';
    }
  }

  private static crib(state: DictationState): string {
    const word = wordOf(state);
    const { at, length } = cribOf(word);
    if (word[at] === ' ') return TEXTS.apart;
    return `${at ? '…' : ''}${word.slice(at, at + length)}${at + length < word.length ? '…' : ''}`;
  }

  /** Dobra pisownia, z podkreślonymi miejscami, w których łatwo o byka. */
  private updateAnswer(state: DictationState): void {
    const key = state.phase === 'reveal' ? String(state.round) : '';
    if (key === this.answerKey) return;
    this.answerKey = key;
    this.answer.hidden = !key;
    if (!key) return;
    const word = wordOf(state);
    let html = '';
    let from = 0;
    for (const { at, length } of trapsOf(word)) {
      // „U” i zmiękczenia rzadko kogoś mylą, więc nie ma co ich podkreślać.
      const trap = word.slice(at, at + length);
      if (/^(u|ł|ć|ś|ń|sz)$/i.test(trap)) continue;
      html += `${word.slice(from, at)}<mark>${trap}</mark>`;
      from = at + length;
    }
    this.answer.classList.toggle('long', word.length > 24);
    this.answer.innerHTML = `<small>${TEXTS.answer}</small><p>${html}${word.slice(from)}</p>`;
  }

  /** Tabliczki na biurkach. Podczas pisania widać tylko, ile kto ma liter, a potem to, co naprawdę napisał. */
  label(state: DictationState, cast: readonly number[], human: number, where: (player: number) => Spot): void {
    const rivals = state.players.flatMap((_, id) => (id === human ? [] : [id]));
    const over = state.phase === 'reveal';
    const armed = state.phase === 'write' && state.players[human]!.ink > 0;
    const status = (p: Player): string => {
      const text = textOf(p);
      if (over) return p.doneAt >= 0 ? `<span class="yes">${plain(wordOf(state))}</span>` : `<span class="no">${plain(text) || TEXTS.blank}</span>`;
      if (p.doneAt >= 0) return `<span class="yes">${TEXTS.rivalDone}</span>`;
      if (state.phase === 'write' && isJammed(state, p)) return `<span class="no">${TEXTS.rivalJammed}</span>`;
      return `<span class="dots">${'•'.repeat(Math.min(24, text.length))}</span>`;
    };
    const parts = rivals.map((id, i) => {
      const p = state.players[id]!;
      const open = armed && canBlot(state, id);
      return `<button type="button" class="plate${open ? ' open' : ''}${over ? ' over' : ''}" data-id="${id}" data-act="toss" value="${id}" tabindex="-1"${open ? '' : ' disabled'}><b>${open ? `<em>${i + 1}</em>` : ''}${plain(GENERALS[cast[id]!]!.name)}${state.phase === 'reveal' ? `<i>+${p.gained}</i>` : ''}</b>${status(p)}</button>`;
    });
    const key = parts.join('');
    if (key !== this.platesKey) {
      this.platesKey = key;
      this.plates.innerHTML = key;
      this.heights = [];
    }
    const spots = rivals.map(where);
    // Biurka pośrodku łuku są najdalej, więc tam tabliczki mają najmniej miejsca.
    const wide = spots.reduce((least, { x }, i) => (i ? Math.min(least, x - spots[i - 1]!.x - 8) : least), 260);
    [...(this.plates.children as HTMLCollectionOf<HTMLElement>)].forEach((element, i) => {
      const { x, y } = spots[i]!;
      element.style.width = `${wide.toFixed(0)}px`;
      // Długie zdanie rośnie w dół, a gdy zabraknie miejsca, w górę.
      const height = (this.heights[i] ||= element.offsetHeight);
      element.style.transform = `translate(${x.toFixed(1)}px, ${(Math.min(y - 26 + height, this.floor) - height).toFixed(1)}px) translateX(-50%)`;
    });
  }

  /** Który gracz ma pod sobą cyfrę `index + 1`. */
  rival(state: DictationState, human: number, index: number): number {
    return state.players.flatMap((_, id) => (id === human ? [] : [id]))[index] ?? -1;
  }

  tell(text: string): void {
    this.note.textContent = text;
    clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => this.tell(''), 2000);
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
