import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { portraits } from '../../ui/figure.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { IDLE_INPUT, placesOf } from '../sim/auction.ts';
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
      const controls = new Controls(canvas);
      const sound = new Sound();
      const pictures = thumbs();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, portraits(world.art).hats, pictures));
      return {
        world,
        controls,
        sound,
        opening: ['auction'],
        input(state, human) {
          const { duck, at } = controls.presses();
          const aim = at ? world.whoAt(at.x, at.y) : -1;
          const act = aim >= 0 && aim !== human;
          return { hold: controls.hold, duck, act, aim: act ? aim : IDLE_INPUT.aim, claim: act && state.phase === 'show' ? hud().claimNow(state, human) : IDLE_INPUT.claim };
        },
        reset: () => own?.reset(),
        onTick(events, state, human, cast) {
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const panel = desk.panel();
          for (const e of events) {
            if (e.type === 'start') panel.announce(TEXTS.start, true);
            if (e.type === 'sold') {
              panel.announce(TEXTS.sold, true);
              panel.tell('');
            }
            if (e.type === 'show') {
              panel.announce('');
              if (e.crate === RULES.crates - 1) {
                panel.tell(TEXTS.last);
                desk.say('auctionEnd');
              }
            }
            if (e.type === 'throw' && e.to === human) panel.tell(TEXTS.shoe(name(e.player)));
            if (e.type === 'hit' && e.to === human) panel.tell(TEXTS.hitMe(name(e.player)));
            if (e.type === 'hit' && e.player === human) panel.tell(TEXTS.hit(name(e.to)));
            if (e.type === 'open') desk.announcer.watch(state.players.map((p) => p.points));
          }
        },
        update(state, human, cast) {
          const panel = desk.panel();
          const since = state.tick - state.phaseAt;
          if ((state.phase === 'bid' && since > 50) || (state.phase === 'open' && since > 60)) panel.announce('');
          panel.time(TEXTS.crate(state.crate + 1, RULES.crates));
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          hud().update(state, human, cast, world, world.whoAt(controls.pointer.x, controls.pointer.y));
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.goods, TEXTS.columns.cuts, TEXTS.columns.lies],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.won.length, p.cuts, p.lies];
          },
        }),
      };
    },
  });
