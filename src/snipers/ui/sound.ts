import { Synth } from '../../ui/synth.ts';
import type { Effect } from '../../ui/effects.ts';
import type { GunKey } from '../data/guns.ts';
import type { Kind } from '../data/rules.ts';
import { gunOf } from '../sim/flight.ts';
import { placesOf } from '../sim/snipers.ts';
import type { GameEvent, SniperState } from '../sim/types.ts';

const HITS: Record<Kind, Effect> = { pot: 'target_pot', gnome: 'target_gnome', plate: 'target_steel', dummy: 'target_dummy', board: 'target_dummy', gold: 'target_gold', barrel: 'target_steel', bell: 'cow_bell' };

/** Strzał i przeładowanie każdej broni. `bolt` podwyższa głos zamka, a `after` to po ilu sekundach go słychać. */
const GUNS: Record<GunKey, { shot: Effect; loud: number; reload: Effect; bolt: number; after: number; far: number; rate: number }> = {
  choice: { shot: 'sniper_shot', loud: 0.95, reload: 'sniper_bolt', bolt: 1, after: 0.45, far: 0.35, rate: 1 },
  veteran: { shot: 'sniper_old_shot', loud: 1, reload: 'sniper_bolt', bolt: 0.82, after: 0.6, far: 0.38, rate: 0.78 },
  air: { shot: 'sniper_air_shot', loud: 0.9, reload: 'sniper_air_reload', bolt: 1, after: 0.18, far: 0.1, rate: 1 },
  tank: { shot: 'sniper_heavy_shot', loud: 1, reload: 'sniper_heavy_reload', bolt: 1, after: 1.3, far: 0.5, rate: 0.7 },
  tender: { shot: 'sniper_crooked_shot', loud: 0.95, reload: 'sniper_bolt', bolt: 1.2, after: 0.5, far: 0.35, rate: 1.16 },
};

/** Dźwięki Zawodów snajperskich. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_meadow';
  protected override readonly music = 'music_field';

  /** `side` mówi, z której strony ekranu słychać miejsce na łące. */
  onEvents(events: readonly GameEvent[], human: number, state: SniperState, side: (x: number, y: number) => number): void {
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'shot') {
        const pan = Math.max(-0.8, Math.min(0.8, (e.player - human) * 0.3));
        const { key } = gunOf(state);
        const gun = GUNS[key];
        if (e.player === human) {
          this.effect(gun.shot, gun.loud, { wet: 0.1 });
          this.effect(gun.reload, 0.5, { delay: gun.after, wet: 0.05, rate: gun.bolt });
        } else this.effect(key === 'air' ? 'sniper_air_shot' : 'sniper_shot_far', gun.far, { pan, wet: 0.2, rate: gun.rate });
      }
      if (e.type === 'hold' && e.player === human) this.effect(e.on ? 'breath_hold' : 'breath_out', 0.3, { wet: 0 });
      if (e.type === 'hit') this.knock(e.kind, e.player === human, side(e.x, e.y));
      if (e.type === 'ground' && e.player === human) this.effect('range_dirt', 0.5, { pan: side(e.x, e.y), wet: 0.2 });
      if (e.type === 'smoke') this.effect('smoke_barrel', 0.6, { wet: 0.2 });
      if (e.type === 'cows' && e.by !== human) for (const delay of [0.7, 2.6]) this.effect('cow', 0.45, { delay, wet: 0.2 });
      if (e.type === 'cow' && e.player === human) this.effect('cow', 0.8, { wet: 0.2 });
      if (e.type === 'rearm') {
        this.effect('crate_drop', 0.6);
        this.effect('crate_pick', 0.5, { delay: 1.1 });
        const { reload, bolt } = GUNS[gunOf(state).key];
        this.effect(reload, 0.5, { delay: 2.7, rate: bolt });
      }
      if (e.type === 'gold') for (const [i, from] of [784, 988, 1175].entries()) this.tone({ from, time: 0.3, type: 'sine', volume: 0.2, delay: i * 0.09, wet: 0.4 });
      if (e.type === 'wind') this.effect('wind_gust', 0.35, { wet: 0.1 });
    }
  }

  /** Wózek z celem skrzypi tym głośniej, im bliżej niego patrzy luneta. */
  carts(state: SniperState, aim: number, side: (x: number, y: number) => number): void {
    if (state.phase !== 'shoot') return;
    const near = state.targets.filter((t) => t.cart && t.upAt <= state.tick).sort((a, b) => Math.abs(a.x / a.y - aim) - Math.abs(b.x / b.y - aim))[0];
    if (near) this.hum('wózek', 'target_cart', 0.03 + 0.1 * Math.max(0, 1 - Math.abs(near.x / near.y - aim) / 0.03), 1, side(near.x, near.y));
  }

  private knock(kind: Kind, mine: boolean, pan: number): void {
    this.effect(HITS[kind], mine || kind === 'bell' ? 0.75 : 0.24, { pan, wet: 0.2 });
    // Własne trafienie ma być słychać zawsze, nawet z siedmiuset metrów.
    if (mine) for (const [i, from] of [880, 1175].entries()) this.tone({ from, time: 0.13, type: 'sine', volume: 0.24, delay: 0.08 + i * 0.07 });
  }
}
