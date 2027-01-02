import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { placesOf } from '../sim/bomb.ts';
import { BOMB } from '../sim/online.ts';
import type { BombState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Rozbrajanie bomby jako część gry. */
export const openBomb: OpenMinigame = (stage) =>
  openShell<BombState, Input>(stage, {
    css,
    save: 'rozbrajanie:1',
    key: 'bomb',
    rules: BOMB,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas, world);
      const sound = new Sound();
      controls.onFeel = (what) => sound.feel(what);
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, controls));
      return {
        world,
        controls,
        sound,
        opening: ['bomb'],
        input: (state, human) => controls.take(state, human),
        reset: () => own?.reset(),
        clock: (state) => ({ left: RULES.playTicks - state.tick, whole: RULES.playTicks, last: true }),
        onTick(events, state, human, cast, now) {
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const panel = desk.panel();
          for (const e of events) {
            if (e.type === 'start') {
              panel.announce(TEXTS.start, true);
              if (state.players[human]!.wait) panel.hint(TEXTS.sick);
            }
            if (e.type === 'over') desk.announcer.watch(state.players.map((p) => p.points));
            if (e.type === 'prank' && e.on === human) {
              panel.tell(TEXTS.hitMe[e.what]!(name(e.player)));
              if (e.what === 0) hud().lose();
              if (e.what === 1) hud().thief = e.player;
            }
            if (!('player' in e) || e.player !== human) continue;
            if (e.type === 'next') panel.hint('');
            if (e.type === 'wrong') {
              panel.tell(e.shield ? TEXTS.shield : TEXTS.wrong);
              if (!e.shield) hud().lose();
            }
            if (e.type === 'defused') hud().stamp(TEXTS.defused, 'good', now);
            if (e.type !== 'boom') continue;
            hud().stamp(TEXTS.boom, 'bad', now);
            panel.hint(TEXTS.coming);
          }
          const me = state.players[human]!;
          if (me.torn >= 0) hud().mended = me.torn;
          if (state.tick === 80) panel.announce('');
        },
        update(state, human, cast, now) {
          const panel = desk.panel();
          const left = Math.max(0, Math.ceil((RULES.playTicks - state.tick) / 60));
          panel.time(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, left <= 15);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          hud().update(state, human, cast, world, now);
          sound.ticking(state, human);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.hits, TEXTS.columns.bombs, TEXTS.columns.falls],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.hits, p.bombs, p.falls];
          },
        }),
      };
    },
  });
