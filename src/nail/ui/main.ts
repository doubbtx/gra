import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canPick, placesOf } from '../sim/nail.ts';
import { NAIL } from '../sim/online.ts';
import type { Input, NailState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Ostatni gwóźdź jako część gry. */
export const openNail: OpenMinigame = (stage) =>
  openShell<NailState, Input>(stage, {
    css,
    save: 'gwozdz:1',
    key: 'nail',
    rules: NAIL,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas, world);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      return {
        world,
        controls,
        sound,
        opening: ['nail'],
        input(state, human) {
          const { at, ...rest } = controls.take(state);
          const whom = at ? world.whoAt(at.x, at.y) : -1;
          const pick = whom >= 0 && canPick(state, human, whom);
          return { ...rest, pick, whom: pick ? whom : 0 };
        },
        reset: () => own?.reset(),
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          for (const e of events) {
            if (e.type === 'fingers' && e.player === human && e.saved) panel.tell(TEXTS.thimble);
            if (e.type === 'pick' && e.on === human) panel.tell(TEXTS.troubles[e.what]!.got(GENERALS[cast[e.player]!]!.name));
            if (e.type === 'show' && e.nail === state.plan.length - 1) desk.say('nailLast');
            if (e.type === 'over') desk.announcer.watch(state.players.map((p) => p.points));
          }
        },
        update(state, human, cast) {
          const panel = desk.panel();
          panel.time(`${state.nail + 1}/${RULES.nails}`, state.nail === RULES.nails - 1);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          hud().update(state, human, cast, world, controls.pointer);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.firsts, TEXTS.columns.best, TEXTS.columns.falls],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.firsts, p.best ? `${(p.best / 1000).toFixed(2).replace('.', ',')} s` : '–', p.falls];
          },
        }),
      };
    },
  });
