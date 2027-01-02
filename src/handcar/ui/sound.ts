import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { beside, countOf, fromLast, isDown, placesOf } from '../sim/handcar.ts';
import type { GameEvent, HandcarState } from '../sim/types.ts';

/** Dźwięki Drezyny. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_hill';
  protected override readonly music = 'music_chase';
  protected override ground = 'step_yard' as const;
  private tilted = false;
  private braking = false;
  private last = false;

  onEvents(events: readonly GameEvent[], human: number, state: HandcarState): void {
    this.steady(human, state);
    for (const e of events) {
      if (e.type === 'ready' && e.round === 0) this.opening();
      if (e.type === 'ready') this.effect('cart_train', 0.4, { delay: 1.4, rate: 0.85 });
      if (e.type === 'go') {
        this.effect('whistle', 0.7);
        this.effect('cart_push', 0.7, { delay: 0.15 });
      }
      if (e.type === 'whistle') this.effect('cart_train', 0.9, { wet: 0.25 });
      if (e.type === 'score') this.effect(state.players[human]!.rank === 1 ? 'cue_big' : 'podium_thud', 0.7);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'stroke') {
        const mine = e.player === human;
        const pan = this.side(e.player, human, state);
        const loud = mine ? 1 : this.near(e.player, human, state) * 0.14;
        if (loud < 0.03) continue;
        if (!e.how) this.effect('sub_pump_bad', loud * 0.7, { pan });
        else this.effect('sub_pump', loud * (e.how === 2 ? 0.75 : 0.42), { pan, rate: 1 + e.combo * 0.05 });
        if (mine && e.how === 2) this.effect('dial_click', 0.4, { rate: 1 + e.combo * 0.09 });
      }
      if (e.type === 'throw') {
        const mine = e.by === human;
        const toMe = e.on === human;
        this.effect(e.what === 'coal' ? 'whoosh_heavy' : 'whoosh_light', mine ? 0.8 : toMe ? 0.7 : 0.1, { pan: this.side(e.by, human, state) });
      }
      if (e.type === 'flip' || e.type === 'wasted') {
        const mine = e.by === human || e.on === human;
        const pan = this.side(e.on, human, state);
        if (e.type === 'wasted') this.effect('wrench_bonk', mine ? 0.4 : 0.05, { pan, rate: 0.8 });
        else {
          this.effect('target_steel', mine ? 0.9 : 0.14, { pan, rate: 0.8 });
          if (e.on === human && e.bad) this.effect('cue_minus', 0.6, { delay: 0.12 });
          if (e.by === human && e.on !== human) this.effect('cue_point', 0.5, { delay: 0.12 });
        }
      }
      if (e.type === 'siding' || e.type === 'cow' || e.type === 'derail') {
        const mine = e.player === human;
        const loud = mine ? 1 : this.near(e.player, human, state) * 0.35;
        const pan = this.side(e.player, human, state);
        if (e.type === 'siding') {
          this.effect('cart_turn', loud * 0.8, { pan });
          if (e.kind === 'hay') this.effect('cart_hay', loud * 0.9, { pan, delay: 0.7 });
          if (e.kind === 'hens') this.effect('cart_hens', loud * 0.9, { pan, delay: 0.5 });
          if (e.kind === 'cow') this.effect('cow_bell', loud * 0.7, { pan, delay: 0.2 });
        }
        if (e.type === 'cow') {
          this.effect('cow', loud, { pan });
          this.effect('cart_bump', loud * 0.9, { pan });
        }
        if (e.type === 'derail') {
          this.effect('cart_wreck', loud * 0.9, { pan });
          if (mine) this.grunt(e.player, 'hit', 0.7);
        }
      }
      if (e.type === 'back' && e.player === human) this.effect('cart_seat', 0.6);
      if (e.type === 'hit') {
        const mine = e.by === human || e.on === human;
        const pan = this.side(e.on, human, state);
        this.effect('helmet_bonk', mine ? 1 : 0.16, { pan, rate: 0.85 });
        if (mine) this.grunt(e.on, 'hit', e.on === human ? 0.8 : 0.4, pan);
      }
      if (e.type === 'duck' && e.on === human) this.effect('whoosh_heavy', 0.6);
      if (e.type === 'caught') {
        const mine = e.on === human;
        const pan = this.side(e.on, human, state);
        this.effect('cart_wreck', mine ? 1 : 0.55, { pan, wet: 0.2, rate: 0.9 });
        this.grunt(e.on, 'hit', mine ? 0.9 : 0.4, pan);
        this.effect('cart_seat', mine ? 0.9 : 0.25, { pan, delay: 0.95 });
        if (e.by === human && !mine) this.effect('cue_kill', 0.7, { delay: 0.3 });
      }
    }
  }

  /** Turkot własnych kół, sapanie pociągu i to, co dzieje się z drezyną przez cały czas. */
  private steady(human: number, state: HandcarState): void {
    const me = state.players[human];
    if (!me || state.phase !== 'ride') return;
    const gap = me.out ? 0 : me.x - state.train.x;
    const close = Math.max(0, 1 - gap / 40);
    this.hum('pociąg', 'golf_train', 0.06 + close * close * 0.4, 0.9 + close * 0.25);
    if (me.out) return;
    if (me.v > 0.6) {
      const fast = Math.max(0, Math.min(1, (me.v - 9) / 5));
      this.hum('koła', 'cart_roll', Math.min(0.3, me.v * 0.026) * (1 - fast * 0.5), 0.7 + me.v * 0.04);
      if (fast > 0) this.hum('pęd', 'cart_fast', fast * 0.3, 0.85 + me.v * 0.012);
    }
    if (me.tilt > 0.25 && !this.tilted) this.effect('cart_turn', 0.9);
    this.tilted = me.tilt > 0.25 || (this.tilted && me.tilt > 0.05);
    const braking = me.brake && me.v > 2;
    if (braking && !this.braking) this.effect('cart_brake', Math.min(0.8, me.v * 0.07));
    this.braking = braking;
    const last = state.catchAt - state.tick < RULES.catch.warn && fromLast(state).indexOf(human) < countOf(state);
    if (last && !this.last && !isDown(me, state.tick)) this.effect('cue_danger', 0.7);
    this.last = last;
  }

  /** Od -1 do 1: z której strony kogoś słychać. */
  private side(id: number, human: number, state: HandcarState): number {
    if (id === human) return 0;
    if (id === beside(state, human, -1)) return -0.6;
    if (id === beside(state, human, 1)) return 0.6;
    return Math.max(-0.9, Math.min(0.9, (state.order.indexOf(id) - state.order.indexOf(human)) * 0.3));
  }
  /** Sąsiada słychać, a tych dalej coraz słabiej. */
  private near(id: number, human: number, state: HandcarState): number {
    const [a, b] = [state.players[id]!, state.players[human]!];
    return Math.max(0, 1 - Math.abs(a.x - b.x) / 40) / Math.max(1, Math.abs(state.order.indexOf(id) - state.order.indexOf(human)));
  }
}
