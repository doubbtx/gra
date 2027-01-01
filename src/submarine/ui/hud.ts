import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { beatOf, beside, driest, inRhythm, openHoles, targetOf, toCharge, under } from '../sim/submarine.ts';
import type { Player, SubmarineState } from '../sim/types.ts';
import type { World } from './world.ts';

const LOCK = '<svg viewBox="0 0 24 24"><path d="M6 11V8a6 6 0 0 1 12 0v3" fill="none" stroke="currentColor" stroke-width="3"/><rect x="4" y="11" width="16" height="11" rx="2" fill="currentColor"/></svg>';
const BOMB = '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="12" rx="3" fill="currentColor"/><path d="M8 7v12M16 7v12M12 7V2" stroke="var(--paper)" stroke-width="2"/></svg>';

export type Prompt = { text: string; kind: 'can' | 'urgent' | 'blocked'; progress: number };

/** Co napisać przy tym, przy czym gracz stoi. Null, gdy nie ma tu nic do roboty. */
export function promptOf(state: SubmarineState, human: number, name: (id: number) => string): Prompt | null {
  if (state.phase !== 'flood') return null;
  const p = state.players[human]!;
  const { tick } = state;
  const wait = (until: number) => Math.ceil((until - tick) / 60);
  if (p.stun > tick) return { text: TEXTS.dazed, kind: 'blocked', progress: 0 };
  if (p.out) {
    const { on, spot } = under(state, p);
    if (on < 0) return null;
    if (p.valveAt > tick) return { text: TEXTS.drillWait(wait(p.valveAt)), kind: 'blocked', progress: 0 };
    if (state.players[on]!.holes[spot]!.state === 1) return { text: TEXTS.drillHole, kind: 'blocked', progress: 0 };
    return { text: TEXTS.drill(name(on)), kind: 'can', progress: p.work / RULES.diver.ticks };
  }
  const target = targetOf(state, human);
  if (!target) return null;
  if (target.kind === 'hole') return { text: TEXTS.plug, kind: 'urgent', progress: p.work / RULES.patch.ticks };
  if (target.kind === 'loose') return { text: TEXTS.press, kind: 'can', progress: p.work / RULES.patch.press };
  if (target.kind === 'drill') return { text: TEXTS.bonk, kind: 'urgent', progress: 0 };
  if (target.kind === 'valve') {
    if (p.shutUntil > tick) return { text: TEXTS.closed, kind: 'can', progress: (p.shutUntil - tick) / RULES.shut.ticks };
    return p.valveAt > tick ? { text: TEXTS.waiting(wait(p.valveAt)), kind: 'blocked', progress: 0 } : { text: TEXTS.valve, kind: pusher(state, human) < 0 ? 'can' : 'urgent', progress: 0 };
  }
  const unit = p.pumps[target.side]!;
  if (unit.jam > tick) return { text: TEXTS.jammed(wait(unit.jam)), kind: 'blocked', progress: 0 };
  if (p.shutUntil > tick) return { text: TEXTS.stuck, kind: 'blocked', progress: 0 };
  if (p.water < 0.01) return { text: TEXTS.dry, kind: 'blocked', progress: 0 };
  return { text: TEXTS.pump(name(beside(state, human, target.side))), kind: 'can', progress: 0 };
}

/** Kto właśnie pompuje do gracza, albo -1. */
export function pusher(state: SubmarineState, human: number): number {
  const into = [0, 1].map((side) => [beside(state, human, side), 1 - side] as const).filter(([id, side]) => id >= 0 && state.players[id]!.side === side && state.players[id]!.strokeAt >= 0 && state.tick - state.players[id]!.strokeAt < 55 && state.players[id]!.water > 0.01);
  return into.length ? into.sort(([a], [b]) => state.players[b]!.combo - state.players[a]!.combo)[0]![0] : -1;
}

/** Napis przy generale, wskaźnik rytmu, plan okrętu z wodą u wszystkich i wynik rundy. */
export class Hud {
  private readonly frame: HTMLElement;
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement) {
    this.frame = root.parentElement!;
    root.innerHTML = `
      <div class="plates"></div>
      <p class="alarm" hidden></p>
      <div class="deed" hidden><p></p><div class="beat"><i class="near"></i><i class="good"></i><b></b></div><div class="warmth"><i></i></div><strong></strong></div>
      <div class="verdict" hidden></div>
      <ol class="ship"></ol>`;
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

  update(state: SubmarineState, human: number, cast: readonly number[], world: World): void {
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const me = state.players[human]!;
    this.frame.classList.toggle('diving', me.out);
    this.names(state, human, cast, world, name);
    this.ship(state, human, cast, name);
    this.alarm(state, human, name);
    this.deed(state, human, me, world, name);
    const verdict = this.find('.verdict');
    verdict.hidden = state.phase !== 'sunk';
    if (!verdict.hidden) {
      const lasted = state.players.length - me.rank;
      const kills = me.gain - lasted;
      this.fill('.verdict', `<strong class="${me.rank === 1 ? 'top' : ''}">${me.rank === 1 ? TEXTS.last : TEXTS.place(me.rank, state.players.length)}</strong><p>${TEXTS.survived(lasted)}${kills ? `<br>${TEXTS.kills(kills)}` : ''}</p><em>+${me.gain}</em>`);
    }
  }

  private names(state: SubmarineState, human: number, cast: readonly number[], world: World, name: (id: number) => string): void {
    const seen = state.players.flatMap((p, id) => {
      const spot = id === human ? null : world.crown(id);
      return spot?.on && (p.out ? state.phase === 'flood' : true) ? [{ id, ...spot }] : [];
    });
    this.fill('.plates', seen.map(({ id }) => `<b data-id="${id}" style="--c:${GENERALS[cast[id]!]!.uniform}">${name(id)}</b>`).join(''));
    const plates = [...this.find('.plates').children] as HTMLElement[];
    const spots = seen.map((spot, i) => ({ ...spot, el: plates[i]! }));
    for (const { el, x, y } of apart(spots, 110, 26)) el.style.translate = `calc(${Math.round(x)}px - 50%) calc(${Math.round(Math.max(96, y))}px - 100%)`;
  }

  /** Cały okręt z boku. Własny przedział zawsze pośrodku, więc po bokach są sąsiedzi. */
  private ship(state: SubmarineState, human: number, cast: readonly number[], name: (id: number) => string): void {
    const { order, players } = state;
    const slot = order.indexOf(human);
    const first = slot < 0 ? 0 : slot - Math.floor((order.length - 1) / 2);
    const row = order.map((_, i) => order[(i + first + order.length) % order.length]!);
    const left = toCharge(state);
    const mark = left >= 0 && left <= RULES.charge.warn && order.length > 1 ? driest(state) : -1;
    const diver = slot < 0 && state.phase === 'flood' ? under(state, players[human]!).on : -1;
    this.fill('.ship', row.map((id) => {
      const p = players[id]!;
      const water = Math.round(Math.min(1, p.water) * 50) * 2;
      const kind = [id === human ? 'me' : '', water >= 75 ? 'deep' : '', id === mark ? 'mark' : '', id === diver ? 'over' : ''].join(' ');
      return `<li class="${kind}" style="--c:${GENERALS[cast[id]!]!.uniform};--w:${water}%"><div><i></i><s>${'<u></u>'.repeat(openHoles(p))}</s>${id === mark ? BOMB : ''}<em>${water}%</em></div><b>${name(id)}</b></li>`;
    }).join(''));
  }

  private alarm(state: SubmarineState, human: number, name: (id: number) => string): void {
    const box = this.find('.alarm');
    const left = toCharge(state);
    const on = left >= 0 && left <= RULES.charge.warn && state.order.length > 1;
    box.hidden = !on;
    if (!on) return;
    const aim = driest(state);
    box.classList.toggle('mine', aim === human);
    this.fill('.alarm', `${BOMB}<span><strong>${TEXTS.warn} ${Math.max(1, Math.ceil(left / 60))}</strong>${aim === human ? TEXTS.aimsMe : TEXTS.aims(name(aim))}</span>`);
  }

  private deed(state: SubmarineState, human: number, me: Player, world: World, name: (id: number) => string): void {
    const box = this.find('.deed');
    // Przez pierwszą sekundę stoi tu „Pod wodę!”, a zaraz po utonięciu i tak nic nie można.
    const wait = me.out ? world.launched(human) : state.tick - state.phaseAt < 54;
    const prompt = wait ? null : promptOf(state, human, name);
    box.hidden = !prompt;
    if (!prompt) return;
    const target = me.out ? null : targetOf(state, human);
    const pumping = target?.kind === 'pump' && prompt.kind === 'can';
    const at = me.out ? world.crown(human) : world.at(human, me.x, -0.5);
    const wide = pumping ? 124 : 110;
    box.style.translate = `calc(${Math.round(Math.min(innerWidth - wide, Math.max(wide, at.x)))}px - 50%) ${Math.round(Math.max(84, at.y - (me.out ? 34 : 0)))}px`;
    box.className = `deed ${prompt.kind}${pumping ? ' pumping' : ''}`;
    box.style.setProperty('--done', `${Math.min(1, prompt.progress) * 100}%`);
    this.fill('.deed p', `${prompt.kind === 'blocked' ? LOCK : '<kbd>E</kbd>'}<span>${prompt.text}</span>`);
    if (!pumping) return;
    const { side } = target as { side: number };
    const beat = beatOf(me);
    const whole = beat * 1.5;
    const running = inRhythm(me, side, state.tick);
    const needle = running ? Math.min(1, (state.tick - me.strokeAt) / whole) : 0;
    const gauge = this.find('.beat');
    gauge.classList.toggle('now', running && Math.abs(state.tick + 1 - me.strokeAt - beat) <= RULES.pump.good);
    gauge.style.setProperty('--at', `${needle * 100}%`);
    gauge.style.setProperty('--from', `${((beat - RULES.pump.good) / whole) * 100}%`);
    gauge.style.setProperty('--to', `${((beat + RULES.pump.good) / whole) * 100}%`);
    gauge.style.setProperty('--near', `${((beat - RULES.pump.near) / whole) * 100}%`);
    gauge.style.setProperty('--far', `${((beat + RULES.pump.near) / whole) * 100}%`);
    const { heat } = me.pumps[side]!;
    this.find('.warmth').style.setProperty('--heat', `${Math.min(1, heat) * 100}%`);
    this.find('.warmth').classList.toggle('hot', heat > 0.72);
    this.fill('.deed strong', heat > 0.8 ? TEXTS.hot : running && me.combo ? TEXTS.combo(me.combo) : '');
    this.find('.deed strong').classList.toggle('bad', heat > 0.8);
  }
}
