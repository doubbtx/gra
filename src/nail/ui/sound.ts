import { Synth } from '../../ui/synth.ts';
import { placesOf } from '../sim/nail.ts';
import type { GameEvent, NailState } from '../sim/types.ts';

/** Dźwięki Ostatniego gwoździa. Własnych nagrań nie ma, więc młotek, pięść i gęś są pożyczone z innych minigier. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_garage';

  onEvents(events: readonly GameEvent[], human: number, state: NailState): void {
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'show') {
        if (e.nail === 0) this.opening();
        this.effect('part_small', 0.5, { delay: 0.12 });
      }
      if (e.type === 'fake') this.effect(e.what === 2 ? 'goose_honk' : 'dial_click', e.what === 2 ? 0.8 : 0.3, { rate: e.what === 2 ? 1 : 0.8 });
      if (e.type === 'go' && state.plan[state.nail]!.kind !== 'knock') this.effect('dial_click', 0.55);
      if (e.type === 'knock' && e.n < 3) this.effect('gun_fist', 0.9, { wet: 0.25, rate: 0.85 });
      if (e.type === 'back') this.effect('whoosh_light', 0.4);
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
        if (slipper) this.effect('body_thud', mine ? 0.8 : 0.3, { pan, rate: 1.3 });
        else this.effect(e.good ? 'piston_hit' : 'lid_block', mine ? 1 : 0.32, { pan, rate: mine ? 1 : 1.12 });
      }
      if (e.type === 'in' && mine) this.effect('part_fit', 0.6, { delay: 0.05 });
      if (e.type === 'fingers') {
        this.effect('punch', mine ? 1 : 0.45, { pan });
        this.effect('gun_spring_fly', mine ? 0.7 : 0.25, { pan, delay: 0.06 });
      }
      if (e.type === 'screw') this.effect('gun_spring_fly', mine ? 0.9 : 0.35, { pan, delay: 0.05 });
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
