import { Synth } from '../../ui/synth.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { ministerAt } from '../sim/crowd.ts';
import type { GameEvent, VipState } from '../sim/types.ts';
import { placesOf } from '../sim/vip.ts';

/** Dźwięki VIP-a. Co się dzieje daleko, to słychać ciszej i z tej strony, z której się dzieje. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_square';
  protected override readonly ground = 'step_concrete';
  private stride = 0;

  onEvents(events: readonly GameEvent[], human: number, state: VipState, yaw: number): void {
    const ear = state.players[human]!;
    const from = (x: number, y: number) => {
      const [dx, dy] = [x - ear.x, y - ear.y];
      const far = Math.hypot(dx, dy);
      return { near: 1 / (1 + far * 0.11), pan: far < 1 ? 0 : Math.max(-0.8, Math.min(0.8, ((-dx * Math.cos(yaw) + dy * Math.sin(yaw)) / far) * 0.8)) };
    };
    const m = ministerAt(state);
    for (const e of events) {
      const at = 'x' in e ? e : e.type === 'saved' ? state.players[e.by]! : 'player' in e ? state.players[e.player]! : m;
      const { near, pan } = from(at.x, at.y);
      const own = 'player' in e && e.player === human;
      switch (e.type) {
        case 'go': this.opening(); break;
        case 'over': this.finale(placesOf(state)[human]!, state.players.length); break;
        case 'plan': if (e.round) this.effect('jingle_round', 0.45); break;
        case 'placed': if (own) this.effect('ui_tap', 0.6); break;
        case 'arrive': this.effect('minister_brass', 0.75); break;
        case 'greet': this.effect('crowd_laugh', 0.3 * near, { pan }); break;
        case 'raise':
          this.effect('cake_out', (own ? 0.8 : 0.9) * near, { pan });
          if (ear.guard && Math.hypot(at.x - ear.x, at.y - ear.y) < RULES.alarm) this.effect('crowd_gasp', 0.5, { pan });
          break;
        case 'throw': this.effect('cake_throw', 0.8 * near, { pan }); break;
        case 'splat': this.effect('cake_splat', own ? 1 : 0.55 + 0.4 * near, { pan }); this.effect('crowd_gasp', 0.7, { delay: 0.12 }); this.effect('crowd_laugh', 0.55, { delay: 1.1 }); break;
        case 'miss': this.effect('cake_splat', 0.8 * near, { pan }); if (e.who >= 0) this.effect('crowd_laugh', 0.4 * near, { pan, delay: 0.4 }); break;
        case 'saved': this.effect('cake_splat', (e.by === human ? 1 : 0.9) * near, { pan }); this.effect('crowd_gasp', 0.5 * near, { pan, delay: 0.1 }); break;
        case 'lunge': this.whoosh(0.7 * near, pan); break;
        case 'caught': this.effect('guard_tackle', (e.whom === human ? 1 : 0.9) * near, { pan }); break;
        case 'wrong': this.effect('guard_tackle', 0.7 * near, { pan }); this.effect('crowd_gasp', 0.45 * near, { pan, delay: 0.25 }); break;
        case 'plant':
          if (own) this.effect('cake_out', 0.6);
          // Podrzucony tort brzmi dla obstawy tak samo jak prawdziwy.
          if (ear.guard && Math.hypot(at.x - ear.x, at.y - ear.y) < RULES.alarm) this.effect('crowd_gasp', 0.5, { pan });
          break;
        case 'dress': if (own) this.effect('cloth_rip', 0.35); break;
        case 'dressed': if (own) this.effect('hat_pick', 0.7); break;
        case 'clue': if (ear.guard && ear.hunt === e.player) this.effect('guard_radio', 0.6); break;
        case 'mark': if (ear.guard) this.effect('guard_radio', own ? 0.55 : 0.4); break;
        case 'back': if (own) this.effect('whistle', 0.35); break;
        case 'refill': if (own) this.effect('cake_out', 0.5, { rate: 0.85 }); break;
        case 'ribbon': this.effect('ribbon_cut', 0.9); this.effect('minister_brass', e.clean ? 0.8 : 0.4, { delay: 0.35 }); break;
        case 'enough': this.effect('crowd_laugh', 0.7); break;
        case 'tally': this.effect('drum_roll', 0.25); break;
      }
    }
  }

  /** Własne kroki i ostatnie sekundy ustawiania się. */
  walk(state: VipState, human: number): void {
    const left = state.phaseEndsAt - state.tick;
    if (state.phase === 'plan' && left > 0 && left <= 3 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) this.tick(left === TICKS_PER_SECOND);
    if (state.phase !== 'play') return;
    const p = state.players[human]!;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed < 0.5 || p.lungeAt >= 0) return;
    this.stride += speed / TICKS_PER_SECOND;
    if (this.stride < (speed > RULES.walk * 1.4 ? 1.15 : 0.72)) return;
    this.stride = 0;
    this.step(speed > RULES.walk * 1.4 ? 0.3 : 0.16, 0, human);
  }
}
