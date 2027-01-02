import type { MinigameKey } from '../campaign/data/minigames.ts';
import type { Twist } from '../campaign/data/twists.ts';
import { track } from '../results/track.ts';
import { showRecord } from '../ui/awards.ts';
import type { MinigameResult } from '../campaign/sim/types.ts';
import type { Difficulty } from '../data/bots.ts';
import { equip, type Kit } from '../net/kits.ts';
import { LocalRound, type Round } from '../net/round.ts';
import { bend } from '../net/twists.ts';
import { setPrize, type Social } from '../ui/cards.ts';
import { loadFilm } from '../ui/film.ts';
import { watchSoup } from '../ui/soup.ts';
import { stopTwist, trial, watchTwist } from '../ui/twist.ts';
import { resultOf, type Rules, type State } from '../net/rules.ts';
import { newSeed } from './past.ts';

export { resultOf, type MinigameResult };

/** Kto gra i jak. Tyle samo dostaje każda minigra. */
export type Party = {
  /** cast[gracz] to numer generała. Graczy jest od 5 do 16. Bez internetu człowiek jest graczem 0. */
  cast: readonly number[];
  seed: number;
  difficulty: Difficulty;
  /** Co kto kupił przed tą partią. Bez tego nikt nic nie ma. */
  kits?: readonly Kit[];
  /** Utrudnienie w dziwnej rundzie. */
  twist?: Twist | null;
  /** Ile kto zarobi za które miejsce. Bez tego minigra nie pokazuje wypłaty. */
  pay?: (place: number, players: number) => string;
  /** Partia przez internet: tędy minigra dostaje mecz liczony przez serwer. */
  online?: { social?: Social; readiness?: () => string; open<S extends State, I extends Record<string, number | boolean>>(rules: Rules<S, I>): Round<S, I> };
};

/** Własny mecz albo ten z serwera. Minigra używa obu tak samo. */
export const openRound = <S extends State, I extends Record<string, number | boolean>>(
  rules: Rules<S, I>,
  { cast, seed, difficulty, kits, pay, online, twist = trial.twist }: Party,
  key: MinigameKey,
): Round<S, I> => {
  loadFilm();
  const stats = track(key, equip(bend(key, rules, twist), kits), cast.length, (award) => showRecord(award, cast));
  const equipped = stats.rules;
  setPrize(pay ?? null, stats.report, online?.readiness, online?.social);
  const round = online ? online.open(equipped) : new LocalRound(equipped, cast.length, newSeed(rules, cast.length, seed), difficulty);
  if (kits?.[round.me]?.soup) watchSoup(() => (round.state.phase === 'over' ? 0 : equipped.stuck!(round.state, round.me)));
  if (twist) watchTwist(twist, () => round.state.phase);
  else stopTwist();
  return round;
};

/** Minigra widziana z zewnątrz. Reszta gry nie wie o niej nic więcej. */
export interface Minigame {
  /**
   * Rozgrywa całą partię, razem z odliczaniem na początku i ekranem wyników na końcu.
   * Oddaje miejsca kolejnych graczy i to, ile kto trafił. Null, gdy człowiek się poddał.
   */
  play(party: Party): Promise<MinigameResult | null>;
  /** Zamyka minigrę, nawet na ekranie wyników, bo reszta pokoju gra już dalej. */
  stop(): void;
  /** Własne menu. Widać je tylko wtedy, gdy minigra działa sama, na swojej stronie. */
  menu(): void;
}

/**
 * Buduje minigrę w podanym elemencie: tam trafiają jej płótno, napisy i style.
 * Gra zdejmuje ten element ze strony, gdy pokazuje coś innego, więc style dwóch części nigdy się nie mieszają.
 * Dopóki minigra nie gra i nie pokazuje menu, nie rysuje klatek i nie reaguje na klawisze.
 */
export type OpenMinigame = (stage: HTMLElement) => Minigame;
