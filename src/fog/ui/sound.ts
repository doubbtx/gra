import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { far, placesOf } from '../sim/fog.ts';
import type { FogState, GameEvent, Player } from '../sim/types.ts';

/** Dźwięki Artylerii na ślepo. Słychać, z której strony coś jest i jak daleko, więc warto słuchać. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_meadow';
  protected override readonly music = 'music_sneak';
  private whistled = new Set<string>();
  private loading = false;
  private warned = -1;

  onEvents(events: readonly GameEvent[], human: number, state: FogState): void {
    const me = state.players[human]!;
    this.steady(me, human, state);
    for (const e of events) {
      const at = 'x' in e ? { pan: this.side(e.x, me, state), near: Math.max(0, 1 - far(e, me) / 42) } : { pan: 0, near: 1 };
      if (e.type === 'ready') {
        if (e.round === 0) this.opening();
        this.whistled.clear();
        this.warned = -1;
        this.effect('map_fog', 0.6, { delay: 0.3, wet: 0.2 });
      }
      if (e.type === 'go') this.effect('whistle', 0.7);
      if (e.type === 'clear') this.effect('map_fog', 0.9, { rate: 0.9, wet: 0.2 });
      if (e.type === 'score') this.effect(me.out ? 'podium_thud' : 'cue_big', 0.7);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      // Petarda i wystrzał brzmią tak samo, inaczej nikt by się nie nabrał.
      if (e.type === 'flash') {
        if (e.by === human && e.real) this.effect('tank_cannon', 0.85, { rate: 1.12 });
        else this.effect('golf_far', 0.3 + at.near * 0.6, { pan: at.pan, wet: 0.35 - at.near * 0.25, rate: 0.96 });
      }
      if (e.type === 'throw' && e.by === human) this.effect(e.what === 'flare' ? 'golf_shell' : 'whoosh_light', 0.7);
      if (e.type === 'blast') this.effect(at.near > 0.72 ? 'mine_blast' : 'map_shell_hit', 0.18 + at.near * at.near * 0.85, { pan: at.pan, rate: e.big ? 0.75 : 1, wet: 0.3 - at.near * 0.2 });
      if (e.type === 'graze') {
        const mine = e.on === human || e.by === human;
        if (mine) this.effect('wheel_off', e.on === human ? 0.9 : 0.5, { pan: this.side(state.players[e.on]!.x, me, state), delay: 0.12 });
        if (e.on === human) this.grunt(human, 'hit', 0.6);
        else if (mine) this.effect('cue_point', 0.55, { delay: 0.2 });
      }
      if (e.type === 'kill') {
        const on = state.players[e.on]!;
        const mine = e.on === human || e.by === human;
        this.effect('tank_wreck', mine ? 0.9 : 0.3, { pan: this.side(on.x, me, state), delay: 0.1, wet: 0.2 });
        this.grunt(e.on, 'hit', mine ? 0.9 : 0.35, this.side(on.x, me, state));
        if (e.by === human && e.on !== human) this.effect('cue_kill', 0.7, { delay: 0.25 });
        if (e.on === human) this.effect('cue_dead', 0.6, { delay: 0.5 });
      }
      if (e.type === 'squeak' && e.by !== human) {
        const loud = me.out ? 0.1 : Math.max(0, 1 - far(e, me) / RULES.squeak.hear) * 0.55;
        if (loud > 0.03) this.effect('sub_creak', loud, { pan: at.pan, rate: 1.25 });
      }
      if (e.type === 'sneeze') this.effect('hide_sneeze', e.by === human ? 0.9 : 0.35 + at.near * 0.5, { pan: at.pan, wet: 0.2 });
      if (e.type === 'drop') this.effect('chute_open', 0.3 + at.near * 0.3, { pan: at.pan });
      if (e.type === 'take') {
        this.effect('crate_pick', e.by === human ? 0.9 : 0.25, { pan: at.pan });
        if (e.by === human) this.effect('cue_point', 0.5, { delay: 0.15 });
      }
      if (e.type === 'flare') this.effect('golf_fuse', 0.25 + at.near * 0.5, { pan: at.pan, rate: 0.8 });
      if (e.type === 'paid' && e.by === human) this.effect('cue_point', 0.6);
      if (e.type === 'sack') {
        this.effect('sack_burst', e.on === human ? 1 : 0.15 + at.near * 0.4, { pan: at.pan });
        if (e.on === human) this.grunt(human, 'hit', 0.7);
      }
      if (e.type === 'cow') {
        this.effect('cow', 0.3 + at.near * 0.6, { pan: at.pan });
        this.effect('cow_bell', 0.2 + at.near * 0.4, { pan: at.pan, delay: 0.35 });
      }
    }
  }

  /** Własne koła, koniec ładowania, pocisk nad głową i szeregowy, który zaraz kichnie. */
  private steady(me: Player, human: number, state: FogState): void {
    if (state.phase !== 'fight' || me.out) return void (this.loading = false);
    const { tick } = state;
    const speed = Math.sqrt(me.vx * me.vx + me.vy * me.vy) * 60;
    if (speed > 0.35) this.hum('koła', 'golf_crank', Math.min(0.42, speed * (tick < me.oilUntil ? 0.03 : 0.1)), 0.75 + speed * 0.1);
    const loading = me.loadAt > tick;
    if (loading && !this.loading && me.shots) this.effect('tank_shell_push', 0.45, { delay: 0.7 });
    if (!loading && this.loading) this.effect('tank_breech', 0.55);
    this.loading = loading;
    if (me.sneezeAt - tick < RULES.sneeze.warn && me.sneezeAt !== this.warned) {
      this.warned = me.sneezeAt;
      this.effect('cue_danger', 0.5);
    }
    for (const f of state.flights) {
      const key = `${f.by}:${f.at}:${f.toX}`;
      if (f.what !== 'shell' || f.by === human || f.land - tick > RULES.shell.seen || this.whistled.has(key)) continue;
      this.whistled.add(key);
      const d = far({ x: f.toX, y: f.toY }, me);
      if (d < 13) this.effect('shell_whistle', 0.25 + (1 - d / 13) * 0.65, { pan: this.side(f.toX, me, state), rate: 1.15 });
    }
  }

  /** Od -1 do 1: z której strony własnego działa. */
  private side(x: number, me: Player, state: FogState): number {
    return Math.max(-0.9, Math.min(0.9, ((x - me.x) / state.w) * 2));
  }
}
