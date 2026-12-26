import { recorded } from '../data/clips.ts';
import { voiceOf, type General } from '../data/generals.ts';

/** Generałowie odzywają się tylko w przełomowych chwilach. Tyle milisekund ciszy mija między jedną kwestią a drugą, kogokolwiek. */
export const QUIET_MS = 8000;
/** Tyle ostatnich kwestii nie może się powtórzyć. */
const REMEMBERED = 14;
/** Jak często generał zaczyna od wspólnej kwestii, a nie od własnej. */
const COMMON_CHANCE = 0.4;

/** Wybiera, co generał powie. Pamięta, kiedy ktoś się ostatnio odezwał i co już było. Kwestie tylko słychać, na ekranie ich nie ma. */
export class Talk {
  private readonly recent: string[] = [];
  private spokeAt = -Infinity;

  /** Następny może się odezwać od razu. */
  reset(): void {
    this.spokeAt = -Infinity;
  }

  busy(now: number): boolean {
    return now - this.spokeAt < QUIET_MS;
  }

  /** Nagrana kwestia, której dawno nie było. Null, gdy takiej nie ma: lepiej zmilczeć niż powtórzyć żart sprzed chwili. */
  pick(general: General, own: readonly string[], common: readonly string[], now: number): string | null {
    const lists = [own, common].map((list) => recorded(voiceOf(general), list).filter((line) => !this.recent.includes(line)));
    if (Math.random() < COMMON_CHANCE) lists.reverse();
    const fresh = lists.find((list) => list.length);
    if (!fresh) return null;
    const line = fresh[Math.floor(Math.random() * fresh.length)]!;
    this.recent.push(line);
    if (this.recent.length > REMEMBERED) this.recent.shift();
    this.spokeAt = now;
    return line;
  }
}
