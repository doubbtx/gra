import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { KEYS, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canTry, cipherOf, isBusy, isFake, packed, placesOf, victimsOf } from '../sim/enigma.ts';
import type { EnigmaState, Input, Report, Try } from '../sim/types.ts';

export type Choice = { general: number; difficulty: Difficulty };
type Handlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void; onInput: (input: Partial<Input>) => void; onKey: () => void };
/** Gdzie na ekranie wisi taśma gracza: środek jej dolnego brzegu. */
type Spot = { x: number; y: number };
/** Szerokość i wysokość taśmy z próbami, w pikselach. */
export type Strips = { width: number; height: number };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz klika i wciska klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;

/** Litera na klawiszu. Minus jeden to puste miejsce. `mark` to kolor: 2 zielony, 1 żółty, 0 szary, a bez niego klawisz jest zwykły. */
const cap = (key: number, mark = -1): string => (key < 0 ? '<i class="cap none"></i>' : `<i class="cap${mark < 0 ? '' : ` m${mark}`}">${KEYS[key]}</i>`);
/** Próba z kolorami na literach: tak widzi ją tylko ten, kto ją nadał. */
const lit = (t: Try): string => t.keys.map((key, i) => cap(key, t.marks[i])).join('');
/** Odpowiedź maszyny: pełne kropki to litery na swoim miejscu, a puste są w szyfrze, ale gdzie indziej. */
const pegs = ({ good, placed }: Report, places: number): string =>
  `<span class="pegs${places > 4 ? ' five' : ''}" role="img" aria-label="${placed} ${TEXTS.placed}, ${good - placed} ${TEXTS.loose}">${Array.from({ length: places }, (_, i) => `<b class="${i < placed ? 'full' : i < good ? 'ring' : ''}"></b>`).join('')}</span>`;

/** Panel menu, pasek z punktami, taśmy z próbami nad generałami i własna maszyna na dole. */
export class Hud {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly desk: HTMLElement;
  private readonly strips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private readonly handlers: Handlers;
  private noteTimer = 0;
  private chipsKey = '';
  private deskKey = '';
  private stripsKey = '';
  /** Próba, którą gracz właśnie układa, i to, czy ma być fałszywa. */
  private draft: number[] = [];
  /** Dla którego szyfru są okienka i skreślenia. */
  private drawn = -1;
  private lying = false;
  /** Litery, które gracz sam skreślił. To tylko jego notatki. */
  private struck = new Set<number>();
  private human = 0;
  private state: EnigmaState | null = null;
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], handlers: Handlers) {
    this.choice = choice;
    this.hats = hats;
    this.handlers = handlers;
    root.innerHTML = `
      <div class="strips"></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <section class="desk" hidden></section>
      <div class="big" aria-live="assertive"></div>
      <p class="note" aria-live="polite"></p>
      <section class="panel"><div class="inside"></div></section>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.panel = find('.panel');
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.desk = find('.desk');
    this.strips = find('.strips');
    this.big = find('.big');
    this.note = find('.note');
    // Kliknięty klawisz nie zabiera klawiatury, więc Enter dalej nadaje.
    this.desk.addEventListener('pointerdown', (e) => e.preventDefault());
    this.desk.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const key = (e.target as Element).closest<HTMLButtonElement>('button[data-act="key"]');
      if (!key) return;
      const letter = Number(key.value);
      if (!this.struck.delete(letter)) this.struck.add(letter);
    });
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'play') handlers.onPlay();
      if (act === 'menu') handlers.onMenu();
      if (act === 'leave') handlers.onLeave();
      if (act === 'resume') handlers.onResume();
      if (act === 'key') this.type(Number(button!.value));
      if (act === 'slot') this.clear(Number(button!.value));
      if (act === 'send') this.send();
      if (act === 'lie') this.lie();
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

  private static ranking(state: EnigmaState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: EnigmaState, cast: readonly number[], human: number): void {
    const { places, order } = Hud.ranking(state);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? TEXTS.draw : winners[0] === human ? TEXTS.youWin : TEXTS.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const p = state.players[id]!;
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}${id === human ? ` (${TEXTS.you})` : ''}</td>
        <td>${p.solved}</td><td>${p.fooled}</td><td>${p.duped}</td><td><b>${p.points}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!, state.players[human]!.points)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.columns.solved}</th><th>${TEXTS.columns.fooled}</th><th>${TEXTS.columns.duped}</th><th>${TEXTS.columns.points}</th></tr></thead>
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
    this.desk.hidden = true;
    this.strips.innerHTML = '';
    this.announce('');
    this.tell('');
    this.chipsKey = this.deskKey = this.stripsKey = '';
    this.fresh();
    this.state = null;
    this.drawn = -1;
  }

  private fresh(): void {
    this.draft = Array<number>(this.state ? cipherOf(this.state).places : 0).fill(-1);
    this.lying = false;
    this.struck.clear();
  }

  update(state: EnigmaState, cast: readonly number[], human: number): void {
    this.state = state;
    // Stan to ciągle ten sam obiekt, więc numer szyfru trzeba pamiętać osobno.
    if (state.round !== this.drawn || state.phase === 'countdown') {
      this.drawn = state.round;
      this.fresh();
    }
    this.human = human;
    const cracking = state.phase === 'crack';
    const seconds = cracking ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : 0;
    const clock = cracking ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : `${state.round + 1}/${RULES.ciphers.length}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', cracking && seconds <= 10);
    if (state.players[human]!.fakes < 1) this.lying = false;
    if (state.phase === 'countdown') this.announce(String(Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND)));
    else this.announce(state.phase === 'ready' ? TEXTS.round(state.round + 1) : '', state.phase === 'ready' ? TEXTS.cipher(cipherOf(state)) : '');
    this.updateChips(state, cast, human);
    this.updateDesk(state, human);
  }

  private updateChips(state: EnigmaState, cast: readonly number[], human: number): void {
    // Punkty za szyfr wchodzą dopiero wtedy, gdy na taśmach widać, za co.
    const early = state.phase === 'reveal' && state.tick < state.phaseAt + RULES.pointsAt;
    const points = state.players.map((p) => p.points - (early ? p.gained : 0));
    const order = points.map((_, id) => id).sort((a, b) => points[b]! - points[a]! || a - b);
    const key = order.map((id) => `${id}:${points[id]}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, points[id]!, id === human)).join('');
  }

  /** Własna maszyna: moje próby, okienka z literami i klawisze. Podczas okazania stoi tu złamany szyfr. */
  private updateDesk(state: EnigmaState, human: number): void {
    const me = state.players[human]!;
    const wait = Math.max(0, Math.ceil((me.readyAt - state.tick) / TICKS_PER_SECOND));
    const reveal = state.phase === 'reveal' || state.phase === 'over';
    const lies = state.tick >= state.phaseAt + RULES.liesAt;
    const key = `${state.phase}${state.round}/${me.tries.length}/${me.cracked}/${me.left}/${me.fakes}/${this.draft}/${this.lying}/${[...this.struck]}/${state.phase === 'crack' ? wait : ''}${reveal && lies}`;
    if (key === this.deskKey) return;
    this.deskKey = key;
    this.desk.hidden = state.phase === 'countdown';
    if (this.desk.hidden) return;
    this.desk.classList.toggle('open', reveal);
    if (reveal) {
      const solved = state.players.filter((p) => p.cracked).length;
      const honest = !state.players.some((p) => p.tries.some(isFake));
      this.desk.innerHTML = `<p>${TEXTS.codeWas}</p><div class="code">${state.code.map((key) => cap(key, 2)).join('')}</div><p>${TEXTS.solvedBy(solved)}${lies && honest ? `. ${TEXTS.noLies}` : ''}</p>`;
      return;
    }
    const { places, keys } = cipherOf(state);
    const busy = isBusy(me);
    const ready = canTry(state, me) && !this.draft.includes(-1);
    const status = me.cracked ? TEXTS.crackedAs(me.cracked) : !me.left ? TEXTS.outOf : wait && state.phase === 'crack' ? (me.sick && !state.round && !me.tries.length ? TEXTS.sick(wait) : TEXTS.spinning(wait)) : me.tip >= 0 ? TEXTS.tip(me.tip) : TEXTS.left(me.left);
    const row = (t: Try) => `<li>${lit(t)}${isFake(t) ? `<em>${TEXTS.othersSee} ${pegs(t.shown, places)}</em>` : ''}</li>`;
    // Klawisz pamięta najlepszą odpowiedź, jaką dostała ta litera.
    const known = Array<number>(keys).fill(-1);
    for (const t of me.tries) t.keys.forEach((letter, i) => (known[letter] = Math.max(known[letter]!, t.marks[i]!)));
    const letters = Array.from({ length: keys }, (_, letter) => {
      const off = this.struck.has(letter) || letter === me.tip || !known[letter];
      return `<button type="button" class="key${off ? ' off' : known[letter]! > 0 ? ` m${known[letter]}` : ''}" data-act="key" value="${letter}"${busy ? '' : ' disabled'}>${KEYS[letter]}</button>`;
    }).join('');
    this.desk.innerHTML = `
      <div class="mine"><ol>${me.tries.map(row).join('') || `<li class="hint">${TEXTS.empty}</li>`}</ol></div>
      <div class="machine"><p class="status${me.cracked ? ' won' : ''}">${status}</p>
        <div class="slots">${this.draft.map((letter, i) => `<button type="button" class="slot${letter < 0 ? '' : ' set'}" data-act="slot" value="${i}"${busy ? '' : ' disabled'}>${KEYS[letter] ?? ''}</button>`).join('')}
          <button type="button" class="send" data-act="send"${ready ? '' : ' disabled'}>${TEXTS.send}</button></div>
        <div class="keys">${letters}</div></div>
      <div class="side"><button type="button" class="lie" data-act="lie" aria-pressed="${this.lying}"${me.fakes > 0 && busy ? '' : ' disabled'}><kbd>Spacja</kbd><span>${me.fakes < 1 ? TEXTS.fakeGone : this.lying ? TEXTS.fakeOn : TEXTS.fake}</span></button>
        <p><i class="cap m2"></i><span class="pegs one"><b class="full"></b></span>${TEXTS.placed}</p><p><i class="cap m1"></i><span class="pegs one"><b class="ring"></b></span>${TEXTS.loose}</p><p class="tiny">${TEXTS.strike}</p></div>`;
  }

  private get busy(): boolean {
    const { state } = this;
    return !!state && (state.phase === 'ready' || state.phase === 'crack') && isBusy(state.players[this.human]!);
  }

  type(letter: number): void {
    const free = this.draft.indexOf(-1);
    if (!this.busy || free < 0 || letter >= cipherOf(this.state!).keys) return;
    this.draft[free] = letter;
    this.handlers.onKey();
  }

  private clear(slot: number): void {
    if (this.busy) this.draft[slot] = -1;
  }

  erase(): void {
    for (let slot = this.draft.length - 1; slot >= 0; slot--) if (this.draft[slot]! >= 0) return this.clear(slot);
  }

  send(): void {
    const { state } = this;
    if (!state || !canTry(state, state.players[this.human]!) || this.draft.includes(-1)) return;
    this.handlers.onInput({ send: true, value: packed(this.draft, this.lying) });
    this.draft.fill(-1);
    this.lying = false;
  }

  lie(): void {
    if (this.busy && this.state!.players[this.human]!.fakes > 0) this.lying = !this.lying;
  }

  /** Taśmy z próbami nad generałami. `where` mówi, gdzie na ekranie jest czyja. */
  label(state: EnigmaState, cast: readonly number[], human: number, { width, height }: Strips, where: (player: number) => Spot): void {
    const reveal = state.phase === 'reveal' || state.phase === 'over';
    const since = state.phase === 'over' ? Infinity : state.tick - state.phaseAt;
    const lies = reveal && since >= RULES.liesAt;
    const paid = reveal && since >= RULES.pointsAt;
    const { places } = cipherOf(state);
    const key = `${state.phase}${state.round}/${state.players.map((p) => `${p.tries.length}${p.cracked}`).join()}/${lies}${paid}/${width}x${height}`;
    if (key !== this.stripsKey) {
      this.stripsKey = key;
      this.strips.style.cssText = `--w:${width}px;--h:${height}px;--t:${Math.floor(Math.min((width - 24) / (places + (places > 4 ? 1.25 : 1)), (height - 34) / RULES.tries - 4))}px`;
      this.strips.innerHTML = state.phase === 'countdown' ? '' : state.players.map((p, id) => {
        const own = id === human;
        const lines = Array.from({ length: p.tries.length + p.left }, (_, i) => {
          const t = p.tries[i];
          if (!t) return '<li></li>';
          // Kto złamał szyfr, tego ostatniej próby nie widać aż do okazania.
          const secret = !own && !reveal && t.truth.placed === places;
          const caught = lies && isFake(t);
          return `<li class="${caught ? 'caught' : ''}${i === p.tries.length - 1 && !reveal ? ' fresh' : ''}">${secret ? t.keys.map(() => cap(-1)).join('') : own || reveal ? lit(t) : t.keys.map((key) => cap(key)).join('')}${pegs(own || caught ? t.truth : t.shown, places)}</li>`;
        }).join('');
        const fooled = lies ? victimsOf(state, id) : [];
        const badge = paid ? `<strong>${TEXTS.gain(p.gained)}</strong>` : p.cracked ? (width > 110 ? TEXTS.strip.cracked(p.cracked) : `${p.cracked}.`) : lies && width > 110 && p.tries.some(isFake) ? TEXTS.strip.lie : !p.left && !reveal ? TEXTS.strip.out : '';
        const hats = fooled.map((victim) => `<img src="${this.hats[cast[victim]!]}" alt="${plain(GENERALS[cast[victim]!]!.name)}" width="36" height="27">`).join('');
        return `<section class="strip${own ? ' me' : ''}${p.cracked ? ' won' : !p.left ? ' out' : ''}" data-id="${id}"><h3><span>${own ? TEXTS.you : plain(GENERALS[cast[id]!]!.name)}</span><small>${badge}</small></h3><ol>${lines}</ol>${hats ? `<p class="fooled">${hats}</p>` : ''}</section>`;
      }).join('');
    }
    for (const element of this.strips.children as HTMLCollectionOf<HTMLElement>) {
      const { x, y } = where(Number(element.dataset.id));
      element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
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
