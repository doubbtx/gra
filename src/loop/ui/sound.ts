import { Synth } from '../../ui/synth.ts';
import { UNITS } from '../data/rules.ts';
import { placesOf } from '../sim/loop.ts';
import type { GameEvent, LoopState } from '../sim/types.ts';

/** Co ile metrów generał stawia nogę. */
const STRIDE = 1.5;

/** Dźwięki Pętli. Własną robotę i robotę swoich kopii słychać wyraźnie, cudzą ledwo. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_store';
  protected override readonly music = 'music_work';
  protected override readonly ground = 'step_concrete';
  private walked = 0;

  onEvents(events: readonly GameEvent[], state: LoopState, human: number, pan: (x: number) => number): void {
    for (const e of events) {
      if (e.type === 'go') this.bell(1);
      if (e.type === 'roundOver') this.bell(2);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'landed' && !this.effect('delivery', 0.8)) for (let i = 0; i < 4; i++) {
        this.tone({ from: 120 - i * 12, to: 45, time: 0.12, type: 'sine', volume: 0.4, delay: i * 0.035, pan: i * 0.4 - 0.6 });
        this.hiss({ time: 0.06, volume: 0.22, from: 900 + i * 160, to: 300, delay: i * 0.035, pan: i * 0.4 - 0.6 });
      }
      if (e.type === 'grab') {
        const a = state.actors[e.actor]!;
        const v = a.id === human ? 1 : a.owner === human ? 0.3 : 0.08;
        if (a.id === human && a.crate >= 0 && state.crates[a.crate]!.kind === 'heavy') this.effect('effort', 0.5);
        // Deski stukają o rękawice.
        if (this.effect('crate_pick', v * 0.8, { pan: pan(a.x) })) continue;
        this.hiss({ time: 0.05, volume: v * 0.4, from: 1100, to: 500, filter: 'bandpass', sharp: 2, pan: pan(a.x) });
        this.tone({ from: 210, to: 260, time: 0.06, volume: v * 0.4, pan: pan(a.x) });
      }
      if (e.type === 'deliver') {
        const a = state.actors[e.actor]!;
        const v = a.id === human ? 1 : a.owner === human ? 0.5 : 0.1;
        if (!this.effect('crate_drop', v, { pan: pan(a.x) })) {
          this.tone({ from: 130, to: 55, time: 0.11, type: 'sine', volume: v * 0.8, pan: pan(a.x) });
          this.hiss({ time: 0.05, volume: v * 0.4, from: 1300, to: 400, pan: pan(a.x) });
        }
        // Punkty słychać: ciężka skrzynia dzwoni trzy razy, coraz wyżej.
        if (a.owner === human) for (let i = 0; i < e.points; i++) this.tone({ from: 587 * (1 + i * 0.25), time: 0.1, type: 'sine', volume: v * 0.3, delay: 0.05 + i * 0.07, pan: pan(a.x) });
      }
      if (e.type === 'shove') {
        const a = state.actors[e.actor]!;
        this.whoosh(a.id === human ? 0.7 : 0.12, pan(a.x));
      }
      if (e.type === 'throw') {
        const a = state.actors[e.actor]!;
        const v = a.id === human ? 0.8 : a.owner === human ? 0.25 : 0.1;
        this.whoosh(v, pan(a.x));
        this.tone({ from: 180, to: 310, time: 0.12, volume: v * 0.25, pan: pan(a.x) });
      }
      if (e.type === 'drop') {
        const { x } = state.crates[e.crate]!;
        if (this.effect('crate_drop', 0.4, { pan: pan(x) })) continue;
        this.tone({ from: 150, to: 60, time: 0.1, type: 'sine', volume: 0.3, pan: pan(x) });
        this.hiss({ time: 0.07, volume: 0.2, from: 1200, to: 350, pan: pan(x) });
      }
      if (e.type === 'steal') {
        const a = state.actors[e.actor]!;
        const v = a.id === human || e.victim === human ? 1 : a.owner === human ? 0.4 : 0.08;
        // Skrzynia szura po stosie, a okradziony słyszy, jak punkty zjeżdżają w dół.
        if (!this.effect('crate_steal', v, { pan: pan(a.x) })) this.hiss({ time: 0.16, volume: v * 0.4, from: 700, to: 1700, filter: 'bandpass', sharp: 1.5, pan: pan(a.x) });
        if (e.victim === human) for (let i = 0; i < 3; i++) this.tone({ from: 520 * (1 - i * 0.2), to: 470 * (1 - i * 0.2), time: 0.12, type: 'square', volume: 0.16, delay: 0.06 + i * 0.1, pan: pan(a.x) });
      }
      if (e.type === 'shoved') {
        const victim = state.actors[e.victim]!;
        const mine = state.actors[e.actor]!.owner === human || victim.owner === human;
        const v = mine ? 0.9 : 0.15;
        if (victim.tape < 0) this.grunt(victim.owner, 'hit', v * 0.7, pan(victim.x));
        if (e.how === 'crate') this.clunk(v * 0.8, pan(victim.x));
        if (victim.tape < 0) this.thud(v, pan(victim.x));
        // Tektura klapie o beton.
        else if (!this.effect('cardboard_fall', v, { pan: pan(victim.x) })) {
          this.hiss({ time: 0.09, volume: v * 0.7, from: 2200, to: 500, filter: 'bandpass', sharp: 0.8, pan: pan(victim.x) });
          this.hiss({ time: 0.12, volume: v * 0.6, from: 700, to: 160, delay: 0.16, pan: pan(victim.x) });
        }
      }
    }
    this.steps(state, human);
  }

  private steps(state: LoopState, human: number): void {
    const me = state.actors[human];
    if (!me || state.phase !== 'work' || state.tick < me.stunnedUntil) return;
    this.walked += Math.hypot(me.vx, me.vy) / UNITS;
    if (this.walked < STRIDE) return;
    this.walked = 0;
    this.step(me.crate >= 0 && state.crates[me.crate]!.kind === 'heavy' ? 0.26 : 0.13, 0, human);
  }

  /** Dzwonek na zmianę. */
  private bell(times: number): void {
    if (this.effect('shift_bell', 0.55, { wet: 0.2 })) return;
    for (let i = 0; i < times; i++) for (const [k, from] of [1180, 1770, 2660].entries()) this.tone({ from, to: from * 0.99, time: 0.5 - k * 0.12, type: 'sine', volume: 0.3 - k * 0.08, delay: i * 0.22 });
  }

  /** Taśma przewija się na początek i kopie ruszają od nowa. */
  rewind(): void {
    if (this.effect('rewind', 0.6)) return;
    for (let i = 0; i < 9; i++) this.tone({ from: 700 + (i % 3) * 260 + i * 60, to: 1200 + i * 70, time: 0.06, type: 'triangle', volume: 0.13, delay: i * 0.055 });
    this.hiss({ time: 0.5, volume: 0.12, from: 1500, to: 3200, filter: 'bandpass', sharp: 2, attack: 0.1 });
    this.hiss({ time: 0.04, volume: 0.4, from: 900, delay: 0.54 });
  }
}

/** Z której strony magazynu słychać dane miejsce. */
export const panOf = (x: number) => (x / (UNITS * 13)) * 0.7;
