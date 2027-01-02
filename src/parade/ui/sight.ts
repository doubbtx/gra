import { RULES } from '../data/rules.ts';
import type { GameEvent, Pose, Recruit, Show } from '../sim/types.ts';

/**
 * Kolumna z zegarem tego ekranu: każdy ruch i każda czkawka zaczyna się wtedy, gdy ją tu widać.
 * Przez internet wieści o wszystkich rekrutach przychodzą trochę później. Gdyby liczyć je od prawdziwego początku,
 * ruchy zaczynałyby się od środka. Własny rekrut rusza się od razu po wciśnięciu klawisza.
 */
export class Sight {
  private recruits: Recruit[] = [];

  reset(show: Show): void {
    this.recruits = show.recruits.map((r) => ({ ...r }));
  }

  /** Następna defilada: wszyscy wstają z przysiadu, w którym czekali, aż generałowie schowają się od nowa. */
  private rise(show: Show): void {
    this.recruits = show.recruits.map((r) => ({ ...r, before: 4, since: show.tick }));
  }

  /** `mine` to rekrut człowieka, a `held` to postawa, w której go trzyma. 0 znaczy, że nic nie wcisnął. */
  follow(show: Show, events: readonly GameEvent[], mine: number, held: Pose): Show {
    if (events.some((e) => e.type === 'next')) this.rise(show);
    this.recruits.forEach((r, i) => {
      const pose = i === mine && held ? held : show.recruits[i]!.pose;
      if (pose !== r.pose) Object.assign(r, { before: r.pose, pose, since: show.tick });
    });
    for (const e of events) {
      if (e.type === 'hiccup') this.recruits[e.recruit]!.hiccupUntil = show.tick + RULES.hiccupTicks;
      if (e.type === 'caught') this.recruits[e.recruit]!.hiccupUntil = 0;
    }
    return { ...show, recruits: this.recruits };
  }
}
