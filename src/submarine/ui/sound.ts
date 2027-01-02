import type { Effect } from '../../ui/effects.ts';
import { Synth } from '../../ui/synth.ts';
import { ITEMS, RULES } from '../data/rules.ts';
import { beside, placesOf } from '../sim/submarine.ts';
import type { GameEvent, Player, SubmarineState } from '../sim/types.ts';

const PATCHES: Record<string, Effect> = { slipper: 'sub_patch', bread: 'sub_bread', medal: 'sub_medal' };

/** Dźwięki Okrętu. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_submarine';
  protected override readonly music = 'music_water';
  protected override ground = 'step_concrete' as const;
  private stepAt = 0;
  private deep = false;
  private shaky = new Set<number>();
  private shut = 0;

  onEvents(events: readonly GameEvent[], human: number, state: SubmarineState): void {
    this.walk(human, state);
    for (const e of events) {
      if (e.type === 'seats') {
        if (e.round === 0) this.opening();
        this.effect('sub_round', 0.7, { delay: 0.2 });
      }
      if (e.type === 'go') this.effect('storm_horn', 0.5, { rate: 0.8 });
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'score') this.effect(state.players[human]!.rank === 1 ? 'sub_safe' : 'podium_thud', 0.7);
      if (e.type === 'warn') {
        this.effect('sub_sonar', 0.8);
        this.effect('sub_drop', 0.5, { delay: 1 });
      }
      if (e.type === 'boom') {
        this.effect('sub_charge', e.on === human ? 1 : 0.55, { pan: this.side(e.on, human, state), wet: 0.25 });
        this.effect('sub_creak', e.on === human ? 0.7 : 0.4, { delay: 0.5 });
      }
      if (e.type === 'leak') {
        const own = e.on === human;
        const pan = own ? 0 : this.side(e.on, human, state);
        this.effect(e.why === 'pop' ? 'sub_patch_off' : e.why === 'drill' ? 'sub_drill_done' : 'sub_leak', own ? 0.85 : 0.18, { pan });
        if (own && e.why === 'pop') this.effect('sub_leak', 0.5, { delay: 0.08 });
      }
      if (e.type === 'drown') {
        this.grunt(e.on, 'water', e.on === human ? 0.9 : 0.4, e.on === human ? 0 : this.side(e.on, human, state));
        this.effect('sub_drown', e.on === human ? 0.9 : 0.5, { pan: this.side(e.on, human, state) });
        this.effect('sub_launch', e.on === human ? 0.9 : 0.35, { pan: this.side(e.on, human, state), delay: 0.9 });
        if (e.by === human && e.on !== human) this.effect('cue_kill', 0.6, { delay: 0.25 });
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const toMe = 'on' in e && e.on === human;
      const pan = mine ? ('side' in e ? (e.side ? 0.5 : -0.5) : 0) : this.side(e.player, human, state);
      const loud = mine ? 1 : toMe ? 0.5 : 0.1;
      if (e.type === 'stroke') {
        if (e.dry) this.effect('cue_empty', loud * 0.7, { pan });
        else if (e.how === 0) this.effect('sub_pump_bad', loud * 0.8, { pan });
        else this.effect('sub_pump', loud * (e.how === 2 ? 0.85 : 0.5), { pan, rate: 0.9 + e.combo * 0.05 });
        if (mine && e.how === 2) this.effect('dial_click', 0.4, { pan, rate: 1 + e.combo * 0.09 });
      }
      if (e.type === 'patch') this.effect(PATCHES[ITEMS[e.item]!.key] ?? 'sub_patch', loud * 0.9, { pan });
      if (e.type === 'tight') this.effect('sub_patch', loud * 0.6, { pan, rate: 1.2 });
      if (e.type === 'tight' && mine) this.grunt(e.player, 'relief', 0.6);
      if (e.type === 'jam') this.effect('sub_pump_hot', loud * 0.9, { pan });
      if (e.type === 'shut') this.effect('sub_valve', loud, { pan });
      if (e.type === 'return') {
        this.effect('sub_backflow', mine || toMe ? 0.9 : 0.18, { pan });
      }
      if (e.type === 'bonk') this.effect('helmet_bonk', mine || toMe ? 1 : 0.2, { pan });
      if (e.type === 'bonk') this.grunt(e.on, 'hit', toMe ? 0.8 : 0.25, pan);
    }
  }

  private walk(human: number, state: SubmarineState): void {
    const p = state.players[human];
    if (!p || state.phase !== 'flood') return;
    this.steady(p, human, state);
    if (Math.abs(p.vx) * 60 < 1.5) return;
    if (p.out) {
      if (state.tick - this.stepAt < 40 && state.tick >= this.stepAt) return;
      this.stepAt = state.tick;
      return void this.effect('sub_swim', 0.4);
    }
    if (state.tick - this.stepAt < 17 && state.tick >= this.stepAt) return;
    this.stepAt = state.tick;
    if (p.water > 0.12) this.effect(p.water > 0.4 ? 'sub_wade' : 'sub_step', 0.4);
    else this.step(0.3, 0, human);
  }

  /** Woda z dziur, pompy, skafander i wiertło, a raz na jakiś czas trzeszczenie kadłuba. */
  private steady(p: Player, human: number, state: SubmarineState): void {
    const { tick } = state;
    if (p.out) {
      this.hum('skafander', 'sub_suit', 0.22);
      if (p.work > 0) this.hum('wiertło', 'sub_drill', 0.4);
    } else {
      const open = p.holes.filter((hole) => hole.state === 1).length;
      if (open) this.hum('dziury', 'sub_leak', Math.min(0.4, 0.14 + open * 0.07));
      const high = p.water > 0.72;
      if (high && !this.deep) {
        this.effect('sub_high', 0.8);
        this.effect('sub_alarm', 0.6, { delay: 0.3 });
      }
      this.deep = high || (this.deep && p.water > 0.6);
      // Łata zaraz puści: jeszcze można ją docisnąć.
      p.holes.forEach((hole, i) => {
        const soon = hole.state === 2 && hole.until - tick < RULES.patch.loose;
        if (soon && !this.shaky.has(i)) this.effect('sub_patch_bad', 0.6);
        if (soon) this.shaky.add(i);
        else this.shaky.delete(i);
      });
      if (this.shut && p.valveAt <= tick) this.effect('sub_valve_open', 0.5);
      this.shut = p.valveAt > tick ? 1 : 0;
      [0, 1].forEach((side) => {
        const mine = p.side === side && tick - p.strokeAt < 50;
        const q = state.players[beside(state, human, side)];
        const theirs = !!q && q.side === 1 - side && tick - q.strokeAt < 50;
        if (mine || theirs) this.hum(`rura${side}`, mine && theirs ? 'sub_pipe_fight' : 'sub_pipe', 0.26, 1, side ? 0.5 : -0.5);
      });
    }
    if (tick % 840 === 400) this.effect('sub_creak', 0.35);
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
