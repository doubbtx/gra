import type { Flash, FogState, Point } from '../sim/types.ts';
import { far, isUp, soundOf } from '../sim/fog.ts';

/** Błysk tak, jak go widzi gracz: kierunek od razu, a odległość dopiero wtedy, gdy dojdzie huk. */
export type Mark = {
  id: number;
  kind: Flash['kind'];
  at: number;
  /** W którą stronę od własnego działa błysnęło. */
  way: Point;
  /** Odległość w kratkach, czyli tyle sekund leci huk. */
  d: number;
  /** Tick, w którym doszedł huk. 0, gdy jeszcze idzie. */
  heard: number;
  /** Miejsce kichnięcia. Przy strzale i petardzie nikt go nie zna. */
  spot: Point | null;
};
/** Jak długo na mapie stoi kichnięcie. Po strzale nie zostaje nic: kto nie policzył, ten nie wie. */
const KEEP = 5 * 60;

/** Pilnuje, który huk kiedy dochodzi. Korzystają z tego dźwięk, żar na horyzoncie i mapa. */
export class Ears {
  marks: Mark[] = [];
  /** Kiedy ostatnio huknęło i jak blisko, od 0 do 1. */
  boom = { at: -999, near: 0 };
  private last = 0;
  /** Huki, które doszły w tym ticku. */
  fresh: Mark[] = [];

  reset(): void {
    Object.assign(this, { marks: [], fresh: [], boom: { at: -999, near: 0 }, last: 0 });
  }

  tick(state: FogState, human: number): void {
    const me = state.players[human]!;
    const { tick } = state;
    this.fresh = [];
    if (!isUp(me)) this.marks = [];
    for (const flash of state.flashes) {
      if (flash.id <= this.last) continue;
      this.last = flash.id;
      if (flash.by === human || !isUp(me)) continue;
      const to = flash.kind === 'sneeze' ? flash : { x: flash.glowX, y: flash.glowY };
      const long = far(to, me) || 1;
      const d = far(flash, me);
      this.marks.push({ id: flash.id, kind: flash.kind, at: flash.at, way: { x: (to.x - me.x) / long, y: (to.y - me.y) / long }, d, heard: flash.kind === 'sneeze' ? flash.at : 0, spot: flash.kind === 'sneeze' ? { x: flash.x, y: flash.y } : null });
    }
    for (const mark of this.marks) {
      if (mark.heard || tick - mark.at < soundOf(mark.d)) continue;
      mark.heard = tick;
      this.fresh.push(mark);
      this.boom = { at: tick, near: Math.max(0.1, 1 - mark.d / 9) };
    }
    this.marks = this.marks.filter((mark) => !mark.heard || tick - mark.heard < KEEP);
  }
}
