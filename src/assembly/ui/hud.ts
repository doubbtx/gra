import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { benchHeight } from '../data/look.ts';
import { GUN_NAMES, TYPES } from '../data/parts.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { angleFor, BULLET, isAlive, isArmed, isBuilding, isDark, isHidden, isWhole, moveOf, placesOf, slideAt, twistOf } from '../sim/assembly.ts';
import type { AssemblyState, GameEvent } from '../sim/types.ts';
import { adviceFor, stepsOf } from './guide.ts';
import type { Drawing, Spot } from './world.ts';

export type Choice = { general: number; difficulty: Difficulty };
type Handlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz klika i wciska klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;
/** Tyle trzyma się na ekranie wiadomość o tym, co się właśnie stało. */
const NEWS_TICKS = 150;
const RING = 2 * Math.PI * 52;
/** Kłąb plamy, w promieniach. */
const BLOT = [[0, 0, 1], [0.75, 0.3, 0.55], [-0.7, 0.35, 0.6], [0.2, -0.8, 0.5], [-0.35, 0.85, 0.45], [1.25, -0.35, 0.16], [-1.2, -0.5, 0.2]] as const;

/** Panel menu, pasek z punktami, instrukcja, podpisy nad generałami i wskazówki przy mocowaniu. */
export class Hud {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly tags: HTMLElement;
  private readonly paper: HTMLElement;
  private readonly gauge: HTMLElement;
  private readonly steps: HTMLElement;
  private readonly name: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly keys: HTMLElement;
  private readonly slam: HTMLElement;
  private readonly fist: HTMLElement;
  private readonly air: HTMLElement;
  private readonly breath: HTMLElement;
  private readonly alarm: HTMLElement;
  private readonly blind: HTMLElement;
  private readonly cross: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly root: HTMLElement;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private tagsKey = '';
  private paperKey = '';
  private gaugeKey = '';
  private stepsKey = '';
  private news = { text: '', until: 0 };
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], handlers: Handlers) {
    this.root = root;
    this.choice = choice;
    this.hats = hats;
    root.innerHTML = `
      <div class="tags"></div>
      <div class="gauge" hidden></div>
      <figure class="paper" hidden></figure>
      <p class="hint" aria-live="polite"></p>
      <div class="steps" hidden><b></b><ol></ol></div>
      <p class="name" hidden></p>
      <div class="keys" hidden><p class="slam"><kbd>F</kbd><span></span></p><p class="air"><kbd>Spacja</kbd><span>${TEXTS.air}</span><i><b></b></i></p></div>
      <div class="blind" hidden><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M22 88 Q8 74 30 72 T72 60 Q96 54 70 50 T28 42 Q4 38 30 32 T74 20 Q90 12 66 10" /></svg><p>${TEXTS.blind}</p></div>
      <p class="alarm" role="alert" hidden></p>
      <i class="cross" hidden></i>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note" aria-live="polite"></p>
      <section class="panel"><div class="inside"></div></section>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.panel = find('.panel');
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.tags = find('.tags');
    this.paper = find('.paper');
    this.gauge = find('.gauge');
    this.steps = find('.steps');
    this.name = find('.name');
    this.hint = find('.hint');
    this.keys = find('.keys');
    this.slam = find('.slam');
    this.fist = find('.slam span');
    this.air = find('.air');
    this.breath = find('.air b');
    this.alarm = find('.alarm');
    this.blind = find('.blind');
    this.cross = find('.cross');
    this.big = find('.big');
    this.note = find('.note');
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

  private static ranking(state: AssemblyState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: AssemblyState, cast: readonly number[], human: number): void {
    const { places, order } = Hud.ranking(state);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? TEXTS.draw : winners[0] === human ? TEXTS.youWin : TEXTS.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const p = state.players[id]!;
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}${id === human ? ` (${TEXTS.you})` : ''}</td>
        <td>${p.built}</td><td>${p.shots}</td><td>${p.deaths}</td><td><b>${p.points}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!, state.players[human]!.points)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.columns.built}</th><th>${TEXTS.columns.shots}</th><th>${TEXTS.columns.deaths}</th><th>${TEXTS.columns.points}</th></tr></thead>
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
    for (const element of [this.paper, this.gauge, this.steps, this.name, this.keys, this.alarm, this.blind, this.cross]) element.hidden = true;
    this.tags.innerHTML = '';
    this.hint.textContent = '';
    this.announce('');
    this.tell('');
    this.root.classList.remove('under', 'danger');
    this.chipsKey = this.tagsKey = this.paperKey = this.gaugeKey = this.stepsKey = '';
    this.news = { text: '', until: 0 };
  }

  /** Nowy rysunek na początku rundy. Plama pojawi się na nim dopiero później. */
  draw(state: AssemblyState, { url, height, spots }: Drawing): void {
    const blots = state.stain.map((part, i) => {
      const { x, y, r } = spots[part]!;
      const drops = BLOT.map(([dx, dy, size]) => `<ellipse cx="${((x + dx * r * 0.62) * 160).toFixed(1)}" cy="${((y * height + dy * r * 0.56) * 160).toFixed(1)}" rx="${(r * size * 112).toFixed(1)}" ry="${(r * size * 100).toFixed(1)}" />`).join('');
      return `<g fill="${i ? '#7f7a2c' : '#8a8433'}">${drops}</g>`;
    }).join('');
    const gun = GUN_NAMES[state.parts[0]!.variant]!;
    this.paper.innerHTML = `<figcaption><b>${gun}</b><small>${TEXTS.remember}</small></figcaption><div class="sheet"><img src="${url}" alt="${TEXTS.paper}: ${gun}" width="880" height="${Math.round(880 * height)}"><svg class="stain" viewBox="0 0 160 ${(160 * height).toFixed(1)}" aria-hidden="true">${blots}</svg></div>`;
  }

  /** Co się stało, po ludzku, na dwie sekundy nad płachtą. */
  onEvents(events: readonly GameEvent[], state: AssemblyState, cast: readonly number[], human: number): void {
    const name = (id: number) => GENERALS[cast[id]!]!.name;
    for (const e of events) {
      let text = '';
      if (e.type === 'clank' && e.player === human) text = this.advice(state, human) || TEXTS.hints.clank;
      if (e.type === 'work' && !e.good && e.player === human && moveOf(state.parts[e.part]!) === 'fist') text = TEXTS.hints.ouch;
      if (e.type === 'shot' && e.player === human) text = e.hit ? TEXTS.shotYou(name(e.at)) : TEXTS.missed;
      if (e.type === 'shot' && e.hit && e.at === human) text = TEXTS.shotBy(name(e.player));
      if (e.type === 'burst' && e.player === human) text = TEXTS.burstYou;
      if (e.type === 'wasted' && e.player === human) text = TEXTS.wastedYou;
      if (e.type === 'armed' && e.player !== human && isBuilding(state.players[human]!) && state.players.filter((p) => p.armedAt >= 0).length === 1) text = TEXTS.rush(name(e.player), Math.round((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND));
      if (e.type === 'table') text = TEXTS.table;
      if (e.type === 'slam' && e.player !== human && isBuilding(state.players[human]!) && state.players[human]!.readyAt > state.tick + 30) text = TEXTS.hints.shaken;
      if (e.type === 'show' || e.type === 'tally') this.news.until = 0;
      if (text) this.news = { text, until: state.tick + (e.type === 'clank' || e.type === 'work' ? 45 : NEWS_TICKS) };
    }
  }

  update(state: AssemblyState, cast: readonly number[], human: number): void {
    const { width, height } = { width: innerWidth, height: innerHeight };
    const bench = benchHeight(width, height);
    const p = state.players[human]!;
    const building = state.phase === 'build';
    const seconds = building ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : 0;
    const clock = building ? `0:${String(seconds).padStart(2, '0')}` : `${state.round + 1}/${RULES.rounds.length}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', building && seconds <= 10);
    this.root.style.setProperty('--bench', `${bench}px`);
    this.root.classList.toggle('under', building && p.down > 4);
    this.root.classList.toggle('dark', isDark(state));
    this.root.classList.toggle('tallying', state.phase === 'tally');

    const twist = twistOf(state);
    const since = state.tick - state.phaseAt;
    if (state.phase === 'countdown') this.announce(String(Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND)));
    else if (building && since < 50) this.announce(TEXTS.build);
    else if (state.phase === 'tally') this.announce(TEXTS.left(state.players.filter(isAlive).length), p.gained ? TEXTS.gain(p.gained) : '');
    else this.announce('');

    const mine = building && isBuilding(p);
    const paper = `${state.phase}${state.round}${mine}`;
    if (paper !== this.paperKey) {
      this.paperKey = paper;
      this.paper.hidden = !(state.phase === 'show' || mine);
      this.paper.classList.toggle('big-sheet', state.phase === 'show');
      this.paper.classList.toggle('flipped', state.phase !== 'show' && twist === 'flipped');
      this.paper.querySelector('.round')?.remove();
      if (state.phase === 'show') this.paper.insertAdjacentHTML('afterbegin', `<p class="round"><b>${TEXTS.round(state.round + 1)}</b>${twist ? `<span>${TEXTS.twists[twist]}</span>` : ''}</p>`);
    }
    this.updateHint(state, human);
    this.updateSteps(state, human, mine);
    this.updateKeys(state, human, mine);

    const gunman = state.players.findIndex((o, id) => id !== human && isArmed(o) && o.aim === human);
    const alarm = building && isAlive(p) && gunman >= 0 && !isHidden(p) ? TEXTS.aimed(GENERALS[cast[gunman]!]!.name) : building && twist === 'table' && since > RULES.table.at - RULES.table.warn && since < RULES.table.at && mine ? TEXTS.soon : '';
    this.alarm.hidden = !alarm;
    if (this.alarm.textContent !== alarm) this.alarm.textContent = alarm;
    this.root.classList.toggle('danger', building && isAlive(p) && gunman >= 0 && !isHidden(p));
    this.blind.hidden = !(building && isAlive(p) && state.tick < p.blindUntil);
    this.updateChips(state, cast, human);
  }

  /** Co zrobić z tym, co gracz ma w ręku. */
  private advice(state: AssemblyState, human: number): string {
    const { bench } = state.players[human]!;
    const advice = adviceFor(state, bench);
    if (!advice) return '';
    const { hints, partsAcc } = TEXTS;
    if (advice.kind === 'put') return bench.held === BULLET ? hints.load : hints.put;
    return advice.kind === 'turn' ? hints.turn : hints[advice.kind](partsAcc[advice.type]!);
  }

  /** Własna broń: ile już siedzi, co można teraz włożyć (złote), a co musi poczekać. */
  private updateSteps(state: AssemblyState, human: number, mine: boolean): void {
    this.steps.hidden = !mine;
    if (!mine) return;
    const { bench } = state.players[human]!;
    const busy = bench.work ? state.parts[bench.work.part]!.type : bench.held >= 0 && bench.held !== BULLET ? state.parts[bench.held]!.type : -1;
    const steps = stepsOf(state, bench);
    const whole = isWhole(state, bench);
    const key = `${steps.map((step) => step.type + step.state).join()}${busy}`;
    if (key === this.stepsKey) return;
    this.stepsKey = key;
    this.steps.querySelector('b')!.textContent = `${TEXTS.gun}: ${bench.on.length}/${state.size}`;
    this.steps.querySelector('ol')!.innerHTML = [...steps.map((step) => `<li class="${step.state}${step.type === busy ? ' busy' : ''}">${TEXTS.parts[step.type]}</li>`), `<li class="${whole ? 'ready' : 'later'}">${TEXTS.bullet}</li>`].join('');
  }

  /** Nazwa części pod myszą, żeby było wiadomo, czym właściwie jest młynek do kawy. */
  naming(state: AssemblyState, part: number, at: Spot): void {
    this.name.hidden = part < 0;
    if (part < 0) return;
    const { type, variant } = state.parts[part] ?? { type: -1, variant: 0 };
    const kind = TEXTS.parts[type] ?? TEXTS.bullet;
    const own = TYPES[type]?.names[variant] ?? '';
    const text = own && own.toLowerCase() !== kind ? `${kind}: ${own.toLowerCase()}` : kind;
    if (this.name.textContent !== text) this.name.textContent = text;
    this.name.style.transform = `translate(${at.x.toFixed(0)}px, ${(at.y - 54).toFixed(0)}px) translateX(-50%)`;
  }

  /** Jedno zdanie nad płachtą: co teraz zrobić albo co się właśnie stało. */
  private updateHint(state: AssemblyState, human: number): void {
    const p = state.players[human]!;
    const { hints } = TEXTS;
    const { bench } = p;
    let text = '';
    if (state.phase === 'build') {
      if (state.tick < this.news.until) text = this.news.text;
      else if (p.outAt >= 0) text = hints.flick;
      else if (p.down) text = hints.under;
      else if (p.winded) text = hints.winded;
      else if (isArmed(p)) text = state.tick < p.armedAt + RULES.aim.raise ? hints.raise : hints.aim;
      else if (p.spentAt >= 0) text = hints.spent;
      else if (p.sick && state.round && state.tick - state.phaseAt < p.sick * RULES.soupTicks) text = hints.sick;
      // Jak zamocować część, jest napisane przy niej samej.
      else if (bench.work) text = '';
      else if (bench.held >= 0) text = this.advice(state, human);
      else text = isWhole(state, bench) ? hints.bullet : hints.pick;
    }
    if (this.hint.textContent !== text) this.hint.textContent = text;
    this.hint.classList.toggle('low', !isBuilding(p));
  }

  private updateKeys(state: AssemblyState, human: number, mine: boolean): void {
    const p = state.players[human]!;
    this.keys.hidden = !(state.phase === 'build' && isAlive(p));
    if (this.keys.hidden) return;
    this.keys.classList.toggle('low', !mine);
    this.slam.classList.toggle('used', !p.slam);
    const label = p.slam ? TEXTS.slam : p.geared ? TEXTS.slamGeared : TEXTS.slammed;
    if (this.fist.textContent !== label) this.fist.textContent = label;
    this.air.classList.toggle('used', p.winded);
    this.breath.style.width = `${Math.round(p.air * 100)}%`;
  }

  private updateChips(state: AssemblyState, cast: readonly number[], human: number): void {
    const points = state.players.map((p) => p.points);
    const order = points.map((_, id) => id).sort((a, b) => points[b]! - points[a]! || a - b);
    const key = order.map((id) => `${id}:${points[id]}${isAlive(state.players[id]!)}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, points[id]!, id === human, isAlive(state.players[id]!) ? '' : 'out')).join('');
  }

  /** Podpisy nad generałami: ile kto ma złożone i kto trzyma nabój. `marked` to ten, w kogo celuje gracz. */
  label(state: AssemblyState, cast: readonly number[], human: number, marked: number, where: (player: number, out: boolean) => Spot): void {
    const tally = state.phase === 'tally';
    const shown = state.phase === 'build' || tally;
    const key = shown ? state.players.map((p) => `${p.bench.on.length}${isArmed(p)}${p.outAt < 0}${p.spentAt < 0}`).join() + state.round + tally + marked : '';
    if (key !== this.tagsKey) {
      this.tagsKey = key;
      this.tags.innerHTML = !shown ? '' : state.players.map((p, id) => {
        if (id === human) return '';
        const { tags } = TEXTS;
        const pips = Array.from({ length: state.size }, (_, i) => `<b class="${i < p.bench.on.length ? 'full' : ''}"></b>`).join('');
        const body = tally ? `<strong>${TEXTS.gain(p.gained)}</strong>` : p.outAt >= 0 ? `<em>${p.by < 0 ? tags.burst : tags.out}</em>` : isArmed(p) ? `<strong>${tags.armed}</strong>` : p.spentAt >= 0 ? `<em>${tags.spent}</em>` : `<span class="pips">${pips}</span>`;
        return `<section class="tag${isArmed(p) && !tally ? ' armed' : ''}${isAlive(p) ? '' : ' out'}${id === marked ? ' marked' : ''}" data-id="${id}"><h3>${plain(GENERALS[cast[id]!]!.name)}</h3>${body}</section>`;
      }).join('');
    }
    for (const element of this.tags.children as HTMLCollectionOf<HTMLElement>) {
      const id = Number(element.dataset.id);
      const { x, y } = where(id, !isAlive(state.players[id]!));
      element.style.transform = `translate(${x.toFixed(1)}px, ${Math.max(104, y).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  /** Celownik pod myszą: w grze do strzału albo do pstryknięcia łuską. */
  aim(at: Spot | null, ready: boolean): void {
    this.cross.hidden = !at;
    if (!at) return;
    this.cross.classList.toggle('ready', ready);
    this.cross.style.transform = `translate(${at.x}px, ${at.y}px)`;
  }

  /** Miernik przy części, którą się właśnie mocuje. */
  measure(state: AssemblyState, human: number, at: Spot | null, alpha: number): void {
    const p = state.players[human]!;
    const { work } = p.bench;
    this.gauge.hidden = !at || !work || p.down > 0 || state.phase !== 'build';
    if (this.gauge.hidden) {
      this.gaugeKey = '';
      return;
    }
    const move = moveOf(state.parts[work!.part]!);
    if (this.gaugeKey !== move) {
      this.gaugeKey = move;
      const { spring, fist } = RULES;
      const arc = (from: number, to: number) => `stroke-dasharray="${((to - from) * RING).toFixed(1)} ${RING}" stroke-dashoffset="${(-from * RING).toFixed(1)}"`;
      const ring = '<circle class="back" cx="60" cy="60" r="52" />';
      this.gauge.innerHTML = move === 'fist'
        ? `<div class="hits">${'<b></b>'.repeat(fist.hits)}</div>`
        : move === 'slide'
          ? '<div class="gate"></div>'
          : `<svg viewBox="0 0 120 120" aria-hidden="true">${ring}${move === 'spring' ? `<circle class="goal" cx="60" cy="60" r="52" ${arc(spring.from / spring.burst, spring.to / spring.burst)} />` : '<path class="arrow" d="M60 -4 l15 12 l-15 12 z" />'}<circle class="done" cx="60" cy="60" r="52" /></svg>`;
      this.gauge.insertAdjacentHTML('beforeend', `<p>${TEXTS.moves[move]}</p>`);
    }
    this.gauge.className = `gauge ${move}`;
    this.gauge.style.transform = `translate(${at!.x.toFixed(1)}px, ${at!.y.toFixed(1)}px)`;
    const { amount } = work!;
    if (move === 'fist') {
      [...this.gauge.querySelectorAll('b')].forEach((b, i) => b.classList.toggle('full', i < amount));
      this.gauge.classList.toggle('now', state.tick - work!.at >= RULES.fist.gap && state.tick >= p.readyAt);
    } else if (move === 'slide') {
      this.gauge.classList.toggle('now', Math.abs(slideAt(state.tick + alpha, work!)) <= RULES.slide.half && state.tick >= work!.at + RULES.slide.miss);
    } else {
      const part = move === 'spring' ? Math.min(1, amount / RULES.spring.burst) : Math.min(1, amount / angleFor(state, p));
      this.gauge.querySelector('.done')!.setAttribute('stroke-dasharray', `${(part * RING).toFixed(1)} ${RING}`);
      this.gauge.classList.toggle('now', move === 'spring' && amount >= RULES.spring.from && amount <= RULES.spring.to);
      this.gauge.classList.toggle('late', move === 'spring' && amount > RULES.spring.to);
      this.gauge.querySelector<SVGElement>('.arrow')?.setAttribute('transform', `rotate(${((part * 360) % 360).toFixed(0)} 60 60)`);
    }
  }

  /** Powiększa instrukcję, gdy mysz na niej stoi. */
  peek(at: Spot): boolean {
    const on = !this.paper.hidden && !this.paper.classList.contains('big-sheet') && at.x < innerWidth * 0.17 && at.y > innerHeight - benchHeight(innerWidth, innerHeight) * 0.9;
    this.paper.classList.toggle('peek', on);
    return on;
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
