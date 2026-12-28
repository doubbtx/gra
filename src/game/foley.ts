import { Synth } from '../ui/synth.ts';
import type { BOMB } from '../bomb/sim/online.ts';
import type { Match } from '../net/board.ts';
type Bomb = ReturnType<typeof BOMB.create>;
export class Foley extends Synth {
  private key: string;
  private last = '';
  private fast = false;
  constructor(key: string) {
    super();
    this.key = key;
    this.scene = 'amb_store';
  }
  reset() {
    this.last = '';
    this.fast = false;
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
    }
  }
}
