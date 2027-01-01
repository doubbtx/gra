import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { placesOf } from '../sim/submarine.ts';
import type { GameEvent, SubmarineState } from '../sim/types.ts';

/** Dźwięki Okrętu. Własne są zamówione w etapie 17 (`docs/audio/EFEKTY-16.md`), a do tego czasu wszystko jest pożyczone. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_garage';
  protected override ground = 'step_concrete' as const;
  private stepAt = 0;

  onEvents(events: readonly GameEvent[], human: number, state: SubmarineState): void {
    this.walk(human, state);
    for (const e of events) {
      if (e.type === 'seats') {
        if (e.round === 0) this.opening();
        this.effect('shift_bell', 0.5, { delay: 0.2 });
      }
      if (e.type === 'go') this.effect('storm_horn', 0.5, { rate: 0.8 });
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'score') this.effect(state.players[human]!.rank === 1 ? 'exam_right' : 'podium_thud', 0.7);
      if (e.type === 'warn') this.effect('storm_horn', 0.75);
      if (e.type === 'boom') {
        this.effect('mine_blast', e.on === human ? 1 : 0.55, { pan: this.side(e.on, human, state), rate: 0.75, wet: 0.35 });
        this.effect('kettle_bong', e.on === human ? 0.7 : 0.3, { delay: 0.08, rate: 0.6 });
      }
      if (e.type === 'leak') {
        const own = e.on === human;
        const pan = own ? 0 : this.side(e.on, human, state);
        this.effect(e.why === 'pop' ? 'cork_pop' : 'cloth_rip', own ? 0.8 : 0.16, { pan, rate: e.why === 'pop' ? 0.9 : 0.7 });
        if (own) this.effect('soup_splash', 0.6, { delay: 0.05 });
        if (e.why === 'drill') this.effect('hammer_slam', own ? 0.8 : 0.2, { pan });
      }
      if (e.type === 'drown') {
        this.effect('cannon', e.on === human ? 0.9 : 0.5, { pan: this.side(e.on, human, state), rate: 0.8 });
        this.effect('soup_splash', 0.7, { pan: this.side(e.on, human, state), delay: 0.1, rate: 0.7 });
        if (e.by === human && e.on !== human) this.effect('coins', 0.7, { delay: 0.25 });
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const toMe = 'on' in e && e.on === human;
      const pan = mine ? ('side' in e ? (e.side ? 0.5 : -0.5) : 0) : this.side(e.player, human, state);
      const loud = mine ? 1 : toMe ? 0.5 : 0.1;
      if (e.type === 'stroke') {
        if (e.dry) this.effect('gun_empty', loud * 0.7, { pan });
        else if (e.how === 0) this.effect('lid_block', loud * 0.8, { pan });
        else this.effect('piston_hit', loud * (e.how === 2 ? 0.85 : 0.5), { pan, rate: 0.82 + e.combo * 0.07 });
        if (mine && e.how === 2) this.effect('dial_click', 0.4, { pan, rate: 1 + e.combo * 0.09 });
      }
      if (e.type === 'patch') this.effect('part_fit', loud * 0.9, { pan });
      if (e.type === 'tight') this.effect('part_fit', loud * 0.7, { pan, rate: 1.2 });
      if (e.type === 'jam') this.effect('engine_choke', loud * 0.9, { pan });
      if (e.type === 'shut') this.effect('crank_turn', loud, { pan });
      if (e.type === 'return') {
        this.effect('kettle_bong', mine || toMe ? 0.8 : 0.15, { pan });
        this.effect('cake_splat', mine || toMe ? 1 : 0.2, { pan, delay: 0.04 });
      }
      if (e.type === 'drill') this.effect('tank_hit', loud * 0.7, { pan, rate: 1.3 });
      if (e.type === 'bonk') this.effect('helmet_bonk', mine || toMe ? 1 : 0.2, { pan });
    }
  }

  private walk(human: number, state: SubmarineState): void {
    const p = state.players[human];
    if (!p || p.out || state.phase !== 'flood' || Math.abs(p.vx) * 60 < 1.5) return;
    if (state.tick - this.stepAt < 17 && state.tick >= this.stepAt) return;
    this.stepAt = state.tick;
    if (p.water > 0.12) this.effect('soup_splash', 0.16, { rate: 1.5 + Math.random() * 0.2 });
    this.step(0.3, 0, human);
  }

  /** Z której strony słychać przedział. */
  private side(id: number, human: number, state: SubmarineState): number {
    const { order, players } = state;
    const me = players[human]!;
    const around = order.length * RULES.room;
    const slot = order.indexOf(id);
    if (slot < 0 || !around) return 0;
    const own = me.out ? me.x : order.indexOf(human) * RULES.room + RULES.room / 2;
    const far = ((slot * RULES.room + RULES.room / 2 - own + around * 1.5) % around) - around / 2;
    return Math.max(-0.85, Math.min(0.85, far / 10));
  }
}
