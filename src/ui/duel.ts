import { GENERALS } from '../data/generals.ts';
import { plain } from './plain.ts';

type Fighter = { hp: number; by: number; byAt: number };
type Loss = { by: number; sum: number; at: number };

/** Tyle milisekund pamięta się, kto bije mnie i kogo biję ja. */
const STRIKES = 1500;
const FIGHTS = 2600;
const STAYS = 1700;

/** Porządek w tłoku: z kim się bijesz, kto bije Ciebie i ile Cię to kosztuje. Czyta tylko stan, więc działa też po powrocie do pokoju. */
export class Duel {
  private hp = 0;
  private log: Loss[] = [];
  private mine = new Map<number, number>();

  reset(): void {
    this.hp = 0;
    this.log = [];
    this.mine.clear();
  }

  /** Do wywołania w każdej klatce. */
  watch(players: readonly Fighter[], human: number, tick: number, now: number): void {
    const me = players[human]!;
    const lost = this.hp - me.hp;
    this.hp = me.hp;
    if (lost > 0.05) {
      // Ogień i ściany nie mają sprawcy, chyba że ktoś dopiero co trafił.
      const by = tick - me.byAt < 12 ? me.by : -1;
      const old = this.log.find((one) => one.by === by && now - one.at < STRIKES);
      if (old) Object.assign(old, { sum: old.sum + lost, at: now });
      else this.log.push({ by, sum: lost, at: now });
    }
    this.log = this.log.filter((one) => now - one.at < STAYS);
    players.forEach((p, id) => {
      if (id !== human && p.by === human && tick - p.byAt < 6) this.mine.set(id, now);
    });
  }

  /** Czy ten ktoś właśnie mnie bije. */
  strikes(id: number, now: number): boolean {
    return this.log.some((one) => one.by === id && now - one.at < STRIKES);
  }

  /** Czy go właśnie biję. */
  fights(id: number, now: number): boolean {
    return now - (this.mine.get(id) ?? -Infinity) < FIGHTS;
  }

  /** „−38 Guzik” nad własnym życiem: najwyżej trzy wiersze, najnowszy na dole. */
  losses(cast: readonly number[]): string {
    return [...this.log].sort((a, b) => a.at - b.at).slice(-3).filter((one) => one.sum >= 1).map(({ by, sum }) => `<p><b>−${Math.round(sum)}</b>${by < 0 ? '' : plain(GENERALS[cast[by]!]!.name)}</p>`).join('');
  }
}

/** Ile brakuje do osoby przed Tobą. Prowadzący widzi, ile ma zapasu. */
export function chase(places: readonly number[], points: readonly number[], cast: readonly number[], human: number): string {
  const name = (id: number) => GENERALS[cast[id]!]!.name;
  const own = points[human]!;
  const others = points.map((n, id) => ({ id, n, place: places[id]! })).filter(({ id }) => id !== human);
  const even = others.find(({ n }) => n === own);
  const ahead = others.filter(({ n }) => n > own).sort((a, b) => a.n - b.n || b.place - a.place)[0];
  if (ahead) return `Przed Tobą ${name(ahead.id)}. Brakuje ${ahead.n - own} pkt`;
  if (even) return `Prowadzisz, ale tyle samo ma ${name(even.id)}`;
  const behind = others.sort((a, b) => b.n - a.n)[0];
  return behind ? `Prowadzisz. ${name(behind.id)} ma ${own - behind.n} pkt mniej` : '';
}
