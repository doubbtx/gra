import { Cards, type CardHandlers, type Choice as CardChoice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { placeOf } from '../data/track.ts';
import { VEHICLES, type Vehicle } from '../data/vehicles.ts';
import { LOOK } from '../data/look.ts';
import { atStake, inRace, lapOf, lostOf, placesOf, speedOf, stageOf, totalsOf, vehicleOf } from '../sim/race.ts';
import { isOpen } from '../sim/track.ts';
import type { RallyState, Track } from '../sim/types.ts';

export type Choice = CardChoice & { vehicle: number };
type Handlers = CardHandlers & { onPick: (vehicle: number) => void; onTake: () => void };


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
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private garageKey = '';
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, handlers: Handlers) {
    this.hats = art.hats;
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
      <p class="speed" hidden><b></b> ${TEXTS.speed}</p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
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
      if (act === 'pick') handlers.onPick(Number(button!.value));
      if (act === 'take') handlers.onTake();
    });
    this.cards = new Cards(root, 'rally', choice, art, handlers);
  }

  private static ranking(state: RallyState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.racers.map((r) => r.id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: RallyState, cast: readonly number[], human: number): void {
    const totals = totalsOf(state);
    this.setPlaying(false);
    this.cards.showResults({
      places: placesOf(state),
      points: totals,
      unit: { column: TEXTS.columns.total, count: (n) => TEXTS.points(pointsOf(n)) },
      columns: [TEXTS.columns.vehicle, TEXTS.columns.drift, TEXTS.columns.finish],
      cells: (id) => {
        const r = state.racers[id]!;
        return [TEXTS.vehicles[vehicleOf(r).key].name, pointsOf(r.score), r.wreckedAt >= 0 ? TEXTS.scrap : pointsOf(totals[id]! - Math.round(r.score))];
      },
    }, cast, human);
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
    say(this.lap, garage ? TEXTS.courses[placeOf(state.course)]! : ending || lap);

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
      const { ready, finishedAt, wreckedAt } = state.racers[id]!;
      const kind = [garage && !ready ? 'waits' : '', finishedAt >= 0 ? 'done' : '', wreckedAt >= 0 ? 'dead' : ''].filter(Boolean).join(' ');
      return chip(cast[id]!, this.hats[cast[id]!]!, garage ? '' : places[id]!, id === human, kind);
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
