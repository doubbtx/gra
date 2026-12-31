import { GENERALS } from '../../data/generals.ts';
import { TAILS } from '../../dictation/data/spelling.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { timing } from './timing.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { answersOf, canPick, canShow, crossedOf, isOpen, lieOf, numberOf, placesOf, questionOf, rightOf, taskOf } from '../sim/exam.ts';
import type { ExamState } from '../sim/types.ts';

type Handlers = CardHandlers & { onPick: (index: number) => void; onSend: () => void; onLetter: (letter: string) => void; };
type Spot = { x: number; y: number };
/** `board` to miejsce na tablicę, `shown` mówi, od ilu ticków widać dobrą odpowiedź, a `text` to, co gracz właśnie pisze. */
type View = { board: { top: number; height: number }; shown: number; text: string; refused: boolean };

/** Tyle procent osi zajmuje jedna czapka z liczbą. */
const MARK_GAP = 10;
const LETTERS = ['A', 'B', 'C', 'D'];
/** Pod koniec gry gracz klika i pisze. Bez tej przerwy zamknąłby wyniki, zanim ktoś je zobaczy. */

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const written = (value: number): string => value.toLocaleString('pl-PL');
/** „1410”, „753 p.n.e.” albo „8849 m”. */
const measured = (value: number, unit: string): string => `${written(value)} ${unit.replace(/^rok ?/, '')}`.trim();
const signed = (points: number): string => (points > 0 ? `+${points}` : String(points).replace('-', '−'));
/** Zmienia napis albo HTML tylko wtedy, gdy jest inny. */
const set = (element: HTMLElement, text: string) => element.textContent !== text && (element.textContent = text);

/** Panel menu, pasek z punktami, tablica z pytaniem i tabliczki na ławkach. */
export class Hud {
  /** Pole na liczbę albo fałszywkę i suwak do liczby. */
  readonly field: HTMLInputElement;
  readonly slider: HTMLInputElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly board: HTMLElement;
  private readonly task: HTMLElement;
  private readonly worth: HTMLElement;
  private readonly question: HTMLElement;
  private readonly options: HTMLElement;
  private readonly entry: HTMLElement;
  private readonly unit: HTMLElement;
  private readonly tails: HTMLElement;
  private readonly scale: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly letters: HTMLElement;
  private readonly time: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly remaining: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly plates: HTMLElement;
  private readonly big: HTMLElement;
  private readonly hats: readonly string[];
  private chipsKey = '';
  private platesKey = '';
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, handlers: Handlers) {
    this.hats = art.hats;
    root.innerHTML = `
      <div class="plates"></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <section class="board" hidden>
        <div class="top">
          <p><span class="task"></span> <b class="worth"></b></p>
          <p class="deadline"><span class="stage"></span><b class="remaining"></b></p>
          <p class="progress" aria-live="polite"></p>
        </div>
        <div class="middle">
          <h2 class="question" aria-live="polite"></h2>
          <div class="options"></div>
          <div class="entry"><input type="text" class="field" aria-label="${TEXTS.write}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
            <span class="unit"></span><button type="button" class="hand" data-act="send">${TEXTS.hand}</button>
            <input type="range" class="slider" aria-label="${TEXTS.number}" tabindex="-1">
            <div class="tails">${[...TAILS].map((letter) => `<button type="button" data-act="letter" value="${letter}" tabindex="-1">${letter}</button>`).join('')}</div></div>
          <div class="scale"></div>
        </div>
        <div class="bottom"><p class="hint" aria-live="polite"></p><div class="cards">${LETTERS.map((letter, i) => `<button type="button" data-act="pick" value="${i}">${letter}</button>`).join('')}</div></div>
        <i class="time"></i>
      </section>
      <div class="big" aria-live="assertive"></div>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.field = root.querySelector<HTMLInputElement>('.field')!;
    this.slider = root.querySelector<HTMLInputElement>('.slider')!;
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.board = find('.board');
    this.task = find('.task');
    this.worth = find('.worth');
    this.question = find('.question');
    this.options = find('.options');
    this.entry = find('.entry');
    this.unit = find('.unit');
    this.tails = find('.tails');
    this.scale = find('.scale');
    this.hint = find('.hint');
    this.letters = find('.cards');
    this.time = find('.time');
    this.stage = find('.stage');
    this.remaining = find('.remaining');
    this.progress = find('.progress');
    this.plates = find('.plates');
    this.big = find('.big');
    // Kliknięcie obok pola nie zabiera mu klawiatury.
    this.board.addEventListener('pointerdown', (e) => e.target !== this.field && e.target !== this.slider && e.preventDefault());
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'pick') handlers.onPick(Number(button!.value));
      if (act === 'send') handlers.onSend();
      if (act === 'letter') handlers.onLetter(button!.value);
    });
    this.cards = new Cards(root, 'exam', choice, art, handlers);
  }

  private static ranking(state: ExamState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: ExamState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: placesOf(state),
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.hits, TEXTS.columns.misses, TEXTS.columns.fooled],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.hits, p.misses, p.fooled];
      },
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.board.hidden = true;
    this.plates.innerHTML = '';
    this.announce('');
    this.chipsKey = this.platesKey = '';
  }

  update(state: ExamState, cast: readonly number[], human: number, view: View): void {
    const clock = timing(state);
    const late = !!clock && clock.seconds <= 5;
    set(this.clock, clock ? `0:${String(clock.seconds).padStart(2, '0')}` : `${state.round + 1}/${RULES.tasks.length}`);
    this.clock.classList.toggle('late', late);
    this.updateChips(state, cast, human, view.shown);
    this.updateBoard(state, cast, human, view);
    set(this.stage, clock ? (state.phase === 'vote' ? TEXTS.voting : TEXTS.action[taskOf(state).kind]) : '');
    set(this.remaining, clock ? TEXTS.left(clock.seconds) : '');
    this.remaining.classList.toggle('late', late);
    set(this.progress, !clock ? '' : clock.shortened ? TEXTS.shortened : TEXTS.handed(clock.done, state.players.length));
    this.progress.classList.toggle('shortened', !!clock?.shortened);
    this.time.style.transform = `scaleX(${(clock?.fraction ?? 0).toFixed(4)})`;
    this.time.classList.toggle('late', late);
  }

  private updateChips(state: ExamState, cast: readonly number[], human: number, shown: number): void {
    // Punkty na pasku zmieniają się dopiero wtedy, gdy widać, kto miał rację.
    if (state.phase === 'reveal' && shown < 0 && this.chipsKey) return;
    const { order } = Hud.ranking(state);
    const open = isOpen(state);
    const key = order.map((id) => `${id}:${state.players[id]!.points}:${open && state.players[id]!.doneAt >= 0}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => {
      const p = state.players[id]!;
      const kind = [open && p.doneAt >= 0 ? 'handed' : '', p.gift ? 'gift' : ''].filter(Boolean).join(' ');
      return chip(cast[id]!, this.hats[cast[id]!]!, p.points, id === human, kind);
    }).join('');
  }

  private hat(cast: readonly number[], id: number, human: number): string {
    const name = id === human ? TEXTS.you : plain(GENERALS[cast[id]!]!.name);
    return `<img${id === human ? ' class="me"' : ''} src="${this.hats[cast[id]!]}" alt="${name}" title="${name}" width="44" height="33">`;
  }

  private updateBoard(state: ExamState, cast: readonly number[], human: number, view: View): void {
    const { phase } = state;
    this.board.hidden = phase === 'countdown' || phase === 'over';
    if (this.board.hidden) return;
    this.board.style.top = `${view.board.top.toFixed(0)}px`;
    this.board.style.height = `${view.board.height.toFixed(0)}px`;
    const { kind, worth } = taskOf(state);
    const me = state.players[human]!;
    const known = view.shown >= 0;
    set(this.task, TEXTS.task(state.round + 1, RULES.tasks.length));
    set(this.worth, worth > 1 ? TEXTS.double : '');
    this.board.dataset.view = phase === 'ready' ? 'ready' : phase === 'ask' ? kind : phase === 'vote' ? 'vote' : `${kind}-reveal`;

    // Pytanie, a w fałszywce luka, w którą od razu wchodzi to, co gracz pisze.
    const filled = phase === 'ask' ? view.text : phase === 'reveal' && known ? lieGap(state) : '';
    this.html(this.question, phase === 'ready' ? TEXTS.kinds[kind] : kind === 'lie' ? plain(questionOf(state)).replace('____', () => `<u${phase === 'reveal' && known ? ' class="truth"' : ''}>${plain(filled) || '&nbsp;'}</u>`) : plain(questionOf(state)));
    this.updateOptions(state, cast, human, known);

    const writing = phase === 'ask' && kind !== 'choice';
    this.entry.hidden = !writing;
    this.entry.classList.toggle('done', writing && me.doneAt >= 0);
    this.slider.hidden = this.unit.hidden = kind !== 'number';
    this.tails.hidden = kind !== 'lie';
    this.field.inputMode = kind === 'number' ? 'numeric' : 'text';
    this.field.placeholder = kind === 'number' ? '?' : TEXTS.writing;
    if (kind === 'number') set(this.unit, numberOf(state)[2]);
    this.updateScale(state, cast, human, known);

    const showing = canShow(state, human);
    this.letters.hidden = !showing;
    let hint = '';
    if (phase === 'ready') hint = TEXTS.about[kind];
    else if (phase === 'vote' && me.doneAt < 0) hint = TEXTS.vote;
    else if (phase === 'ask' && view.refused && me.doneAt < 0) hint = TEXTS.tooTrue;
    else if (showing) hint = TEXTS.show;
    else if (me.card >= 0 && phase === 'ask') hint = TEXTS.shown(LETTERS[me.card]!);
    else if (isOpen(state) && me.doneAt >= 0) hint = phase === 'vote' ? TEXTS.voted : kind === 'lie' ? TEXTS.waitForVote : TEXTS.waiting;
    else if (phase === 'reveal' && me.doneAt < 0) hint = TEXTS.timeUp;
    set(this.hint, hint);
    this.hint.classList.toggle('refused', hint === TEXTS.tooTrue);
  }

  private html(element: HTMLElement, html: string): void {
    if (element.dataset.html === html) return;
    element.dataset.html = html;
    element.innerHTML = html;
  }

  /** Cztery odpowiedzi albo lista fałszywek. Na okazaniu przy każdej stoją czapki tych, którzy ją wybrali. */
  private updateOptions(state: ExamState, cast: readonly number[], human: number, known: boolean): void {
    const { kind } = taskOf(state);
    const four = kind === 'choice' && (state.phase === 'ask' || state.phase === 'reveal');
    const list = kind === 'lie' && (state.phase === 'vote' || state.phase === 'reveal');
    this.options.hidden = !four && !list;
    if (this.options.hidden) return;
    const me = state.players[human]!;
    const over = state.phase === 'reveal';
    const crossed = crossedOf({ ...state, phase: list ? 'vote' : 'ask' }, human);
    const texts = four ? answersOf(state) : state.options.map((o) => o.text);
    const right = four ? rightOf(state) : state.options.findIndex((o) => o.truth);
    this.options.classList.toggle('four', four);
    this.options.style.setProperty('--rows', String(Math.ceil(texts.length / (four ? 2 : 3))));
    this.html(this.options, texts.map((text, i) => {
      const by = list ? state.options[i]!.by : [];
      const own = by.includes(human);
      const fans = over ? state.players.flatMap((p, id) => (p.doneAt >= 0 && p.answer === i ? [this.hat(cast, id, human)] : [])).join('') : '';
      const chosen = over ? state.players.filter((p) => p.doneAt >= 0 && p.answer === i).length : 0;
      const names = by.map((id) => (id === human ? TEXTS.you : plain(GENERALS[cast[id]!]!.name))).join(', ');
      const small = over && known && list && i !== right ? (names ? TEXTS.madeBy(names) : TEXTS.halinka) : !over && own ? TEXTS.yours : crossed.includes(i) && !known ? TEXTS.crossed : '';
      const classes = ['option', me.doneAt >= 0 && me.answer === i ? 'mine' : '', own && !over ? 'own' : '', crossed.includes(i) && !known ? 'crossed' : '', known ? (i === right ? 'right' : 'wrong') : ''].filter(Boolean).join(' ');
      const free = !over && me.doneAt < 0 && canPick(state, human, i);
      return `<button type="button" class="${classes}" data-act="pick" value="${i}" tabindex="-1"${free ? '' : ' disabled'}><em>${four ? LETTERS[i] : i + 1}</em><span>${plain(capital(text))}${small ? `<small>${small}</small>` : ''}</span><i class="${chosen > 2 ? 'crowd' : ''}">${fans}</i></button>`;
    }).join(''));
  }

  /** Oś z czapkami tam, gdzie kto strzelił, i chorągiewką na dobrej liczbie. */
  private updateScale(state: ExamState, cast: readonly number[], human: number, known: boolean): void {
    this.scale.hidden = taskOf(state).kind !== 'number' || state.phase !== 'reveal';
    if (this.scale.hidden) return;
    const [, truth, unit, from, to] = numberOf(state);
    const at = (value: number) => (100 * (value - from)) / (to - from);
    // Czapki, które stałyby na sobie, rozsuwają się na boki, a kreska prowadzi na właściwe miejsce.
    const marks = state.players.flatMap((p, id) => (p.doneAt >= 0 ? [{ id, value: p.answer, x: at(p.answer) }] : [])).sort((a, b) => a.value - b.value);
    for (let pass = 0; pass < 60; pass++) {
      for (let i = 1; i < marks.length; i++) {
        const push = (MARK_GAP - (marks[i]!.x - marks[i - 1]!.x)) / 2;
        if (push <= 0) continue;
        marks[i - 1]!.x -= push;
        marks[i]!.x += push;
      }
      for (const mark of marks) mark.x = Math.max(-1, Math.min(101, mark.x));
    }
    const hats = marks.map(({ id, value, x }) => `<li style="left:${x.toFixed(2)}%"${known && state.players[id]!.good ? ' class="near"' : ''}><b>${written(value)}</b>${this.hat(cast, id, human)}</li>`);
    const lines = marks.map(({ value, x }) => `<line x1="${x.toFixed(2)}" y1="0" x2="${at(value).toFixed(2)}" y2="10"/>`);
    this.html(this.scale, `<ol>${hats.join('')}</ol><svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">${lines.join('')}</svg><hr>${known ? `<strong style="left:${at(truth).toFixed(2)}%">${measured(truth, unit)}</strong>` : ''}<span>${written(from)}</span><span>${written(to)}</span>`);
  }

  /** Tabliczki na ławkach: kto myśli, kto skończył, co ktoś podpowiada, a na okazaniu ile zarobił. */
  label(state: ExamState, cast: readonly number[], human: number, shown: number, where: (player: number) => Spot): void {
    const known = shown >= 0 && state.phase === 'reveal';
    const parts = state.players.map((p, id) => {
      let status = '';
      let look = '';
      if (known) {
        status = p.doneAt < 0 && !p.gained ? TEXTS.silent : signed(p.gained);
        look = p.gained > 0 ? 'yes' : p.gained < 0 ? 'no' : '';
      } else if (state.phase === 'ask' && p.card >= 0) {
        status = TEXTS.showing(LETTERS[p.card]!);
        look = 'tip';
      } else if (isOpen(state)) {
        status = p.doneAt >= 0 ? TEXTS.ready : TEXTS.thinks;
        look = p.doneAt >= 0 ? 'yes' : '';
      }
      return `<p class="plate${id === human ? ' me' : ''}"><b>${id === human ? TEXTS.you : plain(GENERALS[cast[id]!]!.name)}</b><span class="${look}">${status || '&nbsp;'}</span></p>`;
    });
    const key = parts.join('');
    if (key !== this.platesKey) {
      this.platesKey = key;
      this.plates.innerHTML = key;
    }
    const spots = state.players.map((_, id) => where(id));
    const wide = spots.reduce((least, { x }, i) => (i ? Math.min(least, x - spots[i - 1]!.x - 8) : least), 190);
    [...(this.plates.children as HTMLCollectionOf<HTMLElement>)].forEach((element, i) => {
      element.style.width = `${wide.toFixed(0)}px`;
      element.style.transform = `translate(${spots[i]!.x.toFixed(1)}px, ${spots[i]!.y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  }

  announce(text: string): void {
    if (this.big.textContent === text) return;
    this.big.textContent = text;
    this.big.classList.remove('pop');
    void this.big.offsetWidth;
    if (text) this.big.classList.add('pop');
  }
}

const lieGap = (state: ExamState): string => (taskOf(state).kind === 'lie' ? lieOf(state).truth : '');
