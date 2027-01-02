import { Synth } from '../../ui/synth.ts';
import { placesOf } from '../sim/nail.ts';
import type { GameEvent, NailState } from '../sim/types.ts';

/** Dźwięki Ostatniego gwoździa. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_undertaker';
  protected override readonly music = 'music_table';

  onEvents(events: readonly GameEvent[], human: number, state: NailState): void {
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'show') {
        if (e.nail === 0) this.opening();
        this.effect('nail_set', 0.6, { delay: 0.12 });
      }
      if (e.type === 'fake') this.effect(e.what === 2 ? 'goose_honk' : 'nail_feint', e.what === 2 ? 0.8 : 0.5);
      if (e.type === 'go' && state.plan[state.nail]!.kind !== 'knock') this.effect('nail_release', 0.7);
      if (e.type === 'knock' && e.n < 3) this.effect('nail_knock', 0.9, { wet: 0.25 });
      if (e.type === 'back') this.effect('nail_rise', 0.6);
      if (e.type === 'score') {
        const me = state.players[human]!;
        if (me.place === 1) this.effect('exam_right', 0.7);
        if (state.nail === state.plan.length - 1) this.effect('goose_honk', 1, { delay: 0.35 });
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const pan = mine ? 0 : this.side(e.player, human, state);
      const slipper = state.players[e.player]!.trouble === 1;
      if (e.type === 'strike') {
        const bent = state.plan[state.nail]!.kind === 'bent' && !e.good;
        this.effect(slipper ? 'nail_slipper' : bent ? 'nail_bent' : e.good ? 'nail_deep' : 'nail_shallow', mine ? 1 : 0.32, { pan, rate: mine ? 1 : 1.08 });
      }
      if (e.type === 'in' && mine) this.effect('part_fit', 0.6, { delay: 0.05 });
      if (e.type === 'fingers') {
        this.effect('nail_finger', mine ? 1 : 0.45, { pan });
      }
      if (e.type === 'fingers' && !e.saved) this.grunt(e.player, 'hit', mine ? 0.9 : 0.5, pan);
      if (e.type === 'fist') this.grunt(e.player, 'anger', mine ? 0.8 : 0.5, pan);
      if (e.type === 'in' && mine) this.grunt(human, 'relief', 0.6);
      if (e.type === 'screw') this.effect('nail_screw', mine ? 0.9 : 0.35, { pan, delay: 0.03 });
      if (e.type === 'fist') this.effect('table_slam', mine ? 1 : 0.8, { pan });
      if (e.type === 'pick') this.effect((['boot_throw', 'body_thud', 'soup_splash'] as const)[e.what]!, e.on === human || mine ? 0.9 : 0.35, { pan });
    }
  }

  private side(player: number, human: number, state: NailState): number {
    const others = state.players.length - 1;
    const k = ((player - human + state.players.length) % state.players.length) - 1;
    return others < 2 ? 0 : (k / (others - 1) - 0.5) * 1.3;
  }
}
