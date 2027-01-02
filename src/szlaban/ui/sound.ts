import { Synth } from '../../ui/synth.ts';
import { paceOf, placeOf, placesOf, spotOf, turnBy } from '../sim/szlaban.ts';
import type { GameEvent, SzlabanState } from '../sim/types.ts';

/** Dźwięki Szlabanu. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_ball';
  protected override readonly music = 'music_chase';

  private side(id: number, human: number, state: SzlabanState): number {
    return Math.sin(((id - human) / state.players.length) * Math.PI * 2) * 0.7;
  }

  onEvents(events: readonly GameEvent[], human: number, state: SzlabanState): void {
    for (const e of events) {
      if (e.type === 'go') this.effect('whistle', 0.7);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'score') this.effect('crowd_cheer', 0.6);
      if (e.type === 'arm' && state.phase === 'play') this.effect('garage_gate', 0.4, { rate: 1.3 });
      if (e.type === 'warn') {
        this.effect(e.trick === 'lift' ? 'crank_turn' : 'shift_bell', e.trick === 'lift' ? 0.6 : 0.5, { rate: e.trick === 'jerk' ? 1.25 : 1 });
        if (e.by === human) this.effect('wrench_turn', 0.5);
      }
      if (e.type === 'trick') this.effect(e.trick === 'lift' ? 'part_heavy' : 'wheel_off', e.trick === 'lift' ? 0.45 : 0.3);
      if (e.type === 'jump' && e.player === human) this.effect('jump', 0.5);
      if (e.type === 'land' && e.player === human) this.effect('land', e.slam ? 0.65 : 0.4, { rate: e.slam ? 0.85 : 1 });
      if (e.type === 'pass' && e.player === human) {
        this.effect(e.low ? 'whoosh_heavy' : 'whoosh_light', 0.55, { rate: 1.1 });
        if (e.close) this.effect('cue_point', 0.55);
      }
      if (e.type === 'helmet') this.effect('helmet_bonk', e.player === human ? 1 : 0.5, { pan: this.side(e.player, human, state) });
      if (e.type === 'hit') {
        const mine = e.player === human;
        const pan = this.side(e.player, human, state);
        this.effect('punch', mine ? 1 : 0.5, { pan });
        this.effect('fence_crush', mine ? 0.7 : 0.35, { pan, rate: 1.15 });
        this.effect('body_fall', mine ? 0.8 : 0.4, { pan, delay: 0.82 });
        this.grunt(e.player, 'hit', mine ? 0.8 : 0.45, pan);
        if (mine) this.effect('cue_dead', 0.6, { delay: 0.3 });
        else if (e.by === human) this.effect('cue_kill', 0.6, { delay: 0.15 });
      }
    }
    if (state.phase !== 'play') return;
    // Każde ramię szumi, gdy jest blisko, więc słychać, z której strony nadchodzi.
    const fast = Math.abs(paceOf(state)) * 92;
    for (const arm of state.arms) {
      if (state.tick < arm.from) continue;
      const far = turnBy(placeOf(state, arm) - spotOf(human, state.players.length));
      const near = Math.max(0, 1 - Math.abs(far) * 3.2);
      this.hum(`arm${arm.id}`, 'cart_fast', near * near * 0.3, 0.7 + fast * 0.5, Math.sin(far * Math.PI * 2) * 0.8);
    }
  }
}
