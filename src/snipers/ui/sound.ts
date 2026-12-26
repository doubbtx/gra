import { isRecorded } from '../../ui/effects.ts';
import { Synth } from '../../ui/synth.ts';
import type { Kind } from '../data/rules.ts';
import { placesOf } from '../sim/snipers.ts';
import type { GameEvent, SniperState } from '../sim/types.ts';

/**
 * Dźwięki Zawodów snajperskich. Nazwy z Etapu 5 zamówienia odezwą się same, gdy nagrania trafią do gry.
 * Do tego czasu gra to, co już jest, albo zastępstwo z syntezatora.
 */
export class Sound extends Synth {
  protected override readonly scene = 'amb_yard';

  /** Nagranie z zamówienia. Fałsz, gdy go jeszcze nie ma. */
  private ordered(name: string, volume: number, pan = 0, delay = 0): boolean {
    return isRecorded(name) && this.effect(name, volume, { pan, delay, wet: 0.2 });
  }

  /** `pan` mówi, z której strony ekranu to słychać, w metrach na metr odległości. */
  onEvents(events: readonly GameEvent[], human: number, state: SniperState, side: (x: number, y: number) => number): void {
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'shot') {
        const mine = e.player === human;
        const pan = Math.max(-0.8, Math.min(0.8, (e.player - human) * 0.3));
        if (!this.ordered(mine ? 'sniper_shot' : 'sniper_shot_far', mine ? 0.9 : 0.35, mine ? 0 : pan)) this.gunshot(mine ? 0.75 : 0.2, mine ? 1 : 0.3, mine ? 0 : pan);
        if (mine && !this.ordered('sniper_bolt', 0.6, 0, 0.45)) this.effect('bullet_load', 0.55, { delay: 0.6 });
      }
      if (e.type === 'hold' && e.player === human) {
        if (!this.ordered(e.on ? 'breath_hold' : 'breath_out', 0.4)) this.hiss({ time: e.on ? 0.22 : 0.4, volume: 0.09, from: e.on ? 900 : 1300, to: e.on ? 1700 : 600, filter: 'bandpass', sharp: 1.2, attack: 0.08, wet: 0 });
      }
      if (e.type === 'hit') this.knock(e.kind, e.player === human, side(e.x, e.y));
      if (e.type === 'ground' && e.player === human) this.hiss({ time: 0.12, volume: 0.2, from: 700, to: 200, pan: side(e.x, e.y), wet: 0.25 });
      if (e.type === 'smoke' && !this.ordered('smoke_barrel', 0.7)) this.hiss({ time: 1.8, volume: 0.24, from: 2600, to: 900, filter: 'bandpass', sharp: 0.8, attack: 0.05, wet: 0.2 });
      if (e.type === 'cows') {
        if (!this.ordered('cow_bell', 0.8)) for (const [from, level] of [[620, 1], [1240, 0.4], [1870, 0.25]] as const) this.tone({ from, to: from * 0.995, time: 1.6, type: 'sine', volume: 0.3 * level, wet: 0.5 });
        if (e.by !== human) for (const delay of [1.8, 4.6]) this.moo(delay, 0.5);
      }
      if (e.type === 'cow' && e.player === human) this.moo(0, 0.85);
      if (e.type === 'gold') for (const [i, from] of [784, 988, 1175].entries()) this.tone({ from, time: 0.3, type: 'sine', volume: 0.2, delay: i * 0.09, wet: 0.4 });
      if (e.type === 'wind') this.ordered('wind_gust', 0.35) || this.hiss({ time: 1.7, volume: 0.07, from: 350, to: 800, filter: 'bandpass', sharp: 0.7, attack: 0.7, wet: 0.1 });
    }
  }

  private moo(delay: number, volume: number): void {
    if (this.ordered('cow', volume, 0, delay)) return;
    this.tone({ from: 145, to: 175, time: 0.35, type: 'sawtooth', volume: volume * 0.16, delay, wet: 0.2 });
    this.tone({ from: 178, to: 118, time: 0.9, type: 'sawtooth', volume: volume * 0.2, delay: delay + 0.28, wet: 0.25 });
  }

  private knock(kind: Kind, mine: boolean, pan: number): void {
    const volume = mine ? 0.75 : 0.24;
    const names: Record<Kind, string> = { pot: 'target_pot', gnome: 'target_gnome', plate: 'target_steel', dummy: 'target_dummy', board: 'target_dummy', gold: 'target_gold', barrel: 'target_steel', bell: 'cow_bell' };
    if (!this.ordered(names[kind], volume, pan)) {
      if (kind === 'pot') this.effect('pan_hit', volume, { pan, wet: 0.3 });
      else if (kind === 'gnome') this.effect('kettle_bong', volume * 0.6, { pan, rate: 1.7, wet: 0.3 });
      else if (kind === 'gold') this.effect('medal_gold', volume, { pan, wet: 0.3 });
      else if (kind === 'dummy' || kind === 'board') this.effect('body_thud', volume, { pan, wet: 0.3 });
      else this.ricochet(volume, pan);
    }
    // Własne trafienie ma być słychać zawsze, nawet z siedmiuset metrów.
    if (mine) for (const [i, from] of [880, 1175].entries()) this.tone({ from, time: 0.13, type: 'sine', volume: 0.24, delay: 0.08 + i * 0.07 });
  }
}
