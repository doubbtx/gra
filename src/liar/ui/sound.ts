import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { placesOf, seenBy } from '../sim/liar.ts';
import type { GameEvent, LiarState } from '../sim/types.ts';

/** Dźwięki Kłamcy: karty na suknie, okrzyk, a potem cisza i bęben. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_canteen';
  protected override readonly music = 'music_table';
  private turn = -1;

  onEvents(events: readonly GameEvent[], human: number, whole: LiarState): void {
    const state = seenBy(whole, human);
    const { check } = state;
    if (state.turn !== this.turn && state.turn === human) this.effect('cue_turn', 0.5);
    this.turn = state.turn;
    for (const e of events) {
      // Od innych stołów słychać tylko strzał.
      if (e.table >= 0 && whole.tables[e.table]?.seats !== state.seats) {
        if (e.type === 'shot') this.effect('table_shot', 0.3);
        continue;
      }
      if (e.type === 'bell') this.effect('shift_bell', 0.8);
      if (e.type === 'over') this.finale(placesOf(whole)[human]!, state.players.length);
      if (e.type === 'deal') {
        const wait = state.past ? RULES.showTicks / 60 : 0;
        if (state.past) for (let i = 0; i < 3; i++) this.effect('card_turn', 0.4, { delay: i * 0.09 });
        this.effect('card_deal', 0.8, { delay: wait + 0.15 });
      }
      if (e.type === 'flip') this.effect('card_flip', 0.9, { rate: 1 + e.card * 0.08 });
      if (e.type === 'verdict') {
        this.effect(e.lie ? 'crowd_gasp' : 'crowd_laugh', 0.6);
        this.effect('table_slam', 0.5);
      }
      if (e.type === 'gun') this.effect('revolver_cock', 0.8, { delay: 0.25 });
      if (e.type === 'dark') {
        this.effect('lamp_off', 0.7);
        this.effect('hall_dark', 0.5, { delay: 0.05 });
        this.effect('revolver_spin', 1, { delay: 0.12 });
      }
      if (e.type === 'last') this.effect('table_slam', 0.4);
      if (!('player' in e)) continue;
      const pan = this.side(e.player, human, state.seats);
      if (e.type === 'touch') this.effect('card_turn', e.player === human ? 0.45 : state.turn === e.player ? 0.3 : 0.12, { pan });
      if (e.type === 'lay') for (let i = 0; i < e.count; i++) this.effect('card_place', 0.75, { pan, delay: i * 0.07 });
      if (e.type === 'nap') this.effect('liar_nap', e.player === human ? 0.9 : 0.5, { pan });
      if (e.type === 'call') this.effect('liar_slam', 1, { pan });
      if (e.type === 'doubt' && e.on) this.effect('table_slam', e.player === human ? 0.35 : 0.2, { pan, rate: 1.25 });
      if (e.type === 'click') this.grunt(e.player, 'relief', e.player === human ? 0.9 : 0.6, pan);
      if (e.type === 'kick') this.grunt(e.on, 'hit', e.on === human ? 0.8 : 0.4, this.side(e.on, human, state.seats));
      if (e.type === 'click') {
        this.effect('revolver_click', 1, { pan });
        this.effect('relief', check?.loser === human ? 0.8 : 0.45, { pan, delay: 0.35 });
      }
      if (e.type === 'shot') {
        this.effect('table_shot', 1, { pan });
        this.effect('body_thud', 0.8, { pan, delay: 0.35 });
        this.effect('hats_fall', 0.6, { pan, delay: 0.5 });
      }
      if (e.type === 'kick') {
        const at = this.side(e.on, human, state.seats);
        this.effect('punch', e.on === human || e.player === human ? 0.9 : 0.5, { pan: at });
        this.effect('card_flip', 0.6, { pan: at, delay: 0.14 });
      }
    }
  }

  /** Z której strony siedzi ta osoba. */
  private side(player: number, human: number, seats: readonly number[]): number {
    const { length } = seats;
    if (player === human || length < 3) return 0;
    return (((seats.indexOf(player) - seats.indexOf(human) + length) % length) - length / 2) / length * 1.4;
  }
}
