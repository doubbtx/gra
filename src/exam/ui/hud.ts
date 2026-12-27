import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { TAILS } from '../../dictation/data/spelling.ts';
import { plain } from '../../ui/plain.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { answersOf, canPick, canShow, crossedOf, isOpen, lieOf, numberOf, placesOf, questionOf, rightOf, taskOf } from '../sim/exam.ts';
import type { ExamState } from '../sim/types.ts';

export type Choice = { general: number; difficulty: Difficulty };
type Handlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void; onPick: (index: number) => void; onSend: () => void; onLetter: (letter: string) => void; onSound: () => boolean };
type Spot = { x: number; y: number };
/** `board` to miejsce na tablicę, `shown` mówi, od ilu ticków widać dobrą odpowiedź, a `text` to, co gracz właśnie pisze. */
type View = { board: { top: number; height: number }; shown: number; text: string; refused: boolean };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Tyle procent osi zajmuje jedna czapka z liczbą. */
const MARK_GAP = 10;
const LETTERS = ['A', 'B', 'C', 'D'];
/** Pod koniec gry gracz klika i pisze. Bez tej przerwy zamknąłby wyniki, zanim ktoś je zobaczy. */
const RESULTS_LOCK_MS = 1000;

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
  private readonly panel: HTMLElement;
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
  private readonly cards: HTMLElement;
  private readonly time: HTMLElement;
  private readonly plates: HTMLElement;
  private readonly big: HTMLElement;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private chipsKey = '';
  private platesKey = '';
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], handlers: Handlers) {
    this.choice = choice;
    this.hats = hats;
    root.innerHTML = `
      <div class="plates"></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <section class="board" hidden>
        <p class="top"><span class="task"></span><b class="worth"></b></p>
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
      <div class="big" aria-live="assertive"></div>
      <section class="panel"><div class="inside"></div></section>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.field = root.querySelector<HTMLInputElement>('.field')!;
    this.slider = root.querySelector<HTMLInputElement>('.slider')!;
    this.panel = find('.panel');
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
    this.cards = find('.cards');
    this.time = find('.time');
    this.plates = find('.plates');
    this.big = find('.big');
    // Kliknięcie obok pola nie zabiera mu klawiatury.
    this.board.addEventListener('pointerdown', (e) => e.target !== this.field && e.target !== this.slider && e.preventDefault());
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'play') handlers.onPlay();
      if (act === 'menu') handlers.onMenu();
      if (act === 'leave') handlers.onLeave();
      if (act === 'resume') handlers.onResume();
      if (act === 'pick') handlers.onPick(Number(button!.value));
      if (act === 'send') handlers.onSend();
      if (act === 'letter') handlers.onLetter(button!.value);
      if (act === 'sound') button!.textContent = handlers.onSound() ? TEXTS.soundOff : TEXTS.soundOn;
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

  /** `live` mówi, że to partia przez internet, która trwa dalej. Litery służą do pisania, więc dźwięk wyłącza się tutaj. */
  showPause(live: boolean, sound: boolean): void {
    this.open(`<h1>${live ? COMMON.live : TEXTS.paused}</h1>${live ? `<p>${COMMON.liveLead}</p>` : ''}
      <button type="button" class="main" data-act="resume">${TEXTS.resume}</button>
      <button type="button" class="second" data-act="sound">${sound ? TEXTS.soundOff : TEXTS.soundOn}</button>
      ${this.linked ? `<button type="button" class="second" data-act="leave">${TEXTS.giveUp}</button>` : `<button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}`);
  }

  private static ranking(state: ExamState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: ExamState, cast: readonly number[], human: number): void {
    const { places, order } = Hud.ranking(state);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? TEXTS.draw : winners[0] === human ? TEXTS.youWin : TEXTS.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const p = state.players[id]!;
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}${id === human ? ` (${TEXTS.you})` : ''}</td>
        <td>${p.hits}</td><td>${p.misses}</td><td>${p.fooled}</td><td><b>${p.points}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!, state.players[human]!.points)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.columns.hits}</th><th>${TEXTS.columns.misses}</th><th>${TEXTS.columns.fooled}</th><th>${TEXTS.columns.points}</th></tr></thead>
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
    this.board.hidden = true;
    this.plates.innerHTML = '';
    this.announce('');
    this.chipsKey = this.platesKey = '';
  }

  update(state: ExamState, cast: readonly number[], human: number, view: View): void {
    const open = isOpen(state);
    const left = state.phaseEndsAt - state.tick;
    const seconds = Math.ceil(left / TICKS_PER_SECOND);
    set(this.clock, open ? `0:${String(seconds).padStart(2, '0')}` : `${state.round + 1}/${RULES.tasks.length}`);
    this.clock.classList.toggle('late', open && seconds <= 5);
    this.updateChips(state, cast, human, view.shown);
    this.updateBoard(state, cast, human, view);
    // Kreska pod pytaniem ściera się razem z czasem.
    const whole = state.phase === 'vote' ? RULES.voteTicks : RULES.askTicks[taskOf(state).kind];
    this.time.style.transform = `scaleX(${open ? Math.max(0, Math.min(1, left / whole)).toFixed(4) : 0})`;
    this.time.classList.toggle('late', open && seconds <= 5);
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
      const name = plain(GENERALS[cast[id]!]!.name);
      const p = state.players[id]!;
      const classes = [id === human ? 'me' : '', open && p.doneAt >= 0 ? 'handed' : '', p.gift ? 'gift' : ''].filter(Boolean).join(' ');
      return `<li${classes ? ` class="${classes}"` : ''} title="${name}"><img src="${this.hats[cast[id]!]}" alt="${name}" width="44" height="33"><b>${p.points}</b></li>`;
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
    this.cards.hidden = !showing;
    let hint = '';
    if (phase === 'ready') hint = TEXTS.about[kind];
    else if (phase === 'vote' && me.doneAt < 0) hint = TEXTS.vote;
    else if (phase === 'ask' && view.refused && me.doneAt < 0) hint = TEXTS.tooTrue;
    else if (showing) hint = TEXTS.show;
    else if (me.card >= 0 && phase === 'ask') hint = TEXTS.shown(LETTERS[me.card]!);
    else if (isOpen(state) && me.doneAt >= 0) hint = TEXTS.waiting;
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
