import { Synth } from '../../ui/synth.ts';
import { RUN } from '../data/look.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { answerOf, placesOf } from '../sim/portrait.ts';
import type { GameEvent, PortraitState } from '../sim/types.ts';

/** Dźwięki Portretu pamięciowego. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_yard';

  onEvents(events: readonly GameEvent[], human: number, state: PortraitState): void {
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'build') this.effect('cardboard_fall', 0.4, { wet: 0.1 });
      if (e.type === 'pick' && e.player === human) this.effect('ui_tap', 0.6);
      if (e.type === 'done') this.effect(e.player === human ? 'delivery' : 'map_take', e.player === human ? 0.7 : 0.25);
      if (e.type === 'swap' && e.whom === human) this.effect('swap', 0.8, { wet: 0.2 });
      else if (e.type === 'swap' && e.by === human) this.effect('hat_throw', 0.6);
      if (e.type === 'reveal') {
        this.effect('drum_roll', 0.4, { wet: 0.15 });
        this.effect('cloth_rip', 0.35, { delay: 0.35 });
      }
      if (e.type === 'check') {
        // Własna zgodna rzecz dzwoni, a niezgodna stuka.
        const right = state.players[human]?.picks[e.slot] === answerOf(state, e.slot);
        if (right) this.tone({ from: 660 + e.slot * 70, time: 0.16, type: 'sine', volume: 0.28, wet: 0.2 });
        else this.tone({ from: 190, to: 140, time: 0.16, type: 'triangle', volume: 0.35 });
      }
      if (e.type === 'scored' && state.players[human]?.bonus) this.effect('medal', 0.7, { wet: 0.2 });
    }
    this.chase(state);
  }

  /** Kroki szpiega i gwizdek wartownika, gdy szpieg staje w świetle. */
  private chase(state: PortraitState): void {
    if (state.phase !== 'show') return;
    const { showTicks } = RULES.rounds[state.round]!;
    const gone = state.tick - state.phaseAt - RULES.readyTicks;
    if (gone < 0) return;
    const t = gone / showTicks;
    if ((t < RUN.stop * 0.86 || t > RUN.go) && gone % 9 === 0) this.step(0.5, t < 0.5 ? -0.5 + t : t - 0.5);
    if (gone === Math.round(showTicks * RUN.stop)) this.effect('whistle', 0.45, { wet: 0.25 });
  }

  /** Ostatnie sekundy składania. */
  hurry(state: PortraitState): void {
    const left = state.phaseEndsAt - state.tick;
    if (state.phase === 'build' && left > 0 && left <= 5 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) this.tick(left === TICKS_PER_SECOND);
  }
}
