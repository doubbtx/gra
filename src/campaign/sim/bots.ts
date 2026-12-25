import { nextRandom } from '../../sim/rng.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { CAMPAIGN } from '../data/rules.ts';
import { isCapital, landOf, sizes, targets } from './campaign.ts';
import { PROVINCES } from './map.ts';
import type { CampaignState, Orders } from './types.ts';

/** Głowa jednego bota. Osobna od stanu kampanii, bo gracz też nie zapisuje swoich myśli w grze. */
export type CampaignBot = {
  rng: number;
  /** 0 klika na oślep, 1 gra rozsądnie. */
  wits: number;
  /** Ile razy kto zabrał mi ziemię w ostatniej rundzie. */
  grudge: number[];
};

export const createCampaignBot = (seed: number, wits = 1): CampaignBot => ({ rng: seed | 0, wits, grudge: [] });

/** Bot zapamiętuje, kto go okradł. Wołaj po każdym `resolve`. */
export function remember(bot: CampaignBot, state: CampaignState, player: number): void {
  bot.grudge = state.players.map((p) =>
    state.events.filter((e) => e.type === 'take' && e.player === p.id && e.from === player).length);
}

export function botOrders(bot: CampaignBot, state: CampaignState, player: number): Orders {
  const land = sizes(state);
  const top = Math.max(...land);
  const orders: Orders = { attacks: [], items: [] };

  const worth = (id: number): number => {
    const owner = state.owner[id]!;
    let value = 1;
    if (owner >= 0) {
      // Zabranie prowincji rywalowi boli jego, więc opłaca się tym bardziej, im jest większy.
      value += 0.15 + 0.12 * (land[owner]! - land[player]!);
      if (land[owner] === top) value += 0.35;
      value += 0.3 * (bot.grudge[owner] ?? 0);
    }
    if (state.crates.some((c) => c.province === id) && state.round < CAMPAIGN.rounds) value += 1;
    // Płot kosztuje dodatkowy atak. Gdy został już tylko jeden, cudzy płot opłaca się tylko pośrednio.
    const left = state.attacks[player]! - orders.attacks.length;
    const started = orders.attacks.includes(id);
    if (state.fence[id] && !started) value *= left > 1 ? 0.55 : 0.12;
    if (started) value *= 1.6;
    return value * bot.wits + nextRandom(bot) * (1.1 - 0.75 * bot.wits);
  };
  const best = (ids: readonly number[]): number | undefined => {
    let found: number | undefined;
    let score = -Infinity;
    for (const id of ids) {
      const value = worth(id);
      if (value > score) [found, score] = [id, value];
    }
    return found;
  };

  const last = state.round === CAMPAIGN.rounds;
  const own = landOf(state, player).filter((id) => !isCapital(state, id));
  const exposed = own.filter((id) => PROVINCES[id]!.next.some((n) => state.owner[n]! >= 0 && state.owner[n] !== player));
  for (const item of state.players[player]!.items) {
    const used = orders.items.flatMap((u) => (u.item === 'choice' ? [] : [u.province]));
    if (item === 'choice') {
      if (!last) orders.items.push({ item, minigame: Math.floor(nextRandom(bot) * MINIGAMES.length) });
    } else if (item === 'drop') {
      const goal = best(PROVINCES.map((p) => p.id).filter((id) => state.owner[id] !== player && !isCapital(state, id)));
      if (goal !== undefined) orders.items.push({ item, province: goal });
    } else if (last || nextRandom(bot) < 0.7) {
      const goal = best(exposed.filter((id) => !used.includes(id)));
      if (goal !== undefined) orders.items.push({ item, province: goal });
    }
  }
  for (;;) {
    const goal = best(targets(state, player, orders));
    if (goal === undefined) return orders;
    orders.attacks.push(goal);
  }
}
