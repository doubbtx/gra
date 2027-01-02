import type { Effect, Music, Scene } from '../../ui/effects.ts';
import { Synth } from '../../ui/synth.ts';
import { HALLS } from '../data/hall.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { WEAPONS } from '../data/weapons.ts';
import { results, weaponOf } from '../sim/brawl.ts';
import type { WeaponKey } from '../data/weapons.ts';
import type { GameEvent, Hall, SwapState } from '../sim/types.ts';

/** Czym brzmi trafienie. `thud` to głuche łupnięcie pod spodem. */
const HITS: Record<WeaponKey, { name: Effect; volume: number; rate: number; thud: number }> = {
  pan: { name: 'pan_hit', volume: 1, rate: 1, thud: 0.5 },
  sabre: { name: 'sabre_hit', volume: 1, rate: 1, thud: 0 },
  halberd: { name: 'halberd_hit', volume: 1.1, rate: 1, thud: 0.4 },
  hammer: { name: 'punch', volume: 1.4, rate: 0.75, thud: 1 },
  champagne: { name: 'punch', volume: 1.2, rate: 1.1, thud: 0 },
  lid: { name: 'lid_block', volume: 0.7, rate: 0.85, thud: 0.6 },
};

/** Dźwięki Zamiany. `pan` mówi, z której strony sali słychać dane ciało. */
export class Sound extends Synth {
  protected override scene: Scene = 'amb_ball';
  protected override music: Music | null = 'music_ball';
  protected override ground: 'step_parquet' | 'step_concrete' = 'step_parquet';

  /** Na dachu nie gra orkiestra, a pod butami jest beton z papą. */
  place(hall: Hall): void {
    const roof = hall.key === 'roof';
    this.scene = roof ? 'amb_rooftop' : 'amb_ball';
    this.music = roof ? null : 'music_ball';
    this.ground = roof ? 'step_concrete' : 'step_parquet';
    this.settle();
  }

  onEvents(events: readonly GameEvent[], state: SwapState, human: number, pan: (body: number) => number): void {
    const myBody = state.players[human]!.body;
    const hall = HALLS[state.hall]!;
    const sideOf = (x: number) => (x / hall.width) * 1.4 - 0.7;
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'stand') this.effect('swap_up', e.body === myBody ? 0.6 : 0.2);
      if (e.type === 'over') this.finale(results(state).places[human]!, state.players.length);
      const at = 'body' in e ? pan(e.body) : 0;
      const own = 'body' in e && e.body === myBody;
      if (e.type === 'pick') this.pick(e.player === human ? 1 : 0.25);
      if (e.type === 'swing') this.windUp(state, e.body, own ? 1 : 0.25, at);
      if (e.type === 'strike') this.strike(state, e.body, own ? 1 : 0.3, at);
      if (e.type === 'dash') this.whoosh(own ? 0.8 : 0.2, at);
      if (e.type === 'toss' && !this.effect('hat_throw', own ? 0.9 : 0.4, { pan: at })) this.whoosh(own ? 0.75 : 0.35, at);
      if (e.type === 'miss') this.effect('hat_miss', e.player === human ? 0.8 : 0.25, { pan: sideOf(e.x) });
      if (e.type === 'hit') this.hurt(WEAPONS[e.weapon]!.key, e.player === human || e.victim === human ? 1 : 0.3, at);
      if (e.type === 'hit') this.grunt(e.victim, 'hit', e.victim === human ? 0.7 : e.player === human ? 0.55 : 0.2, at);
      if (e.type === 'out') this.grunt(e.victim, 'flight', e.victim === human || e.player === human ? 0.8 : 0.35, at);
      if (e.type === 'bump') this.thud(own ? 1 : 0.35, at);
      if (e.type === 'block') this.bonk(own ? 0.55 : 0.12, at);
      if (e.type === 'parry') {
        // Cios albo czapka odbija się od pokrywy.
        const near = own || e.from === myBody ? 1 : 0.3;
        if (!this.effect('lid_block', near, { pan: at })) this.bonk(near, at);
      }
      if (e.type === 'table' && !e.stands) {
        const side = sideOf(hall.tables[e.table]!.x);
        if (!this.effect('table_break', 0.9, { pan: side, wet: 0.15 })) this.clunk(0.8, side);
      }
      if (e.type === 'out') {
        // Górą wpada się do orkiestry, a bokami wylatuje przez okno.
        const near = e.player === human || e.victim === human ? 1 : 0.45;
        if (hall.open) {
          // Z dachu leci się do siatki, a ona sprężynuje.
          this.whoosh(near * 0.9, pan(e.body));
          this.effect('glove_spring', near * 0.8, { delay: 0.45, pan: pan(e.body), rate: 0.8 });
          continue;
        }
        if (!this.effect(hall.exits[e.exit]!.side === 'top' ? 'pit_out' : 'window_out', near, { pan: pan(e.body), wet: 0.2 })) this.clunk(near, pan(e.body));
      }
      if (e.type === 'back' && own) this.whoosh(0.6, at);
      if (e.type === 'knockout') {
        const near = e.player === human || e.victim === human ? 0.9 : 0.35;
        this.bonk(near, pan(e.body));
        if (e.player === human && e.victim !== human) for (const [i, from] of [659, 880].entries()) this.tone({ from, time: 0.14, type: 'sine', volume: 0.3, delay: 0.12 + i * 0.09 });
        // Ciało ląduje na parkiecie chwilę po ciosie.
        if (this.effect(hall.open ? 'body_fall' : 'fall_parquet', near, { delay: 0.23, pan: pan(e.body), wet: 0.15 })) continue;
        this.tone({ from: 95, to: 38, time: 0.24, type: 'sine', volume: near, delay: 0.23, pan: pan(e.body), wet: 0.3 });
        this.hiss({ time: 0.16, volume: near * 0.8, from: 420, to: 120, delay: 0.23, pan: pan(e.body), wet: 0.3 });
      }
      if (e.type === 'swap') {
        // Czapka plaska o głowę, a druga leci na zostawione ciało. Cudze zamiany słychać tylko z daleka.
        const near = e.player === human || e.victim === human ? 0.9 : 0.25;
        if (this.effect('swap', near, { wet: 0.25, rate: 1.5 }) && this.effect('swap_land', near, { delay: 0.45 })) continue;
        this.hiss({ time: 0.5, volume: near * 0.5, from: 300, to: 2200, filter: 'bandpass', sharp: 1.2, attack: 0.2, wet: 0.35 });
        this.tone({ from: 260, to: 780, time: 0.4, type: 'sine', volume: near * 0.38, wet: 0.35 });
        this.hiss({ time: 0.12, volume: near * 0.8, from: 520, to: 160, delay: 0.45 });
      }
    }
  }

  /** Broń zdjęta ze stojaka. */
  pick(near = 1): void {
    if (this.effect('rack_take', near * 0.7)) return;
    this.tone({ from: 1250, to: 1180, time: 0.09, type: 'triangle', volume: near * 0.16 });
    this.hiss({ time: 0.06, volume: near * 0.3, from: 2400, filter: 'bandpass', sharp: 4 });
  }

  private windUp(state: SwapState, body: number, near: number, pan: number): void {
    const { key, windup } = weaponOf(state.bodies[body]!);
    if (key === 'hammer') this.tone({ from: 70, to: 130, time: windup / TICKS_PER_SECOND, type: 'triangle', volume: near * 0.3, pan });
    // Szampan bulgocze, aż puści korek.
    else if (key === 'champagne') this.effect('bottle_shake', near * 0.8, { pan, ends: windup / TICKS_PER_SECOND });
    else if (key !== 'sabre' || !this.effect('sabre_swing', near * 0.8, { pan })) this.whoosh(near * (key === 'pan' ? 0.75 : 0.5), pan);
  }

  private strike(state: SwapState, body: number, near: number, pan: number): void {
    const { key } = weaponOf(state.bodies[body]!);
    if (key === 'hammer' && !this.effect('hammer_slam', near * 1.2, { pan, wet: 0.2 })) this.clunk(near, pan);
    if (key === 'champagne' && !this.effect('cork_pop', near, { pan, wet: 0.2 })) this.tone({ from: 240, to: 760, time: 0.07, type: 'sine', volume: near * 0.8, pan, wet: 0.35 });
  }

  /** Każda broń trafia innym głosem, a cięższe dokładają łupnięcie. */
  private hurt(key: WeaponKey, near: number, pan: number): void {
    const { name, volume, rate, thud } = HITS[key];
    if (!this.effect(name, near * volume, { pan, rate, wet: 0.12 }) || thud) this.thud(near * (thud || 0.6), pan);
  }
}
