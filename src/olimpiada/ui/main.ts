import type { Announcement } from '../../data/narrator.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { RULES, type SportKey } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { clockOf, isLast, placesOf, pointsOf, sportOf } from '../sim/olimpiada.ts';
import { OLIMPIADA } from '../sim/online.ts';
import { PLAY } from '../sim/sports.ts';
import type { GameEvent, Input, OlimpiadaState } from '../sim/types.ts';
import { Hud, type Word } from './hud.ts';
import { Keys } from './keys.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

const SAYS: Record<SportKey, Announcement> = { sprint: 'olimpSprint', walk: 'olimpWalk', horse: 'olimpHorse', vault: 'olimpVault', hammer: 'olimpHammer', lift: 'olimpLift', bike: 'olimpBike', ski: 'olimpSki', swim: 'olimpSwim', dive: 'olimpDive', ribbon: 'olimpRibbon', fence: 'olimpFence' };
/** Gdzie warto powiedzieć, jak dobry był ruch. W biegach jest ich za dużo. */
const PRAISED: ReadonlySet<SportKey> = new Set(['horse', 'vault', 'hammer', 'ski', 'swim', 'ribbon', 'bike']);
const ms = (ticks: number): number => Math.round((ticks * 1000) / 60);

/** Olimpiada jako część gry. */
export const openOlimpiada: OpenMinigame = (stage) =>
  openShell<OlimpiadaState, Input>(stage, {
    css,
    save: 'olimpiada:1',
    key: 'olimpiada',
    rules: OLIMPIADA,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Keys(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      const word = (text: string, note: string, tone: Word['tone'], state: OlimpiadaState, long = 46) => void (hud().word = { text, note, tone, until: state.tick + long });

      const tellOwn = (e: GameEvent, state: OlimpiadaState, human: number) => {
        const sport = sportOf(state);
        const { body } = state.players[human]!;
        if (e.type === 'good') {
          if (sport === 'fence') word(TEXTS.ms(ms(body.b)), '', 'good', state);
          else if (PRAISED.has(sport) && !(sport === 'vault' && body.stage === 0)) word(TEXTS.quality(e.q), '', e.q > 0.85 ? 'top' : e.q > 0.5 ? 'good' : 'flat', state, 26);
        }
        if (e.type === 'touch') word(TEXTS.first(ms(body.b)), '+3', 'top', state, 60);
        if (e.type === 'slip') {
          if (e.why !== 'hit') return word(sport === 'fence' && e.why === 'early' ? TEXTS.slip.bad : TEXTS.slip[e.why], '', 'bad', state);
          const side = state.course[(body.n - 1) * 2 + 1] ?? 0;
          const swung = clockOf(state) - body.pressAt < 2;
          word(!swung ? TEXTS.late : side ? TEXTS.wrong : TEXTS.white, '', 'bad', state);
        }
        if (e.type === 'try') {
          const best = Math.max(...body.tries) <= e.value && body.tries.length > 1;
          word(TEXTS.sport[sport].value(e.value), sport === 'dive' && !e.value ? TEXTS.slip.flop : '', e.value <= 0 ? 'bad' : best ? 'top' : 'good', state, 75);
        }
        if (e.type === 'done' && PLAY[sport].mark(body).ok && !body.tries.length) word(TEXTS.sport[sport].value(PLAY[sport].mark(body).value), '', 'top', state, 160);
      };

      return {
        world,
        controls,
        sound,
        opening: ['olimpiada'],
        input: () => controls.take(),
        reset: () => own?.reset(),
        onTick(events, state, human) {
          const panel = desk.panel();
          for (const e of events) {
            if (e.type === 'round' && state.round) desk.say(SAYS[e.sport]);
            if (e.type === 'ready') {
              panel.announce(TEXTS.ready, true);
              hud().word = null;
              if (!state.round) desk.say(SAYS[sportOf(state)]);
            }
            if (e.type === 'go') {
              panel.announce(TEXTS.go, true);
              setTimeout(() => panel.announce(''), 500);
            }
            if (e.type === 'score') {
              if (isLast(state)) desk.say('olimpEnd');
              desk.announcer.watch(pointsOf(state));
            }
            if ('player' in e && e.player === human) tellOwn(e, state, human);
          }
        },
        // Ostrzeżenie o końcu czasu ma sens tylko wtedy, gdy ktoś jeszcze walczy, a zostało kilka sekund.
        clock: (state) => (state.phase === 'play' && state.phaseEndsAt - state.tick <= 300 ? { left: state.phaseEndsAt - state.tick, whole: 480 } : null),
        update(state, human, cast) {
          const panel = desk.panel();
          const left = Math.max(0, state.phaseEndsAt - state.tick);
          panel.time(state.phase === 'play' ? String(Math.ceil(left / 60)) : `${state.round + 1}/${RULES.rounds}`, state.phase === 'play' && left < 300);
          panel.score(placesOf(state), pointsOf(state), cast, human);
          if (state.phase === 'dress' || state.phase === 'show') panel.announce('');
          hud().update(state, human, cast, world, controls.held);
        },
        results: (state) => ({
          points: pointsOf(state),
          columns: [TEXTS.columns.gold, TEXTS.columns.silver, TEXTS.columns.bronze],
          cells: (id) => [...state.players[id]!.medals],
        }),
      };
    },
  });
