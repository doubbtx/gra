import type { Difficulty } from '../data/bots.ts';

/** Kto gra i jak. Tyle samo dostaje każda minigra. */
export type Party = {
  /** cast[gracz] to numer generała. Graczy jest od 5 do 8, człowiek jest zawsze graczem 0. */
  cast: readonly number[];
  seed: number;
  difficulty: Difficulty;
};

/** Minigra widziana z zewnątrz. Reszta gry nie wie o niej nic więcej. */
export interface Minigame {
  /**
   * Rozgrywa całą partię, razem z odliczaniem na początku i ekranem wyników na końcu.
   * Oddaje miejsca kolejnych graczy: 1 to najlepsze, remis daje to samo miejsce. Null, gdy człowiek się poddał.
   */
  play(party: Party): Promise<number[] | null>;
  /** Własne menu. Widać je tylko wtedy, gdy minigra działa sama, na swojej stronie. */
  menu(): void;
}

/**
 * Buduje minigrę w podanym elemencie: tam trafiają jej płótno, napisy i style.
 * Gra zdejmuje ten element ze strony, gdy pokazuje coś innego, więc style dwóch części nigdy się nie mieszają.
 * Dopóki minigra nie gra i nie pokazuje menu, nie rysuje klatek i nie reaguje na klawisze.
 */
export type OpenMinigame = (stage: HTMLElement) => Minigame;
