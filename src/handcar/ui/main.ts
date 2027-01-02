import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { clockOf } from '../../ui/panel.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { beside, canFlip, placesOf } from '../sim/handcar.ts';
import { HANDCAR } from '../sim/online.ts';
import { bendAhead } from '../sim/track.ts';
import type { HandcarState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Drezyna jako część gry. */
export const openHandcar: OpenMinigame = (stage) =>
  openShell<HandcarState, Input>(stage, {
    css,
    save: 'drezyna:1',
    key: 'handcar',
    rules: HANDCAR,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      const names = (cast: readonly number[]) => (id: number) => GENERALS[cast[id]!]!.name;
      /** Co gracz już umie. Podpowiedź znika, gdy raz to zrobi. */
      let knows = { pump: 0, bend: 0, flip: 0, coal: 0 };

      function hintOf(state: HandcarState, human: number, cast: readonly number[]): string {
        const name = names(cast);
        const me = state.players[human]!;
        if (state.phase === 'ready') return TEXTS.beside(name(beside(state, human, -1)), name(beside(state, human, 1)));
        if (state.phase !== 'ride') return '';
        if (me.out) return knows.coal < 1 ? TEXTS.hints.loco : '';
        if (knows.pump < 5) return TEXTS.hints.pump;
        const bend = bendAhead(state.track, me.x);
        if (knows.bend < 2 && bend && bend.x - me.x < 45) return TEXTS.hints.bend;
        const open = [-1, 1].some((way) => canFlip(state, human, beside(state, human, way)));
        return knows.flip < 1 && open && me.shovelAt <= state.tick ? TEXTS.hints.flip : '';
      }

      return {
        world,
        controls,
        sound,
        opening: ['start'],
        input: (state, human) => controls.take(state, human),
        reset: () => {
          own?.reset();
          knows = { pump: 0, bend: 0, flip: 0, coal: 0 };
        },
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          const name = names(cast);
          for (const e of events) {
            if (e.type === 'ready') panel.announce(TEXTS.round(e.round + 1, state.rounds), true);
            if (e.type === 'go') {
              panel.announce(TEXTS.go, true);
              setTimeout(() => panel.announce(''), 900);
            }
            if (e.type === 'stroke' && e.player === human && e.how === 2) knows.pump++;
            if (e.type === 'throw' && e.by === human) knows[e.what === 'coal' ? 'coal' : 'flip']++;
            if (e.type === 'flip') {
              const fork = state.track.forks[state.players[e.on]!.next];
              if (e.on === human) panel.tell(e.bad ? TEXTS.flippedMe(name(e.by)) : TEXTS.saved, e.bad ? 'bad' : 'good');
              else if (e.by === human && e.bad && fork) panel.tell(TEXTS.flipped(name(e.on), TEXTS.sidings[fork.kind]), 'good');
            }
            if (e.type === 'wasted' && e.by === human) panel.tell(TEXTS.wasted);
            if (e.type === 'hit' && e.on === human) panel.tell(TEXTS.hitMe(name(e.by)), 'bad');
            if (e.type === 'hit' && e.by === human) panel.tell(TEXTS.hit(name(e.on)), 'good');
            if (e.type === 'duck' && e.on === human) panel.tell(TEXTS.ducked, 'good');
            if (e.type === 'duck' && e.by === human) panel.tell(TEXTS.duckedBy(name(e.on)));
            if (e.type === 'caught') {
              if (e.on === human) panel.tell(e.by >= 0 ? TEXTS.caughtBy(name(e.by)) : TEXTS.caughtMe, 'bad');
              else if (e.by === human) panel.tell(TEXTS.mine(name(e.on)), 'good');
              else panel.tell(TEXTS.caught(name(e.on)));
            }
            if (e.type === 'score') desk.announcer.watch(state.players.map((p) => p.points));
          }
          if (events.some((e) => e.type === 'siding' && e.player === human)) return;
          const bend = bendAhead(state.track, state.players[human]!.x);
          if (bend && state.players[human]!.x - bend.x > RULES.bend.long - 0.3 && state.phase === 'ride') knows.bend++;
        },
        clock: (state) => (state.phase === 'ride' ? { left: state.phaseEndsAt - state.tick, whole: state.phaseEndsAt - state.phaseAt, last: state.round === state.rounds - 1 } : null),
        update(state, human, cast) {
          const panel = desk.panel();
          const left = state.phase === 'ride' ? Math.ceil((state.phaseEndsAt - state.tick) / 60) : 0;
          panel.time(state.phase === 'ride' ? clockOf(Math.max(0, left)) : '', state.phase === 'ride' && left <= 20);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          panel.hint(hintOf(state, human, cast));
          hud().update(state, human, cast, world);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.kills, TEXTS.columns.flips, TEXTS.columns.hits],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.kills, p.flips, p.hits];
          },
        }),
      };
    },
  });
