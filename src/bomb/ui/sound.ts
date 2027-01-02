import { Synth } from '../../ui/synth.ts';
import { isBusy, placesOf } from '../sim/bomb.ts';
import type { BombState, GameEvent } from '../sim/types.ts';
import type { Controls } from './controls.ts';

/** Dźwięki Rozbrajania bomby: budzik tyka tym szybciej, im mniej zostało. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_bunker';
  protected override readonly music = 'music_work';

  onEvents(events: readonly GameEvent[], human: number, state: BombState): void {
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'start') this.opening();
      if (e.type === 'prank') {
        const mine = e.on === human;
        const loud = mine ? 1 : e.player === human ? 0.7 : 0;
        if (loud) this.effect((['clock_push', 'cloth_rip', 'lamp_off'] as const)[e.what]!, loud, { pan: this.side(mine ? e.player : e.on, state) });
        continue;
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const pan = mine ? 0 : this.side(e.player, state);
      if (e.type === 'boom') this.effect('bomb_blast', mine ? 1 : 0.4, { pan, wet: 0.3 });
      if (e.type === 'boom') this.grunt(e.player, 'anger', mine ? 0.8 : 0.35, pan);
      if (e.type === 'defused') this.grunt(e.player, 'relief', mine ? 0.8 : 0.3, pan);
      if (e.type === 'defused' && !mine) this.effect('bomb_done', 0.25, { pan });
      if (!mine) continue;
      if (e.type === 'cut') this.effect('wire_cut', 1);
      if (e.type === 'press') this.effect('button_push', 0.6);
      if (e.type === 'safe') {
        this.effect('part_safe', 0.9, { delay: 0.05 });
        this.effect('bomb_latch', 0.7, { delay: 0.18 });
      }
      if (e.type === 'wrong') this.effect(e.shield ? 'bomb_fuse' : 'part_wrong', 1);
      if (e.type === 'defused') this.effect('bomb_done', 1, { delay: 0.35 });
      if (e.type === 'next') this.effect('part_heavy', 0.9, { delay: 0.24 });
    }
  }

  /** To, co słychać pod palcami, zanim cokolwiek policzy symulacja. */
  feel(what: Parameters<Controls['onFeel']>[0]): void {
    if (what === 'notch') this.effect('dial_click', 0.55);
    if (what === 'turn') this.effect('crank_turn', 0.8);
    if (what === 'lever') this.effect('bomb_lever', 0.8);
    if (what === 'push') this.effect('button_push', 0.8);
    if (what === 'page') this.effect('page_turn', 0.7);
    if (what === 'side') this.effect('whoosh_light', 0.35);
  }

  /** Tykanie. Trzeba wołać w każdej klatce. */
  ticking(state: BombState, human: number): void {
    if (!isBusy(state, human)) return;
    const { fuse } = state.players[human]!;
    this.hum('budzik', 'bomb_tick', fuse < 600 ? 0.6 : 0.22, fuse < 600 ? 1.7 : fuse < 1500 ? 1.25 : 1);
  }

  private side(player: number, state: BombState): number {
    return state.players.length < 3 ? 0 : (player / (state.players.length - 1) - 0.5) * 1.2;
  }
}
