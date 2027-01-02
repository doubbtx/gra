import { Synth } from '../../ui/synth.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { ministerAt } from '../sim/crowd.ts';
import { isJailed, isOnStreet } from '../sim/shots.ts';
import type { GameEvent, VipState } from '../sim/types.ts';
import { placesOf } from '../sim/vip.ts';

/** Tyle ticków tłum panikuje po strzale albo wybuchu. */
const PANIC = 5 * TICKS_PER_SECOND;

/** Dźwięki Zamachu. Co się dzieje daleko, to słychać ciszej i z tej strony, z której się dzieje. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_square';
  protected override readonly music = 'music_sneak';
  protected override readonly ground = 'step_concrete';
  private stride = 0;
  /** Do tego ticku tłum biega i krzyczy. */
  private panic = 0;

  onEvents(events: readonly GameEvent[], human: number, state: VipState, yaw: number): void {
    const ear = state.players[human]!;
    const from = (x: number, y: number) => {
      const [dx, dy] = [x - ear.x, y - ear.y];
      const far = Math.hypot(dx, dy);
      return { far, near: 1 / (1 + far * 0.11), pan: far < 1 ? 0 : Math.max(-0.8, Math.min(0.8, ((-dx * Math.cos(yaw) + dy * Math.sin(yaw)) / far) * 0.8)) };
    };
    const m = ministerAt(state);
    for (const e of events) {
      const at = 'x' in e ? e : e.type === 'saved' ? state.players[e.by]! : e.type === 'hit' ? m : 'player' in e ? state.players[e.player]! : m;
      const { near, pan, far } = from(at.x, at.y);
      const own = 'player' in e && e.player === human;
      switch (e.type) {
        case 'go': this.opening(); break;
        case 'over': this.finale(placesOf(state)[human]!, state.players.length); break;
        case 'plan': if (e.round) this.effect('jingle_round', 0.45); break;
        case 'placed': if (own) this.effect('ui_tap', 0.6); break;
        case 'arrive': this.effect('vip_car', 0.8); this.effect('minister_brass', 0.7, { delay: 1.4 }); break;
        case 'greet': this.effect('crowd_laugh', 0.3 * near, { pan }); break;
        case 'scope': if (own) this.effect('vip_scope', 0.6); break;
        case 'raise':
          this.effect('vip_gun_out', (own ? 0.8 : 0.9) * near, { pan });
          if (ear.guard && far < RULES.alarm) this.effect('crowd_gasp', 0.5, { pan });
          break;
        case 'hide': if (own) this.effect('vip_gun_in', 0.7); break;
        case 'shot':
          if (!e.rifle) this.effect('vip_shot', own ? 0.9 : 0.35 + 0.6 * near, { pan });
          else if (own) {
            this.effect('sniper_shot', 0.9);
            this.effect('sniper_bolt', 0.6, { delay: 0.7 });
          } else this.effect(far < 14 ? 'sniper_shot' : 'sniper_shot_far', 0.45 + 0.4 * near, { pan });
          if (e.target === 'wall') this.effect('ricochet', 0.5 * from(e.to.x, e.to.y).near, { pan: from(e.to.x, e.to.y).pan });
          this.effect('vip_panic', 0.45, { delay: 0.25 });
          this.panic = state.tick + PANIC;
          break;
        case 'hit':
          this.effect('body_fall', 0.4 + 0.5 * near, { pan, delay: 0.25 });
          // Klapa studzienki: raz, gdy minister w niej znika, i drugi raz, gdy wychodzi sobowtór.
          this.effect('vip_lid', 0.3 + 0.5 * near, { pan, delay: 0.95 });
          this.effect('vip_lid', 0.3 + 0.5 * near, { pan, delay: 2, rate: 1.1 });
          if (e.left > 0) this.effect('vip_double', 0.5, { delay: 2.5 });
          break;
        case 'saved': this.effect('vip_shield', 0.9 * near, { pan }); this.effect('relief', 0.6 * near, { pan, delay: 0.3 }); break;
        case 'killed': this.grunt(e.whom, 'hit', 0.9 * near, pan); this.effect('body_fall', 0.9 * near, { pan, delay: e.whom === human ? 0 : 0.5 }); break;
        case 'civil': this.effect('body_fall', 0.8 * near, { pan, delay: 0.3 }); this.effect('crowd_gasp', 0.6 * near, { pan, delay: 0.15 }); break;
        case 'drop': if (own) this.effect('vip_case', 0.8); break;
        case 'pick': if (own) this.effect('crate_pick', 0.6); break;
        case 'box': if (own) this.effect('hat_pick', 0.6); break;
        case 'fire':
          if (own) this.effect('detonator', 0.8);
          for (let i = 0; i < 4; i++) this.effect('tick_last', 0.7 * near, { pan, delay: i * 0.1, rate: 1.5 + i * 0.2 });
          break;
        case 'blast': this.effect('vip_blast', 0.5 + 0.5 * near, { pan }); this.effect('vip_panic', 0.55, { delay: 0.3 }); this.panic = state.tick + PANIC; break;
        case 'carried': if (e.by >= 0) this.effect('vip_defuse', 0.9 * near, { pan }); this.effect(e.by >= 0 ? 'relief' : 'pack_soft', 0.6 * near, { pan, delay: 0.2 }); break;
        case 'lunge': this.whoosh(0.7 * near, pan); break;
        case 'push': this.grunt(e.player, 'effort', 0.7 * near, pan); this.effect('guard_tackle', 0.9 * near, { pan }); this.effect('crowd_gasp', 0.5 * near, { pan, delay: 0.1 }); break;
        case 'check': this.effect('vip_papers', (own ? 0.7 : 0.8) * near, { pan }); break;
        case 'papers': this.effect('vip_clean', 0.6 * near, { pan }); break;
        case 'caught': this.grunt(e.whom, 'anger', 0.8 * near, pan); this.effect('vip_grab', (e.whom === human ? 1 : 0.9) * near, { pan }); this.effect('vip_cuffs', 0.8 * near, { pan, delay: 0.5 }); break;
        case 'wrong': this.effect('vip_grab', 0.7 * near, { pan }); this.effect('vip_wrong', 0.7 * near, { pan, delay: 0.3 }); break;
        case 'stairs':
          // Kto siedzi na górze, ten słyszy drzwi i buty na schodach.
          if (own || (ear.window >= 0 && ear.house === e.house)) {
            this.effect('depot_door', own ? 0.5 : 0.9);
            for (let i = 0; i < 6; i++) this.effect('step_concrete', own ? 0.3 : 0.6, { delay: 0.4 + i * 0.26 });
          }
          break;
        case 'arrived': if (own) this.effect(ear.window >= 0 ? 'curtain_open' : 'depot_door', 0.5); break;
        case 'clue': if (ear.guard && ear.hunt === e.player) this.effect('vip_wanted', 0.7); break;
        case 'full': if (own) this.effect('vip_full', 0.7); break;
        case 'mark': if (ear.guard) this.effect('guard_radio', own ? 0.55 : 0.4); break;
        case 'back': if (own) this.effect('whistle', 0.35); break;
        case 'ribbon': this.effect('ribbon_cut', 0.9); this.effect('minister_brass', e.clean ? 0.8 : 0.4, { delay: 0.35 }); break;
        case 'enough': this.effect('crowd_laugh', 0.7); break;
        case 'tally': this.effect('drum_roll', 0.25); break;
      }
    }
  }

  /** Własne kroki, i tykanie w kartonie obok. */
  walk(state: VipState, human: number): void {
    if (state.phase !== 'play') return;
    if (state.tick < this.panic && state.tick > this.panic - PANIC) this.hum('panika', 'vip_panic', 0.3 * Math.min(1, (this.panic - state.tick) / 120));
    const p = state.players[human]!;
    if (isJailed(state, p)) return;
    if (p.guard && isOnStreet(state, p)) {
      const gaps = state.boxes.filter((b) => b.by >= 0).map((b) => Math.hypot(b.x - p.x, b.y - p.y));
      const gap = Math.min(99, ...gaps) / (RULES.bomb.ticking * 1.5);
      if (gap < 1) this.hum('karton', 'bomb_tick', 0.15 + 0.55 * (1 - gap), 1.3);
    }
    const speed = Math.hypot(p.vx, p.vy);
    if (speed < 0.5 || p.lungeAt >= 0) return;
    this.stride += speed / TICKS_PER_SECOND;
    if (this.stride < (speed > RULES.walk * 1.4 ? 1.15 : 0.72)) return;
    this.stride = 0;
    this.step(speed > RULES.walk * 1.4 ? 0.3 : 0.16, 0, human);
  }
}
