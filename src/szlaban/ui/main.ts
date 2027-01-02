import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { clockOf } from '../../ui/panel.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { SZLABAN } from '../sim/online.ts';
import { placesOf, standing } from '../sim/szlaban.ts';
import type { GameEvent, Input, SzlabanState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, type Judge } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Szlaban jako część gry. */
export const openSzlaban: OpenMinigame = (stage) =>
  openShell<SzlabanState, Input>(stage, {
    css,
    save: 'szlaban:1',
    key: 'szlaban',
    rules: SZLABAN,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      /** Ile szlabanów gracz już minął i czy kręcił korbą. Podpowiedzi znikają, gdy umie. */
      let passed = 0;
      let cranked = false;

      const judge = (text: string, tone: Judge['tone'], until: number) => void (hud().judge = { text, tone, until });
      /** Dlaczego gracz oberwał. */
      const why = (e: Extract<GameEvent, { type: 'hit' }>) => (e.off >= 0 ? TEXTS.late((Math.max(1, e.off + 1) / 60).toFixed(2).replace('.', ',')) : e.low ? TEXTS.jumpIt : TEXTS.duckIt);

      return {
        world,
        controls,
        sound,
        opening: ['szlaban'],
        input: () => controls.take(),
        reset: () => {
          own?.reset();
          passed = 0;
          cranked = false;
        },
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          const name = (id: number) => GENERALS[cast[id]!]!.name;
          for (const e of events) {
            if (e.type === 'round') panel.announce(TEXTS.round(e.round + 1, RULES.rounds), true);
            if (e.type === 'round' && e.round === RULES.rounds - 1) desk.say('szlabanEnd');
            if (e.type === 'go') {
              panel.announce(TEXTS.go, true);
              setTimeout(() => panel.announce(''), 800);
            }
            if (e.type === 'pass' && e.player === human) {
              passed++;
              if (e.close) judge(TEXTS.close, 'top', state.tick + 40);
            }
            if (e.type === 'helmet' && e.player === human) judge(TEXTS.helmet, 'bad', state.tick + 70);
            if (e.type === 'warn' && e.by === human) cranked = true;
            if (e.type === 'hit' && e.player === human) {
              judge(why(e), 'bad', state.tick + 110);
              if (e.by >= 0) panel.tell(TEXTS.hitBy(name(e.by)), 'bad');
            } else if (e.type === 'hit' && e.by === human) panel.tell(TEXTS.gotcha(name(e.player)), 'good');
            else if (e.type === 'hit' && standing(state) > 1) panel.tell(TEXTS.left(standing(state)));
            if (e.type === 'score') {
              panel.announce(e.last < 0 ? TEXTS.nobody : e.last === human ? TEXTS.last : TEXTS.lastOne(name(e.last)), true);
              desk.announcer.watch(state.players.map((p) => p.points));
            }
          }
        },
        clock: (state) => (state.phase === 'play' ? { left: state.phaseEndsAt - state.tick, whole: RULES.limit, last: state.round === RULES.rounds - 1 } : null),
        update(state, human, cast) {
          const panel = desk.panel();
          const me = state.players[human]!;
          const left = state.phase === 'play' ? Math.ceil((state.phaseEndsAt - state.tick) / 60) : 0;
          panel.time(state.phase === 'play' && left <= 20 ? clockOf(left) : `${state.round + 1}/${RULES.rounds}`, left > 0 && left <= 20);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human, () => '', (id) => (state.players[id]!.in ? '' : 'gone'));
          panel.hint(state.phase === 'over' || state.phase === 'show' ? '' : me.in ? (passed < 3 ? TEXTS.hints.first : '') : cranked || state.phase !== 'play' ? '' : TEXTS.hints.crank);
          hud().update(state, human, cast, world);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.rounds, TEXTS.columns.close, TEXTS.columns.cranked],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.rounds, p.close, p.cranked];
          },
        }),
      };
    },
  });
