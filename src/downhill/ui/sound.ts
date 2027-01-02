import { Synth } from '../../ui/synth.ts';
import { trackIn, trainAt } from '../sim/downhill.ts';
import type { DownhillState, GameEvent, Player } from '../sim/types.ts';

/** Tyle metrów dalej nic już nie słychać. */
const FAR = 55;

/** Dźwięki zjazdu. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_hill';
  protected override readonly music = 'music_chase';
  protected override ground = 'step_yard' as const;

  private steered = 0;
  private flew = false;

  onEvents(events: readonly GameEvent[], human: number, state: DownhillState): void {
    const me = state.players[human];
    if (!me) return;
    this.ride(human, me, state);
    for (const e of events) {
      if (e.type === 'grid') {
        if (e.race === 0) this.opening();
        this.effect('shift_bell', 0.5, { delay: 0.2 });
      }
      if (e.type === 'beep') this.effect('tick', 0.6);
      if (e.type === 'go') {
        this.effect('whistle', 0.8);
        this.effect('cart_push', 0.7, { delay: 0.1 });
      }
      if (e.type === 'end') this.finale(1 + state.players.filter((p) => p.points > me.points).length, state.players.length);
      if (e.type === 'score') this.effect(me.place === 1 ? 'exam_right' : 'podium_thud', 0.7);
      if (e.type === 'bump' || e.type === 'hit' || e.type === 'land' || e.type === 'ramp' || e.type === 'wreck' || e.type === 'fence') {
        const at = e.cart >= 0 ? state.carts[e.cart]! : state.players[(e as { player: number }).player]!;
        const mine = ('player' in e && e.player === human) || (e.type === 'bump' && me.how === 'ride' && (e.cart === me.cart || e.on === me.cart));
        const { v, pan } = this.place(me, at, mine);
        if (v < 0.03) continue;
        if (e.type === 'bump') this.effect('cart_bump', v * Math.min(0.9, 0.2 + e.power * 0.09), { pan });
        if (e.type === 'fence') this.effect('cart_fence', v * 0.35, { pan });
        if (e.type === 'ramp') this.effect('cart_ramp', v * 0.7, { pan });
        if (e.type === 'land') this.effect('cart_land', v * Math.min(0.9, 0.2 + e.power * 0.1), { pan });
        if (e.type === 'wreck') this.effect('cart_wreck', v, { pan });
        if (e.type === 'hit') this.effect(({ bale: 'cart_hay', cow: 'cow', truck: 'cart_truck', rock: 'cart_bump', wall: 'cart_fence' } as const)[e.what], v * 0.85, { pan });
        continue;
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const toMe = 'on' in e && e.on === human;
      const { v, pan } = this.place(me, state.players[e.player]!, mine || toMe);
      if (e.type === 'leap') {
        this.effect('cart_eject', v * 0.8, { pan });
        if (toMe) this.effect('cue_danger', 0.6);
      }
      if (e.type === 'seat') {
        this.effect('cart_seat', v * 0.8, { pan });
        if (e.on >= 0) this.effect('cart_kick', v, { pan });
        if (mine && e.on >= 0) this.effect('cart_steal', 0.7, { delay: 0.2 });
      }
      if (e.type === 'bounce') this.effect('cart_midair', v * 0.9, { pan });
      if (e.type === 'helmet') this.effect('helmet_fall', v, { pan });
      if (e.type === 'bar') this.effect('barrier_break', v, { pan });
      if (e.type === 'over' && mine) this.effect('whoosh_light', 0.6);
      if (e.type === 'fire') {
        this.effect('cart_petard', v * 0.9, { pan });
        this.effect('cart_boost', v * 0.6, { pan, delay: 0.1 });
      }
      if (e.type === 'load' && mine) this.effect('cue_item', 0.7);
      if (e.type === 'down') this.effect(e.why === 'train' ? 'plane_crash' : 'body_fall', v, { pan });
      if (e.type === 'down') this.grunt(e.player, 'flight', 0.8 * v, pan);
      if (e.type === 'bar') this.grunt(e.player, 'hit', 0.8 * v, pan);
      if (e.type === 'bounce') this.grunt(e.player, 'anger', 0.6 * v, pan);
      if (e.type === 'seat' && e.how === 'steal') this.grunt(e.player, 'laugh', 0.7 * v, pan);
      if (e.type === 'home' && e.place === 1) this.grunt(e.player, 'cheer', mine ? 0.9 : 0.5, pan);
      if (e.type === 'home' && (mine || e.place === 1)) {
        this.effect(mine ? 'cart_finish' : 'cart_crowd', 0.7);
        if (mine) this.effect('cart_hay', 0.7, { delay: 0.5 });
      }
    }
  }

  private place(me: Player, at: { x: number; y: number }, near: boolean): { v: number; pan: number } {
    const far = Math.abs(at.y - me.y);
    return { v: near ? 1 : Math.max(0, 1 - far / FAR) * 0.45, pan: near ? 0 : Math.max(-0.85, Math.min(0.85, (at.x - me.x) / 8)) };
  }

  /** Turkot własnego wózka, tarcie hełmu i pociąg, który zaraz przejedzie. */
  private ride(human: number, me: Player, state: DownhillState): void {
    if (state.tick % 4) return;
    const fast = me.v / 25;
    const riding = me.how === 'ride';
    if (riding && me.z < 0.1 && me.v > 2) this.hum(`cart${human}`, fast > 0.85 ? 'cart_fast' : 'cart_roll', Math.min(0.5, 0.12 + fast * 0.3), 0.85 + fast * 0.3);
    // Hamulca nie ma: w ostrym skręcie tylko piszczą koła.
    const turn = Math.sign(me.vx) * (Math.abs(me.vx) > 3 ? 1 : 0);
    if (riding && turn && turn !== this.steered && me.z < 0.1) this.effect('cart_turn', 0.3);
    this.steered = turn;
    if (riding && me.z > 0.6 && !this.flew) this.effect('cart_air', 0.5);
    this.flew = riding && me.z > 0.6;
    if (me.how === 'slide' && me.v > 3) this.hum(`slide${human}`, 'helmet_slide', 0.45, 0.85 + fast * 0.3);
    const { things } = trackIn(state);
    const train = things.find((it) => it.kind === 'train' && it.y > me.y - 20 && it.y < me.y + 90);
    if (!train) return;
    const left = trainAt(train, state.tick);
    const near = Math.max(0, 1 - Math.abs(train.y - me.y) / 90);
    if (left > train.long - 4) this.effect('cart_train', near * 0.9);
    if (left >= -96 && left < -92) this.effect('barrier_down', near * 0.8);
  }
}
