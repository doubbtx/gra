import { CAMPAIGN } from '../data/rules.ts';
import { provincesOf, within } from './campaign.ts';
import type { CampaignState, Land } from './types.ts';

/** Na tyle ocenia się wojsko, którego nie widać. Tylu stoi na każdej prowincji na początku. */
const GUESS = CAMPAIGN.start.province;

/**
 * Mgła wojny: na których prowincjach ten gracz widzi wojsko, budynki i mury. U siebie, tuż za granicą, tam, dokąd sięga jego bateria,
 * u tego, kogo szpieguje, i tam, skąd niedawno strzelano. Dalej widać tylko, czyja to ziemia.
 */
export function sees(state: CampaignState, player: number): boolean[] {
  if (state.phase === 'over') return state.land.map(() => true);
  const provinces = provincesOf(state);
  const { spy } = state.players[player]!;
  const mine = (id: number) => state.land[id]!.owner === player;
  const seen = state.land.map((land, id) => mine(id) || land.lit >= state.round || land.owner === spy?.on || provinces[id]!.next.some(mine));
  state.land.forEach((land, id) => {
    if (mine(id) && land.building === 'battery') for (const at of within(state, id, CAMPAIGN.shell.range)) seen[at] = true;
  });
  return seen;
}

/** Ta sama wojna tak, jak widzi ją jeden gracz. Zamiast tego, co pod mgłą, jest zgadywane wojsko bez budynków. Tylko na tym wolno myśleć botom. */
export function foggy(state: CampaignState, player: number): CampaignState {
  const seen = sees(state, player);
  return { ...state, land: state.land.map((land, id): Land => (seen[id] ? land : { ...land, soldiers: land.owner < 0 ? 0 : GUESS, tanks: 0, building: null, fort: false })) };
}

/** Czy ktoś podglądał tego gracza w zeszłej rundzie. Dowiaduje się dopiero teraz i nie wie, kto to był. */
export const wasWatched = (state: CampaignState, player: number): boolean =>
  state.players.some(({ spy }) => spy?.on === player && spy.until - state.round < CAMPAIGN.spy.lasts - 1);
