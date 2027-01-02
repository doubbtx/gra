import * as THREE from 'three';
import type { Figure } from '../../ui/figure.ts';

/**
 * Stroje i sprzęt na dwanaście sportów. Na razie puste: generałowie startują w mundurach.
 * Zlecenie: docs/ANIMACJE-OLIMPIADA.md. Nazwy i typy zostają, bo na nich stoi reszta gry.
 */
export const SPORTS = ['sprint', 'walk', 'horse', 'vault', 'hammer', 'lift', 'bike', 'ski', 'swim', 'dive', 'ribbon', 'fence'] as const;
export type SportKey = (typeof SPORTS)[number];

export type Suit = {
  /** To, co jest na generale. Zdejmuje się to przez `off`. */
  off(): void;
  /** Rzecz, którą trzyma albo na której jedzie. Gra stawia ją na scenie obok generała, w jego układzie: od podeszew, przodem do +z. */
  prop: THREE.Object3D | null;
};

/** Ubiera generała na jedną konkurencję. `seat` to numer gracza, na koszulkę. */
export function suit(_figure: Figure, _general: number, _sport: SportKey, _seat: number): Suit {
  return { off: () => {}, prop: null };
}
/** Sam sprzęt, bez generała: składak, sztanga, tyczka, kocioł na łańcuchu, narty, wstążka, szpada. Null, gdy sport nic nie ma. */
export function propModel(_sport: SportKey): THREE.Object3D | null {
  return null;
}
