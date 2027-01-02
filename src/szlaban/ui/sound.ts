import { Synth } from '../../ui/synth.ts';
import { paceOf, placeOf, placesOf, spotOf, turnBy } from '../sim/szlaban.ts';
import type { GameEvent, SzlabanState } from '../sim/types.ts';

/** Zmieciony leci, spada na trawę i dopiero po tylu tickach łapie za korbę. */
const SEATED = 80;

/** Zapowiedź sztuczki i sama sztuczka. */
const TRICKS = {
  flip: ['szlaban_flip_warn', 'szlaban_flip'],
  lift: ['szlaban_lift_warn', 'szlaban_lift'],
  jerk: ['szlaban_jerk_warn', 'szlaban_jerk'],
} as const;

/** Dźwięki Szlabanu. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_fair';
  protected override readonly music = 'music_chase';

  private duck = false;
  private seated = false;

  private side(id: number, human: number, state: SzlabanState): number {
    return Math.sin(((id - human) / state.players.length) * Math.PI * 2) * 0.7;
  }

  onEvents(events: readonly GameEvent[], human: number, state: SzlabanState): void {
    for (const e of events) {
      if (e.type === 'go') this.effect('whistle', 0.7);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'score') this.effect('crowd_cheer', 0.6);
      if (e.type === 'arm' && state.phase === 'play') this.effect('szlaban_arm', 0.6);
      if (e.type === 'warn') {
        this.effect(TRICKS[e.trick][0], 0.75);
        if (e.by === human) this.effect('szlaban_crank', 0.8);
      }
      if (e.type === 'trick') this.effect(TRICKS[e.trick][1], 0.6);
      if (e.type === 'jump' && e.player === human) this.effect('szlaban_jump', 0.6);
      if (e.type === 'land' && e.player === human) this.effect(e.slam ? 'szlaban_slam' : 'szlaban_land', e.slam ? 0.75 : 0.5);
      if (e.type === 'pass' && e.player === human) {
        this.effect(e.low ? 'szlaban_under' : 'szlaban_over', 0.7);
        if (e.close) {
          this.effect('szlaban_close', 0.6);
          this.effect('cue_point', 0.45, { delay: 0.05 });
        }
      }
      if (e.type === 'helmet') this.effect('szlaban_helmet', e.player === human ? 1 : 0.5, { pan: this.side(e.player, human, state) });
      if (e.type === 'hit') {
        const mine = e.player === human;
        const pan = this.side(e.player, human, state);
        this.effect('szlaban_hit', mine ? 1 : 0.5, { pan });
        this.effect('szlaban_out', mine ? 0.85 : 0.4, { pan, delay: 0.82 });
        this.grunt(e.player, 'hit', mine ? 0.8 : 0.45, pan);
        if (mine) this.effect('cue_dead', 0.6, { delay: 0.3 });
        else if (e.by === human) this.effect('cue_kill', 0.6, { delay: 0.15 });
      }
    }
    const me = state.players[human]!;
    const ducks = state.phase === 'play' && me.in && me.duck;
    if (ducks && !this.duck) this.effect('szlaban_duck', 0.45);
    this.duck = ducks;
    const seated = state.phase === 'play' && !me.in && state.tick - me.outAt > SEATED;
    if (seated && !this.seated) this.effect('szlaban_seat', 0.6);
    this.seated = seated;
    if (state.phase !== 'play') return;
    // Niski szlaban dudni, a wysoki świszcze, więc po samym dźwięku wiadomo, czy skakać, czy kucać, i z której strony.
    const fast = Math.abs(paceOf(state)) * 92;
    this.hum('silnik', 'szlaban_motor', 0.07, 0.75 + fast * 0.35);
    for (const arm of state.arms) {
      if (state.tick < arm.from) continue;
      const far = turnBy(placeOf(state, arm) - spotOf(human, state.players.length));
      const near = Math.max(0, 1 - Math.abs(far) * 3.2);
      this.hum(`arm${arm.id}${arm.low}`, arm.low ? 'szlaban_low' : 'szlaban_high', near * near * 0.34, 0.8 + fast * 0.35, Math.sin(far * Math.PI * 2) * 0.8);
    }
  }
}
