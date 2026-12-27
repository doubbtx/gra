import { BOTTLES, CASE, TURNS } from '../data/rules.ts';
import { DESK } from '../data/look.ts';
import { packedOf, roomOf, settle, SLOTS, spotOf, thingOf, turnOf } from '../sim/smuggle.ts';
import type { Input, Place, SmuggleState } from '../sim/types.ts';

/** Gdzie na stole leży rzecz, której nie ma w walizce. W centymetrach, tak jak wnętrze walizki. */
export type Home = { x: number; y: number; angle: number; scale: number };
export type Held = { slot: number; x: number; y: number };

const toCase = (x: number, y: number) => ({ x: (x - DESK.case.x) * 10 + CASE.w / 2, y: (y - DESK.case.y) * 10 + CASE.h / 2 });

/** Stos leży w dwóch kolumnach po lewej, a butelki w rzędzie nad walizką. */
export function homeOf(slot: number): Home {
  if (slot < BOTTLES) {
    const { x, y, w, scale } = DESK.bottles;
    return { ...toCase(x + ((slot - (BOTTLES - 1) / 2) * w) / BOTTLES, y), angle: 0, scale };
  }
  const { x, y, w, h, scale } = DESK.heap;
  const i = slot - BOTTLES;
  const rows = Math.ceil((SLOTS - BOTTLES) / 2);
  return { ...toCase(x + ((i % 2) - 0.5) * (w / 2), y + (Math.floor(i / 2) - (rows - 1) / 2) * (h / rows)), angle: 0, scale };
}

/** Pakowanie przy tym komputerze: co gracz trzyma, gdzie co leży i co z tego trzeba jeszcze powiedzieć symulacji. */
export class Packing {
  places: Place[] = [];
  /** Od rzeczy na samym spodzie do tej na wierzchu. */
  order: number[] = [];
  held: Held | null = null;
  hover = -1;
  /** Walizka jest pełna, więc trzymana rzecz się nie zmieści. */
  full = false;
  private grip = { x: 0, y: 0 };
  private fresh = new Set<number>();
  private next = 0;
  private done = false;
  private state: SmuggleState | null = null;
  private me = 0;

  begin(state: SmuggleState, me: number): void {
    this.places = state.players[me]!.places.map((place) => ({ ...place }));
    this.order = this.places.map((_, slot) => slot);
    this.held = null;
    this.hover = -1;
    this.full = this.done = false;
    this.fresh.clear();
    this.state = state;
    this.me = me;
  }

  /** Która rzecz leży pod wskaźnikiem. Liczą się te same koła co na prześwietleniu, trochę powiększone. */
  private under(x: number, y: number): number {
    for (const slot of [...this.order].reverse()) {
      const place = this.places[slot]!;
      const home = homeOf(slot);
      const [at, scale, extra] = place.inside ? [place, 1, 0.6] : [home, home.scale, 2];
      if (thingOf(this.state!, slot).dots.some(([dx, dy, r]) => {
        const spot = spotOf({ ...at, x: 0, y: 0 }, dx * scale, dy * scale);
        const [ox, oy] = [x - at.x - spot.x, y - at.y - spot.y];
        return ox * ox + oy * oy < (r * scale + extra) ** 2;
      })) return slot;
    }
    return -1;
  }

  /** Bierze rzecz do ręki. Oddaje jej numer albo -1. */
  take(x: number, y: number): number {
    const slot = this.under(x, y);
    if (slot < 0) return slot;
    const at = this.places[slot]!.inside ? this.places[slot]! : homeOf(slot);
    this.grip = this.places[slot]!.inside ? { x: at.x - x, y: at.y - y } : { x: 0, y: 0 };
    this.held = { slot, x: x + this.grip.x, y: y + this.grip.y };
    this.order = [...this.order.filter((other) => other !== slot), slot];
    this.hover = slot;
    return slot;
  }

  move(x: number, y: number): void {
    if (!this.held) {
      this.hover = this.under(x, y);
      return;
    }
    this.held.x = x + this.grip.x;
    this.held.y = y + this.grip.y;
    this.lay();
  }

  /** Trzymana rzecz od razu leży tam, gdzie wskaźnik, więc podgląd prześwietlenia zmienia się w czasie ruchu. */
  private lay(): void {
    const { held, state } = this;
    if (!held || !state) return;
    const place = this.places[held.slot]!;
    const over = held.x > -4 && held.x < CASE.w + 4 && held.y > -4 && held.y < CASE.h + 4;
    const others = packedOf({ places: this.places }) - Number(place.inside);
    this.full = over && others >= roomOf(state.players[this.me]!);
    const inside = over && !this.full;
    Object.assign(place, { inside }, inside ? settle(thingOf(state, held.slot), held.x, held.y, place.angle) : {});
    this.fresh.add(held.slot);
  }

  /** Odkłada. Oddaje, czy rzecz została w walizce, albo null, gdy nic nie było w ręce. */
  drop(): boolean | null {
    if (!this.held) return null;
    const { slot } = this.held;
    this.lay();
    this.held = null;
    if (!this.places[slot]!.inside) this.places[slot]!.angle = 0;
    return this.places[slot]!.inside;
  }

  /** Obraca to, co w ręce, albo to, co leży w walizce pod wskaźnikiem. */
  turn(steps: number): boolean {
    const slot = this.held?.slot ?? this.hover;
    const place = this.places[slot];
    if (!place || !this.state || !(this.held || place.inside)) return false;
    place.angle = (place.angle + steps + TURNS) % TURNS;
    if (this.held) this.lay();
    else Object.assign(place, settle(thingOf(this.state, slot), place.x, place.y, place.angle));
    this.fresh.add(slot);
    return true;
  }

  ready(): void {
    this.done = true;
  }

  /** Najpierw to, co się właśnie zmieniło, a potem wszystko w kółko, na wypadek zgubionej wiadomości. */
  read(state: SmuggleState): Partial<Input> {
    const [first] = this.fresh;
    const slot = first ?? (this.next = (this.next + 1) % this.places.length);
    this.fresh.delete(slot);
    const { inside, x, y, angle } = this.places[slot]!;
    // Gotowość idzie dopiero wtedy, gdy nie ma już nic świeżego do powiedzenia.
    const ready = this.done && !this.fresh.size && !state.players[this.me]!.ready;
    return { turn: turnOf(state), slot, x, y, angle, inside, place: true, ready };
  }
}
