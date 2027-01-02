import { GENERALS } from '../../data/generals.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { FACES, HEADS, TRAITS, traitsOf } from '../data/look.ts';
import { CROWD, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { dist, ministerAt, routeOf } from '../sim/crowd.ts';
import { gateAt, isExposed, isJailed, isOnStreet, isSwapped, spreadOf, steadyOf } from '../sim/shots.ts';
import type { GameEvent, Player, Point, Role, VipState } from '../sim/types.ts';
import { canPush, canStart, checkTicks, handTarget, handTicks, hasRoofLeft, IDLE_INPUT, isHunted, isRaised, livesOf, OWN, ownBox, pickAt, placesOf, raiseTicks, rangeOf } from '../sim/vip.ts';
import { mugshot } from './poster.ts';
import type { Spot } from './world.ts';

type Handlers = CardHandlers;

/** Tyle ticków trzyma się na ekranie wiadomość o tym, co się właśnie stało. */
const NEWS_TICKS = 170;
const RING = 2 * Math.PI * 26;
/** Głowa ministra w meloniku. Stracony ma na niej krzyżyk. */
const HEAD = '<svg viewBox="0 0 30 32" aria-hidden="true"><ellipse cx="15" cy="20" rx="9.5" ry="10.5" class="face" /><path d="M6 13c-1-15 19-15 18 0z" class="hat" /><rect x="1.5" y="11.5" width="27" height="4.6" rx="2.3" class="hat" /><path d="M7 21c3-3 6-2 8 0c2-2 5-3 8 0c-2 4-6 4-8 1c-2 3-6 3-8-1z" class="hair" /><path d="M5 6l20 22M25 6L5 28" class="lost" /></svg>';
const MOUSE = { left: 'M10 2v9H2V9a8 8 0 0 1 8-7z', right: 'M10 2v9h8V9a8 8 0 0 0-8-7z' };
const mouse = (side: 'left' | 'right') => `<svg viewBox="0 0 20 26" aria-hidden="true"><rect x="1.5" y="1.5" width="17" height="23" rx="8.5" /><path d="${MOUSE[side]}" class="on" /></svg>`;
const ROLES: Record<'guard' | 'attack', readonly Role[]> = { guard: ['roof', 'suit', 'plain'], attack: ['window', 'bomb', 'gun'] };

/** Trzy cechy z listu gończego, słowami i w tej kolejności, w jakiej dopisuje je sztab. */
const namesOf = (look: number): string[] => {
  const [coat, head, face] = traitsOf(look);
  return [TEXTS.coats[coat]!, TEXTS.heads[HEADS[head]!], TEXTS.faces[FACES[face]!]];
};

/** Które klawisze teraz działają. Strzelec i snajper na ulicy robią co innego niż na górze. */
const keysOf = (p: Player): keyof typeof TEXTS.keys => (p.role === 'window' && p.window < 0 ? 'street' : p.role === 'roof' && !p.roof ? 'ground' : p.role);

/** Panel menu, pasek z punktami, droga ministra, karta przed rundą, luneta, podpisy i wiadomości. */
export class Hud {
  private readonly parts: Record<'bar' | 'clock' | 'chips' | 'tags' | 'road' | 'card' | 'keys' | 'poster' | 'alarms' | 'cross' | 'scope' | 'sill' | 'pointer' | 'hint' | 'jail' | 'complaint' | 'big' | 'note', HTMLElement>;
  private readonly arc: SVGElement;
  private readonly aim: SVGElement;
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
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, handlers: Handlers) {
    this.hats = art.hats;
    root.innerHTML = `
      <div class="sill" hidden></div>
      <div class="scope" hidden><svg viewBox="-500 -500 1000 1000" aria-hidden="true"><path d="M-500 0H-14M14 0H500M0-500V-14M0 14V500" /><path d="M-60-8V8M-120-8V8M-180-8V8M60-8V8M120-8V8M180-8V8M-8 60H8M-8 120H8M-8 180H8" /><circle class="aim" r="100" /><circle class="eye" r="3" /></svg></div>
      <div class="tags"></div>
      <i class="pointer" hidden></i>
      <div class="cross" hidden><svg viewBox="-30 -30 60 60" aria-hidden="true"><circle r="26" class="arc" /><circle r="4.5" class="dot" /></svg></div>
      <div class="road" hidden><i><b></b></i><span class="flag" aria-hidden="true"></span><p></p></div>
      <section class="card" hidden></section>
      <aside class="poster" hidden></aside>
      <div class="alarms"></div>
      <div class="keys" hidden></div>
      <p class="hint" aria-live="polite"></p>
      <div class="jail" hidden><div><h2></h2><p class="who"></p><p class="left"></p></div></div>
      <div class="complaint" hidden><h2>${TEXTS.complaint.title}</h2><p>${TEXTS.complaint.text}</p><small>${TEXTS.complaint.left}</small><i><b></b></i></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note" aria-live="polite"></p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(`.${name}`)!;
    this.parts = {
      bar: find('bar'), clock: find('clock'), chips: find('chips'), tags: find('tags'), road: find('road'), card: find('card'), keys: find('keys'), poster: find('poster'), alarms: find('alarms'),
      cross: find('cross'), scope: find('scope'), sill: find('sill'), pointer: find('pointer'), hint: find('hint'), jail: find('jail'), complaint: find('complaint'), big: find('big'), note: find('note'),
    };
    this.arc = root.querySelector<SVGElement>('.arc')!;
    this.aim = root.querySelector<SVGElement>('.aim')!;
    this.cards = new Cards(root, 'vip', choice, art, handlers);
  }

  showResults(state: VipState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: placesOf(state),
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.hits, TEXTS.columns.caught, TEXTS.columns.saved, TEXTS.columns.wrong],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.hits, p.caught, p.saved, p.wrong];
      },
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    const { bar, road, card, keys, poster, cross, scope, sill, pointer, jail, complaint, tags, alarms, hint } = this.parts;
    bar.hidden = !on;
    for (const element of [road, card, keys, poster, cross, scope, sill, pointer, jail, complaint]) element.hidden = true;
    tags.innerHTML = alarms.innerHTML = '';
    hint.textContent = '';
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
      const own = 'player' in e && e.player === human;
      if (e.type === 'plan' || e.type === 'tally') this.news.until = 0;
      if (e.type === 'hit') {
        own ? say(TEXTS.hitYou, points.hit) : say(TEXTS.hit(name(e.player)), guard ? 0 : points.team, !guard);
        if (e.left === 1) this.news.text += `. ${TEXTS.lastOne}`;
      }
      if (e.type === 'saved') {
        if (e.by === human) say(TEXTS.savedYou, points.saved);
        else if (own) say(TEXTS.savedFrom(name(e.by)), 0, false);
      }
      if (e.type === 'caught' && own) say(TEXTS.caughtYou(name(e.whom)), e.wanted ? points.wanted : points.caught);
      if (e.type === 'caught' && e.whom === human) this.jailer = name(e.player);
      if (e.type === 'killed') {
        if (own) say(TEXTS.killedYou(name(e.whom)), guard ? points.shot : points.guard);
        else if (e.whom === human && guard) say(TEXTS.killedBy(name(e.player)), 0, false);
        else if (e.whom === human) this.jailer = name(e.player);
      }
      if (e.type === 'civil' && own) say(TEXTS.civilYou, guard ? points.civil : points.stray);
      if (e.type === 'wrong' && own) say(TEXTS.wrongYou, points.wrong);
      if (e.type === 'papers' && own) say(TEXTS.papersYou, 0, false);
      if (e.type === 'carried') {
        if (own) e.by >= 0 ? say(TEXTS.bombYou, points.bomb) : say(TEXTS.cakeYou);
        else if (e.by === human) say(TEXTS.bombLost(name(e.player)), 0, false);
      }
      if (e.type === 'full' && own) say(TEXTS.hints.full, 0, false);
      if (e.type === 'clue') {
        const trait = namesOf(state.players[e.player]!.look)[e.known - 1]!;
        if (own) say(TEXTS.clueYou(trait), 0, false);
        else if (guard && state.players[human]!.hunt === e.player) say(TEXTS.clue(trait));
      }
    }
  }

  /** `at` to punkt pod kursorem albo na środku ekranu, a `pixels` mówi, ile pikseli ma rozrzut lunety. */
  update(state: VipState, cast: readonly number[], human: number, at: Point | null, alpha: number, zoom = 0, pixels: (slope: number) => number = () => 0): void {
    const p = state.players[human]!;
    const { clock: watch, big, jail, complaint } = this.parts;
    const left = state.phaseEndsAt - state.tick;
    const clock = `${state.round + 1}/${RULES.rounds}`;
    if (watch.textContent !== clock) watch.textContent = clock;

    if (state.phase === 'countdown') this.announce(String(Math.ceil(left / TICKS_PER_SECOND)));
    else if (state.phase === 'play' && state.tick - state.phaseAt < 60) this.announce(TEXTS.start);
    else if (state.phase === 'tally') {
      const { hits, walked } = state.minister;
      const there = walked >= routeOf(state).length;
      this.announce(hits >= livesOf(state) ? TEXTS.enough : !there ? TEXTS.late : hits ? TEXTS.dirty(hits) : TEXTS.clean, p.gained ? TEXTS.gain(p.gained) : '');
    } else this.announce('');
    big.classList.toggle('low', state.phase === 'tally');

    this.updateCard(state, human, at);
    this.updateRoad(state);
    this.updateHint(state, human);
    this.updateKeys(state, human);
    this.updatePoster(state, cast, human);
    this.updateCross(state, human, alpha, zoom, pixels);
    this.updateChips(state, cast, human);

    const jailed = state.phase === 'play' && isJailed(state, p);
    jail.hidden = !jailed;
    jail.classList.toggle('dead', p.shot);
    if (jailed) {
      jail.querySelector('h2')!.textContent = p.shot ? TEXTS.jail.dead : TEXTS.jail.title;
      jail.querySelector('.who')!.textContent = this.jailer ? (p.shot ? TEXTS.jail.shotBy : TEXTS.jail.by)(this.jailer) : '';
      jail.querySelector('.left')!.textContent = TEXTS.jail.left(Math.ceil((p.jailUntil - state.tick) / TICKS_PER_SECOND));
    }
    const sorry = state.phase === 'play' ? p.sorryUntil - state.tick : 0;
    complaint.hidden = sorry <= 0;
    if (sorry > 0) complaint.querySelector<HTMLElement>('b')!.style.width = `${(sorry / RULES.lunge.sorryTicks) * 100}%`;
  }

  /** Karta przed rundą: po której jesteś stronie, trzy role do wyboru i czym się je wybiera. */
  private updateCard(state: VipState, human: number, at: Point | null): void {
    const { card } = this.parts;
    const p = state.players[human]!;
    const plan = state.phase === 'plan';
    card.hidden = !plan;
    if (!plan) return;
    const side = p.guard ? 'guard' : 'attack';
    const key = `${state.round}${side}`;
    if (key !== this.cardKey) {
      this.cardKey = key;
      card.className = `card ${side}`;
      const rows = ROLES[side].map((role) => `<li data-role="${role}">${mouse(role === 'bomb' || role === 'plain' ? 'right' : 'left')}<div><b>${TEXTS.roles[role].name}</b><em>${TEXTS.plan.pick[role]}</em><span>${TEXTS.roles[role].text}</span></div></li>`).join('');
      card.innerHTML = `<small>${TEXTS.round(state.round + 1)}</small><h2>${TEXTS.plan[side].title}</h2><p>${TEXTS.plan[side].text}</p><ul>${rows}</ul><p class="warn"></p><b class="time"></b>`;
    }
    const warn = !at || pickAt(state, p, { ...IDLE_INPUT, ...at, act: true }) ? '' : at.z > 2 ? (p.guard && !hasRoofLeft(state, p) ? TEXTS.roofsFull : TEXTS.plan.taken) : !p.guard && !canStart(state, p, at.x, at.y) && canStart(state, { ...p, guard: true }, at.x, at.y) ? TEXTS.plan.close : '';
    const line = card.querySelector('.warn')!;
    if (line.textContent !== warn) line.textContent = warn;
    for (const row of card.querySelectorAll<HTMLElement>('li')) row.classList.toggle('picked', p.placed && row.dataset.role === p.role);
    const time = card.querySelector('.time')!;
    const seconds = String(Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND));
    if (time.textContent !== seconds) time.textContent = seconds;
  }

  /** Ile ministrowi zostało do wstęgi i ilu jest jeszcze sobowtórów. */
  private updateRoad(state: VipState): void {
    const { road } = this.parts;
    const on = state.phase === 'play';
    road.hidden = !on;
    if (!on) return;
    const { walked, hits } = state.minister;
    const route = routeOf(state);
    const part = Math.round((walked / route.length) * 200) / 2;
    const meters = Math.ceil(route.length - walked);
    const key = `${part}|${meters}|${hits}`;
    if (key === this.roadKey) return;
    this.roadKey = key;
    road.querySelector<HTMLElement>('b')!.style.width = `${part}%`;
    road.querySelector('p')!.innerHTML = `<span>${meters} m ${TEXTS.ribbon}</span><span class="heads">${Array.from({ length: livesOf(state) }, (_, i) => `<i class="${i < hits ? 'gone' : ''}">${HEAD}</i>`).join('')}</span>`;
  }

  /** List gończy. Obstawa na ulicy widzi, kogo szuka, a zamachowiec, co już o nim wiedzą. */
  private updatePoster(state: VipState, cast: readonly number[], human: number): void {
    const element = this.parts.poster;
    const p = state.players[human]!;
    const on = state.phase === 'play' && isOnStreet(state, p) && (!p.guard || p.hunt >= 0);
    element.hidden = !on;
    if (!on) return;
    const wanted = p.guard ? state.players[p.hunt]! : p;
    const { poster } = TEXTS;
    const hunted = p.guard || isHunted(state, human);
    const window = p.guard && wanted.window >= 0;
    const known = p.guard && isJailed(state, wanted) ? 0 : wanted.known;
    const key = `${p.guard}${p.hunt}|${wanted.look}|${known}|${hunted}${window}`;
    if (key === this.posterKey) return;
    // Nowa cecha to pieczątka na papierze, więc widać ją kątem oka.
    element.className = 'poster';
    void element.offsetWidth;
    element.className = `poster ${p.guard ? 'guard' : 'attack'}${hunted ? '' : ' calm'}${this.posterKey && known ? ' stamp' : ''}`;
    this.posterKey = key;
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const names = namesOf(wanted.look);
    const rows = Array.from({ length: TRAITS }, (_, i) => `<li${i < known ? '' : ' class="unknown"'}>${i < known ? names[i] : i === known ? poster.waiting : ''}</li>`).join('');
    const hunters = state.players.flatMap((o, i) => (o.guard && o.hunt === human ? [name(i)] : [])).join(', ');
    element.innerHTML = `<h2>${p.guard ? poster.guard : hunted ? poster.attack : poster.free}</h2>${hunted ? `${mugshot(wanted.look, known)}<p class="who">${p.guard ? name(p.hunt) : poster.by(hunters)}</p>${window ? `<p>${poster.window}</p>` : `<ul>${rows}</ul>`}` : ''}${p.guard ? `<small>${poster.pay(RULES.points.wanted, RULES.points.caught)}</small>` : ''}`;
  }

  /** Strzałki wokół celownika: w tę stronę ktoś właśnie wyjął broń. Kąt to radiany w prawo od środka ekranu, a `near` od 0 do 1 mówi, jak blisko. */
  alarm(list: readonly { angle: number; near: number }[]): void {
    const { alarms } = this.parts;
    while (alarms.children.length < list.length) alarms.insertAdjacentHTML('beforeend', `<div><svg viewBox="-20 -26 40 40" aria-hidden="true"><path d="M0-22L16 8H-16z" /></svg><b>${TEXTS.alarm}</b></div>`);
    while (alarms.children.length > list.length) alarms.lastElementChild!.remove();
    list.forEach(({ angle, near }, i) => {
      const element = alarms.children[i] as HTMLElement;
      element.style.transform = `rotate(${angle.toFixed(3)}rad) translateY(-150px) scale(${(0.8 + near * 0.6).toFixed(2)})`;
      element.querySelector('b')!.style.transform = `rotate(${(-angle).toFixed(3)}rad)`;
    });
  }

  /** Co teraz można albo trzeba zrobić. Pusty tekst, gdy nic ciekawego. */
  private hintOf(state: VipState, human: number): { text: string; bad?: boolean } {
    const p = state.players[human]!;
    const { hints } = TEXTS;
    if (state.phase !== 'play' || isJailed(state, p)) return { text: '' };
    if (state.players.some((o) => o.checkAt >= 0 && o.checkWho === CROWD + human)) return { text: hints.checked, bad: true };
    if (!p.guard && p.window >= 0 && state.players.some((o) => o.guard && o.stairsAt >= 0 && !o.leaving && o.house === p.house)) return { text: hints.climber, bad: true };
    if (state.tick < this.news.until) return { text: this.news.text, bad: !this.news.good };
    if (p.sick && state.tick - state.phaseAt < p.sick * RULES.soupTicks) return { text: hints.sick };
    if (p.stairsAt >= 0) return { text: p.leaving ? hints.out : hints.up };
    if (p.downAt >= 0) return { text: hints.shot };
    if (p.window >= 0 || p.roof) {
      if (p.window >= 0 && p.stuckUntil - state.tick > RULES.gate.shiftTicks) return { text: hints.scared, bad: true };
      if (p.scopeAt < 0) return { text: p.window >= 0 ? hints.hidden : '' };
      return { text: state.tick < p.readyAt ? hints.reload : steadyOf(state, p) < 1 ? hints.steady : hints.ready };
    }
    const on = handTarget(state, p, human);
    if (p.handAt >= 0) return { text: p.handOn === OWN ? hints.dropping : p.guard ? hints.carrying : hints.picking };
    if (p.checkAt >= 0) return { text: hints.papers };
    const m = ministerAt(state);
    if (p.role === 'gun' && p.outAt >= 0) return !isRaised(state, p) ? { text: hints.hold } : dist(m.x, m.y, p.x, p.y) > rangeOf(p) ? { text: hints.far, bad: true } : { text: hints.release };
    if (p.role === 'bomb') {
      const box = ownBox(state, human);
      if (box && !isSwapped(state) && dist(box.x, box.y, m.x, m.y) < RULES.bomb.blast) return dist(p.x, p.y, box.x, box.y) < RULES.bomb.reach ? { text: hints.fire } : { text: hints.pilot, bad: true };
      if (on !== -1 && !(on === OWN && box)) return { text: on === OWN ? hints.drop : hints.pick };
      return { text: box ? hints.wait : p.box ? '' : hints.boxLater };
    }
    if (p.guard) {
      const near = state.boxes.filter((b) => b.by >= 0 && b.firedAt < 0 && dist(b.x, b.y, p.x, p.y) < RULES.bomb.ticking);
      if (near.length) return { text: hints.ticking, bad: true };
      if (canPush(state, p) && state.players.some((o) => !o.guard && (isExposed(state, o) || (o.outAt >= 0 && dist(o.x, o.y, m.x, m.y) < RULES.alarm)))) return { text: hints.push };
      if (on !== -1) return { text: hints.carry };
    }
    if (gateAt(state, p) >= 0) {
      if (p.guard) return { text: p.role === 'roof' ? hints.gateRoof : hints.gateCheck };
      if (p.role === 'window') return { text: hints.gate };
    }
    return { text: '' };
  }

  private updateHint(state: VipState, human: number): void {
    const { hint } = this.parts;
    const { text, bad = false } = this.hintOf(state, human);
    if (hint.textContent !== text) hint.textContent = text;
    hint.classList.toggle('bad', bad);
  }

  /** Klawisze tej roli, którą gracz ma w tej chwili. */
  private updateKeys(state: VipState, human: number): void {
    const { keys } = this.parts;
    const p = state.players[human]!;
    keys.hidden = state.phase !== 'play' || isJailed(state, p);
    if (keys.hidden) return;
    const key = keysOf(p);
    if (key === this.keysKey) return;
    this.keysKey = key;
    const [left, right, use] = TEXTS.keys[key];
    keys.innerHTML = `${left ? `<p>${mouse('left')}${left}</p>` : ''}${right ? `<p>${mouse('right')}${right}</p>` : ''}${use ? `<p><kbd>E</kbd>${use}</p>` : ''}`;
  }

  /** Kropka na środku z kółkiem postępu, a przy lunecie kreski i kółko, w które poleci kula. */
  private updateCross(state: VipState, human: number, alpha: number, zoom: number, pixels: (slope: number) => number): void {
    const { cross, scope, sill } = this.parts;
    const p = state.players[human]!;
    const now = state.tick + alpha;
    const on = state.phase === 'play' && !isJailed(state, p) && p.stairsAt < 0 && state.tick >= p.sorryUntil;
    const scoped = on && zoom > 0.6 && p.scopeAt >= 0;
    scope.hidden = !scoped;
    sill.hidden = !on || p.window < 0 || scoped;
    cross.hidden = !on || scoped;
    if (scoped) {
      // Rysunek ma 1000 jednostek na wysokość ekranu.
      this.aim.setAttribute('r', String(Math.max(6, pixels(spreadOf(p, steadyOf(state, p, now))) * (1000 / innerHeight)).toFixed(1)));
      scope.classList.toggle('ready', steadyOf(state, p, now) >= 1 && state.tick >= p.readyAt);
      scope.classList.toggle('empty', state.tick < p.readyAt);
    }
    if (!on) return;
    const part = p.handAt >= 0 ? (now - p.handAt) / handTicks(p) : p.checkAt >= 0 ? (now - p.checkAt) / checkTicks(p) : p.outAt >= 0 ? (now - p.outAt) / raiseTicks(p) : 0;
    const m = ministerAt(state);
    this.arc.setAttribute('stroke-dasharray', `${(Math.min(1, part) * RING).toFixed(1)} ${RING.toFixed(1)}`);
    cross.classList.toggle('ready', part >= 1);
    cross.classList.toggle('far', p.outAt >= 0 && dist(m.x, m.y, p.x, p.y) > rangeOf(p));
  }

  private updateChips(state: VipState, cast: readonly number[], human: number): void {
    const points = state.players.map((p) => p.points);
    const order = points.map((_, id) => id).sort((a, b) => points[b]! - points[a]! || a - b);
    const mine = state.players[human]!.guard;
    const key = order.map((id) => `${id}:${points[id]}${state.players[id]!.guard}`).join() + state.phase;
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.parts.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, points[id]!, id === human, state.phase !== 'countdown' && state.players[id]!.guard !== mine ? 'foe' : '')).join('');
  }

  /** Podpisy nad swoją ekipą i wykrzykniki nad tymi, których pokazuje obstawa. */
  label(state: VipState, cast: readonly number[], human: number, where: (who: number) => (Spot & { behind: boolean }) | null): void {
    const { tags } = this.parts;
    const me = state.players[human]!;
    const shown = (state.phase === 'plan' || state.phase === 'play') && me.scopeAt < 0;
    const mates = !shown ? [] : state.players.map((_, id) => id).filter((id) => {
      const p = state.players[id]!;
      return id !== human && p.guard === me.guard && (state.phase === 'plan' || (!isJailed(state, p) && p.stairsAt < 0));
    });
    const marks = state.phase === 'play' && me.guard ? state.players.filter((p) => p.guard && p.mark >= 0 && state.tick < p.markUntil).map((p) => p.mark) : [];
    const key = `${mates.join()}|${marks.join()}|${state.round}`;
    if (key !== this.tagsKey) {
      this.tagsKey = key;
      tags.innerHTML = mates.map((id) => `<span class="tag" data-who="${CROWD + id}">${plain(GENERALS[cast[id]!]!.name)}</span>`).join('') + marks.map((who) => `<span class="mark" data-who="${who}">!</span>`).join('');
    }
    for (const element of tags.children as HTMLCollectionOf<HTMLElement>) {
      const at = where(Number(element.dataset.who));
      element.hidden = !at || at.behind;
      if (at) element.style.transform = `translate(${at.x.toFixed(1)}px, ${Math.max(100, at.y).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  /** Kursor przed rundą. Prawdziwy jest schowany, bo mysz zaraz będzie obracać kamerę. */
  point(at: Spot | null): void {
    const { pointer } = this.parts;
    pointer.hidden = !at;
    if (at) pointer.style.transform = `translate(${at.x}px, ${at.y}px)`;
  }

  tell(text: string): void {
    this.parts.note.textContent = text;
    clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => this.tell(''), 2400);
  }

  /** `more` to mniejszy napis pod spodem. */
  announce(text: string, more = ''): void {
    const { big } = this.parts;
    if (big.dataset.text === text + more) return;
    big.dataset.text = text + more;
    big.textContent = text;
    if (more) {
      const small = document.createElement('small');
      small.textContent = more;
      big.append(small);
    }
    big.classList.remove('pop');
    void big.offsetWidth;
    if (text) big.classList.add('pop');
  }
}
