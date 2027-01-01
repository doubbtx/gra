import { medals, ranking } from './campaign.ts';
import type { Award, CampaignState } from './types.ts';

/** Podsumowanie całej wojny dla jednego gracza. */
export type Evening = {
  player: number;
  /** Miejsce w całej wojnie. Przy remisie to samo. */
  place: number;
  /** Wygrane minigry i średnie miejsce. */
  firsts: number;
  average: number;
  earned: number;
  /** Kto najwięcej razy był od niego niżej w minigrze i ile razy. */
  rival: { player: number; times: number } | null;
  /** Największy awans w klasyfikacji wojny: z którego miejsca na które. */
  climb: { from: number; to: number } | null;
  /** Które miejsce po kolei, od 0: po każdej rundzie, a w wojnie na koniec jeszcze po medalach. */
  course: number[];
};

export type Feat = 'firsts' | 'average' | 'earned' | 'rival' | 'climb';
/** Im więcej, tym lepiej. Przy średnim miejscu lepiej jest mieć mniej. */
const FEATS: Readonly<Record<Feat, (row: Evening) => number>> = {
  firsts: (row) => row.firsts,
  average: (row) => -row.average,
  earned: (row) => row.earned,
  rival: (row) => row.rival?.times ?? 0,
  climb: (row) => (row.climb ? row.climb.from - row.climb.to : 0),
};

/** Tabela po wojnie, od zwycięzcy. Liczy tylko tę jedną wojnę i niczego w niej nie zmienia. */
export function evening(state: CampaignState, awards: readonly Award[] = medals(state)): Evening[] {
  const table = ranking(state, awards);
  const final = table.map((row) => row.player);
  const { arcade } = state.settings;
  // W samych minigrach klasyfikacją jest liczba pokonanych rywali, a ostatnia runda to już wynik.
  const sums = state.players.map(() => 0);
  const beaten = state.log.map((places) => places.map((place, id) => (sums[id]! += places.filter((p) => p > place).length)));
  const stages = arcade ? beaten.slice(0, -1) : state.history;
  // Kto zrównał się z innym, jeszcze go nie przegonił, więc przy remisie zostaje stara kolejność.
  let before = final;
  const orders = stages.map((values) => (before = [...before].sort((a, b) => values[b]! - values[a]! || before.indexOf(a) - before.indexOf(b))));
  orders.push(final);

  return table.map(({ player, place }) => {
    const mine = state.log.map((places) => places[player]!);
    const wins = state.players.map((_, other) => state.log.filter((places) => places[player]! < places[other]!).length);
    const times = Math.max(...wins);
    const course = orders.map((order) => order.indexOf(player));
    let climb: Evening['climb'] = null;
    course.forEach((to, i) => {
      const from = Math.max(...course.slice(0, i + 1));
      if (from - to > (climb ? climb.from - climb.to : 0)) climb = { from: from + 1, to: to + 1 };
    });
    return {
      player,
      place,
      firsts: state.players[player]!.service.firsts,
      average: mine.length ? mine.reduce((a, b) => a + b, 0) / mine.length : 0,
      earned: state.players[player]!.service.earned,
      // Przy remisie liczy się ten, kto skończył wojnę wyżej: takiego trudniej pokonać.
      rival: times ? { player: final.find((id) => wins[id] === times)!, times } : null,
      climb,
      course,
    };
  });
}

/** Kto był w czym najlepszy. Przy remisie wszyscy, a gdy wszyscy mają tyle samo albo nic, to nikt. */
export function bestOf(rows: readonly Evening[], feat: Feat): number[] {
  const values = rows.map(FEATS[feat]);
  const top = Math.max(...values);
  const winners = rows.filter((_, i) => values[i] === top).map((row) => row.player);
  return top === 0 || winners.length === rows.length ? [] : winners;
}
