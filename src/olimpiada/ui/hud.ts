import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { BIKE, DIVE, HAMMER, HORSE, RIBBON, RULES, SKI, SPRINT, type SportKey, SWIM, VAULT, WALK } from '../data/rules.ts';
import { type KeyHint, type KeyName, TEXTS } from '../data/texts.ts';
import { clockOf, sportOf, standing } from '../sim/olimpiada.ts';
import { judgeOf, landAt, PLAY } from '../sim/sports.ts';
import type { Body, OlimpiadaState } from '../sim/types.ts';
import type { Act, Pad } from './keys.ts';
import type { World } from './world.ts';

export type Word = { text: string; note: string; tone: 'good' | 'top' | 'bad' | 'flat'; until: number };
type Zone = readonly [from: number, to: number, kind: 'good' | 'bad' | 'fine'];
type Meter = { label: string; at: number; zones: readonly Zone[]; tone?: 'bad' | ''; /** Gdzie jest mysz. */ mouse?: number };
type Note = { at: number; way: number };

/** Długości wyścigów. Tam, gdzie się nie ściga, zamiast paska jest tabela. */
const RACE: Partial<Record<SportKey, number>> = { sprint: SPRINT.length, walk: WALK.length, horse: HORSE.length, bike: BIKE.length, swim: SWIM.length };
const TRIES: Partial<Record<SportKey, number>> = { vault: VAULT.tries, hammer: HAMMER.tries, ski: SKI.tries, dive: DIVE.tries };
const METERS: ReadonlySet<SportKey> = new Set(['hammer', 'walk', 'bike', 'vault', 'lift', 'ski']);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ARROW = '<svg viewBox="0 0 24 24"><path d="M14.5 3 5 12l9.500 9v-5.500H20v-7h-5.500z"/></svg>';
/** Ile pikseli na tick jadą strzałki z rytmem. */
const PACE = { swim: 3.4, ribbon: 3.6 };
const WAYS = ['', 'l', 'r', 'u', 'd'];
/** Mysz i to, co się nią robi: klik, przechył na boki, kółka albo machnięcia. */
const mouse = (kind: string): string => `<svg class="mouse ${kind}" viewBox="0 0 48 48"><g class="body"><rect x="15" y="9" width="18" height="29" rx="9"/><path class="button" d="M24 9v12H15v-3a9 9 0 0 1 9-9z"/><path class="line" d="M15 21h18M24 9v12"/></g>${{
  click: '', tilt: '<path class="go" d="M11 18l-6 6 6 6M37 18l6 6-6 6"/>', circle: '<path class="go" d="M7 30a19 19 0 1 1 6 9M14 31l-7-2-2 7"/>', swipe: '<path class="go" d="M11 19l-6 5 6 5M37 19l6 5-6 5M19 6l5-5 5 5M19 42l5 5 5-5"/>',
}[kind]}</svg>`;
const CAPS: Record<KeyName, string> = { A: '<kbd>A</kbd>', D: '<kbd>D</kbd>', W: '<kbd>W</kbd>', S: '<kbd>S</kbd>', Q: '<kbd>Q</kbd>', E: '<kbd>E</kbd>', space: `<kbd>${TEXTS.space}</kbd>`, click: mouse('click'), tilt: mouse('tilt'), circle: mouse('circle'), swipe: mouse('swipe') };
const ACTS: Partial<Record<KeyName, Act>> = { A: 'left', D: 'right', W: 'up', S: 'down', Q: 'lower', E: 'higher', space: 'act', click: 'act', circle: 'act' };
const capsOf = (keys: readonly KeyHint[]): string => keys.map(({ key, text }) => `<div class="key" data-key="${key}">${CAPS[key]}<span>${text}</span></div>`).join('');
/** Sporty, w których drugi krok zaczyna się po pierwszym, a nie obok niego. */
const STAGED: ReadonlySet<SportKey> = new Set(['vault', 'hammer', 'lift', 'ski']);
/** Czy ten klawisz coś teraz robi. Tam, gdzie gra zmienia się po drodze, reszta klawiszy przygasa. */
function useful(sport: SportKey, key: KeyName, body: Body): boolean {
  if (sport === 'lift') return (key === 'space') === !body.stage;
  if (sport === 'vault') return body.stage ? key === 'space' && body.stage === 1 : key !== 'space' || body.x >= VAULT.runway - VAULT.zone;
  return true;
}

/** Wszystko, co jest na obrazku, a nie jest stadionem: karta konkurencji, klawisze, wskaźniki, pasek wyścigu i tabela. */
export class Hud {
  word: Word | null = null;
  /** Podpowiedź dla kogoś, kto psuje ciągle to samo. */
  tip: { text: string; until: number } | null = null;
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
      <div class="aims"></div>
      <svg class="cursor" viewBox="-4 -4 32 36"><circle r="3"/><path d="M0 0v24l6-6 4 9 5-2-4-9h8z"/></svg>
      <div class="whirl"><svg viewBox="-150 -150 300 300"></svg></div>
      <div class="bench"><div class="advice"></div><div class="judge"></div><div class="desk">
        <div class="caps left"></div>
        <div class="tool">
          <div class="meter"><small></small><div class="rail"><em></em><s></s><u></u></div></div>
          <div class="beat"><div class="lane"></div><div class="ring"></div></div>
          <div class="dial"><svg viewBox="-60 -60 120 120"></svg><small></small></div>
        </div>
        <div class="caps right"></div>
      </div></div>`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.keys = {};
    this.word = null;
    this.tip = null;
  }
  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: OlimpiadaState, human: number, cast: readonly number[], world: World, pad: Pad, demo: { x: number; y: number } | boolean = false): void {
    const sport = sportOf(state);
    const words = TEXTS.sport[sport];
    const me = state.players[human]!;
    const t = clockOf(state);
    const play = state.phase === 'play' || state.phase === 'ready';
    const over = state.phase === 'over';

    // Karta konkurencji, póki wszyscy się przebierają, a w pokazie same kroki na górze.
    this.find('.ticket').hidden = state.phase !== 'dress' && !demo;
    this.find('.ticket').classList.toggle('demo', !!demo);
    if (state.phase === 'dress' || demo) {
      const now = demo && STAGED.has(sport) ? Math.min(1, me.body.stage) : -1;
      const steps = words.steps.map((text, i) => `<li class="${i === now ? 'now' : ''}">${text}</li>`).join('');
      this.fill('.ticket', `<small>${demo ? TEXTS.demo : state.round === RULES.rounds - 1 ? TEXTS.last : TEXTS.nth(state.round + 1, RULES.rounds)}</small><h2>${words.name}</h2><ol>${steps}</ol>`);
    }

    this.tags(state, human, cast, world, play);
    this.find('.tags').hidden ||= !!demo;
    this.track(state, human, cast, sport, play && !demo);
    if (++this.slow % 5 === 0 || state.phase === 'show') this.board(state, human, cast, sport);
    this.find('.board').hidden = !(state.phase === 'show' || (state.phase === 'play' && !RACE[sport])) || over || !!demo;
    this.find('.board').classList.toggle('final', state.phase === 'show');

    const desk = this.find('.desk');
    desk.hidden = !play || me.body.done > 0;
    if (!desk.hidden) {
      // Klawisze stoją tak jak na klawiaturze, a między nimi jest to, na co trzeba patrzeć.
      const half = Math.ceil(words.keys.length / 2);
      this.fill('.caps.left', capsOf(words.keys.slice(0, half)));
      this.fill('.caps.right', capsOf(words.keys.slice(half)));
      for (const el of desk.querySelectorAll<HTMLElement>('.key')) {
        const key = el.dataset.key as KeyName;
        el.classList.toggle('on', key === 'swipe' ? pad.swinging : !!ACTS[key] && pad.held[ACTS[key]]);
        el.classList.toggle('idle', state.phase === 'play' && !useful(sport, key, me.body));
      }
      const locked = state.phase === 'play' && t < me.body.lock;
      desk.classList.toggle('locked', locked);
      this.tools(state, me.body, sport, t, me.gear, pad);
    }
    this.whirl(state, me.body, sport, me.gear, world, pad);
    const cursor = this.find('.cursor');
    cursor.hidden = typeof demo !== 'object';
    if (typeof demo === 'object') {
      cursor.style.translate = `${Math.round(demo.x)}px ${Math.round(demo.y)}px`;
      cursor.classList.toggle('on', pad.held.act && sport !== 'ribbon');
    }
    // Kółka na tym, co można kliknąć. Nie mówią, kto jest kim.
    const aims = sport === 'fence' && state.phase === 'play' ? world.targets() : [];
    this.find('.aims').hidden = !aims.length;
    this.fill('.aims', aims.map(({ spot }) => `<i data-spot="${spot}"></i>`).join(''));
    [...(this.find('.aims').children as HTMLCollectionOf<HTMLElement>)].forEach((el, i) => {
      const { x, y, r } = aims[i]!;
      el.style.cssText = `translate:calc(${Math.round(x)}px - 50%) calc(${Math.round(y)}px - 50%);width:${Math.round(r * 2)}px;height:${Math.round(r * 2)}px`;
    });

    const referee = this.find('.referee');
    referee.hidden = !(sport === 'walk' && state.phase === 'play' && !me.body.done);
    if (!referee.hidden) {
      const { left, warn } = judgeOf(state.course, t);
      const look = left <= 0 ? 'looks' : left <= warn ? 'soon' : 'away';
      referee.className = `referee ${look}${demo ? ' low' : ''}`;
      this.fill('.referee', TEXTS.judge[look]);
    }

    const { tip } = this;
    const told = tip && state.tick < tip.until && state.phase === 'play' && !demo;
    this.find('.advice').hidden = !told;
    if (told) this.fill('.advice', tip.text);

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

  private tools(state: OlimpiadaState, body: Body, sport: SportKey, t: number, gear: boolean, pad: Pad): void {
    const meter = state.phase === 'play' ? meterOf(state, body, sport, t, gear, pad.aim) : null;
    // Miejsce na wskaźnik zostaje także wtedy, gdy na chwilę go nie ma, żeby klawisze nie skakały.
    const round = sport === 'dive';
    this.find('.meter').hidden = !METERS.has(sport);
    this.find('.meter').classList.toggle('off', !meter);
    if (meter) {
      this.fill('.meter small', meter.label);
      this.fill('.rail em', meter.zones.map(([from, to, kind]) => `<i class="${kind}" style="left:${(100 * clamp(from)).toFixed(1)}%;right:${(100 * (1 - clamp(to))).toFixed(1)}%"></i>`).join(''));
      this.find('.rail u').style.left = `${(100 * clamp(meter.at)).toFixed(1)}%`;
      this.find('.rail s').hidden = meter.mouse === undefined;
      this.find('.rail s').style.left = `${(100 * clamp(meter.mouse ?? 0)).toFixed(1)}%`;
      this.find('.rail').className = `rail ${meter.tone ?? ''}`;
    }

    const beat = sport === 'swim' || sport === 'ribbon';
    this.find('.beat').hidden = !beat;
    if (beat) this.notes(state, body, sport, t);

    const dial = state.phase === 'play' && round && body.stage === 1;
    this.find('.dial').hidden = !round;
    this.find('.dial').classList.toggle('off', !dial);
    if (dial) this.dial(body, t, gear);
  }

  private notes(state: OlimpiadaState, body: Body, sport: SportKey, t: number): void {
    const { course } = state;
    const list: Note[] = [];
    const ribbon = sport === 'ribbon';
    const pace = ribbon ? PACE.ribbon : PACE.swim;
    for (let i = body.n; i < course.length / 2 && list.length < 12; i++) list.push({ at: course[i * 2]!, way: course[i * 2 + 1]! });
    const key = list.map(({ at, way }) => `${at}:${way}`).join(' ');
    if (this.keys.notes !== key) {
      this.keys.notes = key;
      this.find('.lane').innerHTML = list.map(({ at, way }) => `<i data-at="${at}" class="${WAYS[way]}">${ARROW}</i>`).join('');
    }
    for (const el of this.find('.lane').children as HTMLCollectionOf<HTMLElement>) el.style.translate = `${((Number(el.dataset.at) - t) * pace).toFixed(1)}px 0`;
    const window = ribbon ? RIBBON.window : SWIM.window;
    const hit = t - body.goodAt < 9 ? 'hit' : t - body.slipAt < 12 ? 'miss' : '';
    const ring = this.find('.ring');
    ring.className = `ring ${hit}`;
    ring.style.setProperty('--w', `${Math.round(window * pace * 0.9)}px`);
  }

  /** Kółko wokół generała w rzucie kotłem: po prawej jest przód, a kocioł jest tam, gdzie mysz. */
  private whirl(state: OlimpiadaState, body: Body, sport: SportKey, gear: boolean, world: World, pad: Pad): void {
    const root = this.find('.whirl');
    const on = sport === 'hammer' && (state.phase === 'ready' || (state.phase === 'play' && !body.stage && !body.done));
    root.hidden = !on;
    if (!on) return;
    const { x, y } = world.belly();
    root.style.translate = `calc(${Math.round(x)}px - 50%) calc(${Math.round(y)}px - 150px)`;
    const speed = Math.min(1, Math.abs(body.v) / HAMMER.fast);
    const ready = speed > 0.8;
    const spinning = state.phase === 'play' && body.x >= 0 && pad.held.act;
    const turn = spinning ? body.a : pad.aim;
    const wide = HAMMER.cage * 0.75 * (gear ? RULES.gear.ease : 1);
    this.fill('.whirl svg', `<circle r="128" class="base"/>${arc(-wide, wide, 128, ready ? 'front ready' : 'front')}<g class="pot ${spinning ? 'on' : ''}" transform="rotate(${(-(turn % 1) * 360).toFixed(0)})"><circle cx="128" r="15"/></g>`);
  }

  /** Skoczek z boku, który ma wpaść głową w dół. */
  private dial(body: Body, t: number, gear: boolean): void {
    const ease = gear ? RULES.gear.ease : 1;
    // Zero to stanie prosto, a w pół obrotu głowa jest na dole.
    this.fill('.dial svg', `<circle r="46" class="base"/>${arc(-0.25 - DIVE.miss * ease * 0.8, -0.25 + DIVE.miss * ease * 0.8, 46, 'left')}<g class="body" transform="rotate(${((body.a % 1) * 360).toFixed(0)})"><path d="M0 30V-22"/><circle cy="-32" r="11"/></g>`);
    const left = Math.max(0, DIVE.fall - (t - body.since));
    this.fill('.dial small', `<b>${TEXTS.flips(Math.floor(body.a))}</b><s style="width:${Math.round((100 * left) / DIVE.fall)}%"></s>`);
  }
}

/** Łuk na kółku, w częściach obrotu. Zero jest po prawej, a dalej przeciwnie do zegara. */
function arc(from: number, to: number, r: number, cls: string): string {
  const [a, b] = [from * Math.PI * 2, to * Math.PI * 2];
  return `<path class="${cls}" d="M${(Math.cos(a) * r).toFixed(1)} ${(-Math.sin(a) * r).toFixed(1)}A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 0 ${(Math.cos(b) * r).toFixed(1)} ${(-Math.sin(b) * r).toFixed(1)}"/>`;
}

/** Pasek ze wskazówką dla sportów, w których liczy się jedna chwila albo równowaga. */
function meterOf(state: OlimpiadaState, body: Body, sport: SportKey, t: number, gear: boolean, aim: number): Meter | null {
  const since = t - body.since;
  const ease = gear ? RULES.gear.ease : 1;
  if (sport === 'hammer') return body.stage || body.done ? null : { label: TEXTS.speed, at: Math.abs(body.v) / HAMMER.fast, zones: [[0.8, 1, 'good']] };
  if (sport === 'walk') {
    const { left, warn } = judgeOf(state.course, t);
    return { label: TEXTS.speed, at: body.v / 0.24, zones: [[0, WALK.legal / 0.24, 'good'], [WALK.legal / 0.24, 1, left <= warn ? 'bad' : 'fine']] };
  }
  if (sport === 'bike') {
    // Wskazówka z lewej znaczy, że bieg jest za ciężki, a z prawej, że za lekki.
    const land = landAt(state.course, body.x);
    const off = land + 1 - (body.n || 3);
    const label = TEXTS.gear(body.n || 3, TEXTS.lands[land]!);
    return { label: off ? `${label}: ${off < 0 ? TEXTS.heavy : TEXTS.light}` : label, at: 0.5 + off * 0.115, zones: [[0, 0.33, 'bad'], [0.44, 0.56, 'good'], [0.67, 1, 'bad']], tone: body.a > 0.35 ? 'bad' : '' };
  }
  if (sport === 'vault') {
    if (body.stage === 0) return { label: TEXTS.run, at: body.x / VAULT.runway, zones: [[1 - VAULT.zone / VAULT.runway, 1, 'good']] };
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
    return body.stage === 1 ? { label: TEXTS.wind, at: (body.a + 1) / 2, mouse: (aim + 1) / 2, zones: [[0, 0.12, 'bad'], [0.4, 0.6, 'good'], [0.88, 1, 'bad']], tone: Math.abs(body.a) > 0.6 ? 'bad' : '' } : null;
  }
  return null;
}
