import { Synth } from '../../ui/synth.ts';
import { trackIn, trainAt } from '../sim/downhill.ts';
import type { DownhillState, GameEvent, Player } from '../sim/types.ts';

/** Tyle metrów dalej nic już nie słychać. */
const FAR = 55;

/** Dźwięki zjazdu. Własne są zamówione w etapie 17 (`docs/audio/EFEKTY-16.md`), a do tego czasu wszystko jest pożyczone. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_meadow';
  protected override ground = 'step_yard' as const;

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
        this.effect('crate_drop', 0.6, { delay: 0.1 });
      }
      if (e.type === 'end') this.finale(1 + state.players.filter((p) => p.points > me.points).length, state.players.length);
      if (e.type === 'score') this.effect(me.place === 1 ? 'exam_right' : 'podium_thud', 0.7);
      if (e.type === 'bump' || e.type === 'hit' || e.type === 'land' || e.type === 'ramp' || e.type === 'wreck' || e.type === 'fence') {
        const at = e.cart >= 0 ? state.carts[e.cart]! : state.players[(e as { player: number }).player]!;
        const mine = ('player' in e && e.player === human) || (e.type === 'bump' && me.how === 'ride' && (e.cart === me.cart || e.on === me.cart));
        const { v, pan } = this.place(me, at, mine);
        if (v < 0.03) continue;
        if (e.type === 'bump') this.effect('fence_crush', v * Math.min(0.8, e.power * 0.09), { pan, rate: 1.25 });
        if (e.type === 'fence') this.effect('fence_crush', v * 0.25, { pan, rate: 1.5 });
        if (e.type === 'ramp') this.effect('log_roll', v * 0.6, { pan, rate: 1.4 });
        if (e.type === 'land') this.effect('car_land', v * Math.min(0.9, e.power * 0.1), { pan });
        if (e.type === 'wreck') {
          this.effect('crate_burst', v, { pan });
          this.effect('wheel_off', v * 0.8, { pan, delay: 0.1 });
        }
        if (e.type === 'hit') this.effect(e.what === 'bale' ? 'whoosh_heavy' : e.what === 'cow' ? 'cow' : e.what === 'truck' ? 'tank_hit' : 'car_crash', v * (e.what === 'bale' ? 0.7 : 0.85), { pan });
        continue;
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const toMe = 'on' in e && e.on === human;
      const { v, pan } = this.place(me, state.players[e.player]!, mine || toMe);
      if (e.type === 'leap') {
        this.effect('glove_spring', v * 0.8, { pan });
        if (toMe) this.effect('storm_horn', 0.45, { rate: 1.5 });
      }
      if (e.type === 'seat') {
        this.effect('crate_drop', v * 0.7, { pan, rate: 1.1 });
        if (e.on >= 0) this.effect('boot_hit', v, { pan });
        if (mine && e.on >= 0) this.effect('cheeky_whistle', 0.5, { delay: 0.2 });
      }
      if (e.type === 'bounce') this.effect('body_thud', v * 0.8, { pan });
      if (e.type === 'helmet') this.effect('helmet_bonk', v, { pan });
      if (e.type === 'bar') this.effect('pan_hit', v, { pan });
      if (e.type === 'over' && mine) this.effect('whoosh_light', 0.6);
      if (e.type === 'fire') this.effect('rocket', v * 0.9, { pan });
      if (e.type === 'load' && mine) this.effect('crate_pick', 0.8);
      if (e.type === 'down') this.effect(e.why === 'train' ? 'plane_crash' : 'body_fall', v, { pan });
      if (e.type === 'home' && (mine || e.place === 1)) this.effect(mine ? 'finish' : 'crowd_cheer', 0.7);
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
    if (me.how === 'ride' && me.z < 0.1 && me.v > 2) this.hum(`cart${human}`, 'target_cart', Math.min(0.5, fast * 0.32), 0.7 + fast * 0.75);
    if (me.how === 'slide' && me.v > 3) this.hum(`slide${human}`, 'tyre_squeal', 0.2, 0.75 + fast * 0.3);
    const { things } = trackIn(state);
    const train = things.find((it) => it.kind === 'train' && it.y > me.y - 20 && it.y < me.y + 90);
    if (!train) return;
    const left = trainAt(train, state.tick);
    const near = Math.max(0, 1 - Math.abs(train.y - me.y) / 90);
    if (left > 0) this.hum('train', 'engine_truck', near * 0.8, 0.8);
    if (left === -96 || left === -95 || left === -94 || left === -93) this.effect('cow_bell', near * 0.9, { rate: 1.6 });
  }
}
