import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { clockOf } from '../../ui/panel.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { PALANT } from '../sim/online.ts';
import { isIn, nextBall, placesOf } from '../sim/palant.ts';
import type { GameEvent, Input, PalantState } from '../sim/types.ts';
import { Clicks } from '../../ui/clicks.ts';
import { HEART, Hud, type Judge } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

const secs = (ticks: number) => (Math.abs(ticks) / 60).toFixed(2).replace('.', ',');

/** Palant jako część gry. */
export const openPalant: OpenMinigame = (stage) =>
  openShell<PalantState, Input>(stage, {
    css,
    save: 'palant:1',
    key: 'palant',
    rules: PALANT,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Clicks(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      /** Ile odbić gracz ma już za sobą. Podpowiedzi znikają, gdy umie. */
      let hits = 0;
      let threw = false;
      /** Kiedy ostatnio wysadziło gracza i czy wtedy machnął. */
      let fell = -999;

      function judge(text: string, tone: Judge['tone'], until: number): void {
        hud().judge = { text, tone, until };
      }

      function judged(e: GameEvent, state: PalantState, human: number): void {
        const { tick } = state;
        if (e.type === 'hit' && e.player === human) {
          hits++;
          const { run } = state.players[human]!;
          judge(e.how === 'perfect' && run > 1 ? TEXTS.run(run) : TEXTS.how[e.how], e.how === 'perfect' ? 'top' : 'ok', tick + 44);
        }
        if (e.type === 'tap' && e.player === human) judge(TEXTS.tapped, 'top', tick + 32);
        if (e.type === 'blast' && e.player === human) {
          fell = tick;
          judge(e.early ? TEXTS.early(secs(e.early)) : TEXTS.asleep, 'bad', tick + 110);
        }
      }

      return {
        world,
        controls,
        sound,
        opening: ['palant'],
        input(state, human) {
          const { hit, tap } = controls.take();
          world.aim = world.pick(state, controls.cursor.x, controls.cursor.y, human);
          // Kliknął tuż po wybuchu: to było spóźnione odbicie, a nie nowe.
          if ((hit || tap) && state.tick - fell < 22 && state.tick - fell >= 0 && hud().judge?.text === TEXTS.asleep) judge(TEXTS.late(secs(state.tick - fell + RULES.swing.weak + 1)), 'bad', state.tick + 100);
          return { hit, tap, aim: world.aim };
        },
        reset: () => {
          own?.reset();
          hits = 0;
          threw = false;
          fell = -999;
        },
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          const name = (id: number) => GENERALS[cast[id]!]!.name;
          for (const e of events) {
            judged(e, state, human);
            if (e.type === 'go') {
              panel.announce(TEXTS.go, true);
              setTimeout(() => panel.announce(''), 800);
            }
            if (e.type === 'more') {
              panel.tell(TEXTS.more);
              desk.say('palantMore');
            }
            if (e.type === 'blast' && e.by === human) panel.tell(TEXTS.killed(name(e.player)), 'good');
            if (e.type === 'blast' && e.player === human) panel.tell(e.lives ? TEXTS.lives(e.lives) : TEXTS.out, 'bad');
            if (e.type === 'throw' && e.player === human) threw = true;
            if (e.type === 'back') panel.tell(e.player === human ? TEXTS.back : TEXTS.backs(name(e.player)), e.player === human ? 'good' : '');
            if (e.type === 'back') desk.say('palantBack');
            if (e.type === 'over') desk.announcer.watch(state.players.map((p) => p.points));
          }
        },
        clock: (state) => (state.phase === 'play' ? { left: state.phaseEndsAt - state.tick, whole: RULES.time, last: true } : null),
        update(state, human, cast) {
          const panel = desk.panel();
          const me = state.players[human]!;
          const left = state.phase === 'play' ? Math.ceil((state.phaseEndsAt - state.tick) / 60) : 0;
          panel.time(state.phase === 'play' ? clockOf(left) : '', state.phase === 'play' && left <= 20);
          panel.score(placesOf(state), state.players.map((p) => (isIn(p) ? p.lives : '–')), cast, human, (id) => (isIn(state.players[id]!) ? HEART : ''), (id) => (isIn(state.players[id]!) ? '' : 'gone'));
          const mine = state.phase === 'play' && isIn(me) && nextBall(state, human);
          panel.hint(state.phase === 'ready' || (mine && hits < 2) ? TEXTS.hints.first : mine && hits < 4 ? TEXTS.hints.aim : !isIn(me) && !threw && state.phase === 'play' ? TEXTS.hints.crowd : '');
          hud().update(state, human, cast, world);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.kills, TEXTS.columns.perfect, TEXTS.columns.best],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.kills, p.perfect, p.best];
          },
        }),
      };
    },
  });
