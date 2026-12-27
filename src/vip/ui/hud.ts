import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { FACES, HEADS, TRAITS, traitsOf } from '../data/look.ts';
import { CROWD, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { routeOf } from '../sim/crowd.ts';
import type { GameEvent, VipState } from '../sim/types.ts';
import { isChanged, isHunted, isJailed, isRaised, placesOf, raiseTicks, rangeOf } from '../sim/vip.ts';
import { mugshot } from './poster.ts';
import type { Spot } from './world.ts';

export type Choice = { general: number; difficulty: Difficulty };
type Handlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz klika i wciska klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;
/** Tyle ticków trzyma się na ekranie wiadomość o tym, co się właśnie stało. */
const NEWS_TICKS = 170;
const RING = 2 * Math.PI * 26;
const CAKE = '<svg viewBox="0 0 32 28" aria-hidden="true"><ellipse cx="16" cy="24" rx="14" ry="3.4" class="plate" /><path d="M5 13h22v9a11 3 0 0 1-22 0z" class="sponge" /><path d="M4 13c0-9 24-9 24 0c0 5-3 1-4 4c-1 3-3-2-5 0c-2 3-4-1-6 1c-2 1-3-3-5-1c-2 1-4 1-4-4z" class="cream" /><circle cx="16" cy="5" r="3.4" class="cherry" /></svg>';

/** Trzy cechy z listu gończego, słowami i w tej kolejności, w jakiej dopisuje je sztab. */
const namesOf = (look: number): string[] => {
  const [coat, head, face] = traitsOf(look);
  return [TEXTS.coats[coat]!, TEXTS.heads[HEADS[head]!], TEXTS.faces[FACES[face]!]];
};

/** Panel menu, pasek z punktami, droga ministra, karta przed rundą, podpisy i wiadomości. */
export class Hud {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly tags: HTMLElement;
  private readonly road: HTMLElement;
  private readonly card: HTMLElement;
  private readonly keys: HTMLElement;
  private readonly poster: HTMLElement;
  private readonly alarms: HTMLElement;
  private readonly cross: HTMLElement;
  private readonly pointer: HTMLElement;
  private readonly arc: SVGElement;
  private readonly hint: HTMLElement;
  private readonly jail: HTMLElement;
  private readonly complaint: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private tagsKey = '';
  private cardKey = '';
  private keysKey = '';
  private roadKey = '';
  private posterKey = '';
  private news = { text: '', until: 0, good: true };
  private jailer = '';
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], handlers: Handlers) {
    this.choice = choice;
    this.hats = hats;
    root.innerHTML = `
      <div class="tags"></div>
      <i class="pointer" hidden></i>
      <div class="cross" hidden><svg viewBox="-30 -30 60 60" aria-hidden="true"><circle r="26" class="back" /><circle r="26" class="arc" /><circle r="4.5" class="dot" /></svg></div>
      <div class="road" hidden><i><b></b></i><span class="flag" aria-hidden="true"></span><p></p></div>
      <section class="card" hidden></section>
      <aside class="poster" hidden></aside>
      <div class="alarms"></div>
      <div class="keys" hidden></div>
      <p class="hint" aria-live="polite"></p>
      <div class="jail" hidden><div><h2>${TEXTS.jail.title}</h2><p class="who"></p><p class="left"></p></div></div>
      <div class="complaint" hidden><h2>${TEXTS.complaint.title}</h2><p>${TEXTS.complaint.text}</p><small>${TEXTS.complaint.left}</small><i><b></b></i></div>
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
    this.road = find('.road');
    this.card = find('.card');
    this.keys = find('.keys');
    this.poster = find('.poster');
    this.alarms = find('.alarms');
    this.cross = find('.cross');
    this.pointer = find('.pointer');
    this.arc = root.querySelector<SVGElement>('.arc')!;
    this.hint = find('.hint');
    this.jail = find('.jail');
    this.complaint = find('.complaint');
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

  showResults(state: VipState, cast: readonly number[], human: number): void {
    const places = placesOf(state);
    const order = state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? TEXTS.draw : winners[0] === human ? TEXTS.youWin : TEXTS.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const p = state.players[id]!;
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}${id === human ? ` (${TEXTS.you})` : ''}</td>
        <td>${p.splats}</td><td>${p.caught}</td><td>${p.saved}</td><td>${p.wrong}</td><td><b>${p.points}</b></td></tr>`;
    };
    const { columns } = TEXTS;
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!, state.players[human]!.points)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${columns.splats}</th><th>${columns.caught}</th><th>${columns.saved}</th><th>${columns.wrong}</th><th>${columns.points}</th></tr></thead>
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
    for (const element of [this.road, this.card, this.keys, this.poster, this.cross, this.pointer, this.jail, this.complaint]) element.hidden = true;
    this.tags.innerHTML = this.alarms.innerHTML = '';
    this.hint.textContent = '';
    this.announce('');
    this.tell('');
    this.chipsKey = this.tagsKey = this.cardKey = this.keysKey = this.roadKey = this.posterKey = '';
    this.news = { text: '', until: 0, good: true };
  }

  /** Co się stało, po ludzku, na parę sekund. Tylko to, co dotyczy gracza albo ministra. */
  onEvents(events: readonly GameEvent[], state: VipState, cast: readonly number[], human: number): void {
    const name = (id: number) => GENERALS[cast[id]!]!.name;
    const { guard } = state.players[human]!;
    const say = (text: string, points = 0, good = points >= 0) => (this.news = { text: points ? `${text} (${TEXTS.gain(points)})` : text, until: state.tick + NEWS_TICKS, good });
    const { points } = RULES;
    for (const e of events) {
      if (e.type === 'plan' || e.type === 'tally') this.news.until = 0;
      if (e.type === 'splat') e.player === human ? say(TEXTS.splatYou, points.splat) : say(TEXTS.splat(name(e.player)), guard ? 0 : points.team, !guard);
      if (e.type === 'saved') {
        if (e.by === human) say(TEXTS.savedYou, points.saved);
        else if (e.player === human) say(TEXTS.savedFrom(name(e.by)), 0, false);
      }
      if (e.type === 'caught' && e.player === human) say(TEXTS.caughtYou(name(e.whom)), e.wanted ? points.wanted : points.caught);
      if (e.type === 'caught' && e.whom === human) this.jailer = name(e.player);
      if (e.type === 'wrong' && e.player === human) say(TEXTS.wrongYou, points.wrong);
      if (e.type === 'wrong' && e.by === human) say(TEXTS.fooledYou(name(e.player)), points.fooled);
      if (e.type === 'miss' && e.player === human && e.who >= 0) say(TEXTS.missCrowd, 0, false);
      if (e.type === 'back' && e.player === human) say(TEXTS.hints.back);
      if (e.type === 'alone' && e.player === human) say(state.tick < state.players[human]!.dressAgain ? TEXTS.hints.tired : TEXTS.hints.lonely, 0, false);
      if (e.type === 'dressed' && e.player === human) say(TEXTS.dressed);
      if (e.type === 'clue') {
        const trait = namesOf(state.players[e.player]!.seen)[e.known - 1]!;
        if (e.player === human) say(e.fresh ? TEXTS.clueYouFresh : TEXTS.clueYou(trait), 0, false);
        else if (guard && state.players[human]!.hunt === e.player) say(e.fresh ? TEXTS.clueFresh(trait) : TEXTS.clue(trait));
      }
    }
  }

  update(state: VipState, cast: readonly number[], human: number, at: Spot | null, alpha: number): void {
    const p = state.players[human]!;
    const left = state.phaseEndsAt - state.tick;
    const clock = `${state.round + 1}/${RULES.rounds}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;

    if (state.phase === 'countdown') this.announce(String(Math.ceil(left / TICKS_PER_SECOND)));
    else if (state.phase === 'play' && state.tick - state.phaseAt < 60) this.announce(TEXTS.start);
    else if (state.phase === 'tally') {
      const { splats } = state.minister;
      this.announce(splats >= RULES.minister.most ? TEXTS.enough : splats ? TEXTS.dirty(splats) : TEXTS.clean, p.gained ? TEXTS.gain(p.gained) : '');
    } else this.announce('');
    this.big.classList.toggle('low', state.phase === 'tally');

    this.updateCard(state, human, at);
    this.updateRoad(state);
    this.updateKeys(state, human);
    this.updatePoster(state, cast, human);
    this.updateCross(state, human, at, alpha);
    this.updateChips(state, cast, human);

    const jailed = state.phase === 'play' && isJailed(state, p);
    this.jail.hidden = !jailed;
    if (jailed) {
      this.jail.querySelector('.who')!.textContent = this.jailer ? TEXTS.jail.by(this.jailer) : '';
      this.jail.querySelector('.left')!.textContent = TEXTS.jail.left(Math.ceil((p.jailUntil - state.tick) / TICKS_PER_SECOND));
    }
    const sorry = state.phase === 'play' ? p.sorryUntil - state.tick : 0;
    this.complaint.hidden = sorry <= 0;
    if (sorry > 0) this.complaint.querySelector<HTMLElement>('b')!.style.width = `${(sorry / RULES.lunge.sorryTicks) * 100}%`;
  }

  /** Karta przed rundą: po której jesteś stronie i co teraz zrobić. */
  private updateCard(state: VipState, human: number, at: Spot | null): void {
    const p = state.players[human]!;
    const plan = state.phase === 'plan';
    this.card.hidden = !plan;
    if (!plan) return;
    const side = p.guard ? 'guard' : 'attack';
    const key = `${state.round}${side}`;
    if (key !== this.cardKey) {
      this.cardKey = key;
      this.card.className = `card ${side}`;
      this.card.innerHTML = `<small>${TEXTS.round(state.round + 1)}</small><h2>${TEXTS.plan[side].title}</h2><p>${TEXTS.plan[side].text}</p><b class="time"></b>`;
    }
    const start = at && !p.guard ? routeOf(state).points[0]! : null;
    const close = !!start && Math.hypot(at!.x - start.x, at!.y - start.y) < RULES.startGap;
    const text = close ? TEXTS.plan.close : p.placed ? TEXTS.plan.ready : TEXTS.plan[side].text;
    const line = this.card.querySelector('p')!;
    if (line.textContent !== text) line.textContent = text;
    this.card.classList.toggle('close', close);
    const time = this.card.querySelector('.time')!;
    const seconds = String(Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND));
    if (time.textContent !== seconds) time.textContent = seconds;
  }

  /** Ile ministrowi zostało do wstęgi i ile tortów już dostał. */
  private updateRoad(state: VipState): void {
    const on = state.phase === 'play';
    this.road.hidden = !on;
    if (!on) return;
    const route = routeOf(state);
    const part = Math.round((state.minister.walked / route.length) * 200) / 2;
    const meters = Math.ceil(route.length - state.minister.walked);
    const key = `${part}|${meters}|${state.minister.splats}`;
    if (key === this.roadKey) return;
    this.roadKey = key;
    this.road.querySelector<HTMLElement>('b')!.style.width = `${part}%`;
    this.road.querySelector('p')!.innerHTML = `<span>${meters} m ${TEXTS.ribbon}</span><span class="hits">${Array.from({ length: RULES.minister.most }, (_, i) => `<i class="${i < state.minister.splats ? 'full' : ''}">${CAKE}</i>`).join('')}</span>`;
  }

  /** List gończy. Obstawa widzi, kogo szuka, a zamachowiec, co już o nim wiedzą. */
  private updatePoster(state: VipState, cast: readonly number[], human: number): void {
    const p = state.players[human]!;
    const on = state.phase === 'play' && !isJailed(state, p) && (!p.guard || p.hunt >= 0);
    this.poster.hidden = !on;
    if (!on) return;
    const wanted = p.guard ? state.players[p.hunt]! : p;
    const { poster } = TEXTS;
    const hunted = p.guard || isHunted(state, human);
    const changed = !p.guard && isChanged(p);
    const away = p.guard && isJailed(state, wanted);
    const key = `${p.guard}${p.hunt}|${wanted.seen}|${wanted.known}|${hunted}${changed}${away}`;
    if (key === this.posterKey) return;
    // Nowa cecha to pieczątka na papierze, więc widać ją kątem oka.
    this.poster.className = 'poster';
    void this.poster.offsetWidth;
    this.poster.className = `poster ${p.guard ? 'guard' : 'attack'}${changed || !hunted ? ' calm' : ''}${this.posterKey && wanted.known ? ' stamp' : ''}`;
    this.posterKey = key;
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const known = away ? 0 : wanted.known;
    const names = namesOf(wanted.seen);
    const rows = Array.from({ length: TRAITS }, (_, i) => `<li${i < known ? '' : ' class="unknown"'}>${i < known ? names[i] : i === known ? poster.waiting : ''}</li>`).join('');
    const title = p.guard ? poster.guard : !hunted ? poster.free : changed ? poster.changed : poster.attack;
    const hunters = state.players.flatMap((o, i) => (o.guard && o.hunt === human ? [name(i)] : [])).join(', ');
    this.poster.innerHTML = `<h2>${title}</h2>${hunted ? `${mugshot(wanted.seen, known)}<p class="who">${p.guard ? name(p.hunt) : poster.by(hunters)}</p><ul>${rows}</ul>` : ''}${p.guard ? `<small>${poster.pay(RULES.points.wanted, RULES.points.caught)}</small>` : ''}`;
  }

  /** Strzałki wokół celownika: w tę stronę ktoś właśnie wyjął tort. Kąt to radiany w prawo od środka ekranu, a `near` od 0 do 1 mówi, jak blisko. */
  alarm(list: readonly { angle: number; near: number }[]): void {
    while (this.alarms.children.length < list.length) this.alarms.insertAdjacentHTML('beforeend', `<div><svg viewBox="-20 -26 40 40" aria-hidden="true"><path d="M0-22L16 8H-16z" /></svg><b>${TEXTS.alarm}</b></div>`);
    while (this.alarms.children.length > list.length) this.alarms.lastElementChild!.remove();
    list.forEach(({ angle, near }, i) => {
      const element = this.alarms.children[i] as HTMLElement;
      element.style.transform = `rotate(${angle.toFixed(3)}rad) translateY(-150px) scale(${(0.8 + near * 0.6).toFixed(2)})`;
      element.querySelector('b')!.style.transform = `rotate(${(-angle).toFixed(3)}rad)`;
    });
  }

  /** Klawisze swojej strony, a w ataku także torty. */
  private updateKeys(state: VipState, human: number): void {
    const p = state.players[human]!;
    const on = state.phase === 'play' && !isJailed(state, p);
    this.keys.hidden = !on;
    const { hints } = TEXTS;
    let text = '';
    if (on) {
      if (state.tick < this.news.until) text = this.news.text;
      else if (p.sick && state.tick - state.phaseAt < p.sick * RULES.soupTicks) text = hints.sick;
      else if (p.dressAt >= 0) text = hints.dress;
      else if (p.refillAt >= 0) text = hints.refill;
      else if (!p.guard && !p.cakes) text = hints.empty;
      else if (p.outAt >= 0) text = isRaised(state, p) ? hints.release : hints.hold;
    }
    if (this.hint.textContent !== text) this.hint.textContent = text;
    this.hint.classList.toggle('bad', state.tick < this.news.until && !this.news.good);
    if (!on) return;
    const side = p.guard ? 'guard' : 'attack';
    const key = `${side}${p.cakes}`;
    if (key === this.keysKey) return;
    this.keysKey = key;
    const [left, right, third] = TEXTS.keys[side] as readonly [string, string, string?];
    const cakes = p.guard ? '' : `<p class="cakes" aria-label="${TEXTS.cakes}: ${p.cakes}">${Array.from({ length: RULES.cake.count }, (_, i) => `<i class="${i < p.cakes ? 'full' : ''}">${CAKE}</i>`).join('')}</p>`;
    this.keys.innerHTML = `${cakes}<p><svg viewBox="0 0 20 26" aria-hidden="true"><rect x="1.5" y="1.5" width="17" height="23" rx="8.5" /><path d="M10 2v9H2V9a8 8 0 0 1 8-7z" class="on" /></svg>${left}</p><p><svg viewBox="0 0 20 26" aria-hidden="true"><rect x="1.5" y="1.5" width="17" height="23" rx="8.5" /><path d="M10 2v9h8V9a8 8 0 0 0-8-7z" class="on" /></svg>${right}</p>${third ? `<p><kbd>Q</kbd>${third}</p>` : ''}`;
  }

  private updateCross(state: VipState, human: number, at: Spot | null, alpha: number): void {
    const p = state.players[human]!;
    const on = state.phase === 'play' && !isJailed(state, p) && state.tick >= p.sorryUntil;
    this.cross.hidden = !on;
    if (!on) return;
    const dressing = p.dressAt >= 0;
    const part = dressing ? Math.min(1, (state.tick + alpha - p.dressAt) / RULES.dress.ticks) : p.outAt < 0 ? 0 : Math.min(1, (state.tick + alpha - p.outAt) / raiseTicks(p));
    this.arc.setAttribute('stroke-dasharray', `${(part * RING).toFixed(1)} ${RING.toFixed(1)}`);
    this.cross.classList.toggle('ready', part >= 1);
    this.cross.classList.toggle('far', part > 0 && !dressing && !!at && Math.hypot(at.x - p.x, at.y - p.y) > rangeOf(p) + 0.6);
  }

  private updateChips(state: VipState, cast: readonly number[], human: number): void {
    const points = state.players.map((p) => p.points);
    const order = points.map((_, id) => id).sort((a, b) => points[b]! - points[a]! || a - b);
    const mine = state.players[human]!.guard;
    const key = order.map((id) => `${id}:${points[id]}${state.players[id]!.guard}`).join() + state.phase;
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, points[id]!, id === human, state.phase !== 'countdown' && state.players[id]!.guard !== mine ? 'foe' : '')).join('');
  }

  /** Podpisy nad swoją ekipą i wykrzykniki nad tymi, których pokazuje obstawa. */
  label(state: VipState, cast: readonly number[], human: number, where: (who: number) => (Spot & { behind: boolean }) | null): void {
    const me = state.players[human]!;
    const shown = state.phase === 'plan' || state.phase === 'play';
    const mates = !shown ? [] : state.players.map((_, id) => id).filter((id) => id !== human && state.players[id]!.guard === me.guard && !(state.phase === 'play' && isJailed(state, state.players[id]!)));
    const marks = state.phase === 'play' && me.guard ? state.players.filter((p) => p.guard && p.mark >= 0 && state.tick < p.markUntil).map((p) => p.mark) : [];
    const key = `${mates.join()}|${marks.join()}|${state.round}`;
    if (key !== this.tagsKey) {
      this.tagsKey = key;
      this.tags.innerHTML = mates.map((id) => `<span class="tag" data-who="${CROWD + id}">${plain(GENERALS[cast[id]!]!.name)}</span>`).join('') + marks.map((who) => `<span class="mark" data-who="${who}">!</span>`).join('');
    }
    for (const element of this.tags.children as HTMLCollectionOf<HTMLElement>) {
      const at = where(Number(element.dataset.who));
      element.hidden = !at || at.behind;
      if (at) element.style.transform = `translate(${at.x.toFixed(1)}px, ${Math.max(100, at.y).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  /** Kursor przed rundą. Prawdziwy jest schowany, bo mysz zaraz będzie obracać kamerę. */
  point(at: Spot | null): void {
    this.pointer.hidden = !at;
    if (at) this.pointer.style.transform = `translate(${at.x}px, ${at.y}px)`;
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
