import { Synth } from '../../ui/synth.ts';
import { BOOZE, RULES, SOCKS, TICKS_PER_SECOND } from '../data/rules.ts';
import { canChoose, flowOf, placesOf, rattles } from '../sim/smuggle.ts';
import type { GameEvent, SmuggleState } from '../sim/types.ts';

/** Dźwięki Przemytu. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_store';
  protected override readonly ground = 'step_concrete';

  private pan(state: SmuggleState, player: number): number {
    return (player / Math.max(1, state.players.length - 1)) * 1.4 - 0.7;
  }

  onEvents(events: readonly GameEvent[], human: number, state: SmuggleState): void {
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'order' && e.round) this.effect('jingle_round', 0.5);
      if (e.type === 'belt') this.effect('log_roll', 0.45, { rate: 1.2 });
      if (e.type === 'stamp') this.effect('hammer_slam', 0.5, { rate: 1.3 });
      if (!('player' in e)) continue;
      const pan = this.pan(state, e.player);
      const own = e.player === human;
      if (e.type === 'packed') this.effect('lid_block', own ? 0.7 : 0.12, { pan, rate: 1.2 });
      if (e.type === 'chosen') this.effect('ui_tap', own ? 0.8 : 0.2, { pan });
      if (e.type === 'dog') this.effect('whistle', own ? 0.7 : 0.35, { pan: this.pan(state, e.whom) });
      if (e.type === 'crack') this.crack(state, e.player, e.item, e.by, human, pan);
    }
  }

  private crack(state: SmuggleState, owner: number, item: number, by: number, human: number, pan: number): void {
    const mine = flowOf(state, owner).find((flow) => flow.player === human)?.money ?? 0;
    const near = mine ? 1 : 0.55;
    if (item === SOCKS) this.effect('lid_block', near * 0.5, { pan });
    else if (item === BOOZE) this.effect('cork_pop', near, { pan });
    else if (by) {
      this.effect('punch', near, { pan });
      this.effect('body_thud', near * 0.6, { pan, delay: 0.12 });
    } else this.effect('hat_miss', near * 0.7, { pan });
    if (mine > 0) this.effect('coins', item === SOCKS ? 0.35 : 0.9, { delay: 0.22 });
    if (mine < 0) this.effect('soup_splash', 0.6, { delay: 0.2 });
  }

  /** Walizki, które brzęczą, słychać w czasie jazdy i potem co chwilę, każdą ze swojej strony. */
  rattle(state: SmuggleState): void {
    if (state.phase !== 'control') return;
    const since = state.tick - state.phaseAt;
    state.players.forEach((_, id) => {
      if (!rattles(state, id)) return;
      const early = since === 22 + id * 9;
      const later = since > RULES.beltTicks && (since + id * 47) % 340 === 0;
      if (early || later) this.effect('bottle_shake', early ? 0.75 : 0.35, { pan: this.pan(state, id) });
    });
  }

  /** Ostatnie sekundy na wybór. */
  hurry(state: SmuggleState): void {
    const left = state.phaseEndsAt - state.tick;
    if ((state.phase === 'pack' || canChoose(state)) && left > 0 && left <= 4 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) this.tick(left === TICKS_PER_SECOND);
  }
}
