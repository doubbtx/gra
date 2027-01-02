import { Synth } from '../../ui/synth.ts';
import { placesOf } from '../sim/cyrk.ts';
import type { CyrkState, GameEvent } from '../sim/types.ts';

/** Dźwięki Cyrku. Na razie z nagrań, które już są. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_fair';
  protected override readonly music = 'music_chase';
  /** Gdzie na ekranie stoi gracz, od -1 do 1. Ustawia to `main`. */
  side: (id: number) => number = () => 0;

  onEvents(events: readonly GameEvent[], human: number, state: CyrkState): void {
    const mine = state.players[human]?.wheel ?? 0;
    for (const e of events) {
      if (e.type === 'round') this.effect('drum_roll', 0.5);
      if (e.type === 'go') this.effect('whistle', 0.7);
      if (e.type === 'score') this.effect('crowd_cheer', 0.6);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      // Co się dzieje przy drugim kole, słychać ledwo.
      if ('wheel' in e && e.wheel !== mine) continue;
      if (e.type === 'turn') this.effect('szlaban_flip', 0.4);
      if (e.type === 'apple') this.effect('cork_pop', 0.35);
      if (!('player' in e)) continue;
      const own = e.player === human;
      const [loud, pan] = [own ? 1 : 0.42, this.side(e.player)];
      if (e.type === 'toss') this.effect('whoosh_light', 0.6 * loud, { pan });
      if (e.type === 'stick') {
        this.effect('nail_deep', 0.8 * loud, { pan, delay: 0.05 });
        if (e.what === 'balloon') this.effect('cork_pop', 0.9 * loud, { pan, delay: 0.05 });
        if (e.what === 'apple') this.effect('potato', 0.9 * loud, { pan, delay: 0.05 });
        if (own) this.effect(e.what === 'plain' ? 'cue_point' : 'cue_big', e.what === 'plain' ? 0.35 : 0.5, { delay: 0.1 });
        if (e.what === 'jewels') this.effect('crowd_gasp', 0.6, { delay: 0.1 });
      }
      if (e.type === 'clash') {
        this.effect('target_steel', 0.6 * loud, { pan, delay: 0.05 });
        this.effect('gun_part_drop', 0.5 * loud, { pan, delay: 0.5 });
        if (own) this.effect('cue_empty', 0.4, { delay: 0.1 });
      }
      if (e.type === 'split') {
        this.effect('target_steel', 0.8 * loud, { pan, delay: 0.05 });
        this.effect('nail_deep', 0.8 * loud, { pan, delay: 0.07 });
        if (own) this.effect('cue_kill', 0.5, { delay: 0.12 });
        if (e.victim === human) this.effect('cue_minus', 0.6, { delay: 0.12 });
      }
      if (e.type === 'ouch') {
        this.effect('gore_splat', 0.6 * loud, { pan, delay: 0.05 });
        this.effect('nail_finger', own ? 0.9 : 0.5, { delay: 0.08 });
        if (own) this.effect('cue_minus', 0.6, { delay: 0.2 });
      }
    }
    if (state.phase === 'over') return;
    const speed = Math.abs(state.wheels[mine]?.speed ?? 0);
    this.hum('kolo', 'szlaban_motor', 0.05 + speed * 0.02, 0.55 + speed * 0.28);
  }
}
