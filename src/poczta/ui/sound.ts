import { Synth } from '../../ui/synth.ts';
import { KINDS, RULES } from '../data/rules.ts';
import { isLast, placesOf } from '../sim/poczta.ts';
import type { GameEvent, PocztaState } from '../sim/types.ts';

/** Dźwięki Poczty wojskowej. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_depot';
  protected override readonly music = 'music_work';

  onEvents(events: readonly GameEvent[], human: number, state: PocztaState): void {
    const pan = (x: number) => (x - 0.5) * 1.4;
    for (const e of events) {
      if (e.type === 'go') this.effect('shift_bell', 0.6);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'end') this.effect('whistle', 0.7);
      if (e.type === 'shift') this.effect('shift_bell', 0.8);
      if (e.type === 'last') {
        this.effect('shift_bell', 0.8);
        this.effect('cue_danger', 0.6, { delay: 0.25 });
        this.effect('reel_stop', 0.7, { delay: 0.1 });
      }
      if (e.type === 'reach') this.effect('glove_spring', e.player === human ? 0.55 : 0.09, { rate: 1.25 });
      if (e.type === 'late') {
        const mine = e.player === human;
        this.effect('glove_spring', mine ? 0.5 : 0, { rate: 1.25 });
        this.effect('table_slam', mine ? 0.9 : 0.14, { delay: RULES.grab.fly / 60, rate: 1.15 });
        if (mine) this.grunt(e.player, 'hit', 0.6);
      }
      if (e.type === 'stamp') this.effect('exam_stamp', e.player === human ? 0.8 : 0.16);
      if (e.type === 'scan') this.effect('dial_click', 0.07, { rate: e.good ? 1.3 : 0.8 });
      if (e.type === 'take') {
        const mine = e.player === human;
        const at = { pan: mine ? 0 : pan(e.x), delay: RULES.grab.back / 60 };
        if (KINDS[e.kind].good) {
          this.effect(e.kind === 'bottle' ? 'pack_bottle' : 'pack_soft', mine ? 0.7 : 0.1, at);
          if (mine) this.effect(e.kind === 'cash' ? 'coins' : 'cue_point', e.dark ? 0.55 : 0.35, { delay: at.delay + 0.03, rate: 0.9 + Math.min(10, state.players[human]!.run) * 0.04 });
        } else {
          if (e.kind === 'bomb') this.effect('mine_blast', mine ? 1 : 0.28, { ...at, wet: 0.2 });
          if (e.kind === 'goose') this.effect('goose_honk', mine ? 0.9 : 0.3, at);
          if (e.kind === 'bill') this.effect('paper_pull', mine ? 0.9 : 0.15, at);
          if (mine) this.effect('cue_minus', 0.6, { delay: at.delay + 0.25 });
          if (mine) this.grunt(e.player, 'hit', 0.8);
          if (e.fake === human) this.effect('cue_kill', 0.7, { delay: at.delay + 0.1 });
        }
      }
    }
    if (state.phase === 'play' && state.pace) this.hum('taśma', 'cart_roll', 0.07, 0.55 + state.pace * 0.25 + (isLast(state) ? 0.15 : 0));
  }
}
