/**
 * `wait` to ticki namysłu, `wind` błąd w ocenie wiatru, `side` błąd kierunku, `late` spóźnienie palca w tickach,
 * a `umbrella` to szansa, że w tym locie w ogóle pomyśli o parasolu.
 */
export const SKILL = {
  easy: { wait: 210, wind: 1.2, side: 0.12, late: 26, umbrella: 0.1 },
  normal: { wait: 160, wind: 0.9, side: 0.085, late: 17, umbrella: 0.25 },
  hard: { wait: 120, wind: 0.5, side: 0.05, late: 10, umbrella: 0.55 },
  /** Głupie strategie do pomiarów. */
  peaceful: { wait: 160, wind: 0.9, side: 0.085, late: 17, umbrella: 0.25 },
  windless: { wait: 160, wind: 0, side: 0.085, late: 17, umbrella: 0 },
  full: { wait: 50, wind: 0, side: 0, late: 0, umbrella: 0 },
  idle: { wait: 0, wind: 0, side: 0, late: 0, umbrella: 0 },
};
