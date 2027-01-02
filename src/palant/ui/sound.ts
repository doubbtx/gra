import { Synth } from '../../ui/synth.ts';
import { isIn, nextBall, placesOf } from '../sim/palant.ts';
import type { GameEvent, PalantState } from '../sim/types.ts';

/** Dźwięki Palanta. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_fair';
  protected override readonly music = 'music_field';

  private side(id: number, human: number, state: PalantState): number {
    const n = state.players.length;
    const a = ((((id - human) % n) + n) % n) / n;
    return Math.sin(a * Math.PI * 2) * 0.7;
  }

  onEvents(events: readonly GameEvent[], human: number, state: PalantState): void {
    for (const e of events) {
      if (e.type === 'go') this.effect('whistle', 0.7);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'end') this.effect('crowd_cheer', 0.7);
      if (e.type === 'more') {
        this.effect('palant_more', 0.8);
        this.effect('cue_danger', 0.45, { delay: 0.2 });
      }
      if (e.type === 'serve' || e.type === 'scatter' || e.type === 'throw') this.incoming(e.to, human);
      if (e.type === 'serve') this.effect('palant_serve', 0.55);
      if (e.type === 'scatter') this.effect('palant_kick', 0.45, { pan: this.side(e.from, human, state) });
      if (e.type === 'throw') this.effect('palant_lob', e.player === human ? 0.8 : 0.3, { pan: this.side(e.player, human, state) });
      if (e.type === 'hit' || e.type === 'tap') {
        const mine = e.player === human;
        const pan = this.side(e.player, human, state);
        const loud = mine ? 1 : e.type === 'hit' && e.to === human ? 0.6 : 0.26;
        // Im szybszy granat i dłuższa seria, tym wyżej brzmi odbicie.
        if (e.type === 'tap') this.effect('palant_tap', loud, { pan });
        else {
          const rate = 0.9 + (1 - Math.min(1, e.fly / 80)) * 0.25 + Math.min(6, state.players[e.player]!.run) * 0.015;
          this.effect(e.how === 'perfect' ? 'palant_perfect' : e.how === 'weak' ? 'palant_weak' : 'palant_hit', loud, { pan, rate });
          this.incoming(e.to, human);
        }
      }
      if (e.type === 'whiff') this.effect('palant_whiff', e.player === human ? 0.9 : 0.18, { pan: this.side(e.player, human, state) });
      if (e.type === 'blast') {
        const mine = e.player === human;
        const pan = this.side(e.player, human, state);
        this.effect('palant_blast', mine ? 1 : 0.5, { pan, wet: 0.2 });
        this.effect('palant_launch', mine ? 0.6 : 0.25, { pan, delay: 0.1 });
        this.effect('palant_drop', mine ? 0.85 : 0.4, { pan, delay: 0.72 });
        this.grunt(e.player, 'hit', mine ? 0.8 : 0.45, pan);
        if (mine) this.effect(e.lives ? 'cue_minus' : 'cue_dead', 0.6, { delay: 0.35 });
        else if (e.by === human) this.effect('cue_kill', 0.6, { delay: 0.15 });
        if (!mine && !e.lives) this.effect('crowd_gasp', 0.35, { delay: 0.2 });
      }
      if (e.type === 'back') {
        this.effect('palant_back', e.player === human ? 0.9 : 0.35, { pan: this.side(e.player, human, state) });
        if (e.player === human) this.effect('cue_big', 0.6, { delay: 0.2 });
      }
    }
    // Lont syczy coraz wyżej, a tuż przed uderzeniem dwa razy stuka, tak samo za każdym razem.
    const ball = isIn(state.players[human]!) && state.phase === 'play' ? nextBall(state, human) : null;
    const left = ball ? ball.land - state.tick : -1;
    if (ball) {
      const near = 1 - Math.min(1, Math.max(0, left) / Math.max(1, ball.land - ball.at));
      this.hum('lont', 'palant_fuse', 0.06 + near * 0.2, 0.85 + near * 0.5);
    }
    if (left === 36 || left === 18) this.effect('palant_mark', 0.55, { rate: left === 36 ? 0.9 : 1.2 });
  }

  private incoming(to: number, human: number): void {
    if (to === human) this.effect('cue_ready', 0.3);
  }
}
