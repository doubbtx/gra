import { GENERALS } from '../../data/generals.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { WIRES } from '../data/look.ts';
import { PARTS, VEHICLES } from '../data/parts.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { NAMES, TEXTS } from '../data/texts.ts';
import type { GameEvent, Job, WorkshopState } from '../sim/types.ts';
import { deedAt, emptyFor, hammerAt, inReach, isGone, isWhole, placesOf, plungerAt, slotOf, slotTarget, socketsOf, spotsOf, TARGET, partTarget, wireOf, zoneOf } from '../sim/workshop.ts';
import type { Spot } from './world.ts';

type Handlers = CardHandlers;

/** Tyle ticków trzyma się na ekranie wiadomość o tym, co się właśnie stało. */
const NEWS_TICKS = 150;
const RING = 2 * Math.PI * 24;
const nameOf = (type: number): readonly [string, string] => NAMES[PARTS[type]!.key];

/** Panel menu, pasek z punktami, lista części, celownik z podpowiedzią, robótki i wiadomości. */
export class Hud {
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly tags: HTMLElement;
  private readonly list: HTMLElement;
  private readonly cross: HTMLElement;
  private readonly arc: SVGElement;
  private readonly hint: HTMLElement;
  private readonly task: HTMLElement;
  private readonly alarm: HTMLElement;
  /** Dokąd zanieść część z rąk. */
  private readonly guide: HTMLElement;
  private readonly card: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly hats: readonly string[];
  private readonly icons: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private listKey = '';
  private tagsKey = '';
  private taskKey = '';
  private cardKey = '';
  private news = { text: '', until: 0, good: true };
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, icons: readonly string[], handlers: Handlers) {
    this.hats = art.hats;
    this.icons = icons;
    root.innerHTML = `
      <div class="tags"></div>
      <div class="cross" hidden><svg viewBox="-30 -30 60 60" aria-hidden="true"><circle r="24" class="back" /><circle r="24" class="arc" /><circle r="3.6" class="dot" /></svg></div>
      <p class="hint" aria-live="polite"></p>
      <div class="task" hidden></div>
      <section class="list" hidden></section>
      <p class="alarm" hidden></p>
      <p class="guide" hidden><i>➜</i><img alt="" width="60" height="48"><span></span></p>
      <section class="card" hidden></section>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note" aria-live="polite"></p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.tags = find('.tags');
    this.list = find('.list');
    this.cross = find('.cross');
    this.arc = root.querySelector<SVGElement>('.arc')!;
    this.hint = find('.hint');
    this.task = find('.task');
    this.alarm = find('.alarm');
    this.guide = find('.guide');
    this.card = find('.card');
    this.big = find('.big');
    this.note = find('.note');
    this.cards = new Cards(root, 'workshop', choice, art, handlers);
  }

  showResults(state: WorkshopState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: placesOf(state),
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.tight, TEXTS.columns.engines, TEXTS.columns.stolen, TEXTS.columns.bonks],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.tight, p.engines, p.stolen, p.bonks];
      },
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    for (const element of [this.list, this.card, this.cross, this.task, this.alarm, this.guide]) element.hidden = true;
    this.tags.innerHTML = '';
    this.hint.textContent = '';
    this.announce('');
    this.tell('');
    this.chipsKey = this.listKey = this.tagsKey = this.taskKey = this.cardKey = '';
    this.news = { text: '', until: 0, good: true };
  }

  /** Co się stało, po ludzku, na parę sekund. Tylko to, co dotyczy gracza, i kto wyjechał. */
  onEvents(events: readonly GameEvent[], state: WorkshopState, cast: readonly number[], human: number): void {
    const name = (id: number) => GENERALS[cast[id]!]!.name;
    const { news } = TEXTS;
    const { points } = RULES;
    const say = (text: string, gain = 0, good = true) => (this.news = { text: gain ? `${text} ${TEXTS.gain(gain)}` : text, until: state.tick + NEWS_TICKS, good });
    for (const e of events) {
      if (e.type === 'round' || e.type === 'tally') this.news.until = 0;
      if (e.type === 'tight' && e.player === human) say(news.tight, points.tight);
      if (e.type === 'loot' && e.player === human) say(news.loot(name(e.whom)), points.stolen);
      if (e.type === 'stolen' && e.whom === human) say(news.robbed(name(e.player), nameOf(e.part)[0]), 0, false);
      if (e.type === 'burst' && e.player === human) say(news.burst(name(e.whom)), points.burst);
      if (e.type === 'burst' && e.whom === human) say(news.burstOn(name(e.player)), 0, false);
      if (e.type === 'bonk' && e.whom === human && !(e.with === 'burst' && this.news.until === state.tick + NEWS_TICKS)) say(e.with === 'burst' ? news.blown : e.with === 'part' ? news.hit(name(e.player)) : news.bonked(name(e.player)), 0, false);
      if (e.type === 'bonk' && e.player === human && e.with !== 'burst') say(news.bonk(name(e.whom)));
      if (e.type === 'leave') {
        const gain = points.engine[e.place - 1] ?? points.rest;
        if (e.player === human) say(news.you(e.place), gain);
        else if (e.place === 1) say(news.out(name(e.player), Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND)), 0, false);
        else say(news.left(name(e.player)), 0, false);
      }
    }
  }

  update(state: WorkshopState, cast: readonly number[], human: number, target: number, alpha: number, hand: { socket: number; pull: number; home: number; way: { slot: number; turn: number; far: number } | null }): void {
    const { phase, tick } = state;
    const p = state.players[human]!;
    const left = Math.max(0, state.phaseEndsAt - tick);
    const seconds = Math.ceil(left / TICKS_PER_SECOND);
    this.clock.textContent = phase === 'countdown' || phase === 'play' ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : '';
    this.clock.classList.toggle('late', phase === 'play' && seconds <= 20);
    this.updateChips(state, cast, human);
    this.updateList(state, human);
    this.updateCross(state, cast, human, target, alpha);
    this.updateTask(state, human, tick + alpha, hand);
    this.updateCard(state, cast, human);

    if (phase === 'countdown') this.announce(left <= 3 * TICKS_PER_SECOND ? String(seconds) : TEXTS.vehicles[VEHICLES[state.vehicles[state.round]!]!.key], left <= 3 * TICKS_PER_SECOND ? '' : `${TEXTS.round(state.round + 1)}. ${TEXTS.ready}`);
    else if (phase === 'play' && tick - state.phaseAt < 55) this.announce(TEXTS.start);
    else this.announce('');

    const thief = state.players.findIndex((o) => (o.job?.kind === 'steal' || o.job?.kind === 'burst') && o.job.car === human);
    this.alarm.hidden = phase !== 'play' || thief < 0;
    if (thief >= 0) {
      const job = state.players[thief]!.job!;
      const who = GENERALS[cast[thief]!]!.name;
      const text = job.kind === 'burst' ? TEXTS.news.puff(who) : TEXTS.news.pry(who, nameOf(spotsOf(state)[job.kind === 'steal' ? job.slot : 0]!.type)[1]);
      if (this.alarm.dataset.text !== text) this.alarm.innerHTML = `<i>➜</i>${plain((this.alarm.dataset.text = text))}`;
      // Strzałka pokazuje, w którą stronę się obrócić.
      (this.alarm.firstElementChild as HTMLElement).style.transform = `rotate(${(hand.home * (180 / Math.PI) - 90).toFixed(0)}deg)`;
    }
    this.updateGuide(state, human, phase === 'play' && thief < 0 ? hand.way : null);
    const fresh = tick < this.news.until && phase !== 'countdown';
    const text = fresh ? this.news.text : phase === 'play' && isGone(state, human) ? TEXTS.gone : phase === 'play' && p.held < 0 && !p.job && isWhole(state.cars[human]!) ? TEXTS.crankIt : '';
    if (this.note.textContent !== text && !this.noteTimer) this.note.textContent = text;
    this.note.classList.toggle('bad', fresh && !this.news.good);
  }

  /** Napis ze strzałką, dopóki pojazd jest za daleko, żeby włożyć część. */
  private updateGuide(state: WorkshopState, human: number, way: { slot: number; turn: number; far: number } | null): void {
    const show = !!way && !inReach(state, human, slotTarget(human, way.slot));
    this.guide.hidden = !show;
    if (!show) return;
    const spot = spotsOf(state)[way.slot]!;
    const { where } = TEXTS;
    const side = spot.y > 0.9 ? where.front : spot.y < -0.9 ? where.back : Math.abs(spot.x) > 0.5 ? where.side : where.inside;
    const name = nameOf(spot.type)[0];
    const text = TEXTS.guide(name[0]!.toUpperCase() + name.slice(1), side, Math.round(way.far));
    const [arrow, picture, words] = [...this.guide.children] as [HTMLElement, HTMLImageElement, HTMLElement];
    if (words.textContent !== text) words.textContent = text;
    if (picture.dataset.type !== String(spot.type)) {
      picture.dataset.type = String(spot.type);
      picture.src = this.icons[spot.type]!;
    }
    arrow.style.transform = `rotate(${(way.turn * (180 / Math.PI) - 90).toFixed(0)}deg)`;
  }

  private updateChips(state: WorkshopState, cast: readonly number[], human: number): void {
    const points = state.players.map((p) => p.points);
    const order = points.map((_, id) => id).sort((a, b) => points[b]! - points[a]! || a - b);
    const ready = state.cars.map((car) => (car.goneAt >= 0 ? -1 : car.slots.filter((s) => s.on).length));
    const key = order.map((id) => `${id}:${points[id]}:${ready[id]}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    // Pasek pod punktami mówi, ile części ma już pojazd.
    this.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, points[id]!, id === human, ready[id]! < 0 ? 'gone' : '', `<i style="--k:${ready[id]! < 0 ? 1 : ready[id]! / 8}"></i>`)).join('');
  }

  private updateList(state: WorkshopState, human: number): void {
    const car = state.cars[human]!;
    const show = state.phase === 'countdown' || (state.phase === 'play' && !isGone(state, human));
    this.list.hidden = !show;
    if (!show) return;
    const { held, job } = state.players[human]!;
    const now = job?.kind === 'work' ? job.slot : -1;
    const key = `${state.round}|${held}|${now}|${car.slots.map((s) => `${s.on}${s.tight >= 1 ? 2 : s.tight.toFixed(1)}`).join()}`;
    if (key === this.listKey) return;
    this.listKey = key;
    this.list.innerHTML = spotsOf(state).map((spot, i) => {
      const slot = car.slots[i]!;
      const how = !slot.on ? 'missing' : slot.tight >= 1 ? 'tight' : 'loose';
      return `<div class="${how}${!slot.on && held === spot.type ? ' held' : ''}${now === i ? ' now' : ''}" style="--t:${slot.tight}"><img src="${this.icons[spot.type]}" alt="" width="75" height="60"><span>${nameOf(spot.type)[0]}</span><small>${(PARTS[spot.type]!.task === 'pump' ? TEXTS.wheel : TEXTS.list)[how]}</small></div>`;
    }).join('');
  }

  private updateCross(state: WorkshopState, cast: readonly number[], human: number, target: number, alpha: number): void {
    const p = state.players[human]!;
    const { job } = p;
    const busy = job?.kind === 'work' || job?.kind === 'burst';
    const on = state.phase === 'play' && !busy && state.tick >= p.stunUntil;
    this.cross.hidden = !on;
    const { deeds } = TEXTS;
    let text = '';
    let part = 0;
    let good = false;
    if (on && job) {
      const all = RULES[job.kind].ticks;
      part = Math.min(1, (state.tick + alpha - job.at) / all);
      text = job.kind === 'dig' ? TEXTS.digging : job.kind === 'crank' ? TEXTS.cranking : TEXTS.prying(nameOf(spotsOf(state)[job.slot]!.type)[1]);
    } else if (on) {
      const deed = deedAt(state, human, target);
      const place = slotOf(target);
      const lying = state.parts.find((o) => partTarget(o.id) === target);
      const type = place ? spotsOf(state)[place.slot]!.type : (lying?.type ?? 0);
      const acc = nameOf(type)[1];
      good = !!deed && deed !== 'throw';
      if (deed === 'tighten' && PARTS[type]!.task === 'pump') text = deeds.pump;
      else if (deed === 'pick' || deed === 'swap' || deed === 'fit' || deed === 'tighten') text = deeds[deed](acc);
      else if (deed === 'burst') text = deeds.burst(GENERALS[cast[place!.car]!]!.name);
      else if (deed === 'steal') text = deeds.steal(acc, GENERALS[cast[place!.car]!]!.name);
      else if (deed === 'throw' && emptyFor(state, human, p.held) < 0) text = TEXTS.useless;
      else if (deed) text = deeds[deed];
      else if (place && place.car !== human && state.cars[place.car]!.slots[place.slot]!.tight >= 1 && target !== TARGET.none) text = TEXTS.tight;
    } else if (state.phase === 'play' && busy) text = TEXTS.leaveTask;
    else if (state.phase === 'play' && state.tick - state.phaseAt < p.sick * RULES.soupTicks) text = TEXTS.sick;
    this.arc.setAttribute('stroke-dasharray', `${(part * RING).toFixed(1)} ${RING.toFixed(1)}`);
    this.cross.classList.toggle('good', good);
    this.hint.classList.toggle('low', busy);
    if (this.hint.textContent !== text) this.hint.textContent = text;
  }

  /** Robótka na środku ekranu. Rysuje dokładnie to, co liczy symulacja. */
  private updateTask(state: WorkshopState, human: number, now: number, hand: { socket: number; pull: number }): void {
    const p = state.players[human]!;
    const { job } = p;
    const on = state.phase === 'play' && (job?.kind === 'work' || job?.kind === 'burst');
    this.task.hidden = !on;
    if (!on) return void (this.taskKey = '');
    const slot = state.cars[job.kind === 'burst' ? job.car : human]!.slots[job.slot]!;
    const task = job.kind === 'burst' ? 'pump' : PARTS[spotsOf(state)[job.slot]!.type]!.task;
    if (task === 'pump') return this.updatePump(job, job.kind === 'burst' ? slot.over : slot.tight, now);
    if (job.kind !== 'work') return;
    const wire = wireOf(slot.tight);
    const zone = zoneOf(job.seed, slot.tight);
    const key = `${task}${job.seed}${task === 'turn' ? '' : slot.tight.toFixed(2)}`;
    if (key !== this.taskKey) {
      this.taskKey = key;
      const [times, done] = task === 'turn' ? [0, 0] : [RULES[task].times, Math.round(slot.tight * RULES[task].times)];
      const pips = `<p class="pips">${Array.from({ length: times }, (_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('')}</p>`;
      const inside = task === 'turn'
        ? '<svg viewBox="-80 -80 160 160"><circle r="60" class="track" /><circle r="60" class="done" /><g class="arrows"><path d="M-22-60a64 64 0 0 1 44 0M22-60l-15-9M22-60l-13 11" /><path d="M22 60a64 64 0 0 1-44 0M-22 60l15 9M-22 60l13-11" /></g><g class="spanner"><path d="M-8 34V-14a18 18 0 0 1-8-30v14l16 8l16-8v-14a18 18 0 0 1-8 30V34a8 8 0 0 1-16 0z" /></g></svg>'
        : task === 'hit'
          ? `<svg viewBox="0 0 300 92"><rect x="10" y="40" width="280" height="34" rx="17" class="track" /><rect x="${150 - RULES.hit.zone * 128}" y="40" width="${RULES.hit.zone * 256}" height="34" class="zone" /><g class="hammer"><path d="M-22 4h44v18h-14l-8 14l-8-14h-14z" /></g></svg>`
          : task === 'wires'
            ? `<svg viewBox="0 0 340 130">${socketsOf(job.seed, wire).map((c, i) => `<g transform="translate(${50 + i * 80} 38)"><circle r="29" fill="${WIRES[c]}" class="socket" /><circle r="12" class="hole" /></g>`).join('')}<g class="plug"><path d="M0 14v46" stroke="${WIRES[wire]}" class="cable" /><circle cy="12" r="11" fill="${WIRES[wire]}" class="socket" /></g></svg>`
            : `<svg viewBox="0 0 120 210"><rect x="42" y="8" width="36" height="194" rx="18" class="track" /><rect x="42" y="${8 + (zone / 1.2) * 194}" width="36" height="${(RULES.pull.width / 1.2) * 194}" class="zone" /><rect x="42" y="${8 + (RULES.pull.top / 1.2) * 194}" width="36" height="${194 - (RULES.pull.top / 1.2) * 194}" class="burst" /><g class="grip"><rect x="24" y="-9" width="72" height="18" rx="9" /></g></svg>`;
      this.task.className = `task ${task}`;
      this.task.innerHTML = `${inside}${times ? pips : ''}<p>${TEXTS.tasks[task]}</p>`;
    }
    const waits = now < job.wait;
    this.task.classList.toggle('slip', waits);
    const find = (name: string) => this.task.querySelector<SVGElement>(name);
    if (task === 'turn') {
      find('.done')!.setAttribute('stroke-dasharray', `${(slot.tight * 377).toFixed(1)} 377`);
      find('.spanner')!.setAttribute('transform', `rotate(${((slot.tight * RULES.turn.full * 180) / Math.PI).toFixed(1)})`);
    } else if (task === 'hit') find('.hammer')!.setAttribute('transform', `translate(${(150 + hammerAt(now, job.at, slot.tight) * 128).toFixed(1)} ${waits ? 12 : 0})`);
    else if (task === 'wires') find('.plug')!.setAttribute('transform', `translate(${(50 + hand.socket * 80).toFixed(1)} ${waits ? 62 : 48})`);
    else find('.grip')!.setAttribute('transform', `translate(0 ${(8 + (Math.min(1.2, waits ? 0 : hand.pull) / 1.2) * 194).toFixed(1)})`);
  }

  /** Pompka: tłok sam idzie w górę, a wciska się go na zielonym. Obok zegar z ciśnieniem. */
  private updatePump(job: Job & { kind: 'work' | 'burst' }, air: number, now: number): void {
    const key = `pump${job.kind}`;
    if (key !== this.taskKey) {
      this.taskKey = key;
      const ticks = Array.from({ length: 9 }, (_, i) => `<path d="M0-46v9" transform="rotate(${-120 + i * 30})" />`).join('');
      this.task.className = `task pump${job.kind === 'burst' ? ' over' : ''}`;
      this.task.innerHTML = `<svg viewBox="0 0 270 170"><rect x="128" y="8" width="22" height="92" rx="6" class="track" /><rect x="128" width="22" class="zone" /><g class="grip"><path d="M68 8v100" /><rect x="22" y="-9" width="92" height="18" rx="9" /><path d="M114 0h34" class="mark" /></g><rect x="44" y="104" width="48" height="58" rx="6" class="barrel" /><path d="M92 150h44c20 0 12-38 30-44" class="hose" /><g transform="translate(212 70)"><circle r="54" class="dial" />${ticks}<path d="M${46 * Math.sin((80 * Math.PI) / 180)} ${-46 * Math.cos((80 * Math.PI) / 180)}A46 46 0 0 1 ${46 * Math.sin((120 * Math.PI) / 180)} ${-46 * Math.cos((120 * Math.PI) / 180)}" class="goal" /><path d="M0 8V-38" class="needle" /><circle r="7" class="hole" /></g></svg><p>${job.kind === 'burst' ? TEXTS.burstTask : TEXTS.tasks.pump}</p>`;
    }
    const { up, from, to } = plungerAt(job, now);
    const y = (level: number) => 92 - level * 76;
    const find = (name: string) => this.task.querySelector<SVGElement>(name)!;
    this.task.classList.toggle('slip', now < job.wait);
    this.task.classList.toggle('now', up >= from && up <= to && now >= job.wait);
    find('.grip').setAttribute('transform', `translate(0 ${y(up).toFixed(1)})`);
    find('.zone').setAttribute('y', y(to).toFixed(1));
    find('.zone').setAttribute('height', (y(from) - y(to)).toFixed(1));
    find('.needle').setAttribute('transform', `rotate(${(-120 + Math.min(1, air) * 240).toFixed(1)})`);
  }

  /** Karta po rundzie: kto wyjechał i ile kto zarobił. */
  private updateCard(state: WorkshopState, cast: readonly number[], human: number): void {
    const on = state.phase === 'tally';
    this.card.hidden = !on;
    const key = on ? `t${state.round}` : '';
    if (key === this.cardKey) return;
    this.cardKey = key;
    if (!on) return;
    const order = state.players.map((_, id) => id).sort((a, b) => state.players[b]!.gained - state.players[a]!.gained || a - b);
    this.card.innerHTML = `<h2>${TEXTS.tally.title}</h2><ol>${order.map((id) => {
      const car = state.cars[id]!;
      return `<li${id === human ? ' class="me"' : ''}><img src="${this.hats[cast[id]!]}" alt="" width="44" height="33"><span>${plain(GENERALS[cast[id]!]!.name)}</span><em class="${car.goneAt >= 0 ? 'out' : ''}">${car.goneAt >= 0 ? TEXTS.tally.out(car.place) : TEXTS.tally.stayed}</em><b>${TEXTS.gain(state.players[id]!.gained)}</b></li>`;
    }).join('')}</ol>`;
  }

  /** Nazwiska nad tymi, którzy stoją blisko. */
  label(state: WorkshopState, cast: readonly number[], human: number, where: (player: number) => Spot & { behind: boolean; far: number }): void {
    const shown = state.phase === 'play' || state.phase === 'countdown';
    const key = shown ? `on${state.round}` : '';
    if (key !== this.tagsKey) {
      this.tagsKey = key;
      this.tags.innerHTML = shown ? state.players.map((_, id) => (id === human ? '' : `<span class="tag" data-who="${id}">${plain(GENERALS[cast[id]!]!.name)}</span>`)).join('') : '';
    }
    for (const element of this.tags.children as HTMLCollectionOf<HTMLElement>) {
      const at = where(Number(element.dataset.who));
      element.hidden = at.behind || at.far > 9;
      element.style.transform = `translate(${at.x.toFixed(1)}px, ${Math.max(92, at.y).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  tell(text: string): void {
    this.note.textContent = text;
    clearTimeout(this.noteTimer);
    this.noteTimer = text ? window.setTimeout(() => this.tell(''), 2400) : 0;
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
