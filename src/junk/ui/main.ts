import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { clockOf } from '../../ui/panel.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { IDLE_INPUT, isHidden, placesOf, seekerOf } from '../sim/junk.ts';
import { JUNK } from '../sim/online.ts';
import { stashOf } from '../sim/stash.ts';
import type { Input, JunkState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { thingIcons } from './models.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Chowany w graty jako część gry. */
export const openJunk: OpenMinigame = (stage) =>
  openShell<JunkState, Input>(stage, {
    css,
    save: 'graty:1',
    key: 'junk',
    rules: JUNK,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, thingIcons()));
      let quiet = 0;
      /** Kto szuka, a kto się chowa: na początku każdej rundy. */
      const brief = (state: JunkState, human: number, name: (id: number) => string) => {
        const seeker = seekerOf(state);
        const panel = desk.panel();
        panel.announce(human === seeker ? TEXTS.youSeek : TEXTS.hideNow, true);
        if (human !== seeker) panel.tell(TEXTS.someoneSeeks(name(seeker)));
        quiet = state.tick + 110;
      };
      return {
        world,
        controls,
        sound,
        opening: ['junk'],
        input: (state, human) => (human === seekerOf(state) && state.phase === 'hide' ? (controls.clear(), IDLE_INPUT) : controls.read()),
        reset: () => own?.reset(),
        onTick(events, state, human, cast, now) {
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const panel = desk.panel();
          const seeks = human === seekerOf(state);
          if (state.tick === 1) brief(state, human, name);
          for (const e of events) {
            if (e.type === 'round') {if(state.round===state.players.length-1)desk.say('junkEnd');
              hud().reset();
              controls.reset();
              brief(state, human, name);
            }
            if (e.type === 'hunt') {
              if (seeks) controls.reset();
              panel.announce(seeks ? TEXTS.go : TEXTS.coming, true);
              quiet = state.tick + 80;
            }
            if (e.type === 'show') {
              panel.announce(e.all ? TEXTS.showAll : TEXTS.show, true);
              quiet = state.tick + 65;
            }
            if (e.type === 'noise') {
              const { x, y } = state.players[e.player]!;
              if (seeks) hud().hear(state, x, y, now);
              else if (e.paid) hud().pop('+1', x, y, 1.6, 'gold', now);
              else hud().pop('♪', x, y, 1.3, 'note', now);
            }
            if (e.type === 'wrong') {
              const { x, y } = stashOf(state.stash).things[e.thing]!;
              hud().pop(TEXTS.fine, x, y, 1.2, 'red', now);
              if (e.tip === human) panel.tell(TEXTS.tipped);
            }
            if (e.type === 'found') {
              const { x, y } = state.players[e.whom]!;
              hud().pop('+2', x, y, 1.9, 'gold', now);
              if (e.whom === human) panel.tell(e.tip >= 0 ? TEXTS.betrayed(name(e.tip)) : TEXTS.foundYou);
              else if (seeks) panel.tell(TEXTS.found(name(e.whom)));
              else if (e.tip === human) panel.tell(TEXTS.tipped);
            }
            if (e.type === 'pellet' && e.whom === human) panel.tell(TEXTS.pellet);
          }
          if (quiet && state.tick >= quiet) {
            quiet = 0;
            panel.announce('');
          }
          if (state.phase === 'hunt' && state.tick % (5 * TICKS_PER_SECOND) === 0) desk.announcer.watch(state.players.map((p) => p.points));
          sound.walk(state, human);
        },
        update(state, human, cast, now) {
          Object.assign(world, { yaw: controls.yaw, pitch: controls.pitch });
          sound.yaw = controls.yaw;
          const panel = desk.panel();
          const left = Math.ceil(Math.max(0, state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
          panel.time(state.phase === 'over' || state.phase === 'show' ? '0:00' : clockOf(left), state.phase === 'hunt' && left <= 8);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human, (id) => Hud.badge(state, id));
          const { hints } = TEXTS;
          const me = state.players[human]!;
          const seeks = human === seekerOf(state);
          const text = state.phase === 'hide' ? (seeks ? '' : hints.hide) : state.phase !== 'hunt' ? '' : seeks ? hints.seek : isHidden(state, human) ? (state.tick - state.huntAt < 5 * TICKS_PER_SECOND ? hints.still : hints.sing) : hints.found;
          // Każdą podpowiedź widać tylko przez pierwsze dwie rundy, potem wiadomo.
          panel.hint(state.round < 2 || (seeks && !me.finds) ? text : '');
          hud().update(state, human, cast, world, now);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.finds, TEXTS.columns.cheek, TEXTS.columns.tips, TEXTS.columns.caught],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.finds, p.cheek, p.tips, p.caught];
          },
        }),
      };
    },
  });
