import { copy, type Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { floorFor } from '../data/floor.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createLoop, IDLE_INPUT, placesOf, step } from './loop.ts';
import type { Floor, Input, LoopState } from './types.ts';

/** Magazyn zależy tylko od liczby graczy i nigdy się nie zmienia, więc każdy układamy raz. */
const floors = new Map<number, Floor>();
function floorOf(players: number): Floor {
  let floor = floors.get(players);
  if (!floor) floors.set(players, (floor = floorFor(players)));
  return floor;
}

/** Pętla dla sieci. */
export const LOOP: Rules<LoopState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: { moveX: { scale: 100, limit: 100 }, moveY: { scale: 100, limit: 100 }, shove: 'held' },
  create: (players) => createLoop(floorOf(players)),
  step: (state, inputs) => step(state, inputs, floorOf(state.players.length)),
  // Nagrań z zakończonych zmian nikt już nie zmienia, a jest ich najwięcej, więc kopie mają je wspólne.
  copy: (state) => ({ ...copy({ ...state, tapes: [] }), tapes: [...state.tapes] }),
  outfit: (state, player) => void (state.players[player]!.shod = true),
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.shoves, falls: p.falls })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: (mind, state, player) => botInput(mind, state, player, floorOf(state.players.length)),
  mine: (e, _, player) => (e.type === 'shove' || e.type === 'grab' || e.type === 'throw' || e.type === 'steal') && e.actor === player,
  view: (ahead, sure) => ({
    ...ahead,
    players: sure.players,
    actors: ahead.actors.map((a) => ({ ...a })),
    // Skrzynia zostaje w rękach albo w locie, dopóki serwer nie policzy za nią punktów.
    crates: ahead.crates.map((c, i) => (c.state === 'done' && sure.crates[i]!.state !== 'done' ? { ...c, state: sure.crates[i]!.state === 'flying' ? 'flying' : 'carried' } : c)),
  }),
  // Kopie idą po nagraniu, więc wygładzać trzeba tylko żywych.
  movers: (state) => state.actors.slice(0, state.players.length),
};
