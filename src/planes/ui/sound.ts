import { Synth } from '../../ui/synth.ts';
import { CABIN, ENGINE, LEFT, RIGHT } from '../data/rules.ts';
import { gap, placesOf } from '../sim/planes.ts';
import type { GameEvent, PlanesState } from '../sim/types.ts';

/** Seria trwa trzy strzały, więc nagranie serii gra co tyle ticków. */
const BURST = 16;

/** Dźwięki Dwupłatowców. Własny silnik słychać zawsze, a cudze strzały zależnie od odległości. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_sky';
  private readonly bursts = new Map<number, number>();

  onEvents(events: readonly GameEvent[], human: number, state: PlanesState): void {
    const me = state.players[human]!;
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'start') {
        this.bursts.clear();
        this.opening();
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const other = state.players[e.player]!;
      const near = mine ? 1 : Math.max(0, 1 - gap(other, me) / 420);
      const flat = Math.sqrt(me.fx * me.fx + me.fy * me.fy) || 1;
      const pan = mine ? 0 : Math.max(-0.8, Math.min(0.8, ((other.x - me.x) * me.fy - (other.y - me.y) * me.fx) / flat / 160));
      if (e.type === 'shot' && state.tick - (this.bursts.get(e.player) ?? -99) >= BURST) {
        this.bursts.set(e.player, state.tick);
        this.effect('plane_gun', mine ? 0.5 : 0.42 * near * near, { pan });
      }
      if (e.type === 'jam' && mine) this.effect('part_wrong', 0.6);
      if (e.type === 'hurt') {
        // Własne trafienie w rywala ma być słychać tak samo jak trafienie we mnie.
        this.effect('canvas_hit', mine ? 0.7 : e.by === human ? 0.55 : 0.25 * near, { pan });
      }
      if (e.type === 'off') {
        const loud = mine ? 0.85 : e.by === human ? 0.65 : 0.4 * near;
        this.effect(e.part === LEFT || e.part === RIGHT || e.part === CABIN ? 'wing_off' : e.part === ENGINE ? 'biplane_cough' : 'wing_crack', loud, { pan });
      }
      if (e.type === 'roll') this.effect('whoosh_light', 0.7 * near, { pan });
      if (e.type === 'crash') this.effect('plane_crash', mine ? 0.85 : 0.6 * near, { pan });
      if (e.type === 'bag' && mine) this.effect('can_grab', 0.7);
      if (e.type === 'drop') this.effect('whoosh_heavy', 0.6 * near, { pan });
      if (e.type === 'blind' && (mine || e.by === human)) this.effect('cake_splat', 0.6);
      if (e.type === 'fix' && mine) this.effect('part_safe', 0.8);
    }
  }

  /** Silnik i spadanie. Trzeba wołać w każdej klatce. */
  engine(state: PlanesState, human: number): void {
    const me = state.players[human]!;
    if (me.how === 'wreck') this.hum('lot', 'plane_dive', 0.47);
    else if (me.how === 'fly' && me.hp[ENGINE]) this.hum('lot', 'biplane', 0.27, 0.62 + me.v * 0.27);
    else if (me.how === 'fly') this.hum('lot', 'plane_dive', 0.16);
  }
}
