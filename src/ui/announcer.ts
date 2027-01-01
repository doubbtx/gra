import { recorded } from '../data/clips.ts';
import { NARRATOR, NARRATOR_LINES, type Announcement } from '../data/narrator.ts';
import type { Synth } from './synth.ts';

/** Tyle milisekund mija między zwykłymi komunikatami. Początek, koniec i ostatnie sekundy nie czekają. */
const QUIET_MS = 16_000;
const URGENT: ReadonlySet<Announcement> = new Set(['start', 'oneBullet', 'ball', 'range', 'gnome', 'dictation', 'sentence', 'blank', 'exam', 'examLast', 'crew', 'crewSwap', 'smuggle', 'smuggleLast', 'enigma', 'enigmaLast', 'rearm', 'assembly', 'assemblyLast', 'vip', 'vipSwap', 'workshop', 'workshopOut', 'lastSeconds', 'lastRun', 'nobody', 'end']);
/** Wspólne dla mapy i wszystkich minigier, żeby po powrocie na mapę nie mówiła tego samego. */
const REMEMBERED = 9;
const recent: string[] = [];

/** Pani Halinka z kadr: co i kiedy ogłasza. Nikomu nie wchodzi w słowo, a w menu milczy, bo nikt jej nie woła. */
export class Announcer {
  private readonly play: (line: string) => boolean;
  private spokeAt = -Infinity;
  private leader = -1;
  private me = -1;
  private sound: Pick<Synth, 'effect'> | null = null;

  /** `play` puszcza kwestię i mówi, czy się udało. */
  constructor(play: (line: string) => boolean) {
    this.play = play;
  }

  /** Nowa partia. `me` to gracz przy tym komputerze: słyszy, gdy wychodzi na prowadzenie i gdy je traci. */
  reset(me = -1, sound: Pick<Synth, 'effect'> | null = null): void {
    this.me = me;
    this.sound = sound;
    this.leader = -1;
    this.spokeAt = -Infinity;
  }

  /** Kilka chwil naraz łączy ich kwestie w jedną pulę. Oddaje, czy coś powiedziała. */
  say(...moments: Announcement[]): boolean {
    const now = performance.now();
    if (now - this.spokeAt < QUIET_MS && !moments.some((moment) => URGENT.has(moment))) return false;
    const fresh = recorded(NARRATOR, moments.flatMap((moment) => NARRATOR_LINES[moment])).filter((line) => !recent.includes(line));
    const line = fresh[Math.floor(Math.random() * fresh.length)];
    if (!line || !this.play(line)) return false;
    recent.push(line);
    if (recent.length > REMEMBERED) recent.shift();
    this.spokeAt = now;
    return true;
  }

  leads(player: number): boolean {
    return this.leader === player;
  }

  /** Do wywołania po każdym ticku. Ogłasza, gdy ktoś sam wychodzi na prowadzenie przed kogoś innego. */
  watch(points: readonly number[]): void {
    const best = Math.max(...points);
    const first = points.indexOf(best);
    if (best <= 0 || first === this.leader || points.lastIndexOf(best) !== first) return;
    if (this.leader >= 0) this.say('lead');
    if (first === this.me) this.sound?.effect('cue_lead', 0.5);
    else if (this.leader === this.me) this.sound?.effect('cue_lead_lost', 0.5);
    this.leader = first;
  }
}
