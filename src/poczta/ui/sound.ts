import { Synth } from '../../ui/synth.ts';
import { KINDS, RULES } from '../data/rules.ts';
import { isLast, placesOf, timesOf } from '../sim/poczta.ts';
import type { GameEvent, PocztaState } from '../sim/types.ts';

/** Dźwięki Poczty wojskowej. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_post';
  protected override readonly music = 'music_work';

  private times = 1;

  onEvents(events: readonly GameEvent[], human: number, state: PocztaState): void {
    const pan = (x: number) => (x - 0.5) * 1.4;
    for (const e of events) {
      if (e.type === 'go') this.effect('shift_bell', 0.6);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'end') this.effect('whistle', 0.7);
      if (e.type === 'shift') this.effect('shift_bell', 0.8);
      if (e.type === 'last') {
        this.effect('poczta_stop', 0.8);
        this.effect('cue_danger', 0.5, { delay: 0.25 });
        this.effect('poczta_reverse', 0.8, { delay: 0.9 });
      }
      if (e.type === 'reach') this.effect('poczta_grab', e.player === human ? 0.6 : 0.08);
      if (e.type === 'late') {
        const mine = e.player === human;
        if (mine) this.effect('poczta_grab', 0.6);
        this.effect('poczta_lid', mine ? 0.9 : 0.14, { delay: RULES.grab.fly / 60 });
        if (mine) this.grunt(e.player, 'hit', 0.6);
      }
      if (e.type === 'stamp') this.effect('poczta_heart', e.player === human ? 0.85 : 0.12);
      if (e.type === 'scan') this.effect('poczta_scan', 0.09, { rate: e.good ? 1.15 : 0.85 });
      if (e.type === 'take') {
        const mine = e.player === human;
        const at = { pan: mine ? 0 : pan(e.x), delay: RULES.grab.back / 60 };
        this.effect('poczta_take', mine ? 0.5 : 0.06, at);
        if (mine) this.effect('poczta_open', 0.4, { delay: at.delay + 0.04 });
        const inside = { ...at, delay: at.delay + (mine ? 0.1 : 0) };
        if (KINDS[e.kind].good) {
          this.effect(e.kind === 'bottle' ? 'poczta_bottle' : e.kind === 'cash' ? 'poczta_cash' : 'poczta_sausage', mine ? 0.8 : 0.1, inside);
          if (mine && e.dark) this.effect('cue_point', 0.35, { delay: inside.delay + 0.08 });
        } else {
          this.effect(e.kind === 'bomb' ? 'poczta_bomb' : e.kind === 'goose' ? 'poczta_goose' : 'poczta_bill', mine ? 1 : e.kind === 'bill' ? 0.12 : 0.28, { ...inside, wet: e.kind === 'bomb' ? 0.2 : 0.08 });
          if (mine) this.effect('cue_minus', 0.55, { delay: inside.delay + 0.25 });
          if (mine) this.grunt(e.player, 'hit', 0.8);
          if (e.fake === human) this.effect('poczta_fooled', 0.8, { delay: inside.delay + 0.1 });
        }
      }
    }
    // Pieczątka bije, gdy seria wskakuje wyżej, a gdy przepada, dzwonek spada na podłogę.
    const times = timesOf(state.players[human]!);
    if (times > this.times) this.effect('poczta_streak_up', 0.7, { delay: 0.25, rate: 0.9 + times * 0.08 });
    if (times < this.times && state.phase === 'play') this.effect('poczta_streak_lost', 0.6, { delay: 0.45 });
    this.times = times;
    if (state.phase === 'play' && state.pace) this.hum('taśma', 'poczta_belt', 0.1, 0.7 + state.pace * 0.22 + (isLast(state) ? 0.1 : 0));
  }
}
