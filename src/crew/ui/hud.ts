import { GENERALS } from '../../data/generals.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { PAINTS } from '../data/look.ts';
import { isDown, placesOf, seatOf } from '../sim/crew.ts';
import type { CrewState } from '../sim/types.ts';

type Handlers = CardHandlers;


/** Tysiące z odstępem, bo rachunki z działek bywają długie. */
const zloty = (sum: number): string => String(sum).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

/** Panel menu, pasek z punktami i napisy w grze. */
export class Hud {
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly tip: HTMLElement;
  /** Kto z kim jedzie, przed rundą, i stan własnego czołgu w trakcie. */
  private readonly crews: HTMLElement;
  private readonly tank: HTMLElement;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private crewKey = '';
  private tankKey = '';
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, handlers: Handlers) {
    this.hats = art.hats;
    root.innerHTML = `
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <section class="crews" hidden></section>
      <div class="tank" hidden></div>
      <p class="note"></p>
      <p class="tip" hidden></p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    this.crews = find('.crews');
    this.tank = find('.tank');
    this.cards = new Cards(root, 'crew', choice, art, handlers);
  }

  private static ranking(state: CrewState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: CrewState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: placesOf(state),
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.hits, TEXTS.columns.downs, TEXTS.columns.mess],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.hits, p.downs, TEXTS.zloty(zloty(p.mess))];
      },
      lead: plain(this.bill(state, cast)),
    }, cast, human);
  }

  /** Rachunek od działkowców, dla wszystkich razem. */
  private bill({ players }: CrewState, cast: readonly number[]): string {
    const worst = players.reduce((most, p, id) => (p.mess > players[most]!.mess ? id : most), 0);
    return TEXTS.bill(zloty(players.reduce((sum, p) => sum + p.mess, 0)), GENERALS[cast[worst]!]!.name);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.announce('');
    this.tell('');
    this.hint('');
    this.chipsKey = this.crewKey = this.tankKey = '';
    this.crews.hidden = this.tank.hidden = true;
  }

  update(state: CrewState, cast: readonly number[], human: number): void {
    const seconds = state.phase === 'play' ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : state.phase === 'seats' ? RULES.playTicks / TICKS_PER_SECOND : 0;
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'play' && seconds <= 10);
    this.showCrews(state, cast, human);
    this.showTank(state, cast, human);
    const { order } = Hud.ranking(state);
    const key = order.map((id) => `${id}:${state.players[id]!.points}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, state.players[id]!.points, id === human)).join('');
  }

  private who(cast: readonly number[], player: number): { name: string; hat: string } {
    const general = cast[player];
    if (general === undefined) return { name: TEXTS.recruit, hat: '<i class="helmet"></i>' };
    return { name: plain(GENERALS[general]!.name), hat: `<img src="${this.hats[general]}" alt="" width="56" height="42">` };
  }

  /** Przed rundą: gdzie siedzisz i kto jedzie w którym czołgu. */
  private showCrews(state: CrewState, cast: readonly number[], human: number): void {
    const key = state.phase === 'seats' ? String(state.round) : '';
    if (key === this.crewKey) return;
    this.crewKey = key;
    this.crews.hidden = !key;
    if (!key) return;
    const { tank, role, mate } = seatOf(state, human);
    const seat = (player: number, what: string) => {
      const { name, hat } = this.who(cast, player);
      return `<span${player === human ? ' class="me"' : ''}>${hat}<b>${name}</b><small>${what}</small></span>`;
    };
    this.crews.innerHTML = `<p>${TEXTS.round(state.round + 1, RULES.rounds)}</p>
      <h2>${TEXTS.role[role]}</h2>
      <p class="mate">${TEXTS.mate[role](this.who(cast, mate).name)}</p>
      <p class="how">${TEXTS.keys[role].join('<br>')}</p>
      <ul>${state.roster[state.round]!.map(([driver, gunner], i) => `<li class="${i === tank ? 'mine' : ''}" style="--paint:${PAINTS[i]!.paint}">${seat(driver, TEXTS.seat.driver)}${seat(gunner, TEXTS.seat.gunner)}</li>`).join('')}</ul>`;
  }

  /** W trakcie: blachy, pociski i kto jest obok. */
  private showTank(state: CrewState, cast: readonly number[], human: number): void {
    const { tank, role, mate } = seatOf(state, human);
    const { health, ammo } = state.tanks[tank]!;
    const down = isDown(state, state.tanks[tank]!);
    const on = state.phase === 'play';
    const key = on ? `${tank}:${role}:${down ? 0 : health}:${ammo}` : '';
    if (key === this.tankKey) return;
    this.tankKey = key;
    this.tank.hidden = !on;
    if (!on) return;
    const row = (name: string, full: number, all: number) => `<span class="${name}" role="img" aria-label="${full} z ${all}">${Array.from({ length: all }, (_, i) => `<i${i < full ? ' class="full"' : ''}></i>`).join('')}</span>`;
    this.tank.style.setProperty('--paint', PAINTS[tank]!.paint);
    this.tank.dataset.role = role;
    this.tank.innerHTML = `<p><b>${TEXTS.role[role]}</b>${TEXTS.mate[role](this.who(cast, mate).name)}</p>${row('plates', down ? 0 : health, RULES.tank.health)}${row('shells', ammo, RULES.ammo.most)}`;
  }

  tell(text: string): void {
    this.note.textContent = text;
    clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => this.tell(''), 1900);
  }

  hint(text: string): void {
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
