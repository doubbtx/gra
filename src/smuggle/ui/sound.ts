import { Synth } from '../../ui/synth.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import type { Stuff } from '../data/things.ts';
import { bottlesOf, ownerOf, placesOf } from '../sim/smuggle.ts';
import type { GameEvent, SmuggleState } from '../sim/types.ts';

/** Dźwięki Przemytu. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_customs';
  protected override readonly ground = 'step_concrete';

  onEvents(events: readonly GameEvent[], human: number, state: SmuggleState): void {
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'pack' && e.round) this.effect('jingle_round', 0.5);
      if (e.type === 'ready') this.effect('case_close', e.player === human ? 0.7 : 0.18);
      if (e.type === 'scan') {
        this.effect('belt_start', 0.4);
        this.effect('xray_scan', 0.45, { delay: 0.35 });
        this.effect('case_rattle', 0.35, { delay: 0.8 });
      }
      if (e.type === 'kick') {
        this.effect('hammer_slam', 0.7, { rate: 1.4 });
        this.hiss({ time: 1.2, volume: 0.12, from: 5200, filter: 'highpass' });
      }
      if (e.type === 'check') this.check(e.bottles, e.player === human, e.whom === human);
      if (e.type === 'pass') {
        this.effect('customs_stamp', 0.7);
        if (e.bottles) this.effect('coins', e.player === human ? 0.9 : 0.35, { delay: 0.25 });
      }
    }
  }

  /** Kontrola: najpierw dzwonek, potem to, co było w środku: butelki albo rękawica na sprężynie. */
  private check(bottles: number, mine: boolean, robbed: boolean): void {
    const near = mine || robbed ? 1 : 0.65;
    this.effect('control_bell', near * 0.8);
    this.effect('case_open', near * 0.7, { delay: 0.45 });
    if (bottles) {
      this.effect('bottles_found', near * 0.9, { delay: 0.6 });
      if (mine) this.effect('coins', 0.9, { delay: 0.95 });
      return;
    }
    this.effect('glove_spring', near, { delay: 0.55 });
    if (robbed) this.effect('coins', 0.9, { delay: 0.95 });
  }

  pick(): void {
    this.effect('ui_tap', 0.4);
  }

  twist(): void {
    this.effect('ui_tap', 0.18, { rate: 1.5 });
  }

  put(inside: boolean, stuff: Stuff): void {
    this.effect(({ glass: 'pack_bottle', metal: 'pack_hard', soft: 'pack_soft' } as const)[stuff], inside ? 0.6 : 0.3);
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
