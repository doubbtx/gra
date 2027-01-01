import type { Rules } from '../../net/rules.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { botInput, createBot, type BotMind } from './bots.ts';
import { createHeroes, IDLE_INPUT, placesOf, step } from './heroes.ts';
import type { HeroesState, Input, Player } from './types.ts';

/** Bez zrywu: cios, o którym jeszcze nie wiemy, często go odwołuje. Własny zryw słychać z przewidzianego stanu. */
const MINE: ReadonlySet<string> = new Set(['swing', 'power']);
/** Wysokość też się wygładza, więc udaje drugie miejsce na mapie. */
const heightOf = (p: Player) => ({ get x() { return p.z; }, set x(z: number) { p.z = z; }, y: 0 });

/** Nadgenerałowie dla sieci. */
export const HEROES: Rules<HeroesState, Input, BotMind> = {
  idle: IDLE_INPUT,
  fields: {
    x: { scale: 1000, limit: 1000 }, y: { scale: 1000, limit: 1000 }, z: { scale: 1000, limit: 1000 },
    go: { scale: 100, limit: 100 }, side: { scale: 100, limit: 100 }, hit: 'held', heavy: 'held', grab: 'press', dash: 'press', power: 'held', pick: { scale: 1, limit: 3 },
  },
  create: createHeroes,
  step,
  outfit: (state, player) => void (state.players[player]!.kit = true),
  startedAt: (state) => state.startedAt,
  places: placesOf,
  tally: (state) => state.players.map((p) => ({ hits: p.kos, falls: p.falls })),
  createBot: (difficulty, seed) => createBot(BOT_SKILLS[difficulty], seed),
  think: botInput,
  mine: (e, _state, player) => 'player' in e && e.player === player && MINE.has(e.type),
  // Ruch bierze się z tego, co przewidziane, a siły, punkty i zburzone ściany mówi serwer.
  view: (ahead, sure) => ({
    ...ahead,
    masks: sure.masks,
    soup: sure.soup,
    players: ahead.players.map((p, i) => {
      const q = sure.players[i]!;
      if (p.life !== q.life || q.how === 'gone' || (p.how === 'gone' && (q.how as string) !== 'gone')) return { ...q };
      const { hp, foe, points, kos, assists, walls, falls, lent, lentUntil, robbed } = q;
      return { ...p, hp, foe, points, kos, assists, walls, falls, lent, lentUntil, robbed };
    }),
  }),
  movers: (state) => [...state.players, ...state.players.map(heightOf)],
};
