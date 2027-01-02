import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { placesOf, potOf } from '../sim/lopata.ts';
import type { GameEvent, LopataState } from '../sim/types.ts';

/** Dźwięki Łopatą w łeb. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_trench';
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
      if (e.type === 'bank' && e.player === human) this.effect('lopata_bank', 0.75, { rate: 1 + Math.min(20, e.points) * 0.008 });
      if (e.type === 'decoy' && e.player === human) this.effect('lopata_decoy', 0.7);
      if (e.type === 'swing') {
        const near = e.player === human || e.target === human;
        if (near) this.effect('lopata_raise', e.player === human ? 0.6 : 0.4);
        // Brzęk nad głową to jedyne ostrzeżenie, a świst słychać dopiero wtedy, gdy łopata spada.
        if (e.target === human) this.effect('lopata_over', 1);
        this.effect('lopata_swing', near ? 0.9 : 0.12, { delay: (RULES.swing.fly * 0.72) / 60 });
      }
      if (e.type === 'bonk') {
        const near = e.player === human ? 0.9 : e.target === human ? 1 : 0.35;
        this.effect('lopata_bonk', near);
        this.effect('lopata_flat', near * 0.4, { delay: 0.07 });
        this.grunt(e.target, 'hit', near * 0.6);
        if (e.stolen && e.player === human) this.effect('lopata_steal', 0.7, { delay: 0.2 });
        if (e.target === human) this.effect('lopata_dizzy', 0.6, { delay: 0.45 });
        if (e.target === human) this.effect('cue_minus', 0.5, { delay: 0.25 });
        if (e.player === human) this.effect('cue_kill', 0.45, { delay: 0.12 });
      }
      if (e.type === 'scoop') {
        const near = e.player === human || e.target === human;
        this.effect('lopata_miss', near ? 0.6 : 0.1);
        if (e.player === human) this.effect('lopata_steal', 0.9, { delay: 0.06 });
        if (e.target === human) this.effect('cue_minus', 0.45, { delay: 0.1 });
      }
      if (e.type === 'helmet') this.effect('lopata_pan', e.player === human || e.target === human ? 0.9 : 0.25);
      if (e.type === 'miss') {
        this.effect('lopata_miss', e.player === human || e.target === human ? 0.8 : 0.14);
        if (e.player === human) this.effect('lopata_stuck', 0.65, { delay: 0.3 });
      }
      if (e.type === 'fooled') {
        const near = e.player === human || e.target === human;
        this.effect('lopata_fooled', near ? 0.9 : 0.14);
        if (near) this.effect('crowd_laugh', 0.4, { delay: 0.3 });
        if (e.target === human) this.effect('cue_point', 0.5, { delay: 0.15 });
      }
    }
    // Każdy punkt w puli tyka trochę wyżej, więc słychać, jak rośnie ryzyko.
    const me = state.players[human]!;
    const pot = state.phase === 'play' ? potOf(state, me) : 0;
    if (pot > this.pot) this.effect('lopata_tick', 0.35, { rate: 0.85 + Math.min(40, pot) * 0.03 });
    this.pot = pot;
    if (state.phase === 'play' && me.out > 0 && !this.out) this.effect('lopata_up', 0.6);
    if (state.phase === 'play' && !me.out && this.out) this.effect('lopata_down', 0.5);
    this.out = me.out;
  }
}
