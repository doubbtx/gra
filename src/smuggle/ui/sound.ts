import { Synth } from '../../ui/synth.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { bottlesOf, ownerOf, placesOf } from '../sim/smuggle.ts';
import type { GameEvent, SmuggleState } from '../sim/types.ts';

/** Dźwięki Przemytu. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_store';
  protected override readonly ground = 'step_concrete';

  onEvents(events: readonly GameEvent[], human: number, state: SmuggleState): void {
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'pack' && e.round) this.effect('jingle_round', 0.5);
      if (e.type === 'ready') this.effect('lid_block', e.player === human ? 0.6 : 0.15, { rate: 1.2 });
      if (e.type === 'scan') this.effect('log_roll', 0.35, { rate: 1.3 });
      if (e.type === 'kick') {
        this.effect('hammer_slam', 0.7, { rate: 1.4 });
        this.hiss({ time: 1.2, volume: 0.12, from: 5200, filter: 'highpass' });
      }
      if (e.type === 'check') this.check(e.bottles, e.player === human, e.whom === human);
      if (e.type === 'pass') {
        this.effect('hammer_slam', 0.45, { rate: 1.3 });
        if (e.bottles) this.effect('coins', e.player === human ? 0.9 : 0.35, { delay: 0.25 });
      }
    }
  }

  /** Kontrola: najpierw gwizdek, potem to, co było w środku. */
  private check(bottles: number, mine: boolean, robbed: boolean): void {
    const near = mine || robbed ? 1 : 0.65;
    this.effect('whistle', near * 0.7);
    this.effect('lid_block', near * 0.6, { delay: 0.45 });
    if (bottles) {
      this.effect('bottle_shake', near * 0.8, { delay: 0.55 });
      this.effect('cork_pop', near * 0.8, { delay: 0.75 });
      if (mine) this.effect('coins', 0.9, { delay: 0.95 });
      return;
    }
    this.effect('punch', near, { delay: 0.55 });
    this.effect('body_thud', near * 0.6, { delay: 0.7 });
    if (robbed) this.effect('coins', 0.9, { delay: 0.95 });
  }

  pick(): void {
    this.effect('ui_tap', 0.4);
  }

  twist(): void {
    this.effect('ui_tap', 0.18, { rate: 1.5 });
  }

  put(inside: boolean): void {
    this.effect('lid_block', inside ? 0.4 : 0.2, { rate: 1.5 });
  }

  /** Walizka z bimbrem cicho brzęczy w czasie wjazdu, ale tylko właścicielowi. */
  watch(state: SmuggleState, human: number): void {
    if (state.phase === 'scan' && ownerOf(state) === human && state.tick - state.phaseAt === 14 && bottlesOf(state.players[human]!)) this.effect('bottle_shake', 0.4);
  }

  /** Ostatnie sekundy pakowania. */
  hurry(state: SmuggleState): void {
    const left = state.phaseEndsAt - state.tick;
    if (state.phase === 'pack' && left > RULES.settleTicks && left <= 5 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) this.tick(left === TICKS_PER_SECOND);
  }
}
