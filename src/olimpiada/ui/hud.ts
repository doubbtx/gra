import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { BIKE, DIVE, HAMMER, HORSE, RIBBON, RULES, SKI, SPRINT, type SportKey, SWIM, VAULT, WALK } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { clockOf, sportOf, standing } from '../sim/olimpiada.ts';
import { judgeIn, landAt, PLAY } from '../sim/sports.ts';
import type { Body, OlimpiadaState } from '../sim/types.ts';
import type { World } from './world.ts';

export type Word = { text: string; note: string; tone: 'good' | 'top' | 'bad' | 'flat'; until: number };
type Zone = readonly [from: number, to: number, kind: 'good' | 'bad' | 'fine'];
type Meter = { label: string; at: number; zones: readonly Zone[]; tone?: 'bad' | '' };
type Note = { at: number; side: number; done: boolean };

/** Długości wyścigów. Tam, gdzie się nie ściga, zamiast paska jest tabela. */
const RACE: Partial<Record<SportKey, number>> = { sprint: SPRINT.length, walk: WALK.length, horse: HORSE.length, bike: BIKE.length, swim: SWIM.length };
const TRIES: Partial<Record<SportKey, number>> = { vault: VAULT.tries, hammer: HAMMER.tries, ski: SKI.tries, dive: DIVE.tries };
const METERS: ReadonlySet<SportKey> = new Set(['walk', 'bike', 'vault', 'lift', 'ski']);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ARROW = '<svg viewBox="0 0 24 24"><path d="M14.5 3 5 12l9.500 9v-5.500H20v-7h-5.500z"/></svg>';
/** Ile pikseli na tick jadą strzałki z rytmem. We wstążce bywają gęściej, więc jadą szybciej. */
const PACE = { swim: 3.4, ribbon: 4.5 };

/** Wszystko, co jest na obrazku, a nie jest stadionem: karta konkurencji, dwa klawisze, wskaźniki, pasek wyścigu i tabela. */
export class Hud {
  word: Word | null = null;
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};
  /** Tabela odświeża się co kilka klatek, żeby dało się ją czytać. */
  private slow = 0;
  /** O ile nazwiska są podniesione, żeby na siebie nie nachodziły. */
  private lifts: number[] = [];

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div class="tags"></div>
      <div class="track"><div class="dots"></div></div>
      <div class="board"></div>
      <div class="ticket"></div>
      <div class="referee"></div>
      <div class="bench"><div class="judge"></div><div class="desk">
        <div class="key left"><b>${ARROW}</b><kbd>A</kbd><span></span></div>
        <div class="tool">
          <div class="meter"><small></small><div class="rail"><em></em><u></u></div></div>
          <div class="beat"><div class="lane"></div><div class="ring"></div></div>
          <div class="dial"><svg viewBox="-60 -60 120 120"></svg><small></small></div>
        </div>
        <div class="key right"><b>${ARROW}</b><kbd>D</kbd><span></span></div>
      </div></div>`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.keys = {};
    this.word = null;
  }
  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: OlimpiadaState, human: number, cast: readonly number[], world: World, held: { left: boolean; right: boolean }): void {
    const sport = sportOf(state);
    const words = TEXTS.sport[sport];
    const me = state.players[human]!;
    const t = clockOf(state);
    const play = state.phase === 'play' || state.phase === 'ready';
    const over = state.phase === 'over';

    // Karta konkurencji, póki wszyscy się przebierają.
    this.find('.ticket').hidden = state.phase !== 'dress';
    if (state.phase === 'dress') {
      const [left, right] = words.keys;
      const same = left === right;
      this.fill('.ticket', `<small>${state.round === RULES.rounds - 1 ? TEXTS.last : TEXTS.nth(state.round + 1, RULES.rounds)}</small><h2>${words.name}</h2><p>${words.how}</p><div>${same ? `<span><kbd>A</kbd><kbd>D</kbd> ${left}</span>` : `<span><kbd>A</kbd><kbd>←</kbd> ${left}</span><span><kbd>D</kbd><kbd>→</kbd> ${right}</span>`}</div>`);
    }

    this.tags(state, human, cast, world, play);
    this.track(state, human, cast, sport, play);
    if (++this.slow % 5 === 0 || state.phase === 'show') this.board(state, human, cast, sport);
    this.find('.board').hidden = !(state.phase === 'show' || (state.phase === 'play' && !RACE[sport])) || over;
    this.find('.board').classList.toggle('final', state.phase === 'show');

    const desk = this.find('.desk');
    desk.hidden = !play || me.body.done > 0;
    if (!desk.hidden) {
      this.fill('.key.left span', words.keys[0]);
      this.fill('.key.right span', words.keys[1]);
      this.find('.key.left').classList.toggle('on', held.left);
      this.find('.key.right').classList.toggle('on', held.right);
      const locked = state.phase === 'play' && t < me.body.lock;
      desk.classList.toggle('locked', locked);
      this.tools(state, me.body, sport, t, me.gear);
    }

    const referee = this.find('.referee');
    referee.hidden = !(sport === 'walk' && state.phase === 'play' && !me.body.done);
    if (!referee.hidden) {
      const left = judgeIn(state.course, t);
      const look = left <= 0 ? 'looks' : left <= WALK.warn ? 'soon' : 'away';
      referee.className = `referee ${look}`;
      this.fill('.referee', TEXTS.judge[look]);
    }

    const { word } = this;
    const on = word && state.tick < word.until && play;
    this.find('.judge').className = `judge ${on ? word.tone : ''}`;
    this.fill('.judge', on ? `<b>${word.text}</b>${word.note ? `<small>${word.note}</small>` : ''}` : '');
  }

  /** Nazwiska nad głowami. Własnego nie trzeba: to ten najbliżej. */
  private tags(state: OlimpiadaState, human: number, cast: readonly number[], world: World, play: boolean): void {
    this.find('.tags').hidden = state.phase === 'over';
    this.fill('.tags', state.players.map((_, id) => (id === human && play ? '' : `<b data-id="${id}" class="${id === human ? 'me' : ''}" style="--c:${GENERALS[cast[id]!]!.uniform}">${plain(GENERALS[cast[id]!]!.name)}</b>`)).join(''));
    // Kto stoi dalej, tego nazwisko wjeżdża nad bliższe, zamiast je zasłonić.
    const shown: { x: number; y: number }[] = [];
    const spots = [...(this.find('.tags').children as HTMLCollectionOf<HTMLElement>)].map((el) => ({ el, id: Number(el.dataset.id), ...world.crown(Number(el.dataset.id)) })).sort((a, b) => b.y - a.y);
    for (const { el, id, x, y, on } of spots) {
      el.hidden = !on;
      if (!on) continue;
      let to = y;
      for (const other of shown) if (Math.abs(other.x - x) < 84 && to > other.y - 25 && to < other.y + 25) to = other.y - 25;
      shown.push({ x, y: to });
      const lift = (this.lifts[id] = (this.lifts[id] ?? 0) + (to - y - (this.lifts[id] ?? 0)) * 0.16);
      el.style.translate = `calc(${Math.round(x)}px - 50%) calc(${Math.round(y + lift)}px - 50%)`;
    }
  }

  private track(state: OlimpiadaState, human: number, cast: readonly number[], sport: SportKey, play: boolean): void {
    const long = RACE[sport];
    const root = this.find('.track');
    root.hidden = !play || !long;
    if (!long || !play) return;
    this.fill('.dots', state.players.map((_, id) => `<i data-id="${id}" class="${id === human ? 'me' : ''}" style="--c:${GENERALS[cast[id]!]!.uniform}"></i>`).join(''));
    for (const el of this.find('.dots').children as HTMLCollectionOf<HTMLElement>) el.style.left = `${(100 * clamp(state.players[Number(el.dataset.id)]!.body.x / long)).toFixed(2)}%`;
  }

  /** Kto jak stoi w tej konkurencji, a po niej ile za to dostał. */
  private board(state: OlimpiadaState, human: number, cast: readonly number[], sport: SportKey): void {
    const final = state.phase === 'show';
    const places = final ? state.players.map((p) => p.places.at(-1)!) : standing(state);
    const marks = state.players.map((p) => (final ? p.marks.at(-1)! : PLAY[sport].mark(p.body)));
    const order = state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b);
    const many = TRIES[sport];
    // W szesnaście osób w trakcie gry wystarczy czołówka i własny wiersz.
    const shown = final || order.length <= 8 ? order : order.filter((id, i) => i < 6 || id === human);
    const medal = ['gold', 'silver', 'bronze'];
    this.fill('.board', `<table>${shown.map((id) => {
      const p = state.players[id]!;
      const g = GENERALS[cast[id]!]!;
      const none = !final && ((many && !p.body.tries.length) || !marks[id]!.ok);
      const value = none ? '–' : TEXTS.value(sport, marks[id]!);
      const won = final && places[id]! <= 3 && p.gain ? medal[places[id]! - 1]! : '';
      return `<tr class="${id === human ? 'me' : ''}"><th class="${won}">${none ? '' : places[id]}</th><td style="--c:${g.uniform}"><span>${plain(g.name)}</span></td><td>${value}</td>${final ? `<td class="gain">${TEXTS.gain(p.gain)}</td>` : ''}</tr>`;
    }).join('')}</table>${!final && many ? `<footer>${TEXTS.tries} <b>${Array.from({ length: many }, (_, i) => { const v = state.players[human]!.body.tries[i]; return v === undefined ? '·' : TEXTS.sport[sport].value(v); }).join('</b><b>')}</b></footer>` : ''}`);
  }

  private tools(state: OlimpiadaState, body: Body, sport: SportKey, t: number, gear: boolean): void {
    const meter = state.phase === 'play' ? meterOf(state, body, sport, t, gear) : null;
    // Miejsce na wskaźnik zostaje także wtedy, gdy na chwilę go nie ma, żeby klawisze nie skakały.
    const round = sport === 'hammer' || sport === 'dive';
    this.find('.meter').hidden = round || !METERS.has(sport);
    this.find('.meter').classList.toggle('off', !meter);
    if (meter) {
      this.fill('.meter small', meter.label);
      this.fill('.rail em', meter.zones.map(([from, to, kind]) => `<i class="${kind}" style="left:${(100 * clamp(from)).toFixed(1)}%;right:${(100 * (1 - clamp(to))).toFixed(1)}%"></i>`).join(''));
      this.find('.rail u').style.left = `${(100 * clamp(meter.at)).toFixed(1)}%`;
      this.find('.rail').className = `rail ${meter.tone ?? ''}`;
    }

    const beat = sport === 'swim' || sport === 'ribbon';
    this.find('.beat').hidden = !beat;
    if (beat) this.notes(state, body, sport, t);

    const dial = state.phase === 'play' && ((sport === 'hammer' && body.stage === 0) || (sport === 'dive' && body.stage === 1));
    this.find('.dial').hidden = !round;
    this.find('.dial').classList.toggle('off', !dial);
    if (dial) this.dial(body, sport, t, gear);
  }

  private notes(state: OlimpiadaState, body: Body, sport: SportKey, t: number): void {
    const { course } = state;
    const list: Note[] = [];
    const ribbon = sport === 'ribbon';
    const pace = ribbon ? PACE.ribbon : PACE.swim;
    for (let i = Math.max(0, body.n - 1); i < (ribbon ? course.length / 2 : course.length) && list.length < 12; i++) list.push({ at: ribbon ? course[i * 2]! : course[i]!, side: ribbon ? course[i * 2 + 1]! : i % 2 ? 1 : -1, done: i < body.n });
    const key = list.filter(({ done }) => !done).map(({ at, side }) => `${at}:${side}`).join(' ');
    if (this.keys.notes !== key) {
      this.keys.notes = key;
      this.find('.lane').innerHTML = list.filter(({ done }) => !done).map(({ at, side }) => `<i data-at="${at}" class="${side < 0 ? 'l' : 'r'}">${ARROW}</i>`).join('');
    }
    for (const el of this.find('.lane').children as HTMLCollectionOf<HTMLElement>) el.style.translate = `${((Number(el.dataset.at) - t) * pace).toFixed(1)}px 0`;
    const window = ribbon ? RIBBON.window : SWIM.window;
    const hit = t - body.goodAt < 9 ? 'hit' : t - body.slipAt < 12 ? 'miss' : '';
    const ring = this.find('.ring');
    ring.className = `ring ${hit}`;
    ring.style.setProperty('--w', `${Math.round(window * pace * 0.9)}px`);
  }

  /** Kociołek widziany z góry, gdzie przód jest po prawej, albo skoczek z boku, który ma wpaść głową w dół. */
  private dial(body: Body, sport: SportKey, t: number, gear: boolean): void {
    const ease = gear ? RULES.gear.ease : 1;
    const hammer = sport === 'hammer';
    const arc = (from: number, to: number, r: number, cls: string) => {
      const [a, b] = [from * Math.PI * 2, to * Math.PI * 2];
      return `<path class="${cls}" d="M${(Math.cos(a) * r).toFixed(1)} ${(-Math.sin(a) * r).toFixed(1)}A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 0 ${(Math.cos(b) * r).toFixed(1)} ${(-Math.sin(b) * r).toFixed(1)}"/>`;
    };
    if (hammer) {
      const speed = body.v / HAMMER.fast;
      const ready = speed > 0.6;
      const turn = body.a % 1;
      this.fill('.dial svg', `<circle r="46" class="base"/>${arc(HAMMER.tap - HAMMER.fine * ease, HAMMER.tap + HAMMER.fine * ease, 46, 'left')}${arc(-HAMMER.cage * 0.75 * ease, HAMMER.cage * 0.75 * ease, 46, ready ? 'right ready' : 'right')}<text x="-24" y="5">A</text><text x="24" y="5">D</text><g class="pot" transform="rotate(${(-turn * 360).toFixed(0)})"><path d="M0 0H44"/><circle cx="46" r="9"/></g><circle r="7" class="man"/>`);
      this.fill('.dial small', `${TEXTS.speed} <b class="${ready ? 'ready' : ''}">${Math.round(speed * 100)}%</b>`);
    } else {
      // Zero to stanie prosto, a w pół obrotu głowa jest na dole.
      this.fill('.dial svg', `<circle r="46" class="base"/>${arc(-0.25 - DIVE.miss * ease * 0.8, -0.25 + DIVE.miss * ease * 0.8, 46, 'left')}<g class="body" transform="rotate(${((body.a % 1) * 360).toFixed(0)})"><path d="M0 30V-22"/><circle cy="-32" r="11"/></g>`);
      const left = Math.max(0, DIVE.fall - (t - body.since));
      this.fill('.dial small', `<b>${TEXTS.flips(Math.floor(body.a))}</b><s style="width:${Math.round((100 * left) / DIVE.fall)}%"></s>`);
    }
  }
}

/** Pasek ze wskazówką dla sportów, w których liczy się jedna chwila albo równowaga. */
function meterOf(state: OlimpiadaState, body: Body, sport: SportKey, t: number, gear: boolean): Meter | null {
  const since = t - body.since;
  const ease = gear ? RULES.gear.ease : 1;
  if (sport === 'walk') return { label: TEXTS.speed, at: body.v / 0.26, zones: [[0, WALK.legal / 0.26, 'good'], [WALK.legal / 0.26, 1, judgeIn(state.course, t) <= WALK.warn ? 'bad' : 'fine']] };
  if (sport === 'bike') {
    const land = landAt(state.course, body.x);
    const { beat } = BIKE.lands[land]!;
    const ratio = body.side && t >= body.lock ? (t - body.pressAt) / beat : 1;
    const wide = BIKE.spread * 0.42 * ease;
    return { label: TEXTS.lands[land]!, at: ratio / 2, zones: [[0, BIKE.chain / 2, 'bad'], [(1 - wide) / 2, (1 + wide) / 2, 'good']] };
  }
  if (sport === 'vault') {
    if (body.stage === 0) return { label: TEXTS.speed, at: body.v / (VAULT.fast * 1.25), zones: [[0.75, 1, 'good']] };
    return body.stage === 1 ? { label: TEXTS.pole, at: body.a / VAULT.late, zones: [[(VAULT.best - 0.13 * ease) / VAULT.late, (VAULT.best + 0.13 * ease) / VAULT.late, 'good']] } : null;
  }
  if (sport === 'lift') {
    if (body.stage === 2) return null;
    if (body.stage === 0) return { label: TEXTS.sport.lift.name, at: body.x, zones: [[0.94, 1, 'good']] };
    return { label: `${TEXTS.balance}, ${Math.floor(body.v)} kg`, at: (body.a + 1) / 2, zones: [[0, 0.12, 'bad'], [0.38, 0.62, 'good'], [0.88, 1, 'bad']], tone: Math.abs(body.a) > 0.6 ? 'bad' : '' };
  }
  if (sport === 'ski') {
    if (body.stage === 0) {
      const all = SKI.inrun + SKI.late;
      return { label: TEXTS.takeoff, at: since / all, zones: [[(SKI.inrun - 8 * ease) / all, Math.min(1, (SKI.inrun + 8 * ease) / all), 'good']] };
    }
    const left = SKI.flight - since;
    if (body.stage === 1 && left <= SKI.land) return body.n ? null : { label: TEXTS.landing, at: 1 - left / SKI.land, zones: [[1 - (SKI.ideal + 8 * ease) / SKI.land, 1 - (SKI.ideal - 8 * ease) / SKI.land, 'good']] };
    return body.stage === 1 ? { label: TEXTS.balance, at: (body.a + 1) / 2, zones: [[0, 0.12, 'bad'], [0.4, 0.6, 'good'], [0.88, 1, 'bad']], tone: Math.abs(body.a) > 0.6 ? 'bad' : '' } : null;
  }
  return null;
}
