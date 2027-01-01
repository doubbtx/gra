import { Synth } from '../../ui/synth.ts';
import type { Effect } from '../../ui/effects.ts';
import { ARMS, BALL, BLINK, CLAP, FIST, GHOST, GIANT, LASER, MAGNET, POWERS, REGROW, REWIND, SPEED, THIEF, TOSS, TWINS } from '../data/powers.ts';
import { ENDS } from '../data/ends.ts';
import { isFinishing } from '../sim/grapple.ts';
import { gap, isRunning, placesOf, powerOf } from '../sim/heroes.ts';
import type { Vec } from '../sim/town.ts';
import type { GameEvent, HeroesState } from '../sim/types.ts';
import { BEATS } from './ends.ts';

const CASTS: Record<number, Effect> = { [FIST]: 'storm_horn', [CLAP]: 'whoosh_heavy', [SPEED]: 'whoosh_heavy', [BLINK]: 'swap', [MAGNET]: 'magnet_catch', [GHOST]: 'whoosh_light', [REWIND]: 'rewind', [THIEF]: 'crate_steal', [LASER]: 'wires_spark', [TOSS]: 'part_heavy', [BALL]: 'cannon', [ARMS]: 'glove_spring', [GIANT]: 'storm_horn', [TWINS]: 'swap', [REGROW]: 'cloth_rip' };

/** Dźwięki Nadgenerałów. Na razie grają pożyczone nagrania. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_sky';
  private crashed = -99;
  private dashed = -999;
  /** Do którego ticku zagrały już trzaski wykończeń. */
  private beaten = 0;

  onEvents(events: readonly GameEvent[], human: number, state: HeroesState): void {
    const me = state.players[human]!;
    const place = (spot: Vec) => {
      const flat = Math.sqrt(me.ax * me.ax + me.ay * me.ay) || 1;
      const d = gap(me, spot);
      return { near: Math.max(0, 1 - d / 85), pan: d < 3 ? 0 : Math.max(-0.8, Math.min(0.8, ((spot.x - me.x) * me.ay - (spot.y - me.y) * me.ax) / flat / 30)) };
    };
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'half') this.effect('jingle_round', 0.6);
      if (e.type === 'start') this.effect('shift_bell', 0.6);
      if (e.type === 'break' && state.tick - this.crashed > 5) {
        this.crashed = state.tick;
        const { near, pan } = place(e);
        this.effect(e.count > 2 ? 'crate_burst' : 'table_break', (e.count > 2 ? 0.75 : 0.6) * near * near, { pan, wet: 0.3 });
        if (e.count > 1) this.effect('greenhouse_crush', 0.4 * near * near, { pan });
      }
      if (e.type === 'smash' || e.type === 'pop') {
        const { near, pan } = place(e);
        this.effect(e.type === 'pop' ? 'glove_spring' : e.car ? 'car_crash' : 'crate_burst', 0.8 * near, { pan, rate: e.type === 'pop' ? 1.5 : 1 });
        continue;
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const byMe = 'by' in e && e.by === human;
      const { near, pan } = place(state.players[e.player]!);
      const loud = mine || byMe ? 1 : near * near * near * 0.5;
      if (e.type === 'pick' && mine) this.effect('ready_stamp', 0.8);
      if (e.type === 'swing') this.effect(e.heavy ? 'whoosh_heavy' : 'whoosh_light', (mine ? 0.45 : 0.3 * near) * (e.heavy ? 1.2 : 1), { pan });
      if (e.type === 'dash' && !mine) this.effect('cloth_rip', 0.15 * near, { pan, rate: 1.3 });
      if (e.type === 'hit') {
        this.effect('punch', 0.75 * loud, { pan, rate: e.heavy ? 0.8 : 1 });
        if (e.heavy) this.effect('hammer_slam', 0.8 * loud, { pan, wet: 0.25 });
      }
      if (e.type === 'seize') {
        this.effect('punch', 0.5 * loud, { pan, rate: 0.7 });
        this.effect('cloth_rip', 0.35 * loud, { pan, rate: 1.4 });
      }
      if (e.type === 'hurl') this.effect('whoosh_heavy', 0.8 * loud, { pan, rate: 0.8 });
      if (e.type === 'free') this.effect('glove_spring', 0.6 * loud, { pan });
      if (e.type === 'clash') this.effect('blast', 0.7 * Math.max(near, loud), { pan, wet: 0.3 });
      if (e.type === 'bowl') this.effect('helmet_bonk', 0.7 * loud, { pan });
      if (e.type === 'crater') this.effect('ditch_land', 0.9 * Math.max(near * 0.7, loud), { pan });
      if (e.type === 'ko') {
        // Wykończenie z bliska ma własne trzaski, a tu słychać tylko lot za horyzont.
        if (e.end < 0) this.effect('mine_fly', 0.85 * Math.max(near * 0.5, loud), { pan, wet: 0.3 });
        else this.effect(ENDS[e.end]!.key === 'crush' ? 'mine_fly' : 'body_fall', 0.7 * loud, { pan, delay: ENDS[e.end]!.key === 'crush' ? 0 : 0.5 });
        if (byMe) this.effect('medal', 0.5, { delay: 0.25 });
      }
      if (e.type === 'land') this.effect('mine_blast', (mine ? 0.8 : 0.6 * near), { pan });
      if (e.type === 'soup' && mine) this.effect('potato', 0.8);
      if (e.type === 'crash') this.effect('car_crash', 0.7 * Math.max(near, loud), { pan });
      if (e.type === 'power' && POWERS[e.power]) this.effect(CASTS[e.power]!, mine ? 0.6 : 0.4 * near, { pan });
      if (e.type === 'blast') this.effect(e.power === CLAP ? 'cannon' : 'blast', mine ? 0.7 : 0.6 * near, { pan, wet: 0.3 });
      if (e.type === 'steal') this.effect('glove_spring', 0.7 * loud, { pan });
    }
  }

  /** Dźwięki, które trwają: pęd, laser i spadanie. Trzeba wołać w każdej klatce. */
  flight(state: HeroesState, human: number): void {
    const me = state.players[human]!;
    if (state.phase !== 'play') return;
    if (me.dashed !== this.dashed) {
      this.dashed = me.dashed;
      if (state.tick - me.dashed >= 0 && state.tick - me.dashed < 6) this.effect('cloth_rip', 0.3, { rate: 1.3 });
    }
    const speed = Math.sqrt(me.vx * me.vx + me.vy * me.vy + me.vz * me.vz);
    if (me.how === 'drop') this.hum('lot', 'plane_dive', 0.4);
    else if (me.how !== 'gone') this.hum('lot', 'plane_fly', Math.min(0.26, 0.04 + speed * 0.13), isRunning(state, me) ? 1.6 : 0.8 + speed * 0.3);
    const last = Math.min(this.beaten, state.tick);
    this.beaten = state.tick;
    state.players.forEach((p, id) => {
      if (!isFinishing(p)) return;
      const q = state.players[p.hold]!;
      const { key, ticks } = ENDS[p.end]!;
      const near = id === human || p.hold === human ? 1 : Math.max(0, 1 - gap(me, q) / 60) ** 2 * 0.7;
      for (const { at, sound, rate = 1, loud = 1 } of BEATS[key]) {
        const due = q.since + 1 + Math.round(at * ticks);
        if (due > last && due <= state.tick) this.effect(sound, 0.8 * near * loud, { rate, wet: 0.2 });
      }
    });
    state.players.forEach((p, id) => {
      if (powerOf(state, p) !== LASER || state.tick - p.on > 2) return;
      this.hum(`laser${id}`, 'target_cart', id === human ? 0.5 : 0.35 * Math.max(0, 1 - gap(me, p) / 60), 2.2);
    });
  }
}
