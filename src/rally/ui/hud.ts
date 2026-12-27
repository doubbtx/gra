import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { plain } from '../../ui/plain.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { VEHICLES, type Vehicle } from '../data/vehicles.ts';
import { LOOK } from '../data/look.ts';
import { atStake, inRace, lapOf, lostOf, placesOf, speedOf, stageOf, totalsOf, vehicleOf } from '../sim/race.ts';
import { isOpen } from '../sim/track.ts';
import type { RallyState, Track } from '../sim/types.ts';

export type Choice = { general: number; difficulty: Difficulty; vehicle: number };
type Handlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void; onPick: (vehicle: number) => void; onTake: () => void };

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz wali w klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;

/** Od 1 do 5, w porównaniu z resztą pojazdów. */
type Stat = keyof typeof TEXTS.stats;
const STATS: Record<Stat, (v: Vehicle) => number> = { top: (v) => v.top, accel: (v) => v.accel, points: (v) => v.handling.style, steady: ({ handling: h }) => (h.tail * h.heavy) / h.rest, mass: (v) => v.mass, rough: (v) => v.verge + v.mud };
export function pips(vehicle: Vehicle, stat: Stat): number {
  const all = VEHICLES.map(STATS[stat]);
  const [least, most] = [Math.min(...all), Math.max(...all)];
  return 1 + Math.round(((STATS[stat](vehicle) - least) / (most - least)) * 4);
}

/** 12345 to 12 345. Spacja się nie łamie. */
export const pointsOf = (points: number): string => String(Math.round(points)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

/** Panel menu, garaż, pasek z miejscami, wskaźnik sprzętu i napisy w grze. */
export class Hud {
  private readonly panel: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly place: HTMLElement;
  private readonly score: HTMLElement;
  private readonly lap: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly garage: HTMLElement;
  private readonly gear: HTMLElement;
  private readonly speed: HTMLElement;
  private readonly hull: HTMLElement;
  private readonly drift: HTMLElement;
  private readonly stake: HTMLElement;
  private readonly mult: HTMLElement;
  private readonly news: HTMLElement;
  private newsTimer = 0;
  private readonly choice: Choice;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private garageKey = '';
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, choice: Choice, hats: readonly string[], handlers: Handlers) {
    this.choice = choice;
    this.hats = hats;
    root.innerHTML = `
      <header class="bar" hidden><span class="place"></span><span class="score"></span><span class="lap"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note"></p>
      <p class="tip" hidden></p>
      <div class="drift" hidden><p><b></b><span></span></p><i><u></u></i><em></em></div>
      <p class="news"></p>
      <section class="garage" hidden>
        <div class="card"></div>
        <div class="fleet"></div>
      </section>
      <div class="gear" hidden><b></b><kbd>${TEXTS.gadgetKey}</kbd><i><u></u></i></div>
      <div class="hull" hidden><b></b><span>${TEXTS.hull}</span><i><u></u></i></div>
      <p class="speed" hidden><b></b> ${TEXTS.speed}</p>
      <section class="panel"><div class="inside"></div></section>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.panel = find('.panel');
    this.bar = find('.bar');
    this.place = find('.place');
    this.score = find('.score');
    this.lap = find('.lap');
    this.drift = find('.drift');
    this.stake = find('.drift b');
    this.mult = find('.drift span');
    this.news = find('.news');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    this.garage = find('.garage');
    this.gear = find('.gear');
    this.speed = find('.speed');
    this.hull = find('.hull');
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'play') handlers.onPlay();
      if (act === 'menu') handlers.onMenu();
      if (act === 'leave') handlers.onLeave();
      if (act === 'resume') handlers.onResume();
      if (act === 'pick') handlers.onPick(Number(button!.value));
      if (act === 'take') handlers.onTake();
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
      <p class="need">${TEXTS.needKeyboard}</p>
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

  private static ranking(state: RallyState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.racers.map((r) => r.id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: RallyState, cast: readonly number[], human: number): void {
    const { places, order } = Hud.ranking(state);
    const totals = totalsOf(state);
    const winners = order.filter((id) => places[id] === 1);
    const title = winners.length > 1 ? TEXTS.draw : winners[0] === human ? TEXTS.youWin : TEXTS.someoneWins(GENERALS[cast[winners[0]!]!]!.name);
    const row = (id: number) => {
      const r = state.racers[id]!;
      const general = cast[id]!;
      return `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.hats[general]}" alt="" width="40" height="30">${plain(GENERALS[general]!.name)}</td>
        <td>${TEXTS.vehicles[vehicleOf(r).key].name}</td><td>${pointsOf(r.score)}</td><td>${r.wreckedAt >= 0 ? TEXTS.scrap : pointsOf(totals[id]! - Math.round(r.score))}</td><td><b>${pointsOf(totals[id]!)}</b></td></tr>`;
    };
    this.setPlaying(false);
    this.open(`<h1>${plain(title)}</h1>
      <p class="lead">${TEXTS.yourPlace(places[human]!)}</p>
      <div class="row">${this.linked
        ? `<button type="button" class="main" data-act="leave">${TEXTS.next}</button>`
        : `<button type="button" class="main" data-act="play">${TEXTS.again}</button>
      <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>
      <table><thead><tr><th></th><th></th><th>${TEXTS.columns.vehicle}</th><th>${TEXTS.columns.drift}</th><th>${TEXTS.columns.finish}</th><th>${TEXTS.columns.total}</th></tr></thead>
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
    this.garage.hidden = this.gear.hidden = this.speed.hidden = this.hull.hidden = this.drift.hidden = true;
    this.news.textContent = '';
    this.announce('');
    this.tell('');
    this.hint('');
    this.chipsKey = this.garageKey = '';
  }

  /** Karty pojazdów. `photos` to zdjęcia w barwach gracza. */
  openGarage(photos: readonly string[]): void {
    this.garage.hidden = false;
    this.garageKey = '';
    this.garage.querySelector('.fleet')!.innerHTML = VEHICLES.map(({ key, gadget }, i) => `<button type="button" data-act="pick" value="${i}" tabindex="-1"><img src="${photos[i]}" alt="" width="260" height="190"><b>${TEXTS.vehicles[key].name}</b><small>${TEXTS.gadgets[gadget]}</small></button>`).join('');
  }

  updateGarage(vehicle: number, ready: boolean, seconds: number): void {
    if (this.garage.hidden) return;
    const key = `${vehicle} ${ready}`;
    if (key !== this.garageKey) {
      this.garageKey = key;
      const v = VEHICLES[vehicle]!;
      const { name, plus, minus } = TEXTS.vehicles[v.key];
      const stats = (Object.keys(TEXTS.stats) as Stat[]).map((stat) => {
        const n = pips(v, stat);
        return `<dt>${TEXTS.stats[stat]}</dt><dd aria-label="${n} z 5">${Array.from({ length: 5 }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</dd>`;
      }).join('');
      this.garage.querySelector('.card')!.innerHTML = `<h2><span>${TEXTS.garage}</span><span class="clock"></span></h2>
        <h1>${name}</h1>
        <p class="plus">${plus}</p>
        <p class="minus">${minus}</p>
        <dl>${stats}</dl>
        ${ready ? `<p class="taken">${TEXTS.taken}</p>` : `<button type="button" class="main" data-act="take" tabindex="-1">${TEXTS.take}</button><small>${TEXTS.garageKeys}</small>`}`;
      for (const [i, card] of this.garage.querySelectorAll<HTMLButtonElement>('.fleet button').entries()) {
        card.setAttribute('aria-pressed', String(i === vehicle));
        card.disabled = ready;
      }
    }
    const clock = this.garage.querySelector('.clock')!;
    if (clock.textContent !== String(seconds)) clock.textContent = String(seconds);
    clock.classList.toggle('late', seconds <= 3);
  }

  closeGarage(): void {
    this.garage.hidden = true;
  }

  update(state: RallyState, track: Track, cast: readonly number[], human: number): void {
    const garage = state.phase === 'garage';
    const me = state.racers[human]!;
    const { places, order } = Hud.ranking(state);
    const say = (element: HTMLElement, text: string) => element.textContent !== text && (element.textContent = text);
    say(this.place, garage ? '' : TEXTS.place(places[human]!));
    say(this.score, garage ? '' : TEXTS.points(pointsOf(me.score)));
const first = state.racers.some((r) => r.finishedAt >= 0);
    const ending = state.phase === 'race' && first ? TEXTS.ending(Math.max(0, Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND)), me.finishedAt >= 0) : '';
    const lap = me.wreckedAt >= 0 ? TEXTS.gunLap : track.end ? TEXTS.toGoal(Math.max(0, Math.ceil((track.goal - me.travel) / 10) * 10)) : TEXTS.lap(lapOf(track, me), track.laps);
    say(this.lap, garage ? TEXTS.courses[state.course]! : ending || lap);

    const driving = !garage && inRace(me);
    this.speed.hidden = this.hull.hidden = !driving;
    this.gear.hidden = !driving && me.post < 0;
    this.gear.classList.toggle('post', me.post >= 0);
    if (!this.gear.hidden) {
      const { gadget } = vehicleOf(me);
      say(this.gear.querySelector('b')!, me.post >= 0 ? TEXTS.gun : TEXTS.gadgets[gadget]);
      const busy = me.left > 0 || me.hooked >= 0;
      this.gear.classList.toggle('full', me.charge >= 1);
      this.gear.classList.toggle('busy', busy);
      this.gear.querySelector('u')!.style.transform = `scaleX(${busy ? 1 : me.charge.toFixed(3)})`;
    }
    if (driving) {
      say(this.speed.querySelector('b')!, String(Math.round(speedOf(me) * 3.6)));
      this.hull.dataset.stage = String(stageOf(me));
      say(this.hull.querySelector('b')!, me.part < 0 ? '' : TEXTS.missing[lostOf(me)]);
      this.hull.querySelector('u')!.style.transform = `scaleX(${me.health.toFixed(3)})`;
    }
    const points = atStake(me);
    this.drift.hidden = !driving || points < 20;
    if (!this.drift.hidden) {
      say(this.stake, pointsOf(points));
      say(this.mult, me.mult > 1 ? `×${me.mult}` : '');
      say(this.drift.querySelector('em')!, me.near ? (isOpen(track, me.at, me.side) ? TEXTS.nearBrink : TEXTS.nearWall) : '');
      this.drift.style.setProperty('--tint', LOOK.combo[me.mult - 1]!);
      // Pasek to czas na następny zakręt bokiem. Gdy się skończy, punkty się zapisują, a mnożnik wraca do jedynki.
      this.drift.querySelector<HTMLElement>('u')!.style.transform = `scaleX(${Math.max(0, Math.min(1, (me.linkUntil - state.tick) / RULES.points.grace)).toFixed(3)})`;
    }

    const row = garage ? state.racers.map((r) => r.id) : order;
    const key = row.map((id) => (garage ? `${id}${state.racers[id]!.ready}` : `${id}:${state.racers[id]!.finishedAt >= 0}${state.racers[id]!.wreckedAt >= 0}`)).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = row.map((id) => {
      const name = plain(GENERALS[cast[id]!]!.name);
      const kind = [id === human ? 'me' : '', garage && !state.racers[id]!.ready ? 'waits' : '', state.racers[id]!.finishedAt >= 0 ? 'done' : '', state.racers[id]!.wreckedAt >= 0 ? 'dead' : ''].join(' ').trim();
      return `<li${kind ? ` class="${kind}"` : ''} title="${name}"><img src="${this.hats[cast[id]!]}" alt="${name}" width="44" height="33">${garage ? '' : `<b>${places[id]}</b>`}</li>`;
    }).join('');
  }

  tell(text: string): void {
    this.note.textContent = text;
    clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => this.tell(''), 2400);
  }

  /** Co się stało z punktami. */
  points(text: string, kind: 'good' | 'bad'): void {
    this.news.textContent = text;
    this.news.className = `news ${kind}`;
    void this.news.offsetWidth;
    this.news.classList.add('pop');
    clearTimeout(this.newsTimer);
    this.newsTimer = window.setTimeout(() => (this.news.textContent = ''), 1500);
  }

  hint(text: string, alarm = false): void {
    this.tip.classList.toggle('alarm', alarm);
    if (this.tip.textContent === text) return;
    this.tip.textContent = text;
    this.tip.hidden = !text;
  }

  announce(text: string, small = false): void {
    if (this.big.textContent === text) return;
    this.big.textContent = text;
    this.big.classList.toggle('small', small);
    this.big.classList.remove('pop');
    void this.big.offsetWidth;
    if (text) this.big.classList.add('pop');
  }
}
