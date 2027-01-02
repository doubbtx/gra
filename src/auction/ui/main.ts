import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { portraits } from '../../ui/figure.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { placesOf } from '../sim/auction.ts';
import { AUCTION } from '../sim/online.ts';
import type { AuctionState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { thumbs } from './models.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Przetarg jako część gry. */
export const openAuction: OpenMinigame = (stage) =>
  openShell<AuctionState, Input>(stage, {
    css,
    save: 'przetarg:1',
    key: 'auction',
    rules: AUCTION,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls();
      const pictures = thumbs();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, portraits(world.art).hats, pictures, (input) => controls.push(input)));
      return {
        world,
        controls,
        sound: new Sound(),
        opening: ['auction'],
        input: () => controls.next(),
        reset: () => own?.reset(),
        onTick(events, state, human, cast) {
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const panel = desk.panel();
          for (const e of events) {
            if (e.type === 'pack') panel.tell('');
            if (e.type === 'start') panel.announce(TEXTS.start, true);
            if (e.type === 'open') panel.announce(TEXTS.show, true);
            if (e.type === 'show') {
              panel.announce('');
              desk.announcer.watch(state.players.map((p) => p.points));
            }
            if (e.type === 'throw' && e.to === human) panel.tell(TEXTS.shoe(name(e.player)));
            if (e.type === 'hit' && e.to === human) panel.tell(TEXTS.hitMe(name(e.player)));
            if (e.type === 'hit' && e.player === human) panel.tell(TEXTS.hit(name(e.to)));
          }
        },
        update(state, human, cast) {
          const panel = desk.panel();
          if (state.phase === 'bid' && state.tick - state.phaseAt > 60) panel.announce('');
          panel.time(TEXTS.round(state.round + 1, RULES.rounds));
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          hud().update(state, human, cast, world);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.earned, TEXTS.columns.goods, TEXTS.columns.lies],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.earned, p.goods, p.lies];
          },
        }),
      };
    },
  });
