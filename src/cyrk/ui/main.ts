import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { Clicks } from '../../ui/clicks.ts';
import { clockOf } from '../../ui/panel.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { isLast, placesOf, pointsOf } from '../sim/cyrk.ts';
import { CYRK } from '../sim/online.ts';
import type { CyrkState, GameEvent, Input } from '../sim/types.ts';
import { Hud, type Judge } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

const trickOf = (state: CyrkState, i: number): string => {
  const trick = state.tricks[state.round]![i];
  return (trick ? TEXTS.tricks[trick] : TEXTS.plain).toLowerCase();
};

/** Cyrk garnizonowy jako część gry. */
export const openCyrk: OpenMinigame = (stage) =>
  openShell<CyrkState, Input>(stage, {
    css,
    save: 'cyrk:1',
    key: 'cyrk',
    rules: CYRK,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Clicks(canvas);
      const sound = new Sound();
      sound.side = (id) => world.side(id);
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      /** Ile noży gracz już rzucił. Podpowiedź znika, gdy umie. */
      let thrown = 0;
      /** Punkty na początku numeru i to, co z niego wyszło. */
      let before: number[] = [];
      let gains: number[] = [];

      const judge = (text: string, note: string, tone: Judge['tone'], tick: number) => void (hud().judge = { text, note, tone, until: tick + 62 });
      const tellOwn = (e: GameEvent, name: (id: number) => string, tick: number) => {
        if (e.type === 'stick') {
          const word = e.what === 'jewels' ? TEXTS.jewels : e.what === 'apple' ? TEXTS.apple : e.what === 'balloon' ? TEXTS.balloon : '';
          judge(TEXTS.gain(e.points), word, word || e.what === 'close' ? 'top' : 'good', tick);
        } else if (e.type === 'split') judge(TEXTS.gain(e.points), TEXTS.split(name(e.victim)), 'top', tick);
        else if (e.type === 'clash') judge(TEXTS.clash, '', 'flat', tick);
        else if (e.type === 'ouch') judge(TEXTS.gain(e.points), TEXTS.ouch, 'bad', tick);
      };

      return {
        world,
        controls,
        sound,
        opening: ['cyrk'],
        input: () => {
          const { hit, tap } = controls.take();
          return { throw: hit || tap };
        },
        reset: () => {
          own?.reset();
          thrown = 0;
          before = gains = [];
        },
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          const name = (id: number) => GENERALS[cast[id]!]!.name;
          if (!before.length) before = state.players.map(() => 0);
          for (const e of events) {
            if (e.type === 'round') {
              before = pointsOf(state);
              if (isLast(state)) desk.say('cyrkEnd');
            }
            if (e.type === 'go') {
              panel.announce(TEXTS.go, true);
              setTimeout(() => panel.announce(''), 700);
            }
            if (e.type === 'score') {
              gains = pointsOf(state).map((points, id) => points - before[id]!);
              desk.announcer.watch(pointsOf(state));
            }
            if (!('at' in e)) continue;
            if (e.player === human) {
              thrown++;
              tellOwn(e, name, state.tick);
            }
            if (e.type === 'ouch' && e.wheel === state.players[human]?.wheel) desk.say('cyrkHit');
            if (e.type === 'split' && e.victim === human) panel.tell(TEXTS.robbed(name(e.player), e.lost), 'bad');
          }
        },
        clock: (state) => (state.phase === 'throw' ? { left: state.phaseEndsAt - state.tick, whole: RULES.throwTicks, last: isLast(state) } : null),
        update(state, human, cast) {
          const panel = desk.panel();
          const left = state.phase === 'throw' ? Math.ceil((state.phaseEndsAt - state.tick) / 60) : 0;
          panel.time(left ? clockOf(left) : `${state.round + 1}/${RULES.rounds}`, left > 0 && left <= 5);
          panel.score(placesOf(state), pointsOf(state), cast, human);
          if (state.phase === 'intro') {
            panel.announce(isLast(state) ? TEXTS.final : `${TEXTS.number(state.round + 1, RULES.rounds)}: ${trickOf(state, 0)}`, true);
          }
          panel.hint(state.phase === 'throw' && thrown < 3 ? TEXTS.hint : state.phase === 'intro' && isLast(state) ? TEXTS.both(trickOf(state, 0), trickOf(state, 1)) : '');
          hud().update(state, human, cast, world, gains);
        },
        results: (state) => ({
          points: pointsOf(state),
          columns: [TEXTS.columns.close, TEXTS.columns.split, TEXTS.columns.ouch],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.close, p.split, p.ouch];
          },
        }),
      };
    },
  });
