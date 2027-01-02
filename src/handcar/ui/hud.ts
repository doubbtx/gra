import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { beatOf, beside, canFlip, countOf, fromLast, inRhythm, isDown, throwEvery, toFork } from '../sim/handcar.ts';
import { bendAhead } from '../sim/track.ts';
import type { HandcarState, Player } from '../sim/types.ts';
import type { World } from './world.ts';

/** Tyle km/h ma cały prędkościomierz. */
const FULL = 62;
const kmh = (v: number): number => Math.round(v * 3.6);
const TRAIN = '<svg viewBox="0 0 30 24"><path d="M2 21 L8 8 H22 L28 21 Z" fill="currentColor"/><path d="M5 20 l3 -5 3 5 3 -5 3 5 3 -5 3 5" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="12" cy="11" r="1.9" fill="#fff"/><circle cx="18" cy="11" r="1.9" fill="#fff"/><path d="M13 8V3h4v5" fill="currentColor"/></svg>';

/** To, co teraz najpilniejsze. `hot` jest czerwone, reszta zwykła. */
export type Alarm = { text: string; more?: string; key?: string; left?: number; hot: boolean };
export function alarmOf(state: HandcarState, human: number, name: (id: number) => string): Alarm | null {
  const p = state.players[human]!;
  const { tick, track } = state;
  const { alarm, sidings } = TEXTS;
  if (state.phase !== 'ride' || p.out) return null;
  if (isDown(p, tick)) {
    // Węgiel zapisuje trafienie w tej samej chwili, w której ogłusza, a wywrotka tylko ogłusza.
    const hit = p.stun - p.hurtAt <= RULES.coal.stun + 1;
    return { text: p.siding >= 0 && track.forks[p.siding]!.kind === 'cow' ? alarm.cow : hit ? alarm.hit : alarm.down, left: (p.stun - tick) / RULES.bend.down, hot: true };
  }
  const coal = state.flights.find((f) => f.what === 'coal' && f.on === human);
  if (coal && coal.at - tick < 50) return { text: alarm.coal, key: 'S', left: (coal.at - tick) / 50, hot: true };
  const bend = bendAhead(track, p.x);
  if (bend && p.v > bend.limit + 0.3 && bend.x - p.x < Math.max(7, (p.v * p.v - bend.limit * bend.limit) / (2 * RULES.brake * 60) + p.v * 0.7)) return { text: alarm.brake, key: 'S', hot: true };
  const fork = track.forks[p.next];
  if (fork && p.turned && canFlip(state, human, human)) {
    const what = sidings[fork.kind];
    const flying = state.flights.some((f) => f.by === human && f.on === human && f.fork === p.next);
    if (!flying) return p.shovelAt > tick ? { text: alarm.forkWait(what, Math.ceil((p.shovelAt - tick) / 60)), hot: true } : { text: alarm.fork(what), key: 'W', hot: true };
  }
  const order = fromLast(state);
  const count = countOf(state);
  const left = state.catchAt - tick;
  if (order.indexOf(human) < count && left < RULES.catch.warn * 1.5) {
    const next = order[count];
    return { text: alarm.last, ...(next === undefined ? {} : { more: alarm.lastGap(name(next), Math.max(1, Math.ceil(state.players[next]!.x - p.x))) }), hot: true };
  }
  return null;
}

/** Kolejność z pociągiem, rytm, prędkość z ograniczeniem, łopata i jedno ostrzeżenie naraz. */
export class Hud {
  private readonly find: (name: string) => HTMLElement;
  private readonly root: HTMLElement;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement) {
    this.root = root;
    root.innerHTML = `
      <div class="plates"></div>
      <ol class="line"></ol>
      <p class="grab"></p>
      <p class="warn" hidden></p>
      <div class="desk">
        <button class="act" data-key="left" tabindex="-1"></button>
        <div class="pump">
          <strong></strong>
          <div class="beat"><i class="near"></i><i class="good"></i><b></b></div>
          <div class="pace"><i></i><u></u><em></em><s></s></div>
        </div>
        <button class="act" data-key="right" tabindex="-1"></button>
      </div>
      <div class="loco" hidden></div>
      <div class="verdict" hidden></div>`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.keys = {};
  }

  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: HandcarState, human: number, cast: readonly number[], world: World): void {
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const me = state.players[human]!;
    const riding = state.phase === 'ride' || state.phase === 'ready';
    this.root.classList.toggle('aboard', me.out);
    this.names(state, human, cast, world, name);
    this.line(state, human, cast, name);
    this.find('.line').hidden = state.phase === 'ready';
    this.warn(state, human, name);
    this.find('.desk').hidden = me.out || !riding;
    if (!me.out && riding) this.desk(state, human, me, name);
    this.loco(state, human, me, name);
    const verdict = this.find('.verdict');
    verdict.hidden = state.phase !== 'rest';
    if (!verdict.hidden) {
      const lasted = state.players.length - me.rank;
      const kills = me.gain - lasted;
      this.fill('.verdict', `<strong>${me.rank === 1 ? TEXTS.last : TEXTS.place(me.rank, state.players.length)}</strong><p>${TEXTS.survived(lasted)}${kills ? `<br>${TEXTS.kills(kills)}` : ''}</p><em>+${me.gain}</em>`);
    }
  }

  private names(state: HandcarState, human: number, cast: readonly number[], world: World, name: (id: number) => string): void {
    const me = state.players[human]!;
    const seen = state.players.flatMap((p, id) => {
      if (id === human || (p.out && me.out) || (p.out && state.phase !== 'ride')) return [];
      const spot = world.crown(id);
      return spot.on && spot.y > 150 ? [{ id, ...spot }] : [];
    });
    const aim = me.out && state.phase === 'ride' ? me.aim : -1;
    this.fill('.plates', seen.map(({ id }) => `<b class="${id === aim ? 'aim' : ''}" style="--c:${GENERALS[cast[id]!]!.uniform}">${name(id)}</b>`).join(''));
    const plates = [...this.find('.plates').children] as HTMLElement[];
    const spots = seen.map((spot, i) => ({ ...spot, el: plates[i]! }));
    for (const { el, x, y } of apart(spots, 110, 26)) el.style.translate = `calc(${Math.round(x)}px - 50%) calc(${Math.round(y)}px - 100%)`;
  }

  /** Z lewej: kto jest jak daleko przed pociągiem. Ci pod czerwoną kreską odpadną następni. */
  private line(state: HandcarState, human: number, cast: readonly number[], name: (id: number) => string): void {
    const order = fromLast(state);
    const count = state.phase === 'ride' ? countOf(state) : 0;
    const list = [...order].reverse();
    const nose = state.train.x;
    this.fill('.line', `${list.map((id, i) => {
      const risk = list.length - i <= count;
      const meters = Math.max(0, Math.round(state.players[id]!.x - nose));
      return `<li class="${id === human ? 'me' : ''} ${risk ? 'risk' : ''}" style="--c:${GENERALS[cast[id]!]!.uniform}"><b>${name(id)}</b><em>${meters} m</em></li>`;
    }).join('')}<li class="train">${TRAIN}<b>${TEXTS.train}</b></li>`);
    const left = state.catchAt - state.tick;
    const grab = this.find('.grab');
    grab.hidden = state.phase !== 'ride';
    grab.classList.toggle('hot', left <= RULES.catch.warn);
    if (!grab.hidden) this.fill('.grab', `${TEXTS.grabs(count, Math.max(0, Math.ceil(left / 60)))} s`);
  }

  private warn(state: HandcarState, human: number, name: (id: number) => string): void {
    const box = this.find('.warn');
    const alarm = alarmOf(state, human, name);
    // Przez pierwszą sekundę stoi tu „Pompuj!”.
    box.hidden = !alarm || state.tick - state.phaseAt < 56;
    if (!alarm) return;
    box.classList.toggle('hot', alarm.hot);
    box.style.setProperty('--left', `${Math.max(0, Math.min(1, alarm.left ?? 0)) * 100}%`);
    this.fill('.warn', `${alarm.key ? `<kbd>${alarm.key}</kbd>` : ''}<span>${alarm.text}${alarm.more ? `<small>${alarm.more}</small>` : ''}</span>`);
  }

  private desk(state: HandcarState, human: number, me: Player, name: (id: number) => string): void {
    const { tick } = state;
    const beat = beatOf(me.v);
    const whole = beat * 1.5;
    const running = inRhythm(me, tick);
    const gauge = this.find('.beat');
    const percent = (v: number) => `${Math.max(0, Math.min(1, v / whole)) * 100}%`;
    gauge.classList.toggle('now', running && Math.abs(tick + 1 - me.strokeAt - beat) <= RULES.pump.good);
    gauge.style.setProperty('--at', running ? percent(tick - me.strokeAt) : '0%');
    gauge.style.setProperty('--from', percent(beat - RULES.pump.good));
    gauge.style.setProperty('--to', percent(beat + RULES.pump.good));
    gauge.style.setProperty('--near', percent(beat - RULES.pump.near));
    gauge.style.setProperty('--far', percent(beat + RULES.pump.near));
    this.fill('.pump strong', running && me.combo ? TEXTS.combo(me.combo) : '');

    const bend = bendAhead(state.track, me.x);
    const near = bend && bend.x - me.x < 70;
    const pace = this.find('.pace');
    pace.style.setProperty('--v', `${Math.min(1, kmh(me.v) / FULL) * 100}%`);
    pace.classList.toggle('over', Boolean(near && me.v > bend.limit));
    pace.classList.toggle('bend', Boolean(near));
    if (near) pace.style.setProperty('--limit', `${(kmh(bend.limit) / FULL) * 100}%`);
    this.fill('.pace em', `${kmh(me.v)} ${TEXTS.speed}`);
    this.fill('.pace s', near ? `${bend.turn > 0 ? '↱' : '↰'} ${kmh(bend.limit)}` : '');

    const wait = me.shovelAt - tick;
    for (const [key, letter, way] of [['left', 'A', -1], ['right', 'D', 1]] as const) {
      const on = beside(state, human, way);
      const button = this.find(`[data-key=${key}]`);
      const open = on >= 0 && canFlip(state, human, on) && !state.players[on]!.turned;
      button.hidden = on < 0;
      button.className = `act ${wait > 0 || !open ? 'off' : 'on'}`;
      button.style.setProperty('--wait', `${wait > 0 ? (1 - wait / RULES.shovel.again) * 100 : 0}%`);
      if (on >= 0) this.fill(`[data-key=${key}]`, `<kbd>${letter}</kbd><span>${TEXTS.flip(name(on))}<small>${wait > 0 ? TEXTS.wait(Math.ceil(wait / 60)) : open ? TEXTS.sidings[state.track.forks[state.players[on]!.next]!.kind] : TEXTS.far}</small></span>`);
    }
  }

  private loco(state: HandcarState, human: number, me: Player, name: (id: number) => string): void {
    const box = this.find('.loco');
    const aim = state.players[me.aim];
    box.hidden = !me.out || state.phase !== 'ride' || !aim || aim.out;
    if (box.hidden) return;
    const wait = Math.max(0, me.shovelAt - state.tick);
    const flip = canFlip(state, human, me.aim) && !aim!.turned;
    const off = wait > 0 ? 'off' : 'on';
    box.style.setProperty('--wait', `${wait ? (1 - Math.min(1, wait / throwEvery(state))) * 100 : 0}%`);
    this.fill('.loco', `<p class="aim"><kbd>A</kbd><b>${TEXTS.loco.aim(name(me.aim))}</b><kbd>D</kbd></p>
      <p class="act ${off}"><kbd>Spacja</kbd><span>${TEXTS.loco.coal}<small>${wait ? TEXTS.wait(Math.ceil(wait / 60)) : `${Math.round(aim!.x - state.train.x)} m`}</small></span></p>
      <p class="act ${flip ? off : 'off'}"><kbd>W</kbd><span>${TEXTS.loco.fork}<small>${flip ? TEXTS.sidings[state.track.forks[aim!.next]!.kind] : toFork(state, aim!) > RULES.fork.from ? TEXTS.far : '–'}</small></span></p>`);
  }
}
