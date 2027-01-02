import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canKick, placesOf, seenBy, tableOf } from '../sim/liar.ts';
import { LIAR } from '../sim/online.ts';
import type { Input, LiarState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Kłamca jako część gry. */
export const openLiar: OpenMinigame = (stage) =>
  openShell<LiarState, Input>(stage, {
    css,
    save: 'klamca:1',
    key: 'liar',
    rules: LIAR,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, world.cards.pictures, controls));
      return {
        world,
        controls,
        sound,
        opening: ['liar'],
        input(whole, human) {
          const state = seenBy(whole, human);
          const { at, ...rest } = controls.take(state, human);
          const whom = at ? world.whoAt(at.x, at.y) : -1;
          const kick = whom >= 0 && canKick(state, human, whom);
          return { ...rest, kick, whom: kick ? whom : 0 };
        },
        reset: () => own?.reset(),
        clock(whole, human) {
          const state = seenBy(whole, human);
          const mine = state.phase === 'turn' && state.turn === human ? state.phaseEndsAt - state.tick : Infinity;
          // Do dzwonka na przesiadkę, a przy jednym stole do końca partii.
          const left = state.bellAt - state.tick;
          if (mine < left || left <= 0 || state.closing) return mine < Infinity ? { left: mine, whole: RULES.turnTicks } : null;
          return { left, whole: RULES.shiftTicks, last: state.bellAt >= state.endsAt };
        },
        onTick(events, whole, human, cast) {
          const state = seenBy(whole, human);
          const own = whole.tables.indexOf(tableOf(whole, human));
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const panel = desk.panel();
          for (const e of events) {
            if (e.type === 'shot' && e.table !== own) panel.tell(TEXTS.elsewhere(name(e.player)));
            if (e.table >= 0 && e.table !== own) continue;
            if (e.type === 'bell') panel.announce(TEXTS.bell, true);
            if (e.type === 'seats') panel.announce('');
            if (e.type === 'deal') panel.tell('');
            if (e.type === 'call') panel.announce(e.player === human ? TEXTS.callerMe : TEXTS.caller(name(e.player)), true);
            if (e.type === 'flip' || e.type === 'dark') panel.announce('');
            if (e.type === 'click' && e.player === human) panel.announce(TEXTS.click, true);
            if (e.type === 'shot') panel.announce(TEXTS.bang);
            if (e.type === 'kick' && e.on === human) panel.tell(TEXTS.kickedMe(name(e.player)));
            if (e.type === 'nap' && e.player === human) panel.tell(TEXTS.napMe);
            if (e.type === 'over') desk.announcer.watch(state.players.map((p) => p.points));
          }
          const { shot } = RULES.check;
          if (state.phase === 'check' && state.tick === state.phaseAt + shot + 56) panel.announce('');
          if (!state.closing && state.bellAt < state.endsAt && state.bellAt - state.tick === 600) panel.tell(TEXTS.soon);
          panel.hint(state.phase === 'done' ? TEXTS.waiting : '');
        },
        update(state, human, cast) {
          const panel = desk.panel();
          const left = Math.max(0, Math.ceil((state.endsAt - state.tick) / 60));
          panel.time(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, left <= 15);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          hud().update(seenBy(state, human), human, cast, world);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.hits, TEXTS.columns.lies, TEXTS.columns.pulls],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.hits, p.lies, p.pulls];
          },
        }),
      };
    },
  });
