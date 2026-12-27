import { Synth } from '../../ui/synth.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { isOpen, placesOf } from '../sim/exam.ts';
import type { ExamState, GameEvent } from '../sim/types.ts';

/** Dźwięki Egzaminu. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_office';
  protected override readonly ground = 'step_parquet';

  onEvents(events: readonly GameEvent[], human: number, state: ExamState): void {
    const pan = (player: number) => (player / Math.max(1, state.players.length - 1)) * 1.4 - 0.7;
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'ready') this.effect('paper_pull', 0.5);
      if (e.type === 'vote') this.effect('drum_roll', 0.35);
      if (e.type === 'done') this.tone({ from: e.player === human ? 620 : 430, time: 0.09, type: 'square', volume: e.player === human ? 0.2 : 0.07, pan: pan(e.player) });
      if (e.type === 'card') this.whoosh(e.player === human ? 0.4 : 0.2, pan(e.player));
      if (e.type === 'truth' && e.player === human) this.tone({ from: 880, to: 1320, time: 0.2, type: 'sine', volume: 0.25 });
    }
  }

  /** Widać już, kto miał rację: dzwonek dla dobrych, a dla reszty mokra gąbka. */
  verdict(state: ExamState, human: number): void {
    const me = state.players[human]!;
    if (me.good) this.tone({ from: 660, to: 990, time: 0.26, type: 'sine', volume: 0.28, wet: 0.2 });
    else this.tone({ from: 210, to: 140, time: 0.28, type: 'triangle', volume: 0.35 });
    const wrong = state.players.filter((p) => p.doneAt >= 0 && !p.good).length;
    if (wrong) this.effect('soup_splash', me.doneAt >= 0 && !me.good ? 0.7 : 0.35, { delay: 0.23 });
  }

  /** Ostatnie sekundy na odpowiedź. */
  hurry(state: ExamState): void {
    const left = state.phaseEndsAt - state.tick;
    if (isOpen(state) && left > 0 && left <= 5 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) this.tick(left === TICKS_PER_SECOND);
  }
}
