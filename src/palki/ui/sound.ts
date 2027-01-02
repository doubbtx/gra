import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { isBomb, placesOf } from '../sim/palki.ts';
import type { GameEvent, PalkiState } from '../sim/types.ts';
import { FUSE } from './poses.ts';

const MID = (RULES.hooks - 1) / 2;

/** Dźwięki Łap pałki. Najważniejszy jest klik magnesu: mówi, że coś leci, i z której strony. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_night';
  protected override readonly music = 'music_chase';
  /** Pod którym hakiem stoisz. Ustawia to `main`. */
  under = -1;

  onEvents(events: readonly GameEvent[], human: number, state: PalkiState): void {
    const me = state.players[human];
    for (const e of events) {
      if (e.type === 'round') this.effect('palki_rack', 0.7, { delay: 0.3 });
      if (e.type === 'go') this.effect('whistle', 0.5);
      if (e.type === 'score') this.effect('crowd_cheer', 0.5);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'drop' && (e.kind !== 'extra' || me?.extra)) this.effect(isBomb(e.kind) ? 'palki_grenade' : 'palki_drop', 1, { pan: (e.hook - MID) / MID });
      if (e.type === 'twitch') this.effect('palki_twitch', 0.45, { pan: (e.hook - MID) / MID });
      if (!('player' in e)) continue;
      // Cudze łapanie słychać ledwo, żeby nie zagłuszało własnych magnesów.
      const own = e.player === human;
      const loud = own ? 1 : 0.16;
      const pan = 'hook' in e && own ? ((e.hook - MID) / MID) * 0.6 : 0;
      if (e.type === 'reach' && own) this.effect('whoosh_light', 0.35, { pan });
      if (e.type === 'catch') {
        this.effect(e.high === 3 ? 'palki_high' : e.high === 1 ? 'palki_low' : 'palki_catch', 0.9 * loud, { pan });
        if (own) this.effect(e.first ? 'cue_big' : 'cue_point', e.high === 3 ? 0.5 : 0.3, { delay: 0.05 });
      }
      if (e.type === 'empty' && own) this.effect('palki_miss', 0.7, { pan });
      if (e.type === 'lost' && own) {
        // Kto stał pod spodem i zaspał, dostaje najpierw w czapkę.
        const head = e.hook === this.under;
        if (head) this.effect('palki_head', 0.8, { pan });
        this.effect('palki_floor', 0.8, { pan, delay: head ? 0.25 : 0 });
      }
      if (e.type === 'boom') {
        // Generał najpierw się cieszy, a wybucha dopiero po chwili, tak jak w widoku.
        this.effect('palki_blast', own ? 0.9 : 0.25, { pan, delay: FUSE / 60 });
        if (own) this.effect('cue_minus', 0.6, { delay: FUSE / 60 + 0.25 });
      }
      if (e.type === 'full') this.effect('palki_full', own ? 0.8 : 0.15, { delay: 0.12 });
    }
  }
}
