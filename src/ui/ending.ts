import type { Announcer } from './announcer.ts';
import type { Synth } from './synth.ts';

type EndingSound = Pick<Synth, 'countdown' | 'count' | 'warning' | 'timeUp'>;

const SECOND = 60;
/** Ostrzeżenie przed końcem. Tyle samo mówi nagrana pani Halinka. */
const WARNING = 20;
/** Krótsze zegary, na przykład czas na odpowiedź, tylko się odlicza. */
const LONG = 35;
const SHORT = 8;

/** Od ilu sekund odlicza się na głos, gdy cały zegar trwa `whole` ticków. */
export const countFrom = (whole: number): number => (whole >= LONG * SECOND ? 10 : whole >= SHORT * SECOND ? 5 : 3);

/** „Została 1 sekunda”, „Zostały 3 sekundy”, „Zostało 20 sekund”. */
export function leftText(n: number): string {
  if (n === 1) return 'Została 1 sekunda';
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);
  return few ? `Zostały ${n} sekundy` : `Zostało ${n} sekund`;
}

/** Zegar jednej fazy: ile ticków zostało, ile miała cała i czy po niej kończy się już minigra. */
export type Clock = { left: number; whole: number; last?: boolean };

/**
 * Wspólny koniec czasu we wszystkich minigrach: ostrzeżenie na 20 sekund przed końcem, a potem duże cyfry i tykanie.
 * Minigra podaje w każdym ticku swój zegar albo null, gdy teraz nic się nie kończy.
 */
export class Ending {
  private readonly root = document.createElement('div');
  private readonly digits = document.createElement('b');
  private readonly note = document.createElement('span');
  private readonly sound: EndingSound;
  private readonly announcer: Pick<Announcer, 'say'>;
  private shown = 0;
  private warned = true;
  /** Czy po tym zegarze kończy się minigra i czy jest na tyle długi, że Halinka liczy na głos. */
  private final = false;
  private timer = 0;

  constructor(ui: HTMLElement, sound: EndingSound, announcer: Pick<Announcer, 'say'>) {
    this.sound = sound;
    this.announcer = announcer;
    this.root.className = 'ending';
    this.root.append(this.digits, this.note);
    // Nad napisami z gry, ale pod kartą pauzy i wyników.
    ui.insertBefore(this.root, ui.querySelector(':scope > .panel'));
  }

  /** Nowa partia albo powrót do menu. */
  reset(): void {
    this.warned = true;
    this.count(0);
    this.warn('');
  }

  /** Do wywołania po każdym ticku, w którym gra człowiek. */
  watch(clock: Clock | null): void {
    const seconds = clock ? Math.ceil(clock.left / SECOND) : 0;
    if (!clock || seconds <= 0) {
      // Gwizdek tylko wtedy, gdy czas naprawdę doszedł do zera, a nie gdy ktoś skończył wcześniej.
      if (this.shown === 1) {
        this.sound.timeUp();
        if (this.final) this.announcer.say('timeUp');
      }
      return this.count(0);
    }
    const from = countFrom(clock.whole);
    this.final = Boolean(clock.last) && clock.whole >= LONG * SECOND;
    if (clock.whole >= LONG * SECOND) {
      if (seconds > WARNING) this.warned = false;
      else if (!this.warned) {
        this.warned = true;
        // Gdy ktoś skończy przed czasem, zegar potrafi przeskoczyć od razu na ostatnie sekundy.
        if (seconds > from) {
          this.warn(leftText(seconds));
          const spoken = seconds === WARNING && this.announcer.say(clock.last ? 'lastSeconds' : 'roundSeconds');
          if (!spoken) this.sound.warning();
        }
      }
    }
    this.count(seconds <= from ? seconds : 0);
  }

  private count(seconds: number): void {
    if (seconds === this.shown) return;
    this.shown = seconds;
    this.digits.textContent = seconds ? String(seconds) : '';
    this.digits.className = seconds > 5 ? 'soft' : '';
    if (!seconds) return;
    this.warn('');
    void this.digits.offsetWidth;
    this.digits.classList.add('thump');
    this.sound.countdown(seconds);
    if (this.final) this.sound.count(seconds);
  }

  private warn(text: string): void {
    this.note.textContent = text;
    clearTimeout(this.timer);
    if (text) this.timer = window.setTimeout(() => this.warn(''), 3500);
  }
}
