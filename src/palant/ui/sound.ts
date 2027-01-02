import { Synth } from '../../ui/synth.ts';
import { isIn, nextBall, placesOf } from '../sim/palant.ts';
import type { GameEvent, PalantState } from '../sim/types.ts';

/** Dźwięki Palanta. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_meadow';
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
      if (e.type === 'more') this.effect('cue_danger', 0.6);
      if (e.type === 'serve' || e.type === 'scatter' || e.type === 'throw') this.incoming(e.to, human);
      if (e.type === 'serve') this.effect('whoosh_light', 0.35);
      if (e.type === 'scatter') this.effect('ricochet', 0.3, { pan: this.side(e.from, human, state) });
      if (e.type === 'throw') this.effect('boot_throw', e.player === human ? 0.7 : 0.25, { pan: this.side(e.player, human, state) });
      if (e.type === 'hit' || e.type === 'tap') {
        const mine = e.player === human;
        const pan = this.side(e.player, human, state);
        const loud = mine ? 1 : e.type === 'hit' && e.to === human ? 0.6 : 0.26;
        // Trzask drewna, a przy trafieniu w punkt jeszcze dzwon metalu. Im szybszy granat, tym wyżej.
        const rate = e.type === 'tap' ? 1.25 : 0.82 + (1 - Math.min(1, e.fly / 80)) * 0.5;
        this.effect('gavel', loud * 0.95, { pan, rate });
        this.effect('whoosh_light', loud * 0.4, { pan, rate: 1.2 });
        if (e.type === 'hit' && e.how === 'perfect') this.effect('target_steel', loud * 0.5, { pan, rate: 1.1 + Math.min(6, state.players[e.player]!.run) * 0.05 });
        if (e.type === 'hit' && e.how === 'weak') this.effect('junk_kick', loud * 0.35, { pan, rate: 1.3 });
        if (e.type === 'hit') this.incoming(e.to, human);
      }
      if (e.type === 'whiff') this.effect('whoosh_heavy', e.player === human ? 0.8 : 0.15, { pan: this.side(e.player, human, state) });
      if (e.type === 'blast') {
        const mine = e.player === human;
        const pan = this.side(e.player, human, state);
        this.effect('mine_blast', mine ? 1 : 0.5, { pan, wet: 0.2 });
        this.effect('body_fall', mine ? 0.8 : 0.4, { pan, delay: 0.72 });
        this.grunt(e.player, 'hit', mine ? 0.8 : 0.45, pan);
        if (mine) this.effect(e.lives ? 'cue_minus' : 'cue_dead', 0.6, { delay: 0.35 });
        else if (e.by === human) this.effect('cue_kill', 0.6, { delay: 0.15 });
        if (!mine && !e.lives) this.effect('crowd_gasp', 0.35, { delay: 0.2 });
      }
      if (e.type === 'back' && e.player === human) this.effect('cue_big', 0.7);
    }
    // Tuż przed uderzeniem tyka lont, tak samo za każdym razem.
    const ball = isIn(state.players[human]!) && state.phase === 'play' ? nextBall(state, human) : null;
    const left = ball ? ball.land - state.tick : -1;
    if (left === 36 || left === 18) this.effect('dial_click', 0.5, { rate: left === 36 ? 0.9 : 1.2 });
  }

  private incoming(to: number, human: number): void {
    if (to === human) this.effect('cue_ready', 0.3);
  }
}
