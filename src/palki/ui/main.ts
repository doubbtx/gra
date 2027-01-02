import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { Clicks } from '../../ui/clicks.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { PALKI } from '../sim/online.ts';
import { isLast, placesOf, pointsOf } from '../sim/palki.ts';
import type { GameEvent, Input, PalkiState } from '../sim/types.ts';
import { Hud, type Judge } from './hud.ts';
import { FUSE } from './poses.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Łap pałki jako część gry. */
export const openPalki: OpenMinigame = (stage) =>
  openShell<PalkiState, Input>(stage, {
    css,
    save: 'palki:1',
    key: 'palki',
    rules: PALKI,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Clicks(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      /** Ile razy gracz już coś złapał. Podpowiedź znika, gdy umie. */
      let caught = 0;
      /** Punkty na początku serii i to, co z niej wyszło. */
      let before: number[] = [];
      let gains: number[] = [];

      const judge = (text: string, note: string, tone: Judge['tone'], tick: number) => void (hud().judge = { text, note, tone, from: tick, until: tick + 48 });
      const tellOwn = (e: GameEvent, state: PalkiState) => {
        if (e.type === 'catch') {
          const gold = state.items[e.item]!.kind === 'gold';
          judge(TEXTS.gain(e.points), e.first ? TEXTS.first : gold ? TEXTS.late : e.high === 3 ? TEXTS.high : '', e.first ? 'top' : 'good', state.tick);
        } else if (e.type === 'full') judge(TEXTS.gain(hud().judge ? state.players[e.player]!.worth[lastOf(state, e.player)]! + e.points : e.points), TEXTS.full, 'top', state.tick);
        else if (e.type === 'empty') judge(TEXTS.empty, '', 'flat', state.tick);
        else if (e.type === 'boom') judge(TEXTS.gain(e.points), TEXTS.boom, 'bad', state.tick + FUSE); // razem z wybuchem
      };
      /** Ostatnia rzecz, którą ktoś złapał. */
      const lastOf = (state: PalkiState, id: number): number => state.items.reduce((best, item, i) => (state.players[id]!.fates[i] === 'got' && (best < 0 || item.at > state.items[best]!.at) ? i : best), -1);

      return {
        world,
        controls,
        sound,
        opening: ['palki'],
        input: (state, human) => {
          const { hit, tap } = controls.take();
          const hook = world.pick(controls.cursor.x, state, human);
          sound.under = hook;
          return { grab: hit || tap, hook };
        },
        reset: () => {
          own?.reset();
          caught = 0;
          before = gains = [];
        },
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          if (!before.length) before = state.players.map(() => 0);
          for (const e of events) {
            if (e.type === 'round') {
              before = pointsOf(state);
              if (isLast(state)) desk.say('palkiEnd');
              const sender = state.senders.find((id) => id !== human);
              if (state.players[human]?.extra && sender !== undefined) panel.tell(TEXTS.sent(GENERALS[cast[sender]!]!.name), 'bad');
            }
            if (e.type === 'go') {
              panel.announce(TEXTS.go, true);
              setTimeout(() => panel.announce(''), 600);
            }
            if (e.type === 'score') {
              gains = pointsOf(state).map((points, id) => points - before[id]!);
              if (e.full.length) desk.say('palkiFull');
              desk.announcer.watch(pointsOf(state));
            }
            if (!('player' in e) || e.player !== human) continue;
            if (e.type === 'catch') caught++;
            tellOwn(e, state);
          }
        },
        // Seria kończy się, gdy spadnie ostatnia rzecz, a ile jeszcze wisi, widać na łuku.
        clock: () => null,
        update(state, human, cast) {
          const panel = desk.panel();
          panel.time(`${state.round + 1}/${RULES.rounds}`, false);
          panel.score(placesOf(state), pointsOf(state), cast, human);
          if (state.phase === 'intro') panel.announce(isLast(state) ? TEXTS.last : TEXTS.round(state.round + 1, RULES.rounds), true);
          panel.hint(state.phase === 'intro' || (state.phase === 'play' && !state.round && caught < 3) ? TEXTS.news[state.round]! : '');
          hud().update(state, human, cast, world, gains);
        },
        results: (state) => ({
          points: pointsOf(state),
          columns: [TEXTS.columns.caught, TEXTS.columns.high, TEXTS.columns.fastest],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.caught, p.high, TEXTS.ms(p.fastest)];
          },
        }),
      };
    },
  });
