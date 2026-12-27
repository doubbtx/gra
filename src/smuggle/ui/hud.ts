import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { plain } from '../../ui/plain.ts';
import { ITEMS, RULES, TICKS_PER_SECOND, type Item } from '../data/rules.ts';
import { ITEM_TEXTS, ORDER_TEXTS, TEXTS } from '../data/texts.ts';
import { canChoose, flowOf, isOut, NOBODY, openersOf, opensAt, orderOf, placesOf, rattles, ratesOf, shownMoney, weightOf } from '../sim/smuggle.ts';
import type { Input, SmuggleState } from '../sim/types.ts';

export type Choice = { general: number; difficulty: Difficulty };
type Handlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void; onInput: (input: Partial<Input>) => void };
type Spot = { x: number; y: number };
/** Zdjęcia skarpet, bimbru i podpuchy na karty i do historii. */
export type Icons = Readonly<Record<Item, string>>;

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz klika i wciska klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;

/** Panel menu, pasek z pieniędzmi, rozkaz dnia, karty do pakowania i tabliczki pod walizkami. */
export class Hud {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly order: HTMLElement;
  private readonly desk: HTMLElement;
  private readonly plates: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private readonly icons: Icons;
  private readonly handlers: Handlers;
  private noteTimer = 0;
  private chipsKey = '';
  private orderKey = '';
  private deskKey = '';
  private platesKey = '';
  /** Czy następne kliknięcie w walizkę wyśle do niej psa. */
  private leash = false;
  private human = 0;
  private state: SmuggleState | null = null;
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], icons: Icons, handlers: Handlers) {
    this.choice = choice;
    this.hats = hats;
    this.icons = icons;
    this.handlers = handlers;
    root.innerHTML = `
      <div class="plates"></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <section class="order" hidden></section>
      <section class="desk" hidden></section>
      <div class="big" aria-live="assertive"></div>
      <p class="note" aria-live="polite"></p>
      <section class="panel"><div class="inside"></div></section>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.panel = find('.panel');
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.order = find('.order');
    this.desk = find('.desk');
    this.plates = find('.plates');
    this.big = find('.big');
    this.note = find('.note');
    // Kliknięta karta nie zabiera klawiatury, więc spacja dalej woła psa.
    for (const part of [this.desk, this.plates]) part.addEventListener('pointerdown', (e) => e.preventDefault());
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'play') handlers.onPlay();
      if (act === 'menu') handlers.onMenu();
      if (act === 'leave') handlers.onLeave();
      if (act === 'resume') handlers.onResume();
      if (act === 'pack') handlers.onInput({ pack: true, item: Number(button!.value) });
      if (act === 'open') this.choose(Number(button!.value));
      if (act === 'dog') this.whistle();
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
        <td>${p.smuggled}</td><td>${p.found}</td><td>${p.fooled}</td><td><b>${TEXTS.money(p.money)}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!, state.players[human]!.money)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.columns.smuggled}</th><th>${TEXTS.columns.found}</th><th>${TEXTS.columns.fooled}</th><th>${TEXTS.columns.money}</th></tr></thead>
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
    this.desk.hidden = this.order.hidden = true;
    this.plates.innerHTML = '';
    this.announce('');
    this.tell('');
    this.chipsKey = this.orderKey = this.deskKey = this.platesKey = '';
    this.leash = false;
    this.state = null;
  }

  update(state: SmuggleState, cast: readonly number[], human: number): void {
    this.state = state;
    this.human = human;
    const choosing = state.phase === 'pack' || canChoose(state);
    const seconds = choosing ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : 0;
    const clock = choosing ? `0:${String(seconds).padStart(2, '0')}` : `${state.round + 1}/${RULES.rounds}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', choosing && seconds <= 4);
    if (!canChoose(state) || state.players[human]!.dogs < 1) this.leash = false;
    this.updateChips(state, cast, human);
    this.updateOrder(state);
    this.updateDesk(state, cast, human);
  }

  private updateChips(state: SmuggleState, cast: readonly number[], human: number): void {
    const money = state.players.map((_, id) => shownMoney(state, id));
    const order = money.map((_, id) => id).sort((a, b) => money[b]! - money[a]! || a - b);
    const key = order.map((id) => `${id}:${money[id]}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => {
      const name = plain(GENERALS[cast[id]!]!.name);
      return `<li${id === human ? ' class="me"' : ''} title="${name}"><img src="${this.hats[cast[id]!]}" alt="${name}" width="44" height="33"><b>${money[id]! < 0 ? '−' : ''}${Math.abs(money[id]!)}</b></li>`;
    }).join('');
  }

  /** Rozkaz dnia nad generałami: który kurs i co się w nim zmienia. */
  private updateOrder(state: SmuggleState): void {
    const shown = state.phase !== 'countdown' && state.phase !== 'over';
    const key = shown ? orderOf(state) : '';
    if (key === this.orderKey) return;
    this.orderKey = key;
    this.order.hidden = !shown;
    if (!shown) return;
    const { name, how } = ORDER_TEXTS[orderOf(state)];
    this.order.innerHTML = `<p>${TEXTS.round(state.round + 1, RULES.rounds)}</p><h2>${name}</h2><p>${how}</p>`;
    this.order.classList.remove('pop');
    void this.order.offsetWidth;
    this.order.classList.add('pop');
  }

  private updateDesk(state: SmuggleState, cast: readonly number[], human: number): void {
    const me = state.players[human]!;
    const packing = state.phase === 'pack';
    const open = packing || canChoose(state);
    const key = open ? `${state.phase}${state.round}/${me.item}/${me.open}/${me.dogs}/${this.leash}/${me.sick}` : '';
    if (key === this.deskKey) return;
    this.deskKey = key;
    this.desk.hidden = !open;
    if (!open) return;
    if (isOut(state, me)) this.desk.innerHTML = `<h2>${TEXTS.sick}</h2>`;
    else this.desk.innerHTML = packing ? this.cards(state, human) : this.decision(state, cast, human);
  }

  private cards(state: SmuggleState, human: number): string {
    const me = state.players[human]!;
    const rates = ratesOf(state);
    const cards = ITEMS.map((item, i) => {
      const { name, how } = ITEM_TEXTS[item];
      const pay = rates[item] - (me.lined && item === 'socks' ? RULES.lined.socks : 0);
      return `<button type="button" class="card" data-act="pack" value="${i}" aria-pressed="${me.item === i}"><em>${i + 1}</em><img src="${this.icons[item]}" alt="" width="150" height="110"><span><b>${name}</b><small>${how(pay)}</small></span><i>${TEXTS.kilos(me.kilos[i]!)}</i></button>`;
    }).join('');
    return `<h2>${me.item < 0 ? TEXTS.packTitle : TEXTS.packed}</h2><div class="cards">${cards}</div>`;
  }

  private decision(state: SmuggleState, cast: readonly number[], human: number): string {
    const me = state.players[human]!;
    const title = this.leash ? TEXTS.dogWhere : me.open < 0 ? TEXTS.chooseTitle : me.open === NOBODY ? TEXTS.chosenNone : TEXTS.chosen(plain(GENERALS[cast[me.open]!]!.name));
    return `<h2>${title}</h2><div class="choices">
      <button type="button" class="pill" data-act="open" value="${NOBODY}" aria-pressed="${me.open === NOBODY}"><kbd>0</kbd>${TEXTS.shut}</button>
      <button type="button" class="pill" data-act="dog" aria-pressed="${this.leash}"${me.dogs > 0 ? '' : ' disabled'}><kbd>Spacja</kbd>${me.dogs > 0 ? TEXTS.dog : TEXTS.dogGone}</button></div>`;
  }

  /** Klawisz z cyfrą: w czasie pakowania rzecz do walizki, a potem numer generała w rzędzie. */
  digit(n: number): void {
    const { state } = this;
    if (state?.phase === 'pack' && n >= 1 && n <= ITEMS.length) this.handlers.onInput({ pack: true, item: n - 1 });
    if (state && canChoose(state)) this.choose(n ? n - 1 : NOBODY);
  }

  whistle(): void {
    const { state } = this;
    if (state && canChoose(state) && state.players[this.human]!.dogs > 0) this.leash = !this.leash;
  }

  private choose(whom: number): void {
    const { state } = this;
    if (!state || !canChoose(state) || whom === this.human || !(whom in state.players || whom === NOBODY)) return;
    if (this.leash && whom !== NOBODY) {
      this.leash = false;
      this.handlers.onInput({ sniff: true, nose: whom });
    } else this.handlers.onInput({ open: true, whom });
  }

  /** Tabliczki na przodzie taśmy. `where` mówi, gdzie na ekranie jest czyja walizka, a `gap`, ile jest na nią miejsca. */
  label(state: SmuggleState, cast: readonly number[], human: number, gap: number, where: (player: number) => Spot): void {
    const reveal = state.phase === 'reveal' || state.phase === 'over';
    const control = state.phase === 'control';
    const choosing = canChoose(state);
    const me = state.players[human]!;
    const opened = (id: number) => state.phase === 'over' || (reveal && state.tick >= opensAt(state, id));
    const total = state.phase === 'reveal' && state.tick > state.phaseEndsAt - RULES.revealEnd * 0.7;
    const count = Math.floor((state.tick - state.phaseAt) / 6);
    const key = `${state.phase}${state.round}${choosing}${this.leash}${reveal ? state.players.map((_, id) => opened(id)).join() + count : ''}${state.players.map((p) => `${p.item >= 0}${p.open < 0 ? 0 : 1}${p.sniff}`).join()}${me.item}/${me.open}`;
    if (key !== this.platesKey) {
      this.platesKey = key;
      const hat = (id: number) => `<img src="${this.hats[cast[id]!]}" alt="${plain(GENERALS[cast[id]!]!.name)}" width="36" height="27">`;
      const icon = (item: number, big = false) => `<img${big ? ' class="big-icon"' : ''} src="${this.icons[ITEMS[item]!]}" alt="${ITEM_TEXTS[ITEMS[item]!].name}" title="${ITEM_TEXTS[ITEMS[item]!].name}" width="42" height="31">`;
      const plate = (id: number) => {
        const p = state.players[id]!;
        const own = id === human;
        const sniffed = control && me.sniff === id;
        // Co jest w walizce, wie właściciel, ten, kto wysłał psa, a po otwarciu wszyscy.
        const known = (opened(id) || own || sniffed) && p.item >= 0;
        const noise = !(control || reveal) || !ratesOf(state).loud ? '<b>?</b>' : rattles(state, id) ? `<span class="loud">${TEXTS.rattles}</span>` : `<span>${TEXTS.silent}</span>`;
        const inside = known ? icon(p.item, true) : noise;
        const weight = control || reveal ? `<p class="weight"><b>${TEXTS.kilos(weightOf(p))}</b></p>` : `<p class="weight"><span>${state.phase === 'pack' ? (p.item >= 0 || isOut(state, p) ? TEXTS.ready : `${TEXTS.packing}…`) : ''}</span></p>`;
        const visitors = reveal ? openersOf(state, id) : [];
        const dogs = control ? state.players.flatMap((q, by) => (q.sniff === id ? [by] : [])) : [];
        const crowd = visitors.length || dogs.length ? `<p class="visitors${dogs.length ? ' dogs' : ''}">${(dogs.length ? dogs : visitors).map(hat).join('')}</p>` : '';
        const past = (reveal ? p.history.slice(0, -1) : p.history).map((item) => icon(item)).join('');
        // Najpierw widać, co skąd przyszło, a na koniec kursu, ile z tego wyszło razem.
        const fresh = (owner: number) => (state.phase === 'reveal' && owner in state.players && opened(owner) && state.tick - opensAt(state, owner) < 100 ? flowOf(state, owner).filter((f) => f.player === id).map((f) => f.money) : []);
        const cash = (total ? [p.gained] : [...fresh(id), ...fresh(p.open)]).map((money) => `<strong class="${money < 0 ? 'minus' : money ? 'plus' : 'zero'}">${TEXTS.gain(money)}</strong>`).join('');
        const classes = ['plate', own ? 'me' : '', me.open === id && (control || reveal) ? 'picked' : '', control && p.open >= 0 ? 'decided' : '', choosing && this.leash && !own ? 'leash' : '', opened(id) ? ITEMS[Math.max(0, p.item)] : ''].filter(Boolean).join(' ');
        return `<button type="button" class="${classes}" data-act="open" data-id="${id}" value="${id}"${choosing && !own && !isOut(state, me) ? '' : ' disabled'}>
          ${cash ? `<span class="cash">${cash}</span>` : ''}${crowd}<p class="name"><em>${id + 1}</em>${own ? TEXTS.you : plain(GENERALS[cast[id]!]!.name)}</p>
          ${weight}<p class="inside-it">${inside}</p><p class="past">${past}</p></button>`;
      };
      this.plates.innerHTML = state.phase === 'countdown' ? '' : state.players.map((_, id) => plate(id)).join('');
      this.plates.style.setProperty('--gap', `${Math.floor(gap - 8)}px`);
    }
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
