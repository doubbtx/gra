import { Synth } from '../../ui/synth.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { moveOf, placesOf } from '../sim/assembly.ts';
import type { AssemblyState, GameEvent } from '../sim/types.ts';

/** Dźwięki Składania broni. Własne ręce słychać głośno, cudze ledwo, a strzały wszystkie. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_armory';
  protected override readonly ground = 'step_concrete';
  private squeak = 0;

  onEvents(events: readonly GameEvent[], human: number, state: AssemblyState): void {
    const count = state.players.length;
    const pan = (player: number) => (player === human ? 0 : (((player - human + count) % count) - count / 2) / count);
    for (const e of events) {
      const own = 'player' in e && e.player === human;
      const near = own ? 1 : 0.14;
      const at = 'player' in e ? { pan: pan(e.player) * 1.5 } : {};
      switch (e.type) {
        case 'go': this.opening(); break;
        case 'over': this.finale(placesOf(state)[human]!, count); break;
        case 'show': this.effect('paper_pull', 0.6); if (state.round) this.effect('jingle_round', 0.4); break;
        case 'build': this.effect('whistle', 0.5); break;
        case 'pick': this.effect('gun_part_pick', 0.6 * near, at); break;
        case 'drop': this.effect('gun_part_drop', 0.6 * near, at); break;
        case 'turn': if (own) this.effect('ui_tap', 0.35, { rate: 1.3 }); break;
        case 'fit': this.effect('bullet_load', 0.5 * near, at); break;
        case 'clank': this.effect('gun_wrong', 0.75 * near, at); break;
        case 'work': {
          const move = moveOf(state.parts[e.part]!);
          if (!e.good) this.effect(move === 'fist' ? 'effort' : 'gun_wrong', 0.6 * near, at);
          else if (move === 'fist') this.effect('gun_fist', 0.8 * near, at);
          else this.effect('gun_screw', 0.6 * near, at);
          break;
        }
        case 'fixed': {
          const move = moveOf(state.parts[e.part]!);
          this.effect(move === 'slide' ? 'gun_slide' : move === 'spring' ? 'gun_spring' : 'magnet_catch', 0.75 * near, at);
          break;
        }
        case 'spring': this.effect('gun_spring_fly', own || e.at === human ? 0.9 : 0.4, at); if (e.at === human) this.effect('helmet_bonk', 0.7, { delay: 0.3 }); break;
        case 'armed': this.effect('gun_done', own ? 0.9 : 0.65, at); this.effect('shift_bell', 0.35, at); break;
        case 'shot': this.effect('table_shot', 1, at); this.effect(e.hit ? 'body_thud' : 'ricochet', e.at === human ? 0.9 : 0.6, { pan: pan(e.at), delay: 0.12 }); if (e.hit) this.effect('chair_crash', 0.5, { pan: pan(e.at), delay: 0.35 }); break;
        case 'burst': this.effect('gun_burst', own ? 1 : 0.65, at); this.effect('body_thud', 0.5, { ...at, delay: 0.3 }); break;
        case 'wasted': this.effect('gun_empty', own ? 0.8 : 0.3, at); break;
        case 'slam': this.effect('table_slam', own ? 0.95 : 0.65, at); break;
        case 'flick': this.effect('magnet_clink', own || e.at === human ? 0.6 : 0.1, { ...at, rate: 2 }); break;
        case 'table': this.effect('ditch_slide', 0.7); break;
        case 'light': this.effect('lamp_off', e.on ? 0.4 : 0.8, { rate: e.on ? 1.25 : 1 }); break;
        case 'tally': this.effect('drum_roll', 0.3); break;
      }
    }
    // Ściskana sprężyna piszczy coraz wyżej.
    const { work } = state.players[human]!.bench;
    if (work && moveOf(state.parts[work.part]!) === 'spring' && work.amount - this.squeak > 0.16) {
      this.squeak = work.amount;
      this.tone({ from: 260 + work.amount * 420, to: 300 + work.amount * 460, time: 0.07, type: 'triangle', volume: 0.1 });
    }
    if (!work || work.amount < this.squeak) this.squeak = work?.amount ?? 0;
  }

  /** Ostatnie sekundy rundy i własne sekundy na strzał. */
  hurry(state: AssemblyState, human: number): void {
    if (state.phase !== 'build') return;
    const p = state.players[human]!;
    const left = state.phaseEndsAt - state.tick;
    const shot = p.armedAt >= 0 && p.spentAt < 0 && p.outAt < 0 ? p.armedAt + RULES.aim.raise + RULES.aim.ticks - state.tick : 0;
    if ((left > 0 && left <= 5 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) || (shot > 0 && shot <= 3 * TICKS_PER_SECOND && shot % TICKS_PER_SECOND === 0)) this.tick(left === TICKS_PER_SECOND || shot === TICKS_PER_SECOND);
  }
}
