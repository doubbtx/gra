import { duration, isGesture, type Signal } from '../src/online/reactions.ts';
import type { Room, Seat } from '../src/net/room.ts';

/** Osobny kanał ozdobny. Starsza strona może dalej grać z tym serwerem i na odwrót. */
export class Relay {
  private readonly until = new WeakMap<Seat, number>();
  readonly listeners = new WeakMap<NonNullable<Seat['send']>, (message: Signal) => void>();

  receive(room: Room, seat: Seat, sender: Seat['send'], gesture: unknown, now: number): void {
    if (!sender || sender !== seat.send || !isGesture(gesture)) return;
    if (room.stage !== 'lobby' && room.stage !== 'result') return;
    const player = room.seats.indexOf(seat);
    if (player < 0 || now < (this.until.get(seat) ?? 0)) return;
    this.until.set(seat, now + duration(gesture));
    for (const other of room.seats) {
      if (other !== seat && other.send) this.listeners.get(other.send)?.({ t: 'reaction', player, gesture });
    }
  }
}
