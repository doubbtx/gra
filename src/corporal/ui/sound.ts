import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { isJailed, placesOf, speedOf } from '../sim/corporal.ts';
import type { CorporalState, GameEvent } from '../sim/types.ts';

const STRIDE = 1.15;

/** Dźwięki placu. Kapral najpierw chrząka, a dopiero potem świeci, więc da się go też usłyszeć. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_yard';
  private walked = 0;

  onEvents(events: readonly GameEvent[], human: number, state: CorporalState): void {
    const me = state.players[human]!;
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'start') this.opening();
      if (e.type === 'turn') {
        // Chrząknięcie: tak samo brzmi, gdy tylko udaje.
        this.tone({ from: 150, to: 96, time: 0.11, type: 'sawtooth', volume: 0.32 });
        this.tone({ from: 138, to: 82, time: 0.16, type: 'sawtooth', volume: 0.32, delay: 0.13 });
      }
      if (e.type === 'look') {
        this.effect('gun_empty', 0.7, { rate: 1.3 });
        for (const [i, from] of [330, 311].entries()) this.tone({ from, time: 0.3, type: 'triangle', volume: 0.22, delay: i * 0.08 });
      }
      if (e.type === 'back') this.effect('paper_pull', 0.35);
      if (!('player' in e)) continue;
      const other = state.players[e.player]!;
      const mine = e.player === human;
      const loud = mine ? 1 : Math.max(0.12, 1 - Math.hypot(other.x - me.x, other.y - me.y) / 13);
      const pan = Math.max(-0.7, Math.min(0.7, (other.x - RULES.yard.w / 2) / 14));
      if (e.type === 'take' || e.type === 'pick') this.effect('crate_pick', 0.7 * loud, { pan });
      if (e.type === 'take' || e.type === 'pick') this.effect('bottle_shake', 0.35 * loud, { pan, delay: 0.05 });
      if (e.type === 'deliver') {
        this.effect('crate_drop', 0.7 * loud, { pan });
        if (mine) this.effect('delivery', 0.7);
      }
      if (e.type === 'shove') {
        const near = e.whom === human ? 1 : loud;
        this.effect('punch', 0.75 * near, { pan });
        this.effect('effort', 0.4 * near, { pan });
      }
      if (e.type === 'swing' && mine) this.whoosh(0.4);
      if (e.type === 'clang') this.effect('kettle_bong', 0.9 * Math.max(0.5, loud), { pan, rate: 1.25 });
      if (e.type === 'caught') {
        this.effect('whistle', mine ? 0.8 : 0.35 * loud + 0.1, { pan });
        if (e.crates) this.effect('bottles_found', 0.6 * loud, { pan });
      }
    }
  }

  /** Własne kroki i brzęk niesionych butelek. */
  walk(state: CorporalState, human: number): void {
    const me = state.players[human]!;
    if (state.phase !== 'play' || isJailed(state, me)) return;
    this.walked += speedOf(me) / 60;
    if (this.walked < STRIDE) return;
    this.walked = 0;
    const speed = speedOf(me) / RULES.run.top;
    this.step(0.06 + 0.16 * speed, 0, human);
    if (me.crates) this.effect('bottle_shake', (0.12 + 0.3 * speed) * (0.5 + me.crates * 0.2), { rate: 0.95 + Math.random() * 0.15 });
  }
}
