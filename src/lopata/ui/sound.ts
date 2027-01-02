import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { placesOf, potOf } from '../sim/lopata.ts';
import type { GameEvent, LopataState } from '../sim/types.ts';

/** Dźwięki Łopatą w łeb. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_meadow';
  protected override readonly music = 'music_sneak';
  private pot = 0;
  private out = 0;

  onEvents(events: readonly GameEvent[], human: number, state: LopataState): void {
    for (const e of events) {
      if (e.type === 'go') this.effect('whistle', 0.7);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'end') this.effect('whistle', 0.7);
      if (e.type === 'last') {
        this.effect('shift_bell', 0.7);
        this.effect('cue_danger', 0.5, { delay: 0.2 });
      }
      if (e.type === 'bank') this.effect(e.player === human ? 'coins' : 'map_take', e.player === human ? 0.5 : 0, { rate: 1 + Math.min(20, e.points) * 0.01 });
      if (e.type === 'decoy' && e.player === human) this.effect('hat_pick', 0.7);
      if (e.type === 'swing') {
        const near = e.player === human || e.target === human;
        if (e.target === human) this.effect('cue_danger', 0.7);
        // Świst dopiero wtedy, gdy łopata spada.
        this.effect('whoosh_heavy', near ? 0.8 : 0.12, { delay: (RULES.swing.fly * 0.72) / 60 });
      }
      if (e.type === 'bonk') {
        const near = e.player === human ? 0.9 : e.target === human ? 1 : 0.3;
        this.effect('pan_hit', near);
        this.effect('helmet_bonk', near * 0.5, { rate: 0.9 });
        this.grunt(e.target, 'hit', near * 0.7);
        if (e.target === human) this.effect('cue_minus', 0.6, { delay: 0.25 });
        if (e.player === human) this.effect('cue_kill', 0.55, { delay: 0.12 });
      }
      if (e.type === 'scoop') {
        const near = e.player === human || e.target === human;
        this.effect('body_thud', near ? 0.6 : 0.1);
        this.effect('coins', e.player === human ? 0.7 : e.target === human ? 0.35 : 0, { delay: 0.08 });
        if (e.target === human) this.effect('cue_minus', 0.45, { delay: 0.1 });
      }
      if (e.type === 'helmet') this.effect('target_steel', e.player === human || e.target === human ? 0.9 : 0.25);
      if (e.type === 'miss') this.effect('body_thud', e.player === human || e.target === human ? 0.8 : 0.14);
      if (e.type === 'fooled') {
        const near = e.player === human || e.target === human;
        this.effect('wreck', near ? 0.5 : 0.1, { rate: 1.3 });
        if (near) this.effect('crowd_laugh', 0.5, { delay: 0.15 });
        if (e.target === human) this.effect('cue_point', 0.6, { delay: 0.1 });
      }
    }
    // Każdy punkt w puli tyka trochę wyżej, więc słychać, jak rośnie ryzyko.
    const me = state.players[human]!;
    const pot = state.phase === 'play' ? potOf(state, me) : 0;
    if (pot > this.pot) this.effect('dial_click', 0.28, { rate: 0.85 + Math.min(40, pot) * 0.03 });
    this.pot = pot;
    if (state.phase === 'play' && me.out > 0 && !this.out) this.effect('step_yard', 0.5, { rate: 1.2 });
    this.out = me.out;
  }
}
