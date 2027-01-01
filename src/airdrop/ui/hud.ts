import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { ordered } from '../../ui/cards.ts';
import { WEATHER } from '../data/look.ts';
import { RULES, type Gauge } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { braveryOf, isTumbling, placesOf, preyOf } from '../sim/airdrop.ts';
import type { AirdropState } from '../sim/types.ts';
import type { World } from './world.ts';

/** Drabinka obok pokazuje rywali do tylu metrów nad i pod graczem. */
const LADDER = 120;
/** Zacinający się wysokościomierz odświeża się co tyle ticków. */
const STUCK = 170;
const CHUTE = '<svg viewBox="0 0 24 24"><path d="M2 11a10 9 0 0 1 20 0q-2.500-2-5 0-2.500-2-5 0-2.500-2-5 0-2.500-2-5 0zM3 12l8 9M21 12l-8 9M8.500 12l3 9M15.500 12l-3 9" fill="currentColor" stroke="currentColor" stroke-width="1.400"/></svg>';
const HOLE = '<svg viewBox="0 0 24 24"><path d="M12 3l3 5 6-1-4 5 4 5-6-1-3 5-3-5-6 1 4-5-4-5 6 1z" fill="currentColor"/></svg>';
const FALL = '<svg viewBox="0 0 24 24"><path d="M12 21l-7-9h4V3h6v9h4z" fill="currentColor"/></svg>';

type Popup = { text: string; since: number };

/** Napisy i zegary Desantu: wysokościomierz, drabinka, koło na ekranie i tabela po skoku. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly hats: readonly string[];
  private readonly find: (name: string) => HTMLElement;
  private shown = 0;
  private popups: Popup[] = [];
  private cardKey = '';
  private ladderKey = '';

  constructor(root: HTMLElement, hats: readonly string[]) {
    this.root = root;
    this.hats = hats;
    const ticks = Array.from({ length: 10 }, (_, i) => `<text x="${50 + Math.sin((i / 10) * Math.PI * 2) * 34}" y="${54 - Math.cos((i / 10) * Math.PI * 2) * 34}">${i}</text>`).join('');
    root.innerHTML = `
      <div class="tags"></div>
      <div class="goal"><i></i><b>${TEXTS.circle}</b></div>
      <div class="pops"></div>
      <div class="dial"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="47"/>${ticks}<path class="needle" d="M50 56l-3.500-6 3.500-34 3.500 34z"/><circle class="pin" cx="50" cy="50" r="4"/></svg><strong></strong><span></span><em></em></div>
      <div class="gust" hidden><svg viewBox="0 0 24 24"><path d="M12 2l7 9h-4v11H9V11H5z"/></svg><b></b></div>
      <div class="pot"><small>${TEXTS.pot}</small><b></b></div>
      <div class="ladder"><u></u></div>
      <p class="left"></p>
      <p class="warn" hidden><span></span><i></i></p>
      <div class="card" hidden></div>
      <div class="board" hidden></div>`;
    this.find = (name) => this.root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.popups = [];
    this.cardKey = this.ladderKey = '';
    this.shown = 0;
  }

  pop(text: string, now: number): void {
    this.popups.push({ text, since: now });
  }

  /** Co widać przy kratce gracza: spada, wisi albo jest dziurą. */
  static badge(state: AirdropState, player: number): string {
    const p = state.players[player]!;
    if (state.phase === 'ready') return '';
    return `<i class="how">${p.crashed ? HOLE : p.how === 'air' ? FALL : p.how === 'chute' ? CHUTE : ''}</i>`;
  }

  update(state: AirdropState, human: number, cast: readonly number[], world: World, now: number): void {
    const me = state.players[human]!;
    const flying = state.phase === 'fall' && (me.how === 'air' || me.how === 'chute');
    this.root.classList.toggle('flying', flying);
    this.card(state, cast, human);
    this.dial(state, human);
    this.tags(state, human, cast, world, flying);
    this.ladder(state, human, cast, flying && me.how === 'air');

    const pot = String(me.loot);
    if (this.find('.pot b').textContent !== pot) this.find('.pot b').textContent = pot;
    const falling = state.players.filter((p, id) => id !== human && p.how === 'air').length;
    const text = !flying || me.how !== 'air' ? '' : falling ? TEXTS.falling(falling) : TEXTS.alone;
    const left = this.find('.left');
    if (left.textContent !== text) left.textContent = text;
    left.classList.toggle('last', !falling);

    const goal = this.find('.goal');
    const spot = world.spot(state.spot.x, state.spot.y, 0);
    goal.hidden = !flying || world.above || (me.how === 'chute' && me.z < 45);
    // Poza ekranem znaczek jedzie po brzegu i pokazuje, w którą stronę lecieć.
    const x = Math.max(46, Math.min(innerWidth - 130, spot.x));
    const y = Math.max(96, Math.min(innerHeight - 60, spot.y));
    goal.style.transform = `translate(${x}px, ${y}px)`;

    const gust = this.find('.gust');
    const blows = Math.hypot(state.wind.x, state.wind.y);
    gust.hidden = !flying || blows < 0.5;
    if (!gust.hidden) {
      gust.querySelector('svg')!.style.rotate = `${Math.atan2(state.wind.x, -state.wind.y)}rad`;
      const label = `${TEXTS.wind} ${Math.round(blows)}`;
      if (gust.querySelector('b')!.textContent !== label) gust.querySelector('b')!.textContent = label;
    }

    const holder = state.players.findIndex((p) => p.tugWhom === human);
    const warn = this.find('.warn');
    const prey = flying && me.how === 'air' && !isTumbling(state, me) ? preyOf(state, human) : -1;
    const goose = flying && me.how === 'air' && me.goose >= 0;
    const line = holder >= 0 ? TEXTS.held(GENERALS[cast[holder]!]!.name) : goose ? (me.z > 180 ? TEXTS.goose : TEXTS.gooseLow) : me.tugWhom >= 0 || prey >= 0 ? TEXTS.prey : '';
    warn.hidden = !line;
    if (line && warn.querySelector('span')!.textContent !== line) warn.querySelector('span')!.textContent = line;
    warn.classList.toggle('bad', holder >= 0 || goose);
    const part = holder >= 0 ? state.players[holder]!.tugged / RULES.tug.ticks : goose ? me.shaken / RULES.goose.shake : me.tugged / RULES.tug.ticks;
    warn.querySelector<HTMLElement>('i')!.style.width = `${Math.min(100, 100 * part)}%`;

    this.popups = this.popups.filter((p) => now - p.since < 900);
    this.find('.pops').innerHTML = this.popups.map((p) => `<b style="translate:0 ${-((now - p.since) / 900) * 70}px;opacity:${Math.min(1, 2 - (now - p.since) / 450)}">${p.text}</b>`).join('');
  }

  private dial(state: AirdropState, human: number): void {
    const gauge: Gauge = state.gauges[state.jump]!;
    const me = state.players[human]!;
    const dial = this.find('.dial');
    dial.classList.toggle('gone', gauge === 'gone');
    const true_ = Math.max(0, me.z);
    if (gauge !== 'stuck' || state.phase !== 'fall' || state.tick % STUCK === 0) this.shown = gauge === 'feet' ? true_ * 3.281 : gauge === 'sea' ? true_ + state.sea : true_;
    const number = gauge === 'gone' ? TEXTS.noGauge : String(Math.round(this.shown));
    const jitter = gauge === 'stuck' && state.phase === 'fall' ? Math.sin(state.tick * 1.3) * 3 : 0;
    dial.querySelector<SVGElement>('.needle')!.style.transform = `rotate(${(this.shown % 1000) * 0.36 + jitter}deg)`;
    dial.querySelector('strong')!.textContent = number;
    dial.querySelector('span')!.textContent = TEXTS.unit(gauge, Math.round(this.shown));
    dial.querySelector('em')!.textContent = gauge === 'sea' ? TEXTS.field(state.sea) : '';
  }

  private tags(state: AirdropState, human: number, cast: readonly number[], world: World, flying: boolean): void {
    const me = state.players[human]!;
    const spots = state.players.flatMap((p, id) => {
      if (id === human || p.how === 'wing' || (p.how === 'down' && p.crashed && state.phase !== 'show')) return [];
      const far = Math.abs(p.z - me.z);
      if (flying && far > 75) return [];
      const spot = world.spot(p.x, p.y, p.z + (p.how === 'chute' ? 12 : p.how === 'down' ? 4.4 : 2.4));
      return spot.seen ? [{ x: spot.x, y: spot.y, id, held: p.tugWhom === human ? ' class="bad"' : '' }] : [];
    });
    this.find('.tags').innerHTML = apart(spots).map(({ x, y, id, held }) =>
      `<span${held} style="--c:${GENERALS[cast[id]!]!.uniform};transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)">${plain(GENERALS[cast[id]!]!.name)}</span>`).join('');
  }

  private ladder(state: AirdropState, human: number, cast: readonly number[], on: boolean): void {
    const ladder = this.find('.ladder');
    ladder.hidden = !on;
    if (!on) return;
    const me = state.players[human]!;
    const marks = state.players.map((p, id) => {
      if (p.how === 'down' || p.how === 'wing') return '';
      const up = Math.max(-1, Math.min(1, (p.z - me.z) / LADDER));
      return `<span class="${id === human ? 'me' : ''}${p.how === 'chute' ? ' open' : ''}" style="top:${(50 - up * 46).toFixed(1)}%"><img src="${this.hats[cast[id]!]}" alt="">${p.how === 'chute' ? CHUTE : ''}</span>`;
    }).join('');
    if (marks === this.ladderKey) return;
    this.ladderKey = marks;
    ladder.innerHTML = `<u></u>${marks}`;
  }

  /** Kartka przed skokiem i tabela po nim. */
  private card(state: AirdropState, cast: readonly number[], human: number): void {
    const key = `${state.phase}:${state.jump}`;
    if (key === this.cardKey) return;
    this.cardKey = key;
    const card = this.find('.card');
    const board = this.find('.board');
    card.hidden = state.phase !== 'ready';
    board.hidden = state.phase !== 'show';
    if (state.phase === 'ready') {
      const gauge = state.gauges[state.jump]!;
      const about = gauge === 'sea' ? TEXTS.gauges.sea(state.sea) : TEXTS.gauges[gauge];
      card.innerHTML = `<b>${TEXTS.jump(state.jump + 1, RULES.jumps)}</b><span>${about}</span>${state.jump ? `<span>${TEXTS.windy(Math.round(Math.hypot(state.wind.x, state.wind.y)))}</span>` : `<span>${TEXTS.geese}</span>`}${WEATHER[state.jump]!.deck === null ? '' : `<span>${TEXTS.clouds}</span>`}`;
    }
    if (state.phase !== 'show') return;
    const bravery = braveryOf(state);
    const places = state.players.map((p) => 1 + state.players.filter((other) => other.gained > p.gained).length);
    const { table } = TEXTS;
    board.innerHTML = `<table><thead><tr><th></th><th>${table.opened}</th><th>${table.bravery}</th><th>${table.loot}</th><th>${table.circle}</th><th>${table.gained}</th></tr></thead><tbody>${ordered(places).map((id, row) => {
      const p = state.players[id]!;
      const how = p.crashed ? `${HOLE} ${TEXTS.crashed}` : TEXTS.meters(p.openedAt);
      return `<tr class="${id === human ? 'me' : ''}${p.crashed ? ' hole' : ''}" style="animation-delay:${0.15 + (places.length - row) * 0.12}s"><td><img src="${this.hats[cast[id]!]}" alt="">${plain(GENERALS[cast[id]!]!.name)}</td><td>${how}</td><td>${p.crashed ? '' : bravery[id]}</td><td>${p.loot}</td><td>${p.crashed ? '×0' : p.inside ? '×2' : p.how === 'chute' ? TEXTS.hanging : ''}</td><td><b>+${p.gained}</b></td></tr>`;
    }).join('')}</tbody></table>`;
  }

  static places = placesOf;
}
