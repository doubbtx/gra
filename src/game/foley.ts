import { Synth } from '../ui/synth.ts';
import type { BOMB } from '../bomb/sim/online.ts';
import type { LIAR } from '../liar/sim/online.ts';
import type { PLANES } from '../planes/sim/online.ts';
import type { Match } from '../net/board.ts';
type Bomb = ReturnType<typeof BOMB.create>;
type Liar = ReturnType<typeof LIAR.create>;
type Flight = ReturnType<typeof PLANES.create>;
export class Foley extends Synth {
  private key: string;
  private last = '';
  private fast = false;
  private hp: number[] = [];
  private fall = 0;
  private previous = -1;
  constructor(key: string) {
    super();
    this.key = key;
    this.scene = key === 'liar' ? 'amb_canteen' : key === 'planes' ? 'amb_sky' : 'amb_store';
  }
  reset() {
    this.last = '';
    this.fast = false;
    this.hp = [];
    this.fall = 0;
    this.previous = -1;
  }
  onEvents(events: Match['events'], h: number, state: Match) {
    if (this.key === 'bomb') {
      const s = state as Bomb,
        p = s.players[h]!;
      if (!p.boom && !p.done) this.hum('zegar', 'bomb_tick', 0.19, p.fast ? 1.8 : 1);
      if (p.fast && !this.fast) this.effect('clock_push', 0.75);
      this.fast = !!p.fast;
      const now = [p.manual, p.progress, p.hits, p.falls].join();
      if (this.last && this.last !== now) {
        if (this.last.startsWith(String(!p.manual))) this.effect('page_turn', 0.7);
        else
          this.effect(
            (['wire_cut', 'dial_click', 'button_push', 'button_push', 'dial_click', 'dial_click'] as const)[
              s.modules[Number(this.last.split(',')[2])]?.kind ?? 2
            ]!,
            0.65,
          );
      }
      this.last = now;
      for (const e of events)
        if (e.player === h) this.effect(e.type === 'hit' ? 'bomb_blast' : e.type === 'ok' ? 'part_safe' : 'part_wrong', 0.75);
        else if (e.type === 'hit') this.effect('bomb_blast', 0.2);
    } else if (this.key === 'liar') {
      const s = state as Liar,
        elapsed = s.tick - s.phaseEndsAt + 300;
      if (s.phase !== this.last) {
        if (s.phase === 'play' && !this.effect('card_deal', 0.65) && s.tick < 90) return;
        if (s.phase === 'vote') this.effect('revolver_spin', 0.5);
        if (s.phase === 'show' && s.players.some((p) => p.accuse >= 0)) this.effect('liar_slam', 0.7);
        this.last = s.phase;
      }
      if (s.phase === 'show') {
        for (let i = 0; i < s.players.length; i++)
          if (this.previous <= i * 30 && elapsed > i * 30 && s.players.some((p) => p.accuse === i)) {
            this.effect('card_flip', 0.65);
            this.effect('revolver_cock', 0.55, { delay: 0.09 });
          }
      }
      this.previous = elapsed;
      for (const e of events) {
        if (e.type === 'hit') this.effect('shot', 0.75, { delay: 0.27 });
        if (e.type === 'bad') {
          this.effect('revolver_click', 0.68, { delay: 0.27 });
          if (e.player === h) this.effect('relief', 0.65, { delay: 0.48 });
        }
        if (e.player === h && e.type === 'card') this.effect(s.phase === 'vote' ? 'liar_slam' : 'card_place', 0.5);
      }
    } else {
      const p = (state as Flight).players[h]!;
      if (p.fall > 180) this.hum('lot', 'plane_dive', 0.47);
      else if (!p.fall && p.hp[0]) this.hum('lot', 'biplane', 0.29, 0.65 + p.speed * 0.26);
      if (this.fall > 180 && p.fall <= 180) this.effect('plane_crash', 0.8);
      this.fall = p.fall;
      p.hp.forEach((value, i) => {
        if (value < this.hp[i]!) {
          this.effect('canvas_hit', 0.62);
          if (i === 0) this.effect('biplane_cough', 0.65);
          if (i === 2 || i === 3) this.effect(value ? 'wing_crack' : 'wing_off', 0.7);
        }
      });
      this.hp = p.hp.slice();
      for (const e of events) if (e.player === h && e.type === 'hit' && !p.fall && state.tick % 18 === 0) this.effect('plane_gun', 0.5);
    }
  }
}
