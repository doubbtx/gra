import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { BULLET, createAssembly, IDLE_INPUT, placesOf, step } from './assembly.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import type { AssemblyState, Input } from './types.ts';

/** Składanie broni dla sieci. */
export const ASSEMBLY: Rules<AssemblyState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    part: { scale: 1, limit: BULLET, with: 'pick' }, pick: 'press', stack: { scale: 1, limit: 3, with: 'put' }, put: 'press', drop: 'press', right: 'press', left: 'press',
    crank: { scale: 1000, limit: 340 }, press: 'held', hit: 'press', aim: { scale: 1, limit: RULES.maxPlayers, with: 'fire' }, fire: 'press', duck: 'held', slam: 'press',
  },
  create: createAssembly,
  step,
  outfit: (state, player) => Object.assign(state.players[player]!, { geared: true, slam: false }),
  sicken: (state, player, soups) => {
    state.players[player]!.sick = soups;
  },
  startedAt: () => RULES.countdownTicks + RULES.showTicks,
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.shots, falls: p.deaths })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => ['pick', 'drop', 'turn', 'fit', 'clank', 'work', 'fixed'].includes(e.type) && 'player' in e && e.player === player,
  // Własne ręce widać od razu. Kto kogo trafił i ile za to dostał, mówi serwer.
  view: (ahead, sure) =>
    ahead.phase !== sure.phase || ahead.round !== sure.round
      ? sure
      : {
          ...ahead,
          phaseEndsAt: sure.phaseEndsAt,
          players: ahead.players.map((p, i) => {
            const { outAt, by, spentAt, points, gained, shots, deaths, built, spent, slam } = sure.players[i]!;
            return { ...p, outAt, by, spentAt, points, gained, shots, deaths, built, spent, slam };
          }),
        },
  movers: () => [],
};
